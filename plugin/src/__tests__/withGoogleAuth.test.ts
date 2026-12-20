/**
 * @jest-environment node
 */
import { compileModsAsync, withInfoPlist } from 'expo/config-plugins';
import type { ExpoConfig } from 'expo/config';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import withGoogleAuth, {
  APP_ATTEST_ENTITLEMENT,
  updateAppAttestEntitlement,
  ANDROID_BROWSER_CLIENT_ID_RESOURCE,
  ANDROID_BROWSER_GENERATED_MARKER_RESOURCE,
  ANDROID_BROWSER_GENERATED_META,
  ANDROID_BROWSER_REDIRECT_ACTIVITY,
  ANDROID_GENERATED_MARKER_RESOURCE,
  ANDROID_WEB_CLIENT_ID_RESOURCE,
  updateAndroidBrowserClientId,
  updateBrowserRedirectActivity,
  IOS_GENERATED_MARKER_KEY,
  copyGoogleServicesJson,
  addModularHeadersToPodfile,
  PODFILE_MODULAR_HEADERS_MARKER,
  updateAndroidWebClientId,
  updateServerClientId,
  getUrlSchemeFromClientId,
  readWebClientIdFromServicesJson,
  resolveGoogleAuthConfig,
} from '../withGoogleAuth';

const IOS_CLIENT_ID = '111-ios.apps.googleusercontent.com';
const WEB_CLIENT_ID = '111-web.apps.googleusercontent.com';
const ANDROID_CLIENT_ID = '111-android.apps.googleusercontent.com';

const servicesPlist = (
  clientId = IOS_CLIENT_ID
) => `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
  <key>CLIENT_ID</key>
  <string>${clientId}</string>
  <key>REVERSED_CLIENT_ID</key>
  <string>${clientId.split('.').reverse().join('.')}</string>
</dict></plist>`;

const servicesJson = (
  oauthClients: object[],
  packageName = 'com.example.app'
) =>
  JSON.stringify({
    client: [
      {
        client_info: { android_client_info: { package_name: packageName } },
        oauth_client: oauthClients,
      },
    ],
  });

const defaultOauthClients = [
  { client_id: ANDROID_CLIENT_ID, client_type: 1 },
  { client_id: WEB_CLIENT_ID, client_type: 3 },
];

let projectRoot: string;

const writeFile = (relativePath: string, contents: string) => {
  const filePath = path.join(projectRoot, relativePath);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, contents);
  return filePath;
};

const baseConfig = (extra: Partial<ExpoConfig> = {}): ExpoConfig => ({
  name: 'example',
  slug: 'example',
  ios: { bundleIdentifier: 'com.example.app' },
  android: { package: 'com.example.app' },
  ...extra,
});

/** Apply the plugin and evaluate its mods without touching native projects. */
const introspect = async (
  props?: any,
  config: ExpoConfig = baseConfig(),
  after: (config: ExpoConfig) => ExpoConfig = (c) => c
) => {
  const withPlugin = after((withGoogleAuth as any)(config, props));
  const result: any = await compileModsAsync(withPlugin, {
    projectRoot,
    platforms: ['ios', 'android'],
    introspect: true,
    assertMissingModProviders: false,
  });
  const infoPlist = result._internal.modResults.ios.infoPlist;
  const strings: any[] =
    result._internal.modResults.android.strings?.resources?.string ?? [];
  return {
    infoPlist,
    urlSchemes: (infoPlist.CFBundleURLTypes ?? []).flatMap(
      (type: any) => type.CFBundleURLSchemes ?? []
    ) as string[],
    androidWebClientId: strings.find(
      (item) => item.$?.name === ANDROID_WEB_CLIENT_ID_RESOURCE
    )?._ as string | undefined,
    androidBrowserClientId: strings.find(
      (item) => item.$?.name === ANDROID_BROWSER_CLIENT_ID_RESOURCE
    )?._ as string | undefined,
    androidActivities: (result._internal.modResults.android.manifest?.manifest
      ?.application?.[0]?.activity ?? []) as any[],
  };
};

beforeEach(() => {
  projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'google-auth-plugin-'));
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  fs.rmSync(projectRoot, { recursive: true, force: true });
  jest.restoreAllMocks();
});

describe('getUrlSchemeFromClientId', () => {
  it('reverses the client ID', () => {
    expect(getUrlSchemeFromClientId(IOS_CLIENT_ID)).toBe(
      'com.googleusercontent.apps.111-ios'
    );
  });
});

