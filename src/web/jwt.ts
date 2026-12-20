import type { User } from '../NativeGoogleAuth';
import { createErrorResponse, GoogleAuthErrorCodes } from '../errors';

/** The claims of a Google ID token that this library reads. */
export interface IdTokenClaims {
  sub: string;
  email?: string;
  name?: string;
  picture?: string;
  given_name?: string;
  family_name?: string;
  hd?: string;
  nonce?: string;
  /** Expiry, in seconds since the epoch */
  exp?: number;
}

const decodeBase64Url = (value: string): string => {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(
    base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
  );
  // atob gives one character per byte: decode them as UTF-8
  return decodeURIComponent(
    Array.from(
      binary,
      (char) => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`
    ).join('')
  );
};

/**
 * Reads the claims of an ID token without verifying it. The app's server must
 * verify the token before trusting it.
 */
export const decodeIdToken = (idToken: string): IdTokenClaims => {
  try {
    const claims = JSON.parse(decodeBase64Url(idToken.split('.')[1] ?? ''));
    if (typeof claims?.sub !== 'string') {
      throw new Error('no sub claim');
    }
    return claims;
  } catch {
    throw createErrorResponse(
      GoogleAuthErrorCodes.INVALID_TOKEN,
      'Google Identity Services returned an ID token that is not a JWT'
    );
  }
};

export const userFromClaims = (claims: IdTokenClaims): User => ({
  id: claims.sub,
  email: claims.email ?? '',
  name: claims.name ?? null,
  photo: claims.picture ?? null,
  givenName: claims.given_name ?? null,
  familyName: claims.family_name ?? null,
});
