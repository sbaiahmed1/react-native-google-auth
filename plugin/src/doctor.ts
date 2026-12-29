/**
 * Checks an app's Google sign-in setup without running it: the client IDs,
 * the iOS URL scheme, and the SHA-1 of the Android signing keys against
 * google-services.json. It uses only Node's standard library.
 */
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import {
  CLIENT_ID_SUFFIX,
  findExistingFile,
  getUrlSchemeFromClientId,
  readIosServicesFile,
  readPlistString,
  readWebClientIdFromServicesJson,
} from './googleFiles';

export type CheckStatus = 'ok' | 'warning' | 'error' | 'info';

export interface Check {
  status: CheckStatus;
  platform: 'Android' | 'iOS' | 'General';
  message: string;
  /** What to do about it */
  hint?: string;
}

export interface DoctorOptions {
  projectRoot: string;
  /** The Android application ID, when it can't be read from the project */
  packageName?: string;
  /** Extra keystore to read a SHA-1 from, such as the release keystore */
  keystore?: string;
  keystoreAlias?: string;
  keystorePassword?: string;
  /** An APK or AAB whose signing certificate to check */
  apk?: string;
  /** Runs keytool with extra environment variables: replaced in tests */
  runKeytool?: (args: string[], env?: Record<string, string>) => string;
  /** Runs apksigner: replaced in tests */
  runApksigner?: (args: string[]) => string;
  homeDir?: string;
}

interface PluginOptions {
  iosClientId?: string;
  webClientId?: string;
  androidBrowserClientId?: string;
  googleServicesFile?: string;
  iosGoogleServicesFile?: string;
  iosUrlScheme?: string;
}

interface AppConfig {
  android?: { package?: string; googleServicesFile?: string };
  ios?: { bundleIdentifier?: string; googleServicesFile?: string };
  plugins?: unknown[];
}

interface SigningKey {
  /** Where the SHA-1 comes from, for the report */
  source: string;
  sha1: string;
}

const PACKAGE_NAME = 'react-native-google-auth';
const PLUGIN_NAMES = [PACKAGE_NAME, `${PACKAGE_NAME}/app.plugin.js`];

/** keytool reads the password of --keystore from this variable */
const STOREPASS_ENV = 'GOOGLE_AUTH_DOCTOR_STOREPASS';

const readJson = (filePath: string): any => {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return undefined;
  }
};

const readText = (filePath: string): string | undefined => {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return undefined;
  }
};

/**
 * The Expo config of the app: through Expo itself when the app has it, which
 * also evaluates app.config.js and app.config.ts, or else from app.json.
 */
const readAppConfig = (
  checks: Check[],
  projectRoot: string
): AppConfig | undefined => {
  let expoConfig: any;
  try {
    expoConfig = require(
      require.resolve('expo/config', { paths: [projectRoot] })
    );
  } catch {
    // No Expo in the app: app.json is all there is
  }
  if (expoConfig) {
    try {
      const { exp } = expoConfig.getConfig(projectRoot, {
        skipSDKVersionRequirement: true,
      });
      if (exp) {
        return exp as AppConfig;
      }
    } catch (error) {
      // The checks below then miss what only app.config.js sets
      checks.push({
        status: 'warning',
        platform: 'General',
        message: `Expo couldn't read the app config: ${
          (error as Error).message?.split('\n')[0] ?? String(error)
        }`,
        hint: 'The doctor read app.json alone. Fix the error, then run the doctor again.',
      });
    }
  }
  const json = readJson(path.join(projectRoot, 'app.json'));
  return json?.expo ?? undefined;
};

/**
 * Whether the plugin entry names this library: by package, or by the path of
 * an app.plugin.js whose package.json is this library's.
 */
const isOurPlugin = (name: unknown, projectRoot: string): boolean => {
  if (typeof name !== 'string') {
    return false;
  }
  if (PLUGIN_NAMES.includes(name)) {
    return true;
  }
  if (!name.endsWith('app.plugin.js')) {
    return false;
  }
  const folder = path.dirname(path.resolve(projectRoot, name));
  return readJson(path.join(folder, 'package.json'))?.name === PACKAGE_NAME;
};

