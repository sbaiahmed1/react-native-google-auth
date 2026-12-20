import { Platform } from 'react-native';
import NativeGoogleAuth from './NativeGoogleAuth';
import type {
  ConfigureParams,
  SignInOptions,
  User,
  SignInResponse,
  NoSavedCredentialFound,
  CancelledResponse,
  OneTapResponse,
  ExplicitSignInResponse,
  GetTokensResponse,
  RefreshTokensResponse,
  PlayServicesInfo,
  RequestAuthorizationParams,
  AuthorizationResponse,
  AuthorizationResult,
  AppCheckParams,
} from './NativeGoogleAuth';
import { GoogleAuthScopes } from './NativeGoogleAuth';
import { GoogleAuthErrorCodes, createErrorResponse } from './errors';
import { state as webState, type SignInListener } from './web/state';
import type { WebConfigureParams } from './web/types';

// Error handling wrapper
const handleError = (error: any, operation: string) => {
  console.error(`GoogleAuth ${operation} error:`, error);

  // Map common error codes to our error enum
  if (error.code) {
    switch (error.code) {
      case 'SIGN_IN_CANCELLED':
        throw createErrorResponse(
          GoogleAuthErrorCodes.SIGN_IN_CANCELLED,
          error.message || 'Sign in was cancelled',
          error.userInfo
        );
      case 'IN_PROGRESS':
        throw createErrorResponse(
          GoogleAuthErrorCodes.IN_PROGRESS,
          error.message || 'Sign in already in progress',
          error.userInfo
        );
      case 'PLAY_SERVICES_NOT_AVAILABLE':
        throw createErrorResponse(
          GoogleAuthErrorCodes.PLAY_SERVICES_NOT_AVAILABLE,
          error.message || 'Play Services not available',
          error.userInfo
        );
      case 'TOKEN_REFRESH_FAILED':
        throw createErrorResponse(
          GoogleAuthErrorCodes.TOKEN_REFRESH_FAILED,
          error.message || 'Token refresh failed',
          error.userInfo
        );
      case 'TOKEN_EXPIRED':
        throw createErrorResponse(
          GoogleAuthErrorCodes.TOKEN_EXPIRED,
          error.message || 'Token has expired',
          error.userInfo
        );

      case 'NETWORK_ERROR':
        throw createErrorResponse(
          GoogleAuthErrorCodes.NETWORK_ERROR,
          error.message || 'Network error occurred',
          error.userInfo
        );
      case 'INVALID_TOKEN':
        throw createErrorResponse(
          GoogleAuthErrorCodes.INVALID_TOKEN,
          error.message || 'Invalid token',
          error.userInfo
        );
      default:
        throw error;
    }
  }

  throw error;
};

// Only known options reach native code, and each has to be usable.
const toNativeSignInOptions = (options?: SignInOptions): SignInOptions => {
  const nativeOptions: SignInOptions = {};
  const nonce = options?.nonce;
  if (nonce !== undefined) {
    if (typeof nonce !== 'string' || nonce.length === 0) {
      throw createErrorResponse(
        GoogleAuthErrorCodes.INVALID_NONCE,
        'nonce must be a non-empty string'
      );
    }
    nativeOptions.nonce = nonce;
  }
  const loginHint = options?.loginHint;
  if (loginHint !== undefined) {
    if (typeof loginHint !== 'string' || loginHint.trim().length === 0) {
      throw createErrorResponse(
        GoogleAuthErrorCodes.INVALID_CONFIG,
        'loginHint must be a non-empty string'
      );
    }
    nativeOptions.loginHint = loginHint;
  }
  return nativeOptions;
};

const withSignInOptions = <T,>(
  options: SignInOptions | undefined,
  call: (nativeOptions: SignInOptions) => Promise<T>
): Promise<T> => {
  let nativeOptions: SignInOptions;
  try {
    nativeOptions = toNativeSignInOptions(options);
  } catch (error) {
    return Promise.reject(error);
  }
  return call(nativeOptions);
};

// Export types
export type { WebConfigureParams, WebOptions } from './web/types';
export type { SignInListener } from './web/state';
export type {
  ConfigureParams,
  SignInOptions,
  User,
  SignInResponse,
  NoSavedCredentialFound,
  CancelledResponse,
  OneTapResponse,
  ExplicitSignInResponse,
  GetTokensResponse,
  RefreshTokensResponse,
  PlayServicesInfo,
  RequestAuthorizationParams,
  AuthorizationResponse,
  AuthorizationResult,
  AppCheckParams,
};

