/**
 * @jest-environment node
 */
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import { formatSha1, parseSha1, runDoctor, type Check } from '../doctor';
import { main } from '../doctor-cli';

const WEB = '111-web.apps.googleusercontent.com';
const IOS = '111-ios.apps.googleusercontent.com';
const DEBUG_SHA1 = '5e8f16062ea3cd2c4a0d547876baa6f38cabf625';
const RELEASE_SHA1 = 'aa'.repeat(20);

const keytoolOutput = (sha1: string) =>
  `Alias name: androiddebugkey\nCertificate fingerprints:\n\t SHA1: ${formatSha1(sha1)}\n\t SHA256: ${'AB:'.repeat(31)}AB\n`;

let root: string;
let home: string;

const write = (file: string, contents: string | object) => {
  const target = path.join(root, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(
    target,
    typeof contents === 'string' ? contents : JSON.stringify(contents)
  );
};

const servicesJson = (hashes: string[], packageName = 'com.example.app') => ({
  client: [
    {
      client_info: { android_client_info: { package_name: packageName } },
      oauth_client: [
        ...hashes.map((hash) => ({
          client_id: '111-android.apps.googleusercontent.com',
          client_type: 1,
          android_info: { package_name: packageName, certificate_hash: hash },
        })),
        { client_id: WEB, client_type: 3 },
      ],
    },
  ],
});

const infoPlist = (schemes: string[]) => `<?xml version="1.0"?>
<plist version="1.0"><dict>
  <key>CFBundleURLTypes</key>
  <array><dict><key>CFBundleURLSchemes</key><array>${schemes
    .map((scheme) => `<string>${scheme}</string>`)
    .join('')}</array></dict></array>
</dict></plist>`;

const run = (extra: Partial<Parameters<typeof runDoctor>[0]> = {}) =>
  runDoctor({
    projectRoot: root,
    homeDir: home,
    runApksigner: () => `Signer #1 certificate SHA-1 digest: ${RELEASE_SHA1}\n`,
    runKeytool: (args) =>
      keytoolOutput(
        args.includes('-jarfile') ||
          args.some((arg) => arg.endsWith('release.keystore'))
          ? RELEASE_SHA1
          : DEBUG_SHA1
      ),
    ...extra,
  });

const find = (checks: Check[], text: string) =>
  checks.find((check) => check.message.includes(text));

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'doctor-'));
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'doctor-home-'));
  write('android/app/debug.keystore', 'keystore');
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
  fs.rmSync(home, { recursive: true, force: true });
});

describe('parseSha1', () => {
  it('reads the SHA-1 of apksigner', () => {
    expect(
      parseSha1(
        `Signer #1 certificate SHA-1 digest: ${DEBUG_SHA1.toUpperCase()}`
      )
    ).toEqual([DEBUG_SHA1]);
  });

  it('reads the SHA-1 lines of keytool, in both spellings', () => {
    expect(parseSha1(keytoolOutput(DEBUG_SHA1))).toEqual([DEBUG_SHA1]);
    expect(parseSha1(`SHA-1: ${formatSha1(RELEASE_SHA1)}`)).toEqual([
      RELEASE_SHA1,
    ]);
  });
});

