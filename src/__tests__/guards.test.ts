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

  // These helpers take an unresolved OneTapResponse. They only compile if
  // each guard narrows the union: `data` is `null` on the other members, so
  // `response.data.user` and the `null` assignments are type errors otherwise.
  // `yarn typecheck` covers this file.
  const describeResponse = (response: OneTapResponse): string => {
    if (isSuccessResponse(response)) {
      return response.data.user.email;
    }
    if (isCancelledResponse(response)) {
      const data: null = response.data;
      const type: 'cancelled' = response.type;
      return `${type}:${data}`;
    }
    if (isNoSavedCredentialFoundResponse(response)) {
      const data: null = response.data;
      const type: 'noSavedCredentialFound' = response.type;
      return `${type}:${data}`;
    }
    return 'unknown';
  };

  it('narrow an unresolved response in each branch', () => {
    expect(describeResponse(success)).toBe('ada@example.com');
    expect(describeResponse(cancelled)).toBe('cancelled:null');
    expect(describeResponse(noCredential)).toBe('noSavedCredentialFound:null');
  });
});
