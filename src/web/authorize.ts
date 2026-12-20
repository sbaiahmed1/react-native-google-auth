import type {
  AuthorizationResponse,
  RequestAuthorizationParams,
} from '../NativeGoogleAuth';
import { createErrorResponse, GoogleAuthErrorCodes } from '../errors';
import type { OAuthPopupError, OAuthResponse } from './gsi';
import { requireAccounts, withoutUndefined } from './initialize';
import { state } from './state';
import { getRememberedUserId } from './storage';

export type AuthorizationResult =
  | AuthorizationResponse
  | { type: 'cancelled'; data: null };

const CANCELLED = { type: 'cancelled', data: null } as const;

let pending = false;

const authorizationError = (message: string, userInfo: object) =>
  createErrorResponse(GoogleAuthErrorCodes.AUTHORIZATION_ERROR, message, {
    ...userInfo,
  });

/**
 * Asks for OAuth scopes in Google's popup: an access token from the token
 * client, or with offlineAccess a server auth code from the code client.
 *
 * The popup opens synchronously, inside this call. Browsers allow a popup only
 * during a user gesture, so nothing here may await before requestAccessToken()
 * or requestCode(): the script is loaded by configure() for that reason.
 */
export const requestAuthorization = (
  params: RequestAuthorizationParams
): Promise<AuthorizationResult> => {
  let accounts: ReturnType<typeof requireAccounts>;
  try {
    accounts = requireAccounts();
  } catch (error) {
    return Promise.reject(error);
  }
  const oauth2 = accounts.oauth2;
  if (!oauth2) {
    return Promise.reject(
      createErrorResponse(
        GoogleAuthErrorCodes.PLAY_SERVICES_NOT_AVAILABLE,
        'Google Identity Services loaded without google.accounts.oauth2'
      )
    );
  }
  if (pending) {
    return Promise.reject(
      createErrorResponse(
        GoogleAuthErrorCodes.IN_PROGRESS,
        'An authorization request is already in progress'
      )
    );
  }

  const hostedDomain = state.config?.hostedDomain;
  const shared = {
    client_id: state.config!.webClientId!,
    scope: params.scopes.join(' '),
    include_granted_scopes: true,
    // Skips the account picker for the signed-in user
    login_hint:
      state.lastCredential?.user.email ?? getRememberedUserId() ?? undefined,
    hd: hostedDomain && hostedDomain !== '*' ? hostedDomain : undefined,
  };

  return new Promise<AuthorizationResult>((resolve, reject) => {
    pending = true;
    const settle = (done: () => void) => {
      if (!pending) {
        return;
      }
      pending = false;
      done();
    };

    const callback = (response: OAuthResponse) => {
      if (response.error === 'access_denied') {
        settle(() => resolve(CANCELLED));
        return;
      }
      if (response.error) {
        settle(() =>
          reject(
            authorizationError(response.error_description ?? response.error!, {
              error: response.error,
              errorUri: response.error_uri,
            })
          )
        );
        return;
      }
      settle(() =>
        resolve({
          type: 'success',
          data: {
            accessToken: response.access_token ?? null,
            grantedScopes: response.scope?.split(' ').filter(Boolean) ?? [],
            serverAuthCode: response.code ?? null,
          },
        })
      );
    };

    const error_callback = (error: OAuthPopupError) => {
      if (error.type === 'popup_closed') {
        settle(() => resolve(CANCELLED));
        return;
      }
      settle(() =>
        reject(
          authorizationError(
            error.type === 'popup_failed_to_open'
              ? "Google's popup didn't open: call requestAuthorization() from a click handler, and check the popup blocker"
              : (error.message ?? 'Authorization failed'),
            { type: error.type }
          )
        )
      );
    };

    try {
      if (params.offlineAccess) {
        // forceConsent has no web equivalent: the code client takes no prompt
        oauth2
          .initCodeClient({
            ...withoutUndefined(shared),
            ux_mode: 'popup',
            callback,
            error_callback,
          })
          .requestCode();
      } else {
        oauth2
          .initTokenClient({
            ...withoutUndefined(shared),
            callback,
            error_callback,
          })
          .requestAccessToken();
      }
    } catch (error) {
      settle(() =>
        reject(
          authorizationError(
            error instanceof Error ? error.message : String(error),
            { type: 'unknown' }
          )
        )
      );
    }
  });
};
