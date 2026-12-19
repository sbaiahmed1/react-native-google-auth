import type { ExpoConfig } from 'expo/config';
import {
  type ConfigPlugin,
  AndroidConfig,
  IOSConfig,
  WarningAggregator,
  createRunOncePlugin,
  withAndroidManifest,
  withDangerousMod,
  withInfoPlist,
  withStringsXml,
} from 'expo/config-plugins';
import * as fs from 'fs';
import * as path from 'path';

const pkg = require('../../package.json');

const PLUGIN_NAME = 'react-native-google-auth';
const CLIENT_ID_SUFFIX = '.apps.googleusercontent.com';

/**
 * Name of the Android string resource the native module reads the web
 * (server) client ID from. Keep in sync with GoogleAuthModule.kt.
 */
export const ANDROID_WEB_CLIENT_ID_RESOURCE = 'google_auth_web_client_id';

/**
 * Markers recording the value this plugin wrote, so that a later prebuild can
 * remove a value it generated (when the option is dropped) without touching a
 * value that was added by hand or by another plugin.
 */
export const ANDROID_GENERATED_MARKER_RESOURCE =
  'google_auth_web_client_id_generated';
export const IOS_GENERATED_MARKER_KEY = 'GoogleAuthGeneratedServerClientID';

/**
 * Name of the Android string resource the native module reads the client ID
 * of the browser sign-in from. Keep in sync with GoogleAuthModule.kt.
 */
export const ANDROID_BROWSER_CLIENT_ID_RESOURCE =
  'google_auth_browser_client_id';
export const ANDROID_BROWSER_GENERATED_MARKER_RESOURCE =
  'google_auth_browser_client_id_generated';

/** The activity of the library that receives the redirect of a browser sign-in. */
export const ANDROID_BROWSER_REDIRECT_ACTIVITY =
  'com.googleauth.BrowserRedirectActivity';
/** Marks the activity entry this plugin wrote, so that it can remove it later. */
export const ANDROID_BROWSER_GENERATED_META = 'com.googleauth.generated';

export type Options = {
  /** iOS OAuth client ID. Auto-detected from GoogleService-Info.plist if omitted. */
  iosClientId?: string;
  /**
   * Web (server) OAuth client ID. Used as the server client ID for Android
   * sign-in (Credential Manager); auto-detected from google-services.json if
   * omitted. When set explicitly it is also written to iOS as
   * `GIDServerClientID`, which makes it the audience of the iOS ID token.
   */
  webClientId?: string;
  /**
   * @deprecated Android sign-in is configured with the **web** client ID. This
   * option is not written to the native project; use `webClientId` instead.
   */
  androidClientId?: string;
  /**
   * Android OAuth client ID, with "Custom URI scheme" enabled in the Google
   * Cloud console. Turns on signing in through the browser on Android devices
   * without Google Play services: the plugin writes the client ID and
   * registers its redirect scheme.
   */
  androidBrowserClientId?: string;
  /** iOS URL scheme. Defaults to the reversed iOS client ID. */
  iosUrlScheme?: string;
  /** Path to google-services.json, relative to the project root. */
  googleServicesFile?: string;
  /** Path to GoogleService-Info.plist, relative to the project root. */
  iosGoogleServicesFile?: string;
};

type ResolvedConfig = {
  iosClientId?: string;
  webClientId?: string;
  iosUrlScheme?: string;
  /** Absolute path of an existing google-services.json, if any. */
  androidServicesFile?: string;
  /** Absolute path of an existing GoogleService-Info.plist, if any. */
  iosServicesFile?: string;
};

function validateOptions(options: Options) {
  for (const key of [
    'iosClientId',
    'webClientId',
    'androidBrowserClientId',
  ] as const) {
    const value = options[key];
    if (value != null && !String(value).endsWith(CLIENT_ID_SUFFIX)) {
      throw new Error(
        `${PLUGIN_NAME} config plugin: \`${key}\` must end with "${CLIENT_ID_SUFFIX}", got ${JSON.stringify(
          value
        )}`
      );
    }
  }
}