describe('runDoctor on Android', () => {
  beforeEach(() => {
    write('android/app/build.gradle', 'applicationId "com.example.app"');
  });

  it('passes when the debug SHA-1 is in google-services.json', () => {
    write('android/app/google-services.json', servicesJson([DEBUG_SHA1]));

    const checks = run();

    expect(find(checks, 'Package name')?.message).toContain('com.example.app');
    expect(find(checks, 'Web client ID')?.message).toContain(WEB);
    expect(find(checks, 'is registered')).toMatchObject({ status: 'ok' });
    expect(checks.some((check) => check.status === 'error')).toBe(false);
  });

  it('reports a SHA-1 missing from google-services.json', () => {
    write('android/app/google-services.json', servicesJson([RELEASE_SHA1]));

    expect(find(run(), "isn't in google-services.json")).toMatchObject({
      status: 'warning',
      message: expect.stringContaining(formatSha1(DEBUG_SHA1)),
    });
  });

  it('reports google-services.json without the package', () => {
    write(
      'android/app/google-services.json',
      servicesJson([DEBUG_SHA1], 'com.other.app')
    );

    expect(find(run(), 'has no app with the package name')).toMatchObject({
      status: 'error',
    });
  });

  it('checks the keystore and the APK passed to it', () => {
    write('android/app/google-services.json', servicesJson([DEBUG_SHA1]));

    const checks = run({ keystore: 'release.keystore', apk: 'app.apk' });

    expect(find(checks, 'SHA-1 of release.keystore')).toMatchObject({
      status: 'warning',
    });
    expect(find(checks, 'SHA-1 of app.apk')).toMatchObject({
      status: 'warning',
      message: expect.stringContaining(formatSha1(RELEASE_SHA1)),
    });
  });

  it('reads an APK with keytool when apksigner is missing', () => {
    write('android/app/google-services.json', servicesJson([RELEASE_SHA1]));

    const checks = run({
      apk: 'app.apk',
      runApksigner: () => {
        throw new Error('spawn apksigner ENOENT');
      },
    });

    expect(find(checks, 'SHA-1 of app.apk')).toMatchObject({ status: 'ok' });
  });

  it('reads an AAB with keytool only', () => {
    const runApksigner = jest.fn(() => '');
    write('android/app/google-services.json', servicesJson([RELEASE_SHA1]));

    const checks = run({ apk: 'app.aab', runApksigner });

    expect(find(checks, 'SHA-1 of app.aab')).toMatchObject({ status: 'ok' });
    expect(runApksigner).not.toHaveBeenCalled();
  });

  it('reports an APK no tool can read as an error', () => {
    const checks = run({
      apk: 'app.apk',
      runApksigner: () => '',
      runKeytool: (args) => {
        if (args.includes('-jarfile')) {
          throw new Error('Not a signed jar file');
        }
        return keytoolOutput(DEBUG_SHA1);
      },
    });

    expect(find(checks, "Couldn't read the signing certificate")).toMatchObject(
      { status: 'error' }
    );
  });

  it('reports a keystore it was asked for and could not read as an error', () => {
    const checks = run({
      keystore: 'release.keystore',
      runKeytool: (args) => {
        if (args.some((arg) => arg.endsWith('release.keystore'))) {
          throw new Error(
            'Keystore was tampered with, or password was incorrect'
          );
        }
        return keytoolOutput(DEBUG_SHA1);
      },
    });

    expect(find(checks, "Couldn't read the SHA-1")).toMatchObject({
      status: 'error',
    });
  });

  it('reports a keystore that printed no SHA-1 as an error', () => {
    const checks = run({
      keystore: 'release.keystore',
      runKeytool: (args) =>
        args.some((arg) => arg.endsWith('release.keystore'))
          ? 'Keystore type: PKCS12\n'
          : keytoolOutput(DEBUG_SHA1),
    });

    expect(find(checks, 'printed no SHA-1')).toMatchObject({
      status: 'error',
    });
  });

  it('gives keytool the password through the environment', () => {
    const runKeytool = jest.fn((_args: string[], _env?: object) =>
      keytoolOutput(RELEASE_SHA1)
    );
    run({
      keystore: 'release.keystore',
      keystorePassword: 's3cret',
      runKeytool,
    });

    const [args, env] = runKeytool.mock.calls.find(([callArgs]) =>
      callArgs.some((arg) => arg.endsWith('release.keystore'))
    )!;
    expect(args).not.toContain('s3cret');
    expect(args).toContain('-storepass:env');
    expect(Object.values(env!)).toEqual(['s3cret']);
  });

  it('checks the package even when no signing key can be read', () => {
    write('google-services.json', servicesJson([], 'com.other.app'));
    const checks = run({
      packageName: 'com.example.app',
      runKeytool: () => {
        throw new Error('no keytool');
      },
    });

    expect(find(checks, 'has no app with the package name')).toMatchObject({
      status: 'error',
    });
  });

  it('skips a blank web client ID resource, as the library does', () => {
    write('google-services.json', servicesJson([]));
    write(
      'android/app/src/main/res/values/strings.xml',
      '<resources><string name="google_auth_web_client_id">   </string></resources>'
    );

    expect(
      find(run({ packageName: 'com.example.app' }), 'Web client ID')?.message
    ).toContain(WEB);
  });

  it('resolves a web client ID that points to another string', () => {
    write(
      'android/app/src/main/res/values/strings.xml',
      '<resources><string name="google_auth_web_client_id">@string/server_client_id</string></resources>'
    );
    write(
      'android/app/src/main/res/values/ids.xml',
      `<resources><string name="server_client_id">${WEB}</string></resources>`
    );

    const checks = run({ packageName: 'com.example.app' });
    expect(find(checks, 'Web client ID')?.message).toContain(WEB);
    expect(find(checks, "doesn't end with")).toBeUndefined();
  });

  it('warns about a web client ID it cannot resolve', () => {
    write(
      'android/app/src/main/res/values/strings.xml',
      '<resources><string name="google_auth_web_client_id">@string/missing</string></resources>'
    );

    const checks = run({ packageName: 'com.example.app' });
    expect(find(checks, 'points to @string/missing')).toMatchObject({
      status: 'warning',
    });
    expect(checks.some((check) => check.status === 'error')).toBe(false);
  });

  it('prefers the web client ID of strings.xml, as the library does', () => {
    write('google-services.json', servicesJson([]));
    write(
      'android/app/src/main/res/values/strings.xml',
      '<resources><string name="google_auth_web_client_id">222-override.apps.googleusercontent.com</string></resources>'
    );

    expect(
      find(run({ packageName: 'com.example.app' }), 'Web client ID')?.message
    ).toContain('222-override');
  });

  it('prints the SHA-1 to register when no file lists the clients', () => {
    expect(find(run(), 'SHA-1 of android')).toMatchObject({
      status: 'info',
      hint: expect.stringContaining('com.example.app'),
    });
    expect(find(run(), 'No web client ID')).toMatchObject({
      status: 'warning',
    });
  });

  it('falls back to the debug keystore in the home folder', () => {
    fs.rmSync(path.join(root, 'android/app/debug.keystore'));
    fs.mkdirSync(path.join(home, '.android'));
    fs.writeFileSync(path.join(home, '.android/debug.keystore'), 'keystore');

    expect(
      find(run(), path.join('~', '.android', 'debug.keystore'))
    ).toBeDefined();
  });

  it('warns when keytool is missing', () => {
    const checks = run({
      runKeytool: () => {
        throw Object.assign(new Error('spawn keytool ENOENT'), {
          code: 'ENOENT',
        });
      },
    });

    expect(find(checks, "Couldn't read the SHA-1")).toMatchObject({
      status: 'warning',
      hint: expect.stringContaining('JDK'),
    });
  });
});