const readPluginOptions = (
  config: AppConfig | undefined,
  projectRoot: string
): PluginOptions | undefined => {
  for (const plugin of config?.plugins ?? []) {
    if (isOurPlugin(plugin, projectRoot)) {
      return {};
    }
    if (Array.isArray(plugin) && isOurPlugin(plugin[0], projectRoot)) {
      return (plugin[1] as PluginOptions | undefined) ?? {};
    }
  }
  return undefined;
};

/** applicationId from android/app/build.gradle or build.gradle.kts. */
const readApplicationId = (projectRoot: string): string | undefined => {
  for (const file of ['build.gradle', 'build.gradle.kts']) {
    const contents = readText(path.join(projectRoot, 'android', 'app', file));
    const match = contents?.match(/applicationId\s*=?\s*["']([^"']+)["']/);
    if (match) {
      return match[1];
    }
  }
  return undefined;
};

/**
 * The client ID of the browser sign-in, from the redirect scheme of its
 * activity in AndroidManifest.xml. An app without the config plugin adds that
 * activity by hand, and passes the client ID to configure() only.
 */
const readBrowserClientIdFromManifest = (
  projectRoot: string
): string | undefined => {
  const manifest = readText(
    path.join(
      projectRoot,
      'android',
      'app',
      'src',
      'main',
      'AndroidManifest.xml'
    )
  );
  // An entry that is commented out is not registered
  const activity = (manifest ? withoutXmlComments(manifest) : undefined)?.match(
    /<activity\b[^>]*com\.googleauth\.BrowserRedirectActivity[\s\S]*?<\/activity>/
  )?.[0];
  const scheme = activity?.match(
    /android:scheme\s*=\s*["']com\.googleusercontent\.apps\.([^"']+)["']/
  )?.[1];
  return scheme ? `${scheme}${CLIENT_ID_SUFFIX}` : undefined;
};

/** The app folder of the iOS project: the one holding Info.plist. */
const findIosInfoPlist = (projectRoot: string): string | undefined => {
  const iosDir = path.join(projectRoot, 'ios');
  let entries: string[];
  try {
    entries = fs.readdirSync(iosDir);
  } catch {
    return undefined;
  }
  for (const entry of entries.sort()) {
    if (entry === 'Pods' || entry.endsWith('Tests')) {
      continue;
    }
    const candidate = path.join(iosDir, entry, 'Info.plist');
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
};

const findIosServicesFile = (
  projectRoot: string,
  candidates: (string | undefined)[]
): string | undefined => {
  const found = findExistingFile(projectRoot, candidates);
  if (found) {
    return found;
  }
  const infoPlist = findIosInfoPlist(projectRoot);
  return infoPlist
    ? findExistingFile(path.dirname(infoPlist), ['GoogleService-Info.plist'])
    : undefined;
};

const defaultKeytool = (args: string[], env?: Record<string, string>) =>
  execFileSync('keytool', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, ...env },
  });

const withoutXmlComments = (xml: string) => xml.replace(/<!--[\s\S]*?-->/g, '');

/**
 * The string resources of res/values, with @string/ references resolved. A
 * reference to a resource the doctor can't find stays as the reference.
 */
const readStringResources = (projectRoot: string): Map<string, string> => {
  const folder = path.join(projectRoot, 'android/app/src/main/res/values');
  const strings = new Map<string, string>();
  let files: string[] = [];
  try {
    files = fs.readdirSync(folder).filter((file) => file.endsWith('.xml'));
  } catch {
    return strings;
  }
  for (const file of files) {
    const xml = withoutXmlComments(readText(path.join(folder, file)) ?? '');
    for (const match of xml.matchAll(
      /<string\s+name="([^"]+)"[^>]*>([^<]*)<\/string>/g
    )) {
      strings.set(match[1]!, match[2]!.trim());
    }
  }
  const resolve = (value: string, depth = 0): string => {
    const reference = value.match(/^@string\/(\w+)$/)?.[1];
    const target = reference ? strings.get(reference) : undefined;
    return target === undefined || depth > 5
      ? value
      : resolve(target, depth + 1);
  };
  for (const [name, value] of strings) {
    strings.set(name, resolve(value));
  }
  return strings;
};