/**
 * Convert an iOS client ID to the URL scheme Google Sign-In redirects to.
 * e.g. "123-abc.apps.googleusercontent.com" -> "com.googleusercontent.apps.123-abc"
 */
export const getUrlSchemeFromClientId = (clientId: string): string => {
  return clientId.split('.').reverse().join('.');
};

/**
 * Return the first existing file among the candidates (relative to the
 * project root), as an absolute path.
 */
const findExistingFile = (
  projectRoot: string,
  candidates: (string | undefined | null)[]
): string | undefined => {
  for (const candidate of candidates) {
    if (!candidate) continue;
    const filePath = path.resolve(projectRoot, candidate);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      return filePath;
    }
  }
  return undefined;
};

const readPlistString = (contents: string, key: string): string | undefined => {
  const match = contents.match(
    new RegExp(`<key>${key}</key>\\s*<string>([^<]+)</string>`)
  );
  return match?.[1]?.trim() || undefined;
};

/**
 * Read CLIENT_ID / REVERSED_CLIENT_ID from a GoogleService-Info.plist.
 */
export const readIosServicesFile = (
  filePath: string
): { clientId?: string; reversedClientId?: string } => {
  try {
    const contents = fs.readFileSync(filePath, 'utf8');
    return {
      clientId: readPlistString(contents, 'CLIENT_ID'),
      reversedClientId: readPlistString(contents, 'REVERSED_CLIENT_ID'),
    };
  } catch {
    return {};
  }
};

/**
 * Find the web (server) client ID in a google-services.json.
 *
 * In that file `client_type: 3` is a web client and `client_type: 1` is an
 * Android client. Credential Manager needs the web client ID.
 * When `packageName` is given, the matching Android app entry is preferred.
 */
export const readWebClientIdFromServicesJson = (
  filePath: string,
  packageName?: string
): string | undefined => {
  try {
    const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const clients: any[] = Array.isArray(json?.client) ? json.client : [];
    const matching = clients.filter(
      (client) =>
        packageName != null &&
        client?.client_info?.android_client_info?.package_name === packageName
    );

    for (const client of [...matching, ...clients]) {
      const candidates: any[] = [
        ...(Array.isArray(client?.oauth_client) ? client.oauth_client : []),
        ...(Array.isArray(
          client?.services?.appinvite_service?.other_platform_oauth_client
        )
          ? client.services.appinvite_service.other_platform_oauth_client
          : []),
      ];
      const web = candidates.find(
        (oauth) => oauth?.client_type === 3 && oauth?.client_id
      );
      if (web) {
        return web.client_id;
      }
    }
  } catch {
    // Invalid or unreadable file: treated as "not found".
  }
  return undefined;
};

/**
 * Work out client IDs and file locations from the plugin options, the Expo
 * config (`ios.googleServicesFile` / `android.googleServicesFile`) and the
 * conventional files in the project root.
 */
export const resolveGoogleAuthConfig = (
  config: Pick<ExpoConfig, 'ios' | 'android'>,
  options: Options,
  projectRoot: string
): ResolvedConfig => {
  const iosServicesFile = findExistingFile(projectRoot, [
    options.iosGoogleServicesFile,
    config.ios?.googleServicesFile,
    'GoogleService-Info.plist',
  ]);
  const androidServicesFile = findExistingFile(projectRoot, [
    options.googleServicesFile,
    config.android?.googleServicesFile,
    'google-services.json',
  ]);

  const iosFile = iosServicesFile ? readIosServicesFile(iosServicesFile) : {};
  const iosClientId = options.iosClientId || iosFile.clientId;
  const webClientId =
    options.webClientId ||
    (androidServicesFile
      ? readWebClientIdFromServicesJson(
          androidServicesFile,
          config.android?.package
        )
      : undefined);

  const iosUrlScheme =
    options.iosUrlScheme ||
    (iosClientId
      ? // Only trust REVERSED_CLIENT_ID when the client ID came from the same file.
        (!options.iosClientId && iosFile.reversedClientId) ||
        getUrlSchemeFromClientId(iosClientId)
      : undefined);

  return {
    iosClientId,
    webClientId,
    iosUrlScheme,
    androidServicesFile,
    iosServicesFile,
  };
};

