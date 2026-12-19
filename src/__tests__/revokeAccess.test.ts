const mockRevokeAccess = jest.fn();
const mockClearCachedAccessToken = jest.fn();

jest.mock('../NativeGoogleAuth', () => ({
  __esModule: true,
  default: {
    revokeAccess: (...args: unknown[]) => mockRevokeAccess(...args),
    clearCachedAccessToken: (...args: unknown[]) =>
      mockClearCachedAccessToken(...args),
  },
  GoogleAuthScopes: {},
}));

import { GoogleAuth, GoogleAuthErrorCodes, mapNativeErrorCode } from '../index';

describe('GoogleAuth.revokeAccess', () => {
  beforeEach(() => {
    mockRevokeAccess.mockReset();
  });

  it('calls the native module', async () => {
    mockRevokeAccess.mockResolvedValue(null);

    await GoogleAuth.revokeAccess();

    expect(mockRevokeAccess).toHaveBeenCalledTimes(1);
  });

  it('passes native rejections through', async () => {
    const error = { code: 'NOT_SIGNED_IN', message: 'Sign in first' };
    mockRevokeAccess.mockRejectedValue(error);

    await expect(GoogleAuth.revokeAccess()).rejects.toBe(error);
  });

  it('maps the native error code', () => {
    expect(mapNativeErrorCode('REVOKE_ACCESS_ERROR')).toBe(
      GoogleAuthErrorCodes.REVOKE_ACCESS_ERROR
    );
  });
});

describe('GoogleAuth.clearCachedAccessToken', () => {
  beforeEach(() => {
    mockClearCachedAccessToken.mockReset();
  });

  it('passes the token to the native module', async () => {
    mockClearCachedAccessToken.mockResolvedValue(null);

    await GoogleAuth.clearCachedAccessToken('ya29.token');

    expect(mockClearCachedAccessToken).toHaveBeenCalledWith('ya29.token');
  });

  it.each([
    ['an empty string', ''],
    ['a missing token', undefined],
    ['a non-string token', 42],
  ])('rejects %s without calling native code', async (_name, token) => {
    await expect(
      GoogleAuth.clearCachedAccessToken(token as any)
    ).rejects.toMatchObject({ code: GoogleAuthErrorCodes.INVALID_TOKEN });
    expect(mockClearCachedAccessToken).not.toHaveBeenCalled();
  });
});
