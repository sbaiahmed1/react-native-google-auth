const mockNative = {
  signIn: jest.fn(),
  signInSilently: jest.fn(),
  createAccount: jest.fn(),
  presentSignIn: jest.fn(),
  hasPreviousSignIn: jest.fn(),
};

jest.mock('../NativeGoogleAuth', () => ({
  __esModule: true,
  default: {
    signIn: (...args: unknown[]) => mockNative.signIn(...args),
    signInSilently: (...args: unknown[]) => mockNative.signInSilently(...args),
    createAccount: (...args: unknown[]) => mockNative.createAccount(...args),
    presentSignIn: (...args: unknown[]) => mockNative.presentSignIn(...args),
    hasPreviousSignIn: (...args: unknown[]) =>
      mockNative.hasPreviousSignIn(...args),
  },
  GoogleAuthScopes: {},
}));

import {
  GoogleAuth,
  GoogleAuthErrorCodes,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse,
} from '../index';

const success = {
  type: 'success' as const,
  data: {
    idToken: 'id-token',
    accessToken: null,
    user: {
      id: '123',
      name: 'Ada',
      email: 'ada@example.com',
      photo: null,
      familyName: null,
      givenName: null,
    },
  },
};
const noSavedCredential = {
  type: 'noSavedCredentialFound' as const,
  data: null,
};

describe('explicit sign-in methods', () => {
  beforeEach(() => {
    Object.values(mockNative).forEach((mock) => mock.mockReset());
  });

  it.each(['signInSilently', 'createAccount', 'presentSignIn'] as const)(
    '%s returns the native result and calls nothing else',
    async (method) => {
      mockNative[method].mockResolvedValue(success);

      await expect(GoogleAuth[method]()).resolves.toEqual(success);

      expect(mockNative[method]).toHaveBeenCalledTimes(1);
      Object.entries(mockNative)
        .filter(([name]) => name !== method)
        .forEach(([, mock]) => expect(mock).not.toHaveBeenCalled());
    }
  );

  it('supports the silent, then create account, then dialog sequence', async () => {
    mockNative.signInSilently.mockResolvedValue(noSavedCredential);
    mockNative.createAccount.mockResolvedValue(noSavedCredential);
    mockNative.presentSignIn.mockResolvedValue(success);

    let result = await GoogleAuth.signInSilently();
    if (isNoSavedCredentialFoundResponse(result)) {
      result = await GoogleAuth.createAccount();
    }
    const final = isNoSavedCredentialFoundResponse(result)
      ? await GoogleAuth.presentSignIn()
      : result;

    expect(isSuccessResponse(final)).toBe(true);
  });

  const signInMethods = [
    'signIn',
    'signInSilently',
    'createAccount',
    'presentSignIn',
  ] as const;

  it.each(signInMethods)(
    '%s passes the nonce to native code',
    async (method) => {
      mockNative[method].mockResolvedValue(success);

      await GoogleAuth[method]({ nonce: 'abc123' });

      expect(mockNative[method]).toHaveBeenCalledWith({ nonce: 'abc123' });
    }
  );

  it.each(signInMethods)(
    '%s sends empty options when called without any',
    async (method) => {
      mockNative[method].mockResolvedValue(success);

      await GoogleAuth[method]();
      await GoogleAuth[method]({});
      await GoogleAuth[method]({ unknown: true } as any);

      expect(mockNative[method].mock.calls).toEqual([[{}], [{}], [{}]]);
    }
  );

  it.each([
    ['an empty nonce', ''],
    ['a non-string nonce', 42],
    ['a null nonce', null],
  ])('rejects %s without calling native code', async (_name, nonce) => {
    await expect(
      GoogleAuth.presentSignIn({ nonce } as any)
    ).rejects.toMatchObject({ code: GoogleAuthErrorCodes.INVALID_NONCE });
    expect(mockNative.presentSignIn).not.toHaveBeenCalled();
  });

  it.each(signInMethods)(
    '%s passes the login hint to native code',
    async (method) => {
      mockNative[method].mockResolvedValue(success);

      await GoogleAuth[method]({
        nonce: 'abc123',
        loginHint: 'ada@example.com',
      });

      expect(mockNative[method]).toHaveBeenCalledWith({
        nonce: 'abc123',
        loginHint: 'ada@example.com',
      });
    }
  );

  it.each([
    ['an empty login hint', ''],
    ['a blank login hint', '  '],
    ['a non-string login hint', 42],
  ])('rejects %s without calling native code', async (_name, loginHint) => {
    await expect(GoogleAuth.signIn({ loginHint } as any)).rejects.toMatchObject(
      { code: GoogleAuthErrorCodes.INVALID_CONFIG }
    );
    expect(mockNative.signIn).not.toHaveBeenCalled();
  });

  it('passes native rejections through', async () => {
    const error = { code: 'NOT_CONFIGURED', message: 'configure first' };
    mockNative.presentSignIn.mockRejectedValue(error);

    await expect(GoogleAuth.presentSignIn()).rejects.toBe(error);
  });

  it('hasPreviousSignIn returns the native boolean', async () => {
    mockNative.hasPreviousSignIn.mockResolvedValue(true);

    await expect(GoogleAuth.hasPreviousSignIn()).resolves.toBe(true);
  });
});
