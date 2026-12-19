import type {
  CancelledResponse,
  NoSavedCredentialFound,
  SignInResponse,
} from './NativeGoogleAuth';

type AnyResponse = { type: string } | null | undefined;

/**
 * True when a sign-in finished and returned a user.
 *
 * @example
 * const response = await GoogleAuth.signIn();
 * if (isSuccessResponse(response)) {
 *   console.log(response.data.user.email);
 * }
 */
export function isSuccessResponse(
  response: AnyResponse
): response is SignInResponse {
  return response?.type === 'success';
}

/**
 * True when the user dismissed the sign-in or consent screen.
 */
export function isCancelledResponse(
  response: AnyResponse
): response is CancelledResponse {
  return response?.type === 'cancelled';
}

/**
 * True when a silent sign-in found no account that already signed in to
 * this app (`credentialManagerMode: 'silent'`).
 */
export function isNoSavedCredentialFoundResponse(
  response: AnyResponse
): response is NoSavedCredentialFound {
  return response?.type === 'noSavedCredentialFound';
}
