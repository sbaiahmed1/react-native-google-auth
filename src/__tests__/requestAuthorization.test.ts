const mockRequestAuthorization = jest.fn();

jest.mock('../NativeGoogleAuth', () => ({
  __esModule: true,
  default: {
    requestAuthorization: (...args: unknown[]) =>
      mockRequestAuthorization(...args),
  },
  GoogleAuthScopes: {
    DRIVE_READONLY: 'https://www.googleapis.com/auth/drive.readonly',
  },
}));

import { GoogleAuth, GoogleAuthErrorCodes } from '../index';

const DRIVE = 'https://www.googleapis.com/auth/drive.readonly';

describe('GoogleAuth.requestAuthorization', () => {
  beforeEach(() => {
    mockRequestAuthorization.mockReset();
  });

  it('passes scopes and normalized flags to the native module', async () => {
    const response = {
      type: 'success',
      data: {
        accessToken: 'token',
        grantedScopes: [DRIVE],
        serverAuthCode: null,
      },
    };
    mockRequestAuthorization.mockResolvedValue(response);

    await expect(
      GoogleAuth.requestAuthorization({ scopes: [DRIVE] })
    ).resolves.toEqual(response);

    expect(mockRequestAuthorization).toHaveBeenCalledWith({
      scopes: [DRIVE],
      offlineAccess: false,
      forceConsent: false,
    });
  });

  it('forwards offlineAccess and forceConsent', async () => {
    mockRequestAuthorization.mockResolvedValue({
      type: 'cancelled',
      data: null,
    });

    await GoogleAuth.requestAuthorization({
      scopes: [DRIVE],
      offlineAccess: true,
      forceConsent: true,
    });

    expect(mockRequestAuthorization).toHaveBeenCalledWith({
      scopes: [DRIVE],
      offlineAccess: true,
      forceConsent: true,
    });
  });

  it.each([
    ['no scopes', { scopes: [] }],
    ['a missing scopes array', {}],
    ['an empty scope string', { scopes: [''] }],
    ['a non-string scope', { scopes: [42] }],
  ])('rejects %s without calling native code', async (_name, params) => {
    await expect(
      GoogleAuth.requestAuthorization(params as any)
    ).rejects.toMatchObject({ code: GoogleAuthErrorCodes.INVALID_SCOPES_TYPE });
    expect(mockRequestAuthorization).not.toHaveBeenCalled();
  });
});
