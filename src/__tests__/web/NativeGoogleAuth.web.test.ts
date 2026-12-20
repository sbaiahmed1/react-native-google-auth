import GoogleAuthWeb, { GoogleAuthScopes } from '../../NativeGoogleAuth.web';
import { GoogleAuthErrorCodes } from '../../errors';

describe('web module', () => {
  it('has the same scopes as the native spec', () => {
    // The spec file looks up the TurboModule when it loads
    jest.doMock('react-native', () => ({
      TurboModuleRegistry: { getEnforcing: () => ({}) },
    }));
    const native = jest.requireActual('../../NativeGoogleAuth');

    expect({ ...GoogleAuthScopes }).toEqual({ ...native.GoogleAuthScopes });
  });

  it.each([
    'configure',
    'signIn',
    'signInSilently',
    'createAccount',
    'presentSignIn',
    'hasPreviousSignIn',
    'signOut',
    'getTokens',
    'refreshTokens',
    'requestAuthorization',
    'revokeAccess',
    'clearCachedAccessToken',
    'getCurrentUser',
  ] as const)('%s rejects with NOT_IMPLEMENTED', async (method) => {
    const call = GoogleAuthWeb[method] as (
      ...args: unknown[]
    ) => Promise<unknown>;

    await expect(call({})).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.NOT_IMPLEMENTED,
      message: `${method}() is not available on the web yet`,
    });
  });

  it('reports the token as expired', async () => {
    await expect(GoogleAuthWeb.isTokenExpired()).resolves.toBe(true);
  });

  it('reports Google Identity Services as unavailable', async () => {
    await expect(GoogleAuthWeb.checkPlayServices()).resolves.toEqual({
      isAvailable: false,
    });
  });
});