describe('readWebClientIdFromServicesJson', () => {
  it('returns the web client (client_type 3), not the Android client', () => {
    const file = writeFile(
      'google-services.json',
      servicesJson(defaultOauthClients)
    );
    expect(readWebClientIdFromServicesJson(file)).toBe(WEB_CLIENT_ID);
  });

  it('falls back to other_platform_oauth_client', () => {
    const file = writeFile(
      'google-services.json',
      JSON.stringify({
        client: [
          {
            oauth_client: [{ client_id: ANDROID_CLIENT_ID, client_type: 1 }],
            services: {
              appinvite_service: {
                other_platform_oauth_client: [
                  { client_id: WEB_CLIENT_ID, client_type: 3 },
                ],
              },
            },
          },
        ],
      })
    );
    expect(readWebClientIdFromServicesJson(file)).toBe(WEB_CLIENT_ID);
  });

  it('prefers the client entry that matches the package name', () => {
    const file = writeFile(
      'google-services.json',
      JSON.stringify({
        client: [
          {
            client_info: { android_client_info: { package_name: 'com.other' } },
            oauth_client: [
              {
                client_id: '222-web.apps.googleusercontent.com',
                client_type: 3,
              },
            ],
          },
          {
            client_info: {
              android_client_info: { package_name: 'com.example.app' },
            },
            oauth_client: [{ client_id: WEB_CLIENT_ID, client_type: 3 }],
          },
        ],
      })
    );
    expect(readWebClientIdFromServicesJson(file, 'com.example.app')).toBe(
      WEB_CLIENT_ID
    );
  });

  it('returns undefined when there is no web client or the file is invalid', () => {
    const noWeb = writeFile(
      'no-web.json',
      servicesJson([{ client_id: ANDROID_CLIENT_ID, client_type: 1 }])
    );
    const invalid = writeFile('invalid.json', '{ not json');
    expect(readWebClientIdFromServicesJson(noWeb)).toBeUndefined();
    expect(readWebClientIdFromServicesJson(invalid)).toBeUndefined();
    expect(
      readWebClientIdFromServicesJson(path.join(projectRoot, 'missing.json'))
    ).toBeUndefined();
  });
});

describe('resolveGoogleAuthConfig', () => {
  it('looks up service files: plugin option, then Expo config, then project root', () => {
    writeFile(
      'GoogleService-Info.plist',
      servicesPlist('1-root.apps.googleusercontent.com')
    );
    writeFile(
      'cfg/Info.plist',
      servicesPlist('2-config.apps.googleusercontent.com')
    );
    writeFile(
      'opt/Info.plist',
      servicesPlist('3-option.apps.googleusercontent.com')
    );
    const config = baseConfig({
      ios: {
        bundleIdentifier: 'com.example.app',
        googleServicesFile: './cfg/Info.plist',
      },
    });

    expect(
      resolveGoogleAuthConfig(baseConfig(), {}, projectRoot).iosClientId
    ).toBe('1-root.apps.googleusercontent.com');
    expect(resolveGoogleAuthConfig(config, {}, projectRoot).iosClientId).toBe(
      '2-config.apps.googleusercontent.com'
    );
    expect(
      resolveGoogleAuthConfig(
        config,
        { iosGoogleServicesFile: './opt/Info.plist' },
        projectRoot
      ).iosClientId
    ).toBe('3-option.apps.googleusercontent.com');
  });

  it('prefers explicit client IDs over the service files', () => {
    writeFile('GoogleService-Info.plist', servicesPlist());
    writeFile('google-services.json', servicesJson(defaultOauthClients));
    const resolved = resolveGoogleAuthConfig(
      baseConfig(),
      {
        iosClientId: '9-ios.apps.googleusercontent.com',
        webClientId: '9-web.apps.googleusercontent.com',
      },
      projectRoot
    );
    expect(resolved.iosClientId).toBe('9-ios.apps.googleusercontent.com');
    expect(resolved.webClientId).toBe('9-web.apps.googleusercontent.com');
    expect(resolved.iosUrlScheme).toBe('com.googleusercontent.apps.9-ios');
  });
});

