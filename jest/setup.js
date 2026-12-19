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
const { NativeModules } = require('react-native');
const { mockGoogleAuthNativeModule } = require('./mock');

NativeModules.GoogleAuth = mockGoogleAuthNativeModule;
