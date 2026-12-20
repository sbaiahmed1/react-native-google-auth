/* global jest, global */
/**
 * Jest mock of the react-native-google-auth native module.
 *
 * Every native method is a `jest.fn()` that resolves with success data, so
 * the real JS API (`GoogleAuth`, the type guards, the error helpers) runs
 * against it. Change an answer in a test with, for example,
 * `mockGoogleAuthNativeModule.signIn.mockResolvedValueOnce({ type: 'cancelled', data: null })`.
 *
 * It replaces the iOS and Android module only. A Jest project that resolves
 * `.web` files first loads the web module, which this mock doesn't replace.
 * `GoogleAuth.addSignInListener()` comes from the real JS API, where it does
 * nothing off the web.
 */

const mockUser = {
  id: '100000000000000000000',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  photo: 'https://example.com/ada.png',
  familyName: 'Lovelace',
  givenName: 'Ada',
};

const mockIdToken = 'mock-id-token';
const mockAccessToken = 'mock-access-token';

const mockSignInResponse = {
  type: 'success',
  data: {
    idToken: mockIdToken,
    accessToken: mockAccessToken,
    user: mockUser,
  },
};

const mockTokens = {
  idToken: mockIdToken,
  accessToken: mockAccessToken,
  expiresAt: 4102444800000, // 2100-01-01
};

const mockAuthorizationResponse = {
  type: 'success',
  data: {
    accessToken: mockAccessToken,
    grantedScopes: ['openid', 'email', 'profile'],
    serverAuthCode: null,
  },
};

const mockPlayServicesInfo = { isAvailable: true, status: 0 };

// A fresh copy for each call, so a test that changes a result does not
// change the next one.
const copy = (value) => JSON.parse(JSON.stringify(value));
const resolves = (value) => jest.fn(() => Promise.resolve(copy(value)));
const resolvesNothing = () => jest.fn(() => Promise.resolve(null));

// One mock for the whole test file, also when Jest resets its module
// registry and loads this file again: tests keep configuring the object the
// native module lookup returns.
const MOCK_KEY = '__reactNativeGoogleAuthNativeMock__';

const mockGoogleAuthNativeModule = (global[MOCK_KEY] ??= {
  configure: resolvesNothing(),
  signIn: resolves(mockSignInResponse),
  signInSilently: resolves(mockSignInResponse),
  createAccount: resolves(mockSignInResponse),
  presentSignIn: resolves(mockSignInResponse),
  hasPreviousSignIn: jest.fn(() => Promise.resolve(true)),
  signOut: resolvesNothing(),
  revokeAccess: resolvesNothing(),
  clearCachedAccessToken: resolvesNothing(),
  getTokens: resolves(mockTokens),
  refreshTokens: resolves(mockTokens),
  isTokenExpired: jest.fn(() => Promise.resolve(false)),
  requestAuthorization: resolves(mockAuthorizationResponse),
  getCurrentUser: resolves(mockUser),
  checkPlayServices: resolves(mockPlayServicesInfo),
  enableAppCheck: resolvesNothing(),
});

module.exports = {
  mockUser,
  mockIdToken,
  mockAccessToken,
  mockSignInResponse,
  mockTokens,
  mockAuthorizationResponse,
  mockPlayServicesInfo,
  mockGoogleAuthNativeModule,
};