describe('updateServerClientId', () => {
  it('writes the explicit web client ID and records it', () => {
    const result = updateServerClientId({}, WEB_CLIENT_ID, false);
    expect(result).toEqual({
      GIDServerClientID: WEB_CLIENT_ID,
      [IOS_GENERATED_MARKER_KEY]: WEB_CLIENT_ID,
    });
  });

  it('removes a generated value when the option is dropped', () => {
    const generated = updateServerClientId({}, WEB_CLIENT_ID, false);
    expect(updateServerClientId(generated, undefined, false)).toEqual({});
  });

  it('keeps a value it did not write', () => {
    const manual = { GIDServerClientID: WEB_CLIENT_ID };
    expect(updateServerClientId(manual, undefined, false)).toEqual(manual);
  });

  it('keeps a generated value that was changed or is defined by the app', () => {
    const edited = {
      GIDServerClientID: '222-web.apps.googleusercontent.com',
      [IOS_GENERATED_MARKER_KEY]: WEB_CLIENT_ID,
    };
    expect(updateServerClientId(edited, undefined, false)).toEqual({
      GIDServerClientID: '222-web.apps.googleusercontent.com',
    });

    const generated = updateServerClientId({}, WEB_CLIENT_ID, false);
    expect(updateServerClientId(generated, undefined, true)).toEqual({
      GIDServerClientID: WEB_CLIENT_ID,
    });
  });
});

describe('updateAndroidWebClientId', () => {
  const stringItem = (name: string, value: string) => ({
    $: { name },
    _: value,
  });
  const names = (strings: any): Record<string, string> =>
    Object.fromEntries(
      (strings.resources.string ?? []).map((item: any) => [item.$.name, item._])
    );

  it('writes the web client ID and records it', () => {
    const { strings, missing } = updateAndroidWebClientId(
      { resources: {} },
      WEB_CLIENT_ID
    );
    expect(missing).toBe(false);
    expect(names(strings)).toEqual({
      [ANDROID_WEB_CLIENT_ID_RESOURCE]: WEB_CLIENT_ID,
      [ANDROID_GENERATED_MARKER_RESOURCE]: WEB_CLIENT_ID,
    });
  });

  it('removes a generated value when no client ID resolves any more', () => {
    const written = updateAndroidWebClientId({ resources: {} }, WEB_CLIENT_ID);
    const { strings, missing } = updateAndroidWebClientId(
      written.strings,
      undefined
    );
    expect(missing).toBe(true);
    expect(names(strings)).toEqual({});
  });

  it('keeps a value added by hand', () => {
    const manual = {
      resources: {
        string: [stringItem(ANDROID_WEB_CLIENT_ID_RESOURCE, WEB_CLIENT_ID)],
      },
    };
    const { strings, missing } = updateAndroidWebClientId(manual, undefined);
    expect(missing).toBe(false);
    expect(names(strings)).toEqual({
      [ANDROID_WEB_CLIENT_ID_RESOURCE]: WEB_CLIENT_ID,
    });
  });

  it('keeps a generated value that was edited by hand', () => {
    const edited = {
      resources: {
        string: [
          stringItem(
            ANDROID_WEB_CLIENT_ID_RESOURCE,
            '222-web.apps.googleusercontent.com'
          ),
          stringItem(ANDROID_GENERATED_MARKER_RESOURCE, WEB_CLIENT_ID),
        ],
      },
    };
    const { strings, missing } = updateAndroidWebClientId(edited, undefined);
    expect(missing).toBe(false);
    expect(names(strings)).toEqual({
      [ANDROID_WEB_CLIENT_ID_RESOURCE]: '222-web.apps.googleusercontent.com',
    });
  });
});

