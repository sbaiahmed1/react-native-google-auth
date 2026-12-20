const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const { withMetroConfig } = require('react-native-monorepo-config');

const root = path.resolve(__dirname, '..');

/**
 * Metro configuration
 * https://docs.expo.dev/guides/customizing-metro/
 *
 * The `source` condition makes Metro load the library from `../src`, so a
 * change to its JavaScript shows up without a rebuild.
 *
 * @type {import('metro-config').MetroConfig}
 */
module.exports = withMetroConfig(getDefaultConfig(__dirname), {
  root,
  dirname: __dirname,
  conditions: ['source'],
});
