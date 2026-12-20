import '../../jest/setup';
import {
  mockAuthorizationResponse,
  mockGoogleAuthNativeModule,
  mockSignInResponse,
  mockTokens,
  mockUser,
} from '../../jest/mock';
import type { GoogleAuthNativeMethod } from '../../jest/mock';
import type { Spec } from '../NativeGoogleAuth';
import { GoogleAuth, isCancelledResponse, isSuccessResponse } from '../index';

// Adding a method to the native Spec without listing it here fails typecheck,
// and the test below then fails until the mock implements it.
type SpecMethod = Exclude<keyof Spec, 'getConstants'>;

// The names declared for the mock have to be exactly the Spec's methods.
const declaredNamesMatchTheSpec: [GoogleAuthNativeMethod] extends [SpecMethod]
  ? [SpecMethod] extends [GoogleAuthNativeMethod]
    ? true
    : false
  : false = true;

const NATIVE_METHODS: Record<SpecMethod, true> = {
  configure: true,
  signIn: true,
  signInSilently: true,
  createAccount: true,
  presentSignIn: true,
  hasPreviousSignIn: true,
  signOut: true,
  revokeAccess: true,
  clearCachedAccessToken: true,
  getTokens: true,
  refreshTokens: true,
  isTokenExpired: true,
  requestAuthorization: true,
  getCurrentUser: true,
  checkPlayServices: true,
  enableAppCheck: true,
};

describe('jest setup', () => {
  it('mocks every method of the native module', () => {
    expect(declaredNamesMatchTheSpec).toBe(true);

    const mocked = mockGoogleAuthNativeModule as Record<string, unknown>;

    for (const method of Object.keys(NATIVE_METHODS)) {
      expect(jest.isMockFunction(mocked[method])).toBe(true);
    }
    expect(Object.keys(mocked).sort()).toEqual(
      Object.keys(NATIVE_METHODS).sort()
    );
  });

  it('lets the real GoogleAuth API run with success answers', async () => {
    await expect(
      GoogleAuth.configure({ webClientId: 'x' })
    ).resolves.toBeNull();

    const response = await GoogleAuth.signIn();
    expect(isSuccessResponse(response)).toBe(true);
    expect(response).toEqual(mockSignInResponse);

    await expect(GoogleAuth.signInSilently()).resolves.toEqual(
      mockSignInResponse
    );
    await expect(GoogleAuth.presentSignIn({ nonce: 'n' })).resolves.toEqual(
      mockSignInResponse
    );
    await expect(GoogleAuth.hasPreviousSignIn()).resolves.toBe(true);
    await expect(GoogleAuth.getCurrentUser()).resolves.toEqual(mockUser);
    await expect(GoogleAuth.getTokens()).resolves.toEqual(mockTokens);
    await expect(
      GoogleAuth.requestAuthorization({ scopes: ['email'] })
    ).resolves.toEqual(mockAuthorizationResponse);
    await expect(GoogleAuth.revokeAccess()).resolves.toBeNull();
    await expect(GoogleAuth.signOut()).resolves.toBeNull();
  });

  it('records calls and takes a different answer for one test', async () => {
    mockGoogleAuthNativeModule.signIn.mockResolvedValueOnce({
      type: 'cancelled',
      data: null,
    });

    expect(isCancelledResponse(await GoogleAuth.signIn())).toBe(true);
    expect(isSuccessResponse(await GoogleAuth.signIn())).toBe(true);
    expect(mockGoogleAuthNativeModule.signIn).toHaveBeenCalledWith({});
  });

  it('returns a fresh copy of the data on each call', async () => {
    const first = await GoogleAuth.getCurrentUser();
    first!.name = 'changed';

    await expect(GoogleAuth.getCurrentUser()).resolves.toEqual(mockUser);
  });

  // The README example, as written there
  describe('with the call history cleared before each test', () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('handles a cancelled sign-in', async () => {
      mockGoogleAuthNativeModule.signIn.mockResolvedValueOnce({
        type: 'cancelled',
        data: null,
      });

      expect(isCancelledResponse(await GoogleAuth.signIn())).toBe(true);
    });

    it('signs in', async () => {
      const response = await GoogleAuth.signIn();

      expect(response.type === 'success' && response.data.user).toEqual(
        mockUser
      );
      expect(mockGoogleAuthNativeModule.signIn).toHaveBeenCalledTimes(1);
    });
  });

  it('still works after the module registry is reset', async () => {
    jest.resetModules();

    // A new copy of the library, loaded against a new NativeModules object
    const fresh = require('../index') as typeof import('../index');
    const { mockGoogleAuthNativeModule: mockAfterReset } =
      require('../../jest/mock') as typeof import('../../jest/mock');

    expect(mockAfterReset).toBe(mockGoogleAuthNativeModule);
    mockAfterReset.signIn.mockResolvedValueOnce({
      type: 'cancelled',
      data: null,
    });
    await expect(fresh.GoogleAuth.signIn()).resolves.toEqual({
      type: 'cancelled',
      data: null,
    });
    await expect(fresh.GoogleAuth.getCurrentUser()).resolves.toEqual(mockUser);
  });
});