describe('browser sign-in on Android', () => {
  const redirectActivities = (application: any) =>
    (application.activity ?? []).filter(
      (activity: any) =>
        activity.$['android:name'] === ANDROID_BROWSER_REDIRECT_ACTIVITY
    );
  const schemes = (activity: any): string[] =>
    (activity['intent-filter'] ?? []).flatMap((filter: any) =>
      (filter.data ?? []).map((data: any) => data.$['android:scheme'])
    );
  const mainActivity = () => ({
    $: { 'android:name': '.MainActivity' as const },
  });

  it('writes the client ID and records it', () => {
    const strings: any = updateAndroidBrowserClientId(
      { resources: {} },
      ANDROID_CLIENT_ID
    );
    expect(strings.resources.string.map((item: any) => item.$.name)).toEqual([
      ANDROID_BROWSER_CLIENT_ID_RESOURCE,
      ANDROID_BROWSER_GENERATED_MARKER_RESOURCE,
    ]);
  });

  it('removes the client ID it wrote when the option is dropped', () => {
    const written = updateAndroidBrowserClientId(
      { resources: {} },
      ANDROID_CLIENT_ID
    );
    const strings: any = updateAndroidBrowserClientId(written, undefined);
    expect(strings.resources.string).toEqual([]);
  });

  it('registers the reversed client ID as the redirect scheme', () => {
    const application: any = updateBrowserRedirectActivity(
      { $: { 'android:name': '.MainApplication' }, activity: [mainActivity()] },
      ANDROID_CLIENT_ID
    );

    expect(application.activity).toHaveLength(2);
    const [redirect] = redirectActivities(application);
    expect(redirect.$['android:exported']).toBe('true');
    expect(schemes(redirect)).toEqual([
      'com.googleusercontent.apps.111-android',
    ]);
    const [filter] = redirect['intent-filter'];
    expect(filter.action[0].$['android:name']).toBe(
      'android.intent.action.VIEW'
    );
    expect(
      filter.category.map((category: any) => category.$['android:name'])
    ).toEqual([
      'android.intent.category.DEFAULT',
      'android.intent.category.BROWSABLE',
    ]);
  });

  it('replaces its own entry and does not add a second one', () => {
    const application: any = { $: {}, activity: [mainActivity()] };
    updateBrowserRedirectActivity(application, ANDROID_CLIENT_ID);
    updateBrowserRedirectActivity(
      application,
      '222-android.apps.googleusercontent.com'
    );

    const redirects = redirectActivities(application);
    expect(redirects).toHaveLength(1);
    expect(schemes(redirects[0])).toEqual([
      'com.googleusercontent.apps.222-android',
    ]);
  });

  it('removes its own entry when the option is dropped', () => {
    const application: any = { $: {}, activity: [mainActivity()] };
    updateBrowserRedirectActivity(application, ANDROID_CLIENT_ID);
    updateBrowserRedirectActivity(application, undefined);

    expect(application.activity).toEqual([mainActivity()]);
  });

  it('leaves an entry that was written by hand alone', () => {
    const manual = {
      '$': { 'android:name': ANDROID_BROWSER_REDIRECT_ACTIVITY },
      'intent-filter': [{ data: [{ $: { 'android:scheme': 'my.scheme' } }] }],
    };
    const application: any = { $: {}, activity: [manual] };

    updateBrowserRedirectActivity(application, ANDROID_CLIENT_ID);
    expect(application.activity).toEqual([manual]);
    updateBrowserRedirectActivity(application, undefined);
    expect(application.activity).toEqual([manual]);
  });

  it('is applied by the plugin from the androidBrowserClientId option', async () => {
    const result = await introspect({
      iosClientId: IOS_CLIENT_ID,
      webClientId: WEB_CLIENT_ID,
      androidBrowserClientId: ANDROID_CLIENT_ID,
    });

    expect(result.androidBrowserClientId).toBe(ANDROID_CLIENT_ID);
    const redirects = result.androidActivities.filter(
      (activity) =>
        activity.$['android:name'] === ANDROID_BROWSER_REDIRECT_ACTIVITY
    );
    expect(redirects).toHaveLength(1);
    expect(schemes(redirects[0])).toEqual([
      'com.googleusercontent.apps.111-android',
    ]);
    expect(redirects[0]['meta-data'][0].$['android:name']).toBe(
      ANDROID_BROWSER_GENERATED_META
    );
  });

  it('writes nothing without the option', async () => {
    const result = await introspect({
      iosClientId: IOS_CLIENT_ID,
      webClientId: WEB_CLIENT_ID,
    });

    expect(result.androidBrowserClientId).toBeUndefined();
    expect(
      result.androidActivities.some(
        (activity) =>
          activity.$['android:name'] === ANDROID_BROWSER_REDIRECT_ACTIVITY
      )
    ).toBe(false);
  });

  it('rejects a value that is not a client ID', () => {
    expect(() =>
      (withGoogleAuth as any)(baseConfig(), {
        androidBrowserClientId: 'not-a-client-id',
      })
    ).toThrow(/androidBrowserClientId/);
  });
});

describe('copyGoogleServicesJson', () => {
  it('copies the file into <android>/app, creating the directory', () => {
    const source = writeFile('config/google-services.json', '{"client":[]}');
    const androidRoot = path.join(projectRoot, 'android');

    const destination = copyGoogleServicesJson(source, androidRoot);

    expect(destination).toBe(
      path.join(androidRoot, 'app', 'google-services.json')
    );
    expect(fs.readFileSync(destination!, 'utf8')).toBe('{"client":[]}');
  });

  it('does nothing without a source file or when it is already in place', () => {
    const androidRoot = path.join(projectRoot, 'android');
    expect(copyGoogleServicesJson(undefined, androidRoot)).toBeUndefined();
    expect(fs.existsSync(path.join(androidRoot, 'app'))).toBe(false);

    const inPlace = writeFile('android/app/google-services.json', '{}');
    expect(copyGoogleServicesJson(inPlace, androidRoot)).toBe(inPlace);
    expect(fs.readFileSync(inPlace, 'utf8')).toBe('{}');
  });
});