describe('runDoctor with Expo', () => {
  it('warns when Expo fails to read the app config', () => {
    write(
      'node_modules/expo/config.js',
      "exports.getConfig = () => { throw new Error('app.config.js: boom'); };"
    );

    expect(find(run(), "Expo couldn't read the app config")).toMatchObject({
      status: 'warning',
      message: expect.stringContaining('boom'),
    });
  });
});

describe('runDoctor on iOS', () => {
  it('checks the client ID and the URL scheme of a bare app', () => {
    write(
      'ios/App/Info.plist',
      infoPlist([`com.googleusercontent.apps.111-ios`])
    );
    write(
      'ios/App/GoogleService-Info.plist',
      `<plist><dict><key>CLIENT_ID</key><string>${IOS}</string><key>REVERSED_CLIENT_ID</key><string>com.googleusercontent.apps.111-ios</string></dict></plist>`
    );

    const checks = run();

    expect(find(checks, 'iOS client ID')?.message).toContain(IOS);
    expect(find(checks, 'registers the URL scheme')).toMatchObject({
      status: 'ok',
    });
  });

  it('reports a missing URL scheme', () => {
    write(
      'ios/App/Info.plist',
      infoPlist([]).replace(
        '</dict></plist>',
        `<key>GIDClientID</key><string>${IOS}</string></dict></plist>`
      )
    );

    expect(find(run(), "doesn't register the URL scheme")).toMatchObject({
      status: 'error',
    });
  });

  it('reports a missing client ID in an iOS project', () => {
    write('ios/App/Info.plist', infoPlist([]));

    expect(find(run(), 'No iOS client ID')).toMatchObject({ status: 'error' });
  });
});

