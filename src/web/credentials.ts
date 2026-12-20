import type { SignInResponse } from '../NativeGoogleAuth';
import { createErrorResponse, GoogleAuthErrorCodes } from '../errors';
import type { CredentialResponse } from './gsi';
import { decodeIdToken, userFromClaims } from './jwt';
import { state } from './state';
import { rememberSignIn, saveSession } from './storage';

/**
 * Whether the configured hosted domain allows an account with this `hd`
 * claim. `*` allows any Google Workspace account, which always has one.
 */
export const isAllowedByHostedDomain = (hd: string | undefined): boolean => {
  const hostedDomain = state.config?.hostedDomain;
  if (!hostedDomain) {
    return true;
  }
  return hostedDomain === '*' ? !!hd : hd === hostedDomain;
};

/**
 * Turns an ID token from Google Identity Services into a sign-in response,
 * and makes it the current session.
 */
export const toSignInResponse = (
  response: CredentialResponse
): SignInResponse => {
  const claims = decodeIdToken(response.credential);

  // `hd` only limits the accounts Google offers: check the token too, as the
  // native modules do
  if (!isAllowedByHostedDomain(claims.hd)) {
    throw createErrorResponse(
      GoogleAuthErrorCodes.HOSTED_DOMAIN_MISMATCH,
      `The account is not in the ${state.config?.hostedDomain} domain`
    );
  }

  const user = userFromClaims(claims);
  state.lastCredential = {
    idToken: response.credential,
    user,
    expiresAt: (claims.exp ?? 0) * 1000,
  };
  if (state.config?.web?.persistSession) {
    saveSession(state.lastCredential);
  }
  rememberSignIn(user.id);

  return {
    type: 'success',
    data: { idToken: response.credential, accessToken: null, user },
  };
};

const callSafely = (callback: () => void) => {
  try {
    callback();
  } catch (error) {
    console.error('GoogleAuth sign-in listener error:', error);
  }
};

export const notifyListeners = (result: SignInResponse) => {
  // One failing listener must not keep the sign-in from the others
  state.listeners.forEach((listener) => callSafely(() => listener(result)));
};

/**
 * The callback given to google.accounts.id.initialize(). A click on a
 * GoogleAuthButton goes to that button's onSignIn or onError. A pending
 * sign-in call gets the token; otherwise, for example after a late One Tap
 * result, the sign-in listeners do.
 */
export const handleCredential = (response: CredentialResponse) => {
  const button =
    response.state !== undefined
      ? state.buttons.get(response.state)
      : undefined;
  const pending = state.pending;
  if (pending) {
    // The pending call settles with this token too
    pending.onCredential(response);
    if (!button) {
      return;
    }
  }
  let result: SignInResponse;
  try {
    result = toSignInResponse(response);
  } catch (error) {
    // An account outside the hosted domain, or a token that isn't a JWT: no
    // session. Only a button has someone to report it to.
    callSafely(() => button?.onError?.(error));
    return;
  }
  // A throwing onSignIn must not keep the sign-in from the listeners
  callSafely(() => button?.onSignIn?.(result));
  if (!pending) {
    notifyListeners(result);
  }
};