/**
 * The URL schemes the app registers: the strings under CFBundleURLTypes,
 * then CFBundleURLSchemes. A string elsewhere in Info.plist doesn't count.
 */
export const readUrlSchemes = (source: string): string[] => {
  const plist = withoutXmlComments(source);
  const start = plist.search(/<key>\s*CFBundleURLTypes\s*<\/key>\s*<array>/);
  if (start < 0) {
    return [];
  }
  // The end of the array, counting the arrays nested in it
  const tag = /<(\/?)array\b[^>]*?(\/?)>/g;
  tag.lastIndex = start;
  let depth = 0;
  let end = plist.length;
  for (let match = tag.exec(plist); match; match = tag.exec(plist)) {
    if (match[2]) {
      continue;
    }
    depth += match[1] ? -1 : 1;
    if (depth === 0) {
      end = tag.lastIndex;
      break;
    }
  }
  const types = plist.slice(start, end);
  return [
    ...types.matchAll(
      /<key>\s*CFBundleURLSchemes\s*<\/key>\s*<array>([\s\S]*?)<\/array>/g
    ),
  ].flatMap((schemes) =>
    [...schemes[1]!.matchAll(/<string>\s*([^<]*?)\s*<\/string>/g)].map(
      (scheme) => scheme[1]!
    )
  );
};

/**
 * apksigner from the newest build tools of the Android SDK, or the one on the
 * PATH. keytool can't read an APK signed with the v2 or v3 scheme only, which
 * is what recent builds are.
 */
const findApksigner = (homeDir: string): string => {
  const sdkDirs = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    path.join(homeDir, 'Library', 'Android', 'sdk'),
    path.join(homeDir, 'Android', 'Sdk'),
  ];
  for (const sdk of sdkDirs) {
    if (!sdk) {
      continue;
    }
    let versions: string[];
    try {
      versions = fs.readdirSync(path.join(sdk, 'build-tools'));
    } catch {
      continue;
    }
    versions.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    for (const version of versions) {
      const candidate = path.join(sdk, 'build-tools', version, 'apksigner');
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  }
  return 'apksigner';
};

/**
 * The SHA-1 lines of keytool's or apksigner's output, as lowercase hex
 * without colons.
 */
export const parseSha1 = (output: string): string[] => [
  ...Array.from(output.matchAll(/SHA-?1:\s*([0-9A-Fa-f:]{59})/g), (match) =>
    match[1]!.replace(/:/g, '').toLowerCase()
  ),
  ...Array.from(
    output.matchAll(/certificate SHA-1 digest:\s*([0-9a-fA-F]{40})/g),
    (match) => match[1]!.toLowerCase()
  ),
];

/** AA:BB:… as Google Cloud shows it. */
export const formatSha1 = (hex: string): string =>
  hex.toUpperCase().match(/.{2}/g)!.join(':');

/** The certificate hashes of the Android OAuth clients for a package. */
const readAndroidClients = (
  servicesJson: any,
  packageName: string | undefined
): { packageListed: boolean; hashes: string[] } => {
  const clients: any[] = Array.isArray(servicesJson?.client)
    ? servicesJson.client
    : [];
  const matching = clients.filter(
    (client) =>
      client?.client_info?.android_client_info?.package_name === packageName
  );
  const hashes = matching.flatMap((client) =>
    (Array.isArray(client?.oauth_client) ? client.oauth_client : [])
      .filter(
        (oauth: any) =>
          oauth?.client_type === 1 && oauth?.android_info?.certificate_hash
      )
      .map((oauth: any) =>
        String(oauth.android_info.certificate_hash)
          .replace(/:/g, '')
          .toLowerCase()
      )
  );
  return { packageListed: matching.length > 0, hashes };
};

/**
 * The Google Cloud project number of a client ID: the digits it starts with.
 * A client ID from before Google added a dash is that number, then the suffix.
 */