// Export error types and utilities
export {
  GoogleAuthError,
  GoogleAuthErrorCodes,
  GoogleAuthStatusCodes,
  isGoogleAuthError,
  isErrorWithCode,
  createErrorResponse,
  mapNativeErrorCode,
} from './errors';
export type { GoogleAuthErrorCode, GoogleAuthStatusCode } from './errors';

// Export response type guards
export {
  isSuccessResponse,
  isCancelledResponse,
  isNoSavedCredentialFoundResponse,
} from './guards';

// Export the Sign in with Google button
export { GoogleAuthButton } from './GoogleAuthButton';
export type {
  GoogleAuthButtonProps,
  GoogleAuthButtonTheme,
  GoogleAuthButtonShape,
  GoogleAuthButtonVariant,
  GoogleAuthButtonSize,
} from './GoogleAuthButton';

// Export GoogleAuthScopes enum
export { GoogleAuthScopes };

/**
 * Google Auth API
 */
export const GoogleAuth = {
  /**
   * Configure Google Sign-In with the provided parameters
   */
  configure: (params: WebConfigureParams): Promise<void> => {
    if (Platform.OS === 'web') {
      return NativeGoogleAuth.configure(params);
    }
    // Web options never reach the native modules
    const nativeParams = { ...params };
    delete nativeParams.web;
    return NativeGoogleAuth.configure(nativeParams);
  },

  /**
   * Sign in with Google: restore the previous sign-in when there is one, and
   * show the sign-in dialog otherwise (see `credentialManagerMode`). For
   * control over each step, use `signInSilently()`, `createAccount()` and
   * `presentSignIn()`.
   */
  signIn: (options?: SignInOptions): Promise<OneTapResponse> => {
    return withSignInOptions(
      options,
      (nativeOptions) =>
        // The native module resolves `data: null`; see NativeOneTapResponse.
        NativeGoogleAuth.signIn(nativeOptions) as Promise<OneTapResponse>
    );
  },

  /**
   * Sign in a user who already signed in to this app, without asking them to
   * pick an account. Use it when the app starts.
   *
   * Resolves `noSavedCredentialFound` when nobody signed in before. On
   * Android, Google shows a sheet when several accounts signed in to the app,
   * and dismissing it resolves `cancelled`. iOS never shows UI.
   */
  signInSilently: (options?: SignInOptions): Promise<OneTapResponse> => {
    return withSignInOptions(
      options,
      (nativeOptions) =>
        // The native module resolves `data: null`; see NativeOneTapResponse.
        NativeGoogleAuth.signInSilently(
          nativeOptions
        ) as Promise<OneTapResponse>
    );
  },

  /**
   * Let a new user sign in with any Google account on the device. Use it
   * after `signInSilently()` resolved `noSavedCredentialFound`.
   *
   * On Android this is the Credential Manager bottom sheet. It resolves
   * `noSavedCredentialFound` when the device has no Google account, or when
   * Google is not showing the sheet because the user dismissed it several
   * times: fall back to `presentSignIn()`. On iOS it shows the Google sign-in
   * screen, like `presentSignIn()`.
   */
  createAccount: (options?: SignInOptions): Promise<OneTapResponse> => {
    return withSignInOptions(
      options,
      (nativeOptions) =>
        // The native module resolves `data: null`; see NativeOneTapResponse.
        NativeGoogleAuth.createAccount(nativeOptions) as Promise<OneTapResponse>
    );
  },

  /**
   * Show the Sign in with Google dialog. Use it when the user taps your
   * sign-in button. On Android the dialog also lets the user add a Google
   * account to the device.
   */
  presentSignIn: (options?: SignInOptions): Promise<ExplicitSignInResponse> => {
    return withSignInOptions(
      options,
      (nativeOptions) =>
        // The native module resolves `data: null`; see NativeOneTapResponse.
        NativeGoogleAuth.presentSignIn(
          nativeOptions
        ) as Promise<ExplicitSignInResponse>
    );
  },

  /**
   * Web only: calls `listener` for each sign-in that no pending call waits
   * for, such as a click on Google's button or a One Tap result that arrives
   * after `signIn()` settled, or another account picked during
   * `refreshTokens()`. Returns a function that removes the listener.
   * Does nothing on iOS and Android, where every sign-in comes from a call.
   */
  addSignInListener: (listener: SignInListener): (() => void) => {
    if (Platform.OS !== 'web') {
      return () => {};
    }
    webState.listeners.add(listener);
    return () => {
      webState.listeners.delete(listener);
    };
  },

  /**
   * Whether a user signed in on this device and has not signed out since.
   */
  hasPreviousSignIn: (): Promise<boolean> => {
    return NativeGoogleAuth.hasPreviousSignIn();
  },

  /**
   * Ask the user for access to Google APIs (OAuth 2.0 scopes) and get an
   * access token for them.
   *
   * No UI is shown when every scope was already granted. Resolves
   * `{ type: 'cancelled', data: null }` when the user dismisses the consent
   * screen.
   *
   * On iOS the user must be signed in first (rejects with `NOT_SIGNED_IN`
   * otherwise). On Android it also works without a prior sign-in.
   *
   * On the web, Google's popup always opens, so call this from a click
   * handler, with no `await` before it: browsers block a popup that isn't
   * opened by a user gesture. `forceConsent` has no effect there.
   */
  requestAuthorization: (
    params: RequestAuthorizationParams
  ): Promise<AuthorizationResult> => {
    const scopes = params?.scopes;
    if (
      !Array.isArray(scopes) ||
      scopes.length === 0 ||
      scopes.some((scope) => typeof scope !== 'string' || scope.length === 0)
    ) {
      return Promise.reject(
        createErrorResponse(
          GoogleAuthErrorCodes.INVALID_SCOPES_TYPE,
          'requestAuthorization needs a non-empty array of scope strings'
        )
      );
    }
    return NativeGoogleAuth.requestAuthorization({
      scopes,
      offlineAccess: params.offlineAccess === true,
      forceConsent: params.forceConsent === true,
    }) as Promise<AuthorizationResult>;
  },

  /**
   * Sign out the current user
   */
  signOut: (): Promise<void> => {
    return NativeGoogleAuth.signOut();
  },

  /**
   * Revoke the access the user gave to the app, and sign them out.
   *
   * Every scope granted to the app is revoked, so the user is asked for
   * consent again the next time. Use it when a user deletes their account.
   * Rejects with `NOT_SIGNED_IN` when no user is signed in.
   */
  revokeAccess: (): Promise<void> => {
    return NativeGoogleAuth.revokeAccess();
  },

  /**
   * Remove an access token from the local cache, so that the next
   * `requestAuthorization()` call gets a new one from Google. Use it when a
   * Google API rejects a token returned by `requestAuthorization()`.
   *
   * Does nothing on iOS, where tokens are refreshed automatically.
   */
  clearCachedAccessToken: (token: string): Promise<void> => {
    if (typeof token !== 'string' || token.length === 0) {
      return Promise.reject(
        createErrorResponse(
          GoogleAuthErrorCodes.INVALID_TOKEN,
          'clearCachedAccessToken needs the access token to remove'
        )
      );
    }
    return NativeGoogleAuth.clearCachedAccessToken(token);
  },

  /**
   * Get access and ID tokens for the current user
   */
  getTokens: (): Promise<GetTokensResponse> => {
    return NativeGoogleAuth.getTokens();
  },

  /**
   * Refresh access and ID tokens for the current user
   */
  refreshTokens: async (): Promise<RefreshTokensResponse> => {
    try {
      return await NativeGoogleAuth.refreshTokens();
    } catch (error) {
      return handleError(error, 'refreshTokens');
    }
  },

  /**
   * Check if the current token is expired
   */
  isTokenExpired: async (): Promise<boolean> => {
    try {
      return await NativeGoogleAuth.isTokenExpired();
    } catch (error) {
      return handleError(error, 'isTokenExpired');
    }
  },

  /**
   * Get the current authenticated user
   */
  getCurrentUser: async (): Promise<User | null> => {
    try {
      return await NativeGoogleAuth.getCurrentUser();
    } catch (error) {
      return handleError(error, 'getCurrentUser');
    }
  },

  /**
   * Check Google Play Services availability (Android only)
   */
  checkPlayServices: (showErrorDialog?: boolean): Promise<PlayServicesInfo> => {
    return NativeGoogleAuth.checkPlayServices(showErrorDialog);
  },

  /**
   * iOS only: turns on App Check, so that Google's sign-in endpoints accept
   * only requests from your genuine app. Call it once at startup, before the
   * first sign-in. Without `debugProviderApiKey` it uses App Attest, which
   * needs the App Attest capability. Resolves without doing anything on
   * Android and the web.
   */
  enableAppCheck: (params: AppCheckParams = {}): Promise<void> => {
    const apiKey = params?.debugProviderApiKey;
    if (
      apiKey !== undefined &&
      (typeof apiKey !== 'string' || apiKey.trim().length === 0)
    ) {
      return Promise.reject(
        createErrorResponse(
          GoogleAuthErrorCodes.INVALID_CONFIG,
          'debugProviderApiKey must be a non-empty string'
        )
      );
    }
    return NativeGoogleAuth.enableAppCheck(
      apiKey === undefined ? {} : { debugProviderApiKey: apiKey }
    );
  },
};

// Default export
export default GoogleAuth;
