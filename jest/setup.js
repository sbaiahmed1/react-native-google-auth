/* global jest */
/**
 * Add this file to Jest's `setupFiles` to test code that uses
 * react-native-google-auth:
 *
 *   "jest": {
 *     "setupFiles": ["react-native-google-auth/jest-setup"],
 *     "transformIgnorePatterns": [
 *       "node_modules/(?!((jest-)?react-native|@react-native(-community)?|react-native-google-auth)/)"
 *     ]
 *   }
 *
 * The second setting makes Jest transform this library, which ships ES modules.
 *
 * It registers a mock of the native module. See ./mock.js for what it answers.
 */
const fs = require('fs');
const path = require('path');

// Looked up on each call: after `jest.resetModules()`, or with
// `resetModules: true`, React Native has a new NativeModules object.
const register = () => {
  const { NativeModules } = require('react-native');
  const { mockGoogleAuthNativeModule } = require('./mock');
  NativeModules.GoogleAuth = mockGoogleAuthNativeModule;
};

register();

// The module that looks up the native module is loaded again after a module
// registry reset. Registering the mock from a mock factory, which Jest keeps
// across resets, makes that lookup succeed every time.
const nativeModuleFiles = [
  path.join(__dirname, '..', 'lib', 'module', 'NativeGoogleAuth.js'),
  path.join(__dirname, '..', 'src', 'NativeGoogleAuth.ts'),
].filter((file) => fs.existsSync(file));

nativeModuleFiles.forEach((file) => {
  // doMock, not mock: this file may be transformed, and babel-jest only
  // accepts a factory that uses outside variables in doMock
  jest.doMock(file, () => {
    register();
    return jest.requireActual(file);
  });
});
