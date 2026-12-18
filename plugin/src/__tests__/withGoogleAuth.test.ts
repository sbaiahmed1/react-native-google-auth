/**
 * @jest-environment node
 */
import { compileModsAsync } from 'expo/config-plugins';
import type { ExpoConfig } from 'expo/config';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import withGoogleAuth, {
  ANDROID_WEB_CLIENT_ID_RESOURCE,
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
const introspect = async (props?: any, config: ExpoConfig = baseConfig()) => {
  const withPlugin = (withGoogleAuth as any)(config, props);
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