/**
 * Set or clean up `GIDServerClientID` in an Info.plist.
 *
 * The server client ID becomes the audience of the iOS ID token, so it is only
 * written for an explicit `webClientId`, never from auto-detection. When the
 * option is removed, the value an earlier prebuild generated is dropped, unless
 * it was changed since or the app defines it itself (`definedByApp`). A value
 * this plugin did not write is left alone.
 */
export const updateServerClientId = <T extends Record<string, any>>(
  infoPlist: T,
  webClientId: string | undefined,
  definedByApp: boolean
): T => {
  const result: Record<string, any> = { ...infoPlist };
  const generated = result[IOS_GENERATED_MARKER_KEY];
  if (webClientId) {
    result.GIDServerClientID = webClientId;
    result[IOS_GENERATED_MARKER_KEY] = webClientId;
  } else if (generated != null) {
    if (result.GIDServerClientID === generated && !definedByApp) {
      delete result.GIDServerClientID;
    }
    delete result[IOS_GENERATED_MARKER_KEY];
  }
  return result as T;
};

/**
 * iOS: write GIDClientID, the redirect URL scheme and (when `webClientId` is
 * passed explicitly) GIDServerClientID.
 */
const withGoogleAuthIOS: ConfigPlugin<Options> = (config, options) => {
  // Read this from the app's own config, before any mod runs: once the
  // Info.plist mods run, `ios.infoPlist` also holds the values read back from
  // the existing native project, including the one this plugin generated.
  const serverClientIdDefinedByApp =
    config.ios?.infoPlist?.GIDServerClientID != null;

  return withInfoPlist(config, (iosConfig) => {
    const resolved = resolveGoogleAuthConfig(
      iosConfig,
      options,
      iosConfig.modRequest.projectRoot
    );

    iosConfig.modResults = updateServerClientId(
      iosConfig.modResults,
      options.webClientId,
      serverClientIdDefinedByApp
    );

    if (!resolved.iosClientId) {
      WarningAggregator.addWarningIOS(
        PLUGIN_NAME,
        'No iOS client ID found, so Google Sign-In was not configured for iOS. ' +
          'Pass `iosClientId` to the plugin, or add GoogleService-Info.plist to the project root ' +
          '(or set `ios.googleServicesFile` / the `iosGoogleServicesFile` plugin option).'
      );
      return iosConfig;
    }

    iosConfig.modResults.GIDClientID = resolved.iosClientId;

    if (
      resolved.iosUrlScheme &&
      !IOSConfig.Scheme.hasScheme(resolved.iosUrlScheme, iosConfig.modResults)
    ) {
      iosConfig.modResults = IOSConfig.Scheme.appendScheme(
        resolved.iosUrlScheme,
        iosConfig.modResults
      );
    }

    return iosConfig;
  });
};

type StringsXml = AndroidConfig.Resources.ResourceXML;

/**
 * Set or clean up the web client ID in strings.xml.
 *
 * Without a web client ID, the value an earlier prebuild generated is removed
 * (unless it was edited by hand since), and a value this plugin did not write
 * is left alone. `missing` is true when no client ID is left in the file.
 */
export const updateAndroidWebClientId = (
  strings: StringsXml,
  webClientId: string | undefined
): { strings: StringsXml; missing: boolean } =>
  updateGeneratedString(
    strings,
    ANDROID_WEB_CLIENT_ID_RESOURCE,
    ANDROID_GENERATED_MARKER_RESOURCE,
    webClientId
  );

