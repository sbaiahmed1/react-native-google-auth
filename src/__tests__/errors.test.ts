import {
  GoogleAuthErrorCodes,
  isErrorWithCode,
  mapNativeErrorCode,
} from '../errors';

describe('mapNativeErrorCode', () => {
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
