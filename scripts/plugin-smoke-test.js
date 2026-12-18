/* eslint-env node */
/**
 * Smoke test for the published config plugin.
 *
 * Run from a project that has `expo` and the packed `react-native-google-auth`
 * tarball installed. It resolves the plugin the way Expo does (through
 * `app.plugin.js`), applies it and checks the generated native settings.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const projectRoot = process.cwd();
const { withPlugins, compileModsAsync } = require(
  require.resolve('expo/config-plugins', { paths: [projectRoot] })
);
const expoVersion = require(
  require.resolve('expo/package.json', {
    paths: [projectRoot],
  })
).version;

const IOS_CLIENT_ID = '111-ios.apps.googleusercontent.com';
const WEB_CLIENT_ID = '111-web.apps.googleusercontent.com';

fs.writeFileSync(
  path.join(projectRoot, 'GoogleService-Info.plist'),
  `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
  <key>CLIENT_ID</key>
  <string>${IOS_CLIENT_ID}</string>
</dict></plist>`
);
fs.writeFileSync(
  path.join(projectRoot, 'google-services.json'),
  JSON.stringify({
    client: [
      {
        client_info: { android_client_info: { package_name: 'com.example' } },
        oauth_client: [
          {
            client_id: '111-android.apps.googleusercontent.com',
            client_type: 1,
          },
          { client_id: WEB_CLIENT_ID, client_type: 3 },
        ],
      },
    ],
  })
);

const apply = async (plugins) => {
  const config = withPlugins(
    {
      name: 'smoke',
      slug: 'smoke',
      ios: { bundleIdentifier: 'com.example' },
      android: { package: 'com.example' },
      _internal: { projectRoot },
    },
    plugins
  );
  const result = await compileModsAsync(config, {
    projectRoot,
    platforms: ['ios', 'android'],
    introspect: true,
    assertMissingModProviders: false,
  });
  const { ios, android } = result._internal.modResults;
  const strings = android.strings?.resources?.string ?? [];
  return {
    infoPlist: ios.infoPlist,
    schemes: (ios.infoPlist.CFBundleURLTypes ?? []).flatMap(
      (type) => type.CFBundleURLSchemes ?? []
    ),
    androidWebClientId: strings.find(
      (item) => item.$?.name === 'google_auth_web_client_id'
    )?._,
  };
};

(async () => {
  // Bare string form: everything comes from the service files in the root.
  const auto = await apply(['react-native-google-auth']);
  assert.strictEqual(auto.infoPlist.GIDClientID, IOS_CLIENT_ID);
  assert.strictEqual(auto.infoPlist.GIDServerClientID, undefined);
  assert.ok(auto.schemes.includes('com.googleusercontent.apps.111-ios'));
  assert.strictEqual(auto.androidWebClientId, WEB_CLIENT_ID);

  // Explicit options.
  const explicit = await apply([
    [
      'react-native-google-auth',
      {
        iosClientId: '222-ios.apps.googleusercontent.com',
        webClientId: '222-web.apps.googleusercontent.com',
      },
    ],
  ]);
  assert.strictEqual(
    explicit.infoPlist.GIDClientID,
    '222-ios.apps.googleusercontent.com'
  );
  assert.strictEqual(
    explicit.infoPlist.GIDServerClientID,
    '222-web.apps.googleusercontent.com'
  );
  assert.ok(explicit.schemes.includes('com.googleusercontent.apps.222-ios'));
  assert.strictEqual(
    explicit.androidWebClientId,
    '222-web.apps.googleusercontent.com'
  );

  console.log(`Config plugin smoke test passed on expo ${expoVersion}`);
})().catch((error) => {
  console.error(`Config plugin smoke test failed on expo ${expoVersion}`);
  console.error(error);
  process.exit(1);
});