describe('runDoctor with the Expo config plugin', () => {
  const appJson = (options: object, extra: object = {}) =>
    write('app.json', {
      expo: {
        android: { package: 'com.example.app' },
        ios: { bundleIdentifier: 'com.example.app' },
        plugins: [['react-native-google-auth', options]],
        ...extra,
      },
    });

  it('reads the client IDs from the plugin options', () => {
    appJson({ webClientId: WEB, iosClientId: IOS });

    const checks = run();

    expect(find(checks, 'Web client ID')?.message).toContain(WEB);
    expect(find(checks, 'iOS client ID')?.message).toContain(IOS);
    expect(find(checks, 'at prebuild')).toMatchObject({ status: 'ok' });
    expect(checks.some((check) => check.status === 'error')).toBe(false);
  });

  it('reports the iOS client ID passed as the web one', () => {
    appJson({ webClientId: IOS, iosClientId: IOS });

    expect(find(run(), 'are the same')).toMatchObject({ status: 'error' });
  });

  it('warns about client IDs from different projects', () => {
    appJson({
      webClientId: '222-web.apps.googleusercontent.com',
      iosClientId: IOS,
    });

    expect(find(run(), 'different Google Cloud projects')).toMatchObject({
      status: 'warning',
    });
  });

  it('warns about a browser sign-in client from another project', () => {
    appJson({
      webClientId: WEB,
      androidBrowserClientId: '222-android.apps.googleusercontent.com',
    });

    const checks = run();

    expect(find(checks, 'Browser sign-in client ID')?.message).toContain(
      '222-android.apps.googleusercontent.com'
    );
    expect(
      find(checks, 'the client ID of the browser sign-in come from different')
    ).toMatchObject({ status: 'warning', platform: 'Android' });
  });

  it('accepts a browser sign-in client from the project of the web client', () => {
    appJson({
      webClientId: WEB,
      androidBrowserClientId: '111-android.apps.googleusercontent.com',
    });

    const checks = run();

    expect(find(checks, 'Browser sign-in client ID')).toMatchObject({
      status: 'ok',
    });
    expect(find(checks, 'different Google Cloud projects')).toBeUndefined();
  });

  it('reads the browser sign-in client that the plugin wrote to strings.xml', () => {
    appJson({ webClientId: WEB });
    write(
      'android/app/src/main/res/values/strings.xml',
      '<resources><string name="google_auth_browser_client_id">222-android.apps.googleusercontent.com</string></resources>'
    );

    expect(
      find(run(), 'the client ID of the browser sign-in come from different')
    ).toMatchObject({ status: 'warning' });
  });

  it('reads the browser sign-in client from the redirect scheme in the manifest', () => {
    appJson({ webClientId: WEB });
    write(
      'android/app/src/main/AndroidManifest.xml',
      `<manifest><application>
        <activity android:name=".MainActivity" />
        <activity
          android:name="com.googleauth.BrowserRedirectActivity"
          android:exported="true">
          <intent-filter>
            <data android:scheme="com.googleusercontent.apps.222-android" />
          </intent-filter>
        </activity>
      </application></manifest>`
    );

    const checks = run();

    expect(find(checks, 'Browser sign-in client ID')?.message).toContain(
      '222-android.apps.googleusercontent.com'
    );
    expect(
      find(checks, 'the client ID of the browser sign-in come from different')
    ).toMatchObject({ status: 'warning' });
  });

  it('ignores a browser sign-in activity that is commented out in the manifest', () => {
    appJson({ webClientId: WEB });
    write(
      'android/app/src/main/AndroidManifest.xml',
      `<manifest><application>
        <!--
        <activity android:name="com.googleauth.BrowserRedirectActivity">
          <intent-filter>
            <data android:scheme="com.googleusercontent.apps.222-android" />
          </intent-filter>
        </activity>
        -->
      </application></manifest>`
    );

    const checks = run();

    expect(find(checks, 'Browser sign-in client ID')).toBeUndefined();
    expect(find(checks, 'different Google Cloud projects')).toBeUndefined();
  });

  it('warns about a browser sign-in client ID that points to another resource', () => {
    appJson({ webClientId: WEB });
    write(
      'android/app/src/main/res/values/strings.xml',
      '<resources><string name="google_auth_browser_client_id">@string/browser_client</string></resources>'
    );

    expect(
      find(
        run(),
        'client ID of the browser sign-in points to @string/browser_client'
      )
    ).toMatchObject({ status: 'warning', platform: 'Android' });
  });

  it('takes a client ID without a dash as a client of its project number', () => {
    appJson({
      webClientId: '111.apps.googleusercontent.com',
      iosClientId: IOS,
      androidBrowserClientId: '111-android.apps.googleusercontent.com',
    });

    expect(find(run(), 'different Google Cloud projects')).toBeUndefined();
  });

  it('reports a client ID without the Google suffix', () => {
    appJson({ webClientId: '111-web', iosClientId: IOS });

    expect(find(run(), "doesn't end with")).toMatchObject({ status: 'error' });
  });

  it('uses the iosUrlScheme of the plugin', () => {
    appJson({ iosClientId: IOS, iosUrlScheme: 'com.example.custom' });
    write('ios/App/Info.plist', infoPlist(['com.example.custom']));

    expect(
      find(run(), 'registers the URL scheme com.example.custom')
    ).toMatchObject({ status: 'ok' });
  });

  it('derives the scheme from GIDClientID, not from another file', () => {
    write(
      'ios/App/Info.plist',
      infoPlist(['com.googleusercontent.apps.333-a']).replace(
        '<dict>',
        '<dict><key>GIDClientID</key><string>333-a.apps.googleusercontent.com</string>'
      )
    );
    write(
      'ios/App/GoogleService-Info.plist',
      `<plist><dict><key>CLIENT_ID</key><string>${IOS}</string><key>REVERSED_CLIENT_ID</key><string>com.googleusercontent.apps.111-ios</string></dict></plist>`
    );

    expect(
      find(run(), 'registers the URL scheme com.googleusercontent.apps.333-a')
    ).toMatchObject({ status: 'ok' });
  });

  it('reads URL schemes around XML comments', () => {
    write(
      'ios/App/Info.plist',
      infoPlist([`com.googleusercontent.apps.111-ios`])
        .replace(
          '<dict>',
          `<dict><key>GIDClientID</key><string>${IOS}</string>`
        )
        .replace(
          '<key>CFBundleURLTypes</key>',
          '<key>CFBundleURLTypes</key><!-- Google sign-in -->'
        )
    );

    expect(find(run(), 'registers the URL scheme')).toMatchObject({
      status: 'ok',
    });
  });

  it('only counts a scheme under CFBundleURLTypes', () => {
    write(
      'ios/App/Info.plist',
      `<plist><dict><key>GIDClientID</key><string>${IOS}</string><key>LSApplicationQueriesSchemes</key><array><string>com.googleusercontent.apps.111-ios</string></array></dict></plist>`
    );

    expect(find(run(), "doesn't register the URL scheme")).toMatchObject({
      status: 'error',
    });
  });

  it('ignores the app.plugin.js of another package', () => {
    write('plugins/other/app.plugin.js', 'module.exports = (c) => c;');
    write('plugins/other/package.json', { name: 'other-plugin' });
    write('app.json', {
      expo: {
        ios: { bundleIdentifier: 'com.example.app' },
        plugins: [['./plugins/other/app.plugin.js', { iosClientId: IOS }]],
      },
    });
    write(
      'ios/App/Info.plist',
      infoPlist([]).replace(
        '<dict>',
        `<dict><key>GIDClientID</key><string>${IOS}</string>`
      )
    );

    expect(find(run(), "doesn't register the URL scheme")).toMatchObject({
      status: 'error',
    });
  });

  it('reports a GoogleService-Info.plist of another app', () => {
    appJson({});
    write(
      'GoogleService-Info.plist',
      `<plist><dict><key>CLIENT_ID</key><string>${IOS}</string><key>BUNDLE_ID</key><string>com.other.app</string></dict></plist>`
    );

    expect(find(run(), 'GoogleService-Info.plist is for')).toMatchObject({
      status: 'error',
    });
  });
});