/**
 * Set or clean up the client ID of the browser sign-in in strings.xml, with
 * the same rules as the web client ID.
 */
export const updateAndroidBrowserClientId = (
  strings: StringsXml,
  browserClientId: string | undefined
): StringsXml =>
  updateGeneratedString(
    strings,
    ANDROID_BROWSER_CLIENT_ID_RESOURCE,
    ANDROID_BROWSER_GENERATED_MARKER_RESOURCE,
    browserClientId
  ).strings;

const updateGeneratedString = (
  strings: StringsXml,
  resource: string,
  marker: string,
  value: string | undefined
): { strings: StringsXml; missing: boolean } => {
  const findString = (name: string) =>
    strings.resources?.string?.find((item) => item.$?.name === name)?._;

  if (value) {
    return {
      strings: AndroidConfig.Strings.setStringItem(
        [resource, marker].map((name) =>
          AndroidConfig.Resources.buildResourceItem({
            name,
            value,
            translatable: false,
          })
        ),
        strings
      ),
      missing: false,
    };
  }

  const existing = findString(resource);
  const generated = findString(marker);
  let result = strings;
  if (generated != null) {
    if (existing === generated) {
      result = AndroidConfig.Strings.removeStringItem(resource, result);
    }
    result = AndroidConfig.Strings.removeStringItem(marker, result);
  }
  return {
    strings: result,
    missing: existing == null || existing === generated,
  };
};

/**
 * Android: write the web client ID to a string resource read by the native module.
 */
const withGoogleAuthAndroidStrings: ConfigPlugin<Options> = (
  config,
  options
) => {
  return withStringsXml(config, (androidConfig) => {
    const resolved = resolveGoogleAuthConfig(
      androidConfig,
      options,
      androidConfig.modRequest.projectRoot
    );

    const { strings, missing } = updateAndroidWebClientId(
      androidConfig.modResults,
      resolved.webClientId
    );
    androidConfig.modResults = updateAndroidBrowserClientId(
      strings,
      options.androidBrowserClientId
    );
    if (missing) {
      WarningAggregator.addWarningAndroid(
        PLUGIN_NAME,
        'No web client ID found, so no client ID was written to the Android project. ' +
          'Pass `webClientId` to the plugin (or to `GoogleAuth.configure()` at runtime), ' +
          'or add a google-services.json that contains a web OAuth client (client_type 3).'
      );
    }
    return androidConfig;
  });
};

type ManifestApplication = AndroidConfig.Manifest.ManifestApplication;

/**
 * Register, update or remove the redirect scheme of the browser sign-in on
 * the library's redirect activity. An entry this plugin did not write is left
 * alone.
 */
export const updateBrowserRedirectActivity = (
  application: ManifestApplication,
  browserClientId: string | undefined
): ManifestApplication => {
  const isGenerated = (activity: any) =>
    activity.$?.['android:name'] === ANDROID_BROWSER_REDIRECT_ACTIVITY &&
    (activity['meta-data'] ?? []).some(
      (item: any) => item.$?.['android:name'] === ANDROID_BROWSER_GENERATED_META
    );

  const activities: any[] = (application.activity ?? []).filter(
    (activity) => !isGenerated(activity)
  );
  const writtenByHand = activities.some(
    (activity) =>
      activity.$?.['android:name'] === ANDROID_BROWSER_REDIRECT_ACTIVITY
  );

  if (browserClientId && !writtenByHand) {
    activities.push({
      '$': {
        'android:name': ANDROID_BROWSER_REDIRECT_ACTIVITY,
        'android:exported': 'true',
      },
      'meta-data': [
        {
          $: {
            'android:name': ANDROID_BROWSER_GENERATED_META,
            'android:value': 'true',
          },
        },
      ],
      'intent-filter': [
        {
          action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
          category: [
            { $: { 'android:name': 'android.intent.category.DEFAULT' } },
            { $: { 'android:name': 'android.intent.category.BROWSABLE' } },
          ],
          data: [
            {
              $: {
                'android:scheme': getUrlSchemeFromClientId(browserClientId),
              },
            },
          ],
        },
      ],
    });
  }

  application.activity = activities;
  return application;
};

