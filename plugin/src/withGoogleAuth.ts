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
  for (const key of ['iosClientId', 'webClientId'] as const) {
    const value = options[key];
    if (value != null && !String(value).endsWith(CLIENT_ID_SUFFIX)) {
      throw new Error(
        `${PLUGIN_NAME} config plugin: \`${key}\` must end with "${CLIENT_ID_SUFFIX}", got ${JSON.stringify(value)}`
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
 * iOS: write GIDClientID, the redirect URL scheme and (when `webClientId` is
 * passed explicitly) GIDServerClientID.
 */
const withGoogleAuthIOS: ConfigPlugin<Options> = (config, options) => {
  return withInfoPlist(config, (iosConfig) => {
    const resolved = resolveGoogleAuthConfig(
      iosConfig,
      options,
      iosConfig.modRequest.projectRoot
    );

    // The server client ID becomes the audience of the iOS ID token, so only
    // set it when it is asked for explicitly, never from auto-detection.
    // When the option is removed, drop the value written by an earlier
    // prebuild unless the app sets it itself through `ios.infoPlist`.
    if (options.webClientId) {
      iosConfig.modResults.GIDServerClientID = options.webClientId;
    } else if (iosConfig.ios?.infoPlist?.GIDServerClientID == null) {
      delete iosConfig.modResults.GIDServerClientID;
    }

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

    if (!resolved.webClientId) {
      // Leave strings.xml alone: the resource may have been added by hand.
      const existing = androidConfig.modResults.resources?.string?.some(
        (item) => item.$?.name === ANDROID_WEB_CLIENT_ID_RESOURCE
      );
      if (existing) {
        return androidConfig;
      }
      WarningAggregator.addWarningAndroid(
        PLUGIN_NAME,
        'No web client ID found, so no client ID was written to the Android project. ' +
          'Pass `webClientId` to the plugin (or to `GoogleAuth.configure()` at runtime), ' +
          'or add a google-services.json that contains a web OAuth client (client_type 3).'
      );
      return androidConfig;
    }

    androidConfig.modResults = AndroidConfig.Strings.setStringItem(
      [
        AndroidConfig.Resources.buildResourceItem({
          name: ANDROID_WEB_CLIENT_ID_RESOURCE,
          value: resolved.webClientId,
          translatable: false,
        }),
      ],
      androidConfig.modResults
    );
    return androidConfig;
  });
};

/**
 * Android: make sure the INTERNET permission is present.
 */
const withGoogleAuthAndroidManifest: ConfigPlugin = (config) => {
  return withAndroidManifest(config, (androidConfig) => {
    const manifest = androidConfig.modResults.manifest;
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
      if (resolved.androidServicesFile) {
        const destination = path.join(
          platformProjectRoot,
          'app',
          'google-services.json'
        );
        if (path.resolve(destination) !== resolved.androidServicesFile) {
          fs.mkdirSync(path.dirname(destination), { recursive: true });
          fs.copyFileSync(resolved.androidServicesFile, destination);
        }
      }
      return androidConfig;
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
  config = withGoogleAuthAndroidStrings(config, options);
  config = withGoogleAuthAndroidManifest(config);
  config = withGoogleServicesJsonCopy(config, options);
  return config;
};

export default createRunOncePlugin<Options | void>(
  withGoogleAuth,
  pkg.name,
  pkg.version
);
