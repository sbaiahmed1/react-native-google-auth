import {
  isCancelledResponse,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse,
} from '../guards';
import type { OneTapResponse } from '../NativeGoogleAuth';

const success: OneTapResponse = {
  type: 'success',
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
const cancelled: OneTapResponse = { type: 'cancelled', data: null };
const noCredential: OneTapResponse = {
  type: 'noSavedCredentialFound',
  data: null,
};

describe('response type guards', () => {
  it('isSuccessResponse matches only a successful sign-in', () => {
    expect(isSuccessResponse(success)).toBe(true);
    expect(isSuccessResponse(cancelled)).toBe(false);
    expect(isSuccessResponse(noCredential)).toBe(false);
  });

  it('isCancelledResponse matches only a cancelled result', () => {
    expect(isCancelledResponse(cancelled)).toBe(true);
    expect(isCancelledResponse(success)).toBe(false);
    expect(isCancelledResponse(noCredential)).toBe(false);
  });

  it('isNoSavedCredentialFoundResponse matches only that result', () => {
    expect(isNoSavedCredentialFoundResponse(noCredential)).toBe(true);
    expect(isNoSavedCredentialFoundResponse(success)).toBe(false);
    expect(isNoSavedCredentialFoundResponse(cancelled)).toBe(false);
  });

  it('are false for null and undefined', () => {
    for (const guard of [
      isSuccessResponse,
      isCancelledResponse,
      isNoSavedCredentialFoundResponse,
    ]) {
      expect(guard(null)).toBe(false);
      expect(guard(undefined)).toBe(false);
    }
  });

  it('narrow the type', () => {
    const response: OneTapResponse = success;
    if (isSuccessResponse(response)) {
      expect(response.data.user.email).toBe('ada@example.com');
    } else {
      throw new Error('expected a success response');
    }
  });
});