/**
 * Android: make sure the INTERNET permission is present, and register the
 * redirect scheme of the browser sign-in.
 */
const withGoogleAuthAndroidManifest: ConfigPlugin<Options> = (
  config,
  options
) => {
  return withAndroidManifest(config, (androidConfig) => {
    const manifest = androidConfig.modResults.manifest;
    const application = manifest.application?.[0];
    if (application) {
      updateBrowserRedirectActivity(
        application,
        options.androidBrowserClientId
      );
    }
    const permissions = manifest['uses-permission'] || [];
    const hasInternet = permissions.some(
      (permission) =>
        permission.$?.['android:name'] === 'android.permission.INTERNET'
    );
    if (!hasInternet) {
      permissions.push({
        $: { 'android:name': 'android.permission.INTERNET' },
      });
      manifest['uses-permission'] = permissions;
    }
    return androidConfig;
  });
};

/**
 * Copy google-services.json into `<android project>/app`. Returns the
 * destination path, or undefined when there was nothing to copy.
 */
export const copyGoogleServicesJson = (
  sourceFile: string | undefined,
  platformProjectRoot: string
): string | undefined => {
  if (!sourceFile) {
    return undefined;
  }
  const destination = path.join(
    platformProjectRoot,
    'app',
    'google-services.json'
  );
  if (path.resolve(destination) !== path.resolve(sourceFile)) {
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(sourceFile, destination);
  }
  return destination;
};

/**
 * Android: copy google-services.json into android/app so that projects which
 * apply the Google Services Gradle plugin themselves can find it.
 * (When `android.googleServicesFile` is set, Expo already does this.)
 */
const withGoogleServicesJsonCopy: ConfigPlugin<Options> = (config, options) => {
  return withDangerousMod(config, [
    'android',
    (androidConfig) => {
      const { projectRoot, platformProjectRoot } = androidConfig.modRequest;
      const resolved = resolveGoogleAuthConfig(
        androidConfig,
        options,
        projectRoot
      );
      copyGoogleServicesJson(resolved.androidServicesFile, platformProjectRoot);
      return androidConfig;
    },
  ]);
};

export const PODFILE_MODULAR_HEADERS_MARKER =
  '# react-native-google-auth: module maps for GoogleSignIn dependencies';

const MODULAR_HEADER_PODS = ['GoogleUtilities', 'RecaptchaInterop'];

/**
 * GoogleSignIn 9+ depends on AppCheckCore, a Swift pod. When pods are built as
 * static libraries, CocoaPods refuses to install it unless its Objective-C
 * dependencies generate module maps. Declare them with modular headers inside
 * the app target. Returns the Podfile unchanged when the lines are already
 * there, and undefined when no target block was found.
 */
export const addModularHeadersToPodfile = (
  podfile: string
): string | undefined => {
  if (podfile.includes(PODFILE_MODULAR_HEADERS_MARKER)) {
    return podfile;
  }
  const target = findAppTarget(podfile);
  if (!target) {
    return undefined;
  }
  const indent = `${target.indent}  `;
  const lines = [
    `${indent}${PODFILE_MODULAR_HEADERS_MARKER}`,
    ...MODULAR_HEADER_PODS.map(
      (pod) => `${indent}pod '${pod}', :modular_headers => true`
    ),
  ];
  return `${podfile.slice(0, target.end)}\n${lines.join('\n')}${podfile.slice(
    target.end
  )}`;
};

