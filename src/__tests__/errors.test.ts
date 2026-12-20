import {
  GoogleAuthErrorCodes,
  isErrorWithCode,
  mapNativeErrorCode,
} from '../errors';

describe('mapNativeErrorCode', () => {
  it.each([
    ['popup_closed', GoogleAuthErrorCodes.SIGN_IN_CANCELLED],
    ['access_denied', GoogleAuthErrorCodes.SIGN_IN_CANCELLED],
    ['popup_failed_to_open', GoogleAuthErrorCodes.AUTHORIZATION_ERROR],
  ])('maps the Google Identity Services error %s', (error, code) => {
    expect(mapNativeErrorCode(error)).toBe(code);
  });

  it('maps the Android developer console error', () => {
    expect(mapNativeErrorCode('DEVELOPER_ERROR')).toBe(
      GoogleAuthErrorCodes.DEVELOPER_ERROR
    );
  });

  it('keeps the configuration codes that iOS configure() now rejects with', () => {
    expect(mapNativeErrorCode('INVALID_CONFIG')).toBe(
      GoogleAuthErrorCodes.INVALID_CONFIG
    );
    expect(mapNativeErrorCode('CONFIG_ERROR')).toBe(
      GoogleAuthErrorCodes.CONFIG_ERROR
    );
  });

  it('keeps the code of a browser sign-in on a device without a browser', () => {
    expect(mapNativeErrorCode('NO_BROWSER')).toBe(
      GoogleAuthErrorCodes.NO_BROWSER
    );
  });
});

describe('isErrorWithCode', () => {
  it('recognizes a native rejection', () => {
    const error = Object.assign(new Error('Developer console error'), {
      code: 'DEVELOPER_ERROR',
    });
    expect(isErrorWithCode(error)).toBe(true);
    expect(isErrorWithCode(new Error('no code'))).toBe(false);
  });
});
