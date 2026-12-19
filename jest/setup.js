/**
 * Add this file to Jest's `setupFiles` to test code that uses
 * react-native-google-auth:
 *
 *   "jest": { "setupFiles": ["react-native-google-auth/jest-setup"] }
 *
 * It registers a mock of the native module. See ./mock.js for what it answers.
 */
const { NativeModules } = require('react-native');
const { mockGoogleAuthNativeModule } = require('./mock');

NativeModules.GoogleAuth = mockGoogleAuthNativeModule;