// A target that links the React Native modules is the app target: that is
// where this library's pod, and so GoogleSignIn, is installed.
const APP_TARGET_MARKERS =
  /^\s*(use_expo_modules!|use_native_modules!|use_react_native!)/m;

/**
 * Find the `target ... do` line of the app target. An extension or test target
 * can come first in the Podfile, and pods declared there do not reach the app.
 * Falls back to the first target when none links the React Native modules.
 */
const findAppTarget = (
  podfile: string
): { indent: string; end: number } | undefined => {
  // `target 'MyApp' do`, optionally followed by a Ruby comment
  const pattern = /^([ \t]*)target\s+['"][^'"]+['"]\s+do[ \t]*(?:#.*)?$/gm;
  const targets = [...podfile.matchAll(pattern)].map((match) => ({
    indent: match[1] ?? '',
    start: match.index ?? 0,
    end: (match.index ?? 0) + match[0].length,
  }));
  const appTarget = targets.find((target, index) => {
    // The target's own lines: up to the next target that is not nested in it
    const next = targets
      .slice(index + 1)
      .find((other) => other.indent.length <= target.indent.length);
    const body = podfile.slice(target.end, next ? next.start : podfile.length);
    return APP_TARGET_MARKERS.test(body);
  });
  return appTarget ?? targets[0];
};

/**
 * iOS: make the GoogleSignIn dependencies installable as static libraries.
 */
const withGoogleSignInModularHeaders: ConfigPlugin = (config) => {
  return withDangerousMod(config, [
    'ios',
    (iosConfig) => {
      const podfilePath = path.join(
        iosConfig.modRequest.platformProjectRoot,
        'Podfile'
      );
      if (!fs.existsSync(podfilePath)) {
        return iosConfig;
      }
      const podfile = fs.readFileSync(podfilePath, 'utf8');
      const updated = addModularHeadersToPodfile(podfile);
      if (updated === undefined) {
        WarningAggregator.addWarningIOS(
          pkg.name,
          `Could not find the app target in ios/Podfile. Add these lines to it yourself: ${MODULAR_HEADER_PODS.map(
            (pod) => `pod '${pod}', :modular_headers => true`
          ).join(', ')}`
        );
      } else if (updated !== podfile) {
        fs.writeFileSync(podfilePath, updated);
      }
      return iosConfig;
    },
  ]);
};

/**
 * Add the Google Sign-In URL scheme to the iOS Info.plist.
 */
export const withGoogleUrlScheme: ConfigPlugin<Options> = (config, options) => {
  return withInfoPlist(config, (iosConfig) => {
    const urlScheme =
      options?.iosUrlScheme ||
      (options?.iosClientId
        ? getUrlSchemeFromClientId(options.iosClientId)
        : null);

    if (
      urlScheme &&
      !IOSConfig.Scheme.hasScheme(urlScheme, iosConfig.modResults)
    ) {
      iosConfig.modResults = IOSConfig.Scheme.appendScheme(
        urlScheme,
        iosConfig.modResults
      );
    }
    return iosConfig;
  });
};

/**
 * Config plugin for react-native-google-auth.
 *
 * Works with or without options: client IDs are taken from the options when
 * given, otherwise detected from GoogleService-Info.plist / google-services.json
 * (plugin options, then `ios.googleServicesFile` / `android.googleServicesFile`,
 * then the project root).
 */
const withGoogleAuth: ConfigPlugin<Options | void> = (config, props) => {
  const options: Options = props ?? {};
  validateOptions(options);

  config = withGoogleAuthIOS(config, options);
  config = withGoogleSignInModularHeaders(config);
  config = withGoogleAuthAndroidStrings(config, options);
  config = withGoogleAuthAndroidManifest(config, options);
  config = withGoogleServicesJsonCopy(config, options);
  return config;
};

export default createRunOncePlugin<Options | void>(
  withGoogleAuth,
  pkg.name,
  pkg.version
);