const projectNumber = (clientId: string) => clientId.match(/^\d+/)?.[0] ?? '';

const checkClientIdFormat = (
  checks: Check[],
  platform: Check['platform'],
  name: string,
  clientId: string
) => {
  if (!clientId.endsWith(CLIENT_ID_SUFFIX)) {
    checks.push({
      status: 'error',
      platform,
      message: `${name} "${clientId}" doesn't end with ${CLIENT_ID_SUFFIX}.`,
      hint: 'Copy the whole client ID from the Credentials page of the Google Cloud console.',
    });
  }
};

/** A path for the report: relative to the project, or from the home folder. */
const displayPath = (file: string, projectRoot: string, homeDir: string) => {
  const relative = path.relative(projectRoot, file);
  if (!relative.startsWith('..')) {
    return relative;
  }
  const fromHome = path.relative(homeDir, file);
  return fromHome.startsWith('..') ? file : path.join('~', fromHome);
};

const readSigningKeys = (
  checks: Check[],
  options: DoctorOptions
): SigningKey[] => {
  const runKeytool = options.runKeytool ?? defaultKeytool;
  const keys: SigningKey[] = [];
  const homeDir = options.homeDir ?? os.homedir();

  const keystores: {
    file: string;
    alias: string;
    password: string;
    /** Asked for with --keystore: failing to read it is an error */
    requested: boolean;
  }[] = [];
  const projectDebug = path.join(
    options.projectRoot,
    'android',
    'app',
    'debug.keystore'
  );
  const userDebug = path.join(homeDir, '.android', 'debug.keystore');
  // React Native and Expo projects sign debug builds with their own keystore
  const debugKeystore = fs.existsSync(projectDebug)
    ? projectDebug
    : fs.existsSync(userDebug)
      ? userDebug
      : undefined;
  if (debugKeystore) {
    keystores.push({
      file: debugKeystore,
      alias: 'androiddebugkey',
      password: 'android',
      requested: false,
    });
  }
  if (options.keystore) {
    keystores.push({
      file: path.resolve(options.projectRoot, options.keystore),
      alias: options.keystoreAlias ?? '',
      password: options.keystorePassword ?? '',
      requested: true,
    });
  }

  for (const keystore of keystores) {
    const args = ['-list', '-v', '-keystore', keystore.file];
    if (keystore.alias) {
      args.push('-alias', keystore.alias);
    }
    // The password goes through the environment, not keytool's arguments,
    // which other processes on the machine can list
    let env: Record<string, string> | undefined;
    if (keystore.requested && keystore.password) {
      args.push('-storepass:env', STOREPASS_ENV);
      env = { [STOREPASS_ENV]: keystore.password };
    } else if (keystore.password) {
      args.push('-storepass', keystore.password);
    }
    // A keystore asked for with --keystore must be read: a debug key that
    // checks out proves nothing about it
    const status = keystore.requested ? 'error' : 'warning';
    let sha1s: string[];
    try {
      sha1s = parseSha1(runKeytool(args, env));
    } catch (error) {
      checks.push({
        status,
        platform: 'Android',
        message: `Couldn't read the SHA-1 of ${keystore.file}.`,
        hint:
          (error as { code?: string }).code === 'ENOENT'
            ? 'Install a JDK so that keytool is on your PATH.'
            : 'Check the alias and the password (--alias, --storepass-env).',
      });
      continue;
    }
    if (sha1s.length === 0) {
      checks.push({
        status,
        platform: 'Android',
        message: `keytool printed no SHA-1 for ${keystore.file}.`,
        hint: 'Check the alias (--alias): without it, keytool lists every key.',
      });
    }
    for (const sha1 of sha1s) {
      keys.push({
        source: displayPath(keystore.file, options.projectRoot, homeDir),
        sha1,
      });
    }
  }

  if (options.apk) {
    const apk = path.resolve(options.projectRoot, options.apk);
    const runApksigner =
      options.runApksigner ??
      ((args: string[]) =>
        execFileSync(findApksigner(homeDir), args, {
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
        }));
    // An AAB is signed like a JAR, which keytool reads. An APK may carry
    // only a v2 or v3 signature, which only apksigner reads.
    const readers = apk.endsWith('.aab')
      ? [() => runKeytool(['-printcert', '-jarfile', apk])]
      : [
          () => runApksigner(['verify', '--print-certs', apk]),
          () => runKeytool(['-printcert', '-jarfile', apk]),
        ];
    let sha1s: string[] = [];
    for (const read of readers) {
      try {
        sha1s = parseSha1(read());
      } catch {
        sha1s = [];
      }
      if (sha1s.length > 0) {
        break;
      }
    }
    for (const sha1 of new Set(sha1s)) {
      keys.push({
        source: displayPath(apk, options.projectRoot, homeDir),
        sha1,
      });
    }
    if (sha1s.length === 0) {
      checks.push({
        status: 'error',
        platform: 'Android',
        message: `Couldn't read the signing certificate of ${apk}.`,
        hint: 'Pass a signed APK or AAB. Reading an APK needs apksigner, from the build tools of the Android SDK.',
      });
    }
  }
  return keys;
};