describe('the doctor command', () => {
  let output: string;

  beforeEach(() => {
    output = '';
    jest
      .spyOn(process.stdout, 'write')
      .mockImplementation((chunk: string | Uint8Array) => {
        output += chunk;
        return true;
      });
    jest.spyOn(process.stderr, 'write').mockImplementation(() => true);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('exits 1 on an error and prints JSON with --json', () => {
    write('ios/App/Info.plist', infoPlist([]));

    expect(
      main(['doctor', '--json', '--package', 'com.example.app'], root)
    ).toBe(1);
    expect(JSON.parse(output)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ status: 'error', platform: 'iOS' }),
      ])
    );
  });

  it('keeps --json output valid when the app config prints', () => {
    write(
      'node_modules/expo/config.js',
      "exports.getConfig = () => { process.stdout.write('loading app.config.js\\n'); return { exp: {} }; };"
    );

    main(['doctor', '--json', '--package', 'com.example.app'], root);

    expect(() => JSON.parse(output)).not.toThrow();
    expect(process.stderr.write).toHaveBeenCalledWith(
      expect.stringContaining('loading app.config.js')
    );
  });

  it('rejects an unknown command or option', () => {
    expect(main(['check'], root)).toBe(1);
    expect(main(['doctor', '--nope'], root)).toBe(1);
    expect(main(['doctor', '--apk'], root)).toBe(1);
    expect(main(['doctor', '--package', '--json'], root)).toBe(1);
    expect(main(['doctor', '--package', 'not a package'], root)).toBe(1);
    expect(
      main(
        ['doctor', '--keystore', 'k', '--storepass-env', 'MISSING'],
        root,
        {}
      )
    ).toBe(1);
  });

  it('prints the help', () => {
    expect(main(['--help'], root)).toBe(0);
    expect(output).toContain('npx react-native-google-auth doctor');
  });
});