describe('addModularHeadersToPodfile', () => {
  const podfile = [
    "platform :ios, '15.1'",
    '',
    "target 'MyApp' do",
    '  use_expo_modules!',
    '',
    "  target 'MyAppTests' do",
    '    inherit! :complete',
    '  end',
    'end',
    '',
  ].join('\n');

  it('declares the pods with modular headers inside the app target', () => {
    const updated = addModularHeadersToPodfile(podfile)!;

    expect(updated.split('\n').slice(2, 7)).toEqual([
      "target 'MyApp' do",
      `  ${PODFILE_MODULAR_HEADERS_MARKER}`,
      "  pod 'GoogleUtilities', :modular_headers => true",
      "  pod 'RecaptchaInterop', :modular_headers => true",
      '  use_expo_modules!',
    ]);
  });

  it('uses the app target when an extension target comes first', () => {
    const withExtension = [
      "target 'ShareExtension' do",
      "  pod 'SomePod'",
      'end',
      '',
      "target 'MyApp' do",
      '  config = use_native_modules!',
      '  use_react_native!(:path => config[:reactNativePath])',
      'end',
      '',
    ].join('\n');

    const lines = addModularHeadersToPodfile(withExtension)!.split('\n');

    expect(lines.slice(0, 3)).toEqual([
      "target 'ShareExtension' do",
      "  pod 'SomePod'",
      'end',
    ]);
    expect(lines.slice(4, 8)).toEqual([
      "target 'MyApp' do",
      `  ${PODFILE_MODULAR_HEADERS_MARKER}`,
      "  pod 'GoogleUtilities', :modular_headers => true",
      "  pod 'RecaptchaInterop', :modular_headers => true",
    ]);
  });

  it('falls back to the first target when none links React Native', () => {
    const plain = ["target 'MyApp' do", "  pod 'SomePod'", 'end', ''].join(
      '\n'
    );

    expect(addModularHeadersToPodfile(plain)!.split('\n')[1]).toBe(
      `  ${PODFILE_MODULAR_HEADERS_MARKER}`
    );
  });

  it('accepts a comment after the target declaration', () => {
    const commented = [
      "target 'MyApp' do # main app",
      '  use_expo_modules!',
      'end',
      '',
    ].join('\n');

    expect(
      addModularHeadersToPodfile(commented)!.split('\n').slice(0, 3)
    ).toEqual([
      "target 'MyApp' do # main app",
      `  ${PODFILE_MODULAR_HEADERS_MARKER}`,
      "  pod 'GoogleUtilities', :modular_headers => true",
    ]);
  });

  it('changes nothing on a second run', () => {
    const once = addModularHeadersToPodfile(podfile)!;

    expect(addModularHeadersToPodfile(once)).toBe(once);
  });

  it('returns undefined when the Podfile has no target', () => {
    expect(
      addModularHeadersToPodfile("platform :ios, '15.1'\n")
    ).toBeUndefined();
  });
});