const checkAndroid = (
  checks: Check[],
  options: DoctorOptions,
  config: AppConfig | undefined,
  plugin: PluginOptions | undefined
) => {
  const { projectRoot } = options;
  const packageName =
    options.packageName ??
    config?.android?.package ??
    readApplicationId(projectRoot);
  if (packageName) {
    checks.push({
      status: 'ok',
      platform: 'Android',
      message: `Package name: ${packageName}.`,
    });
  } else {
    checks.push({
      status: 'warning',
      platform: 'Android',
      message: "Couldn't find the package name of the app.",
      hint: 'Pass it with --package, or set expo.android.package in app.json.',
    });
  }

  const servicesFile = findExistingFile(projectRoot, [
    plugin?.googleServicesFile,
    config?.android?.googleServicesFile,
    'google-services.json',
    'android/app/google-services.json',
  ]);
  const servicesJson = servicesFile ? readJson(servicesFile) : undefined;
  if (servicesFile && !servicesJson) {
    checks.push({
      status: 'error',
      platform: 'Android',
      message: `${path.relative(projectRoot, servicesFile)} isn't valid JSON.`,
      hint: 'Download it again from the Firebase console.',
    });
  }

  // The web client ID: the server client ID of Credential Manager
  const strings = readStringResources(projectRoot);
  // A blank resource doesn't count, as at runtime
  const stringResource = (name: string) => strings.get(name) || undefined;
  // The order the library reads them in at runtime
  const webClientId =
    plugin?.webClientId ??
    stringResource('google_auth_web_client_id') ??
    stringResource('default_web_client_id') ??
    (servicesFile
      ? readWebClientIdFromServicesJson(servicesFile, packageName)
      : undefined);
  if (webClientId?.startsWith('@')) {
    // A reference to a resource outside res/values, such as a build variant's
    checks.push({
      status: 'warning',
      platform: 'Android',
      message: `The web client ID points to ${webClientId}, which the doctor can't find in res/values.`,
      hint: 'Check that this resource holds the client ID of a "Web application" OAuth client.',
    });
  } else if (webClientId) {
    checks.push({
      status: 'ok',
      platform: 'Android',
      message: `Web client ID: ${webClientId}.`,
    });
    checkClientIdFormat(checks, 'Android', 'The web client ID', webClientId);
  } else {
    checks.push({
      status: 'warning',
      platform: 'Android',
      message: 'No web client ID found in the project.',
      hint: 'Android signs in with the client ID of a "Web application" OAuth client. Pass webClientId to configure() or to the config plugin.',
    });
  }

  // The client of the browser sign-in, as the library finds it at runtime
  // when configure() doesn't pass it. An app that passes it to configure()
  // only still registers its redirect scheme in the manifest.
  const browserClientId =
    plugin?.androidBrowserClientId ??
    stringResource('google_auth_browser_client_id') ??
    readBrowserClientIdFromManifest(projectRoot);
  if (browserClientId?.startsWith('@')) {
    // A reference to a resource outside res/values, such as a build variant's
    checks.push({
      status: 'warning',
      platform: 'Android',
      message: `The client ID of the browser sign-in points to ${browserClientId}, which the doctor can't find in res/values.`,
      hint: 'Check that this resource holds the client ID of an "Android" OAuth client, from the Google Cloud project of the web client.',
    });
  } else if (browserClientId) {
    checks.push({
      status: 'ok',
      platform: 'Android',
      message: `Browser sign-in client ID: ${browserClientId}.`,
    });
    checkClientIdFormat(
      checks,
      'Android',
      'The client ID of the browser sign-in',
      browserClientId
    );
  }

  const registered = servicesJson
    ? readAndroidClients(servicesJson, packageName)
    : undefined;
  if (registered && packageName && !registered.packageListed) {
    checks.push({
      status: 'error',
      platform: 'Android',
      message: `google-services.json has no app with the package name ${packageName}.`,
      hint: 'Add an Android app with this package name in the Firebase console, then download google-services.json again.',
    });
  }

  const keys = readSigningKeys(checks, options);
  if (keys.length === 0) {
    if (!options.keystore && !options.apk) {
      checks.push({
        status: 'warning',
        platform: 'Android',
        message: 'No signing key found to check.',
        hint: 'Pass --keystore or --apk to check a release key.',
      });
    }
    return;
  }

  for (const key of keys) {
    const sha1 = formatSha1(key.sha1);
    if (!registered || registered.hashes.length === 0) {
      // The Android OAuth client may live in Google Cloud only, where this
      // tool can't look
      checks.push({
        status: 'info',
        platform: 'Android',
        message: `SHA-1 of ${key.source}: ${sha1}.`,
        hint: `Register it on an Android OAuth client for ${packageName ?? 'your package'} in the Google Cloud console. Without it, sign-in fails with DEVELOPER_ERROR.`,
      });
    } else if (registered.hashes.includes(key.sha1)) {
      checks.push({
        status: 'ok',
        platform: 'Android',
        // Compared with the package name of the project: an APK built under
        // another application ID needs its own Android client
        message: `SHA-1 of ${key.source} is registered for ${packageName}: ${sha1}.`,
      });
    } else {
      // A warning: the Android client may exist in Google Cloud only
      checks.push({
        status: 'warning',
        platform: 'Android',
        message: `SHA-1 of ${key.source} isn't in google-services.json: ${sha1}.`,
        hint: `Add it to the Android app ${packageName ?? ''} in the Firebase console, or to its Android OAuth client in the Google Cloud console. Without it, sign-in fails with DEVELOPER_ERROR.`,
      });
    }
  }

  checks.push({
    status: 'info',
    platform: 'Android',
    message:
      "Builds from Google Play are signed with Google's app signing key.",
    hint: 'Register the SHA-1 shown under "App signing" in the Play Console too.',
  });
};

