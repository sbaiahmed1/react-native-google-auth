const mockEnableAppCheck = jest.fn();

jest.mock('../NativeGoogleAuth', () => ({
  __esModule: true,
  default: {
    enableAppCheck: (...args: unknown[]) => mockEnableAppCheck(...args),
  },
  GoogleAuthScopes: {},
}));

import { GoogleAuth, GoogleAuthErrorCodes, mapNativeErrorCode } from '../index';

describe('GoogleAuth.enableAppCheck', () => {
  beforeEach(() => {
    mockEnableAppCheck.mockReset();
    mockEnableAppCheck.mockResolvedValue(null);
  });

  it('uses App Attest when called without a debug key', async () => {
    await GoogleAuth.enableAppCheck();

    expect(mockEnableAppCheck).toHaveBeenCalledWith({});
  });

  it('passes the debug provider API key', async () => {
    await GoogleAuth.enableAppCheck({ debugProviderApiKey: 'AIza-test' });

    expect(mockEnableAppCheck).toHaveBeenCalledWith({
      debugProviderApiKey: 'AIza-test',
    });
  });

  it.each([
    ['an empty key', ''],
    ['a blank key', '  '],
    ['a non-string key', 42],
  ])('rejects %s without calling native code', async (_name, key) => {
    await expect(
      GoogleAuth.enableAppCheck({ debugProviderApiKey: key } as any)
    ).rejects.toMatchObject({ code: GoogleAuthErrorCodes.INVALID_CONFIG });
    expect(mockEnableAppCheck).not.toHaveBeenCalled();
  });

  it('passes native rejections through', async () => {
    const error = { code: 'APP_CHECK_ERROR', message: 'App Attest failed' };
    mockEnableAppCheck.mockRejectedValue(error);

    await expect(GoogleAuth.enableAppCheck()).rejects.toBe(error);
  });

  it('maps the native error code', () => {
    expect(mapNativeErrorCode('APP_CHECK_ERROR')).toBe(
      GoogleAuthErrorCodes.APP_CHECK_ERROR
    );
  });
});