describe('withGoogleAuth', () => {
  it('configures both platforms from root service files without options', async () => {
    writeFile('GoogleService-Info.plist', servicesPlist());
    writeFile('google-services.json', servicesJson(defaultOauthClients));

    const result = await introspect();

    expect(result.infoPlist.GIDClientID).toBe(IOS_CLIENT_ID);
    // Auto-detection must not change the audience of the iOS ID token.
    expect(result.infoPlist.GIDServerClientID).toBeUndefined();
    expect(result.urlSchemes).toContain('com.googleusercontent.apps.111-ios');
    expect(result.androidWebClientId).toBe(WEB_CLIENT_ID);
  });

  it('configures both platforms from explicit options', async () => {
    const result = await introspect({
      iosClientId: IOS_CLIENT_ID,
      webClientId: WEB_CLIENT_ID,
    });

    expect(result.infoPlist.GIDClientID).toBe(IOS_CLIENT_ID);
    expect(result.infoPlist.GIDServerClientID).toBe(WEB_CLIENT_ID);
    expect(result.urlSchemes).toContain('com.googleusercontent.apps.111-ios');
    expect(result.androidWebClientId).toBe(WEB_CLIENT_ID);
  });

  it('uses a custom iosUrlScheme and does not duplicate schemes', async () => {
    const config = baseConfig({ scheme: 'com.custom.scheme' });
    const result = await introspect(
      { iosClientId: IOS_CLIENT_ID, iosUrlScheme: 'com.custom.scheme' },
      config
    );

    expect(
      result.urlSchemes.filter((scheme) => scheme === 'com.custom.scheme')
    ).toHaveLength(1);
    expect(result.urlSchemes).not.toContain(
      'com.googleusercontent.apps.111-ios'
    );
  });

  it('keeps a GIDServerClientID set through ios.infoPlist', async () => {
    const config = baseConfig({
      ios: {
        bundleIdentifier: 'com.example.app',
        infoPlist: { GIDServerClientID: WEB_CLIENT_ID },
      },
    });
    const result = await introspect({ iosClientId: IOS_CLIENT_ID }, config);

    expect(result.infoPlist.GIDServerClientID).toBe(WEB_CLIENT_ID);
  });

  it('removes a generated GIDServerClientID found in an existing native project', async () => {
    // Mods added later run first, so this one stands in for Expo reading the
    // existing Info.plist on an incremental prebuild, before the plugin's mod.
    const existingNativeValues = (config: ExpoConfig) =>
      withInfoPlist(config, (iosConfig) => {
        iosConfig.modResults.GIDServerClientID = WEB_CLIENT_ID;
        iosConfig.modResults[IOS_GENERATED_MARKER_KEY] = WEB_CLIENT_ID;
        return iosConfig;
      });

    const result = await introspect(
      { iosClientId: IOS_CLIENT_ID },
      baseConfig(),
      existingNativeValues
    );

    expect(result.infoPlist.GIDClientID).toBe(IOS_CLIENT_ID);
    expect(result.infoPlist.GIDServerClientID).toBeUndefined();
    expect(result.infoPlist[IOS_GENERATED_MARKER_KEY]).toBeUndefined();
  });

  it('leaves the project untouched when nothing can be resolved', async () => {
    const result = await introspect();

    expect(result.infoPlist.GIDClientID).toBeUndefined();
    expect(result.infoPlist.GIDServerClientID).toBeUndefined();
    expect(result.androidWebClientId).toBeUndefined();
  });

  it('rejects client IDs with the wrong format', () => {
    expect(() =>
      (withGoogleAuth as any)(baseConfig(), { iosClientId: 'not-a-client-id' })
    ).toThrow(/iosClientId/);
    expect(() =>
      (withGoogleAuth as any)(baseConfig(), { webClientId: 'not-a-client-id' })
    ).toThrow(/webClientId/);
  });
});

describe('app.plugin.js', () => {
  it('points at the compiled plugin and is exported from the package', () => {
    const root = path.join(__dirname, '..', '..', '..');
    const pkg = JSON.parse(
      fs.readFileSync(path.join(root, 'package.json'), 'utf8')
    );
    const entry = fs.readFileSync(path.join(root, 'app.plugin.js'), 'utf8');

    expect(entry).toContain("require('./plugin/build/withGoogleAuth')");
    expect(pkg.exports['./app.plugin.js']).toBe('./app.plugin.js');
    expect(pkg.files).toEqual(
      expect.arrayContaining(['app.plugin.js', 'plugin/build'])
    );
  });
});

describe('iosAppCheck', () => {
  it('sets the App Attest environment to production', () => {
    expect(updateAppAttestEntitlement({ other: true }, true)).toEqual({
      other: true,
      [APP_ATTEST_ENTITLEMENT]: 'production',
    });
  });

  it('leaves the entitlements alone without the option', () => {
    const entitlements = { [APP_ATTEST_ENTITLEMENT]: 'development' };
    expect(updateAppAttestEntitlement(entitlements, undefined)).toBe(
      entitlements
    );
  });

  it('adds the entitlement during prebuild', async () => {
    const withPlugin = (withGoogleAuth as any)(baseConfig(), {
      iosClientId: IOS_CLIENT_ID,
      iosAppCheck: true,
    });
    const result: any = await compileModsAsync(withPlugin, {
      projectRoot,
      platforms: ['ios'],
      introspect: true,
      assertMissingModProviders: false,
    });

    expect(result._internal.modResults.ios.entitlements).toMatchObject({
      [APP_ATTEST_ENTITLEMENT]: 'production',
    });
  });
});