const checkIos = (
  checks: Check[],
  options: DoctorOptions,
  config: AppConfig | undefined,
  plugin: PluginOptions | undefined
) => {
  const { projectRoot } = options;
  const infoPlistFile = findIosInfoPlist(projectRoot);
  const infoPlist = infoPlistFile ? readText(infoPlistFile) : undefined;
  const servicesFile = findIosServicesFile(projectRoot, [
    plugin?.iosGoogleServicesFile,
    config?.ios?.googleServicesFile,
    'GoogleService-Info.plist',
  ]);
  const services = servicesFile ? readIosServicesFile(servicesFile) : {};

  const infoPlistClientId = infoPlist
    ? readPlistString(infoPlist, 'GIDClientID')
    : undefined;
  const iosClientId =
    plugin?.iosClientId ?? infoPlistClientId ?? services.clientId;
  if (!iosClientId) {
    if (infoPlist || config?.ios || plugin) {
      checks.push({
        status: 'error',
        platform: 'iOS',
        message: 'No iOS client ID found.',
        hint: 'Add GoogleService-Info.plist, set GIDClientID in Info.plist, or pass iosClientId to the config plugin.',
      });
    }
    return;
  }
  checks.push({
    status: 'ok',
    platform: 'iOS',
    message: `iOS client ID: ${iosClientId}.`,
  });
  checkClientIdFormat(checks, 'iOS', 'The iOS client ID', iosClientId);

  const bundleId = config?.ios?.bundleIdentifier;
  const servicesBundleId = servicesFile
    ? readPlistString(readText(servicesFile) ?? '', 'BUNDLE_ID')
    : undefined;
  if (bundleId && servicesBundleId && bundleId !== servicesBundleId) {
    checks.push({
      status: 'error',
      platform: 'iOS',
      message: `GoogleService-Info.plist is for ${servicesBundleId}, but the app is ${bundleId}.`,
      hint: 'Download the file of this app from the Firebase console.',
    });
  }

  // As the config plugin resolves it. REVERSED_CLIENT_ID belongs to the
  // client ID of the same file only.
  const clientIdFromServices = !plugin?.iosClientId && !infoPlistClientId;
  const scheme =
    plugin?.iosUrlScheme ||
    (clientIdFromServices && services.reversedClientId) ||
    getUrlSchemeFromClientId(iosClientId);
  if (infoPlist) {
    if (readUrlSchemes(infoPlist).includes(scheme)) {
      checks.push({
        status: 'ok',
        platform: 'iOS',
        message: `Info.plist registers the URL scheme ${scheme}.`,
      });
    } else if (plugin) {
      checks.push({
        status: 'warning',
        platform: 'iOS',
        message: `Info.plist doesn't register the URL scheme ${scheme} yet.`,
        hint: 'Run npx expo prebuild: the config plugin adds it.',
      });
    } else {
      checks.push({
        status: 'error',
        platform: 'iOS',
        message: `Info.plist doesn't register the URL scheme ${scheme}.`,
        hint: "Add it to CFBundleURLTypes. Without it, the sign-in screen can't return to the app.",
      });
    }
  } else if (plugin) {
    checks.push({
      status: 'ok',
      platform: 'iOS',
      message: `The config plugin registers the URL scheme ${scheme} at prebuild.`,
    });
  }
};

