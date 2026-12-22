import GoogleAuthWeb from '../../googleAuthModule.web';
import { GoogleAuthScopes } from '../../types';

describe('web module', () => {
  it('has the same scopes as the native spec', () => {
    // The spec file looks up the TurboModule when it loads
    jest.doMock('react-native', () => ({
      TurboModuleRegistry: { getEnforcing: () => ({}) },
    }));
    const native = jest.requireActual('../../NativeGoogleAuth');

    expect({ ...GoogleAuthScopes }).toEqual({ ...native.GoogleAuthScopes });
  });

  it('reports the token as expired', async () => {
    await expect(GoogleAuthWeb.isTokenExpired()).resolves.toBe(true);
  });

  it('reports Google Identity Services as unavailable before it loads', async () => {
    await expect(GoogleAuthWeb.checkPlayServices()).resolves.toEqual({
      isAvailable: false,
    });
  });
});