const checkClientIdPair = (checks: Check[], checksSoFar: Check[]) => {
  const find = (prefix: string) =>
    checksSoFar
      .find((check) => check.message.startsWith(prefix))
      ?.message.slice(prefix.length)
      .replace(/\.$/, '');
  const web = find('Web client ID: ');
  const ios = find('iOS client ID: ');
  const browser = find('Browser sign-in client ID: ');
  if (
    web &&
    browser &&
    web !== browser &&
    projectNumber(web) !== projectNumber(browser)
  ) {
    checks.push({
      status: 'warning',
      platform: 'Android',
      message:
        'The web client ID and the client ID of the browser sign-in come from different Google Cloud projects.',
      hint: 'Create both in the same project. Otherwise the ID tokens of the browser sign-in have the Android client ID as their audience, and your server has to accept both client IDs.',
    });
  }
  if (!web || !ios) {
    return;
  }
  if (web === ios) {
    checks.push({
      status: 'error',
      platform: 'General',
      message: 'The web client ID and the iOS client ID are the same.',
      hint: 'webClientId must be the client ID of a "Web application" OAuth client, not of the iOS one.',
    });
  } else if (projectNumber(web) !== projectNumber(ios)) {
    checks.push({
      status: 'warning',
      platform: 'General',
      message:
        'The web client ID and the iOS client ID come from different Google Cloud projects.',
      hint: 'Create both in the same project, or the ID tokens may not verify on your server.',
    });
  }
};

/** Runs every check and returns them in report order. */
export const runDoctor = (options: DoctorOptions): Check[] => {
  const checks: Check[] = [];
  const config = readAppConfig(checks, options.projectRoot);
  const plugin = readPluginOptions(config, options.projectRoot);

  checkAndroid(checks, options, config, plugin);
  checkIos(checks, options, config, plugin);
  checkClientIdPair(checks, checks);
  return checks;
};
