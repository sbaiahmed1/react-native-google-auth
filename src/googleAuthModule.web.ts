/**
 * The web version of the native module. On react-native-web, Metro loads this
 * file in place of googleAuthModule.ts, so the package imports without a
 * TurboModule.
 *
 * Sign-in on the web is built on Google Identity Services. What it can't do,
 * such as opening the account picker without a click on Google's button,
 * rejects with NOT_IMPLEMENTED.
 */
import type { SignInOptions, SignInResponse, Spec } from './types';
import { createErrorResponse, GoogleAuthErrorCodes } from './errors';
import { requestAuthorization } from './web/authorize';
import {
  handleCredential,
  isAllowedByHostedDomain,
  notifyListeners,
} from './web/credentials';
import { notImplemented } from './web/errors';
import {
  getGoogleAccounts,
  type GoogleAccounts,
  type IdConfiguration,
} from './web/gsi';
import { initialize, requireAccounts, setIdConfig } from './web/initialize';
import { decodeIdToken } from './web/jwt';
import { loadGsi } from './web/loadGsi';
import { runPrompt, type PromptResult } from './web/prompt';
import { state } from './web/state';
import {
  forgetSession,
  forgetSignIn,
  getRememberedUserId,
  hasRememberedSignIn,
  loadSession,
} from './web/storage';
import type { WebConfigureParams } from './web/types';

const configure = async (params: WebConfigureParams): Promise<void> => {
  const { webClientId, hostedDomain, web = {} } = params;

  let accounts: GoogleAccounts;
  try {
    if (!webClientId?.trim()) {
      throw createErrorResponse(
        GoogleAuthErrorCodes.EMPTY_CLIENT_ID,
        'webClientId is required on the web: pass the client ID of your "Web application" OAuth client'
      );
    }
    accounts = await loadGsi({ injectScript: web.loadScript !== false });
  } catch (error) {
    // Mounted buttons report it, and so do the ones mounted later
    state.configureError = error;
    state.initializeListeners.forEach((listener) => listener());
    throw error;
  }

  state.accounts = accounts;
  state.configureError = null;
  setIdConfig({
    client_id: webClientId,
    // One callback for every ID token: One Tap, automatic sign-in and the button
    callback: (response) => state.onCredential(response),
    auto_select: web.autoSelect,
    hd: hostedDomain,
    context: web.context,
    cancel_on_tap_outside: web.cancelOnTapOutside,
    itp_support: web.itpSupport,
    use_fedcm_for_button: web.useFedcmForButton,
  } satisfies IdConfiguration);
  state.config = params;
  if (web.persistSession) {
    // A session from before the reload, if its ID token is still valid
    state.lastCredential ??= loadSession();
  } else {
    // The app turned the option off: drop what an earlier version stored
    forgetSession();
  }
  dropSessionOutsideHostedDomain();
  // Google Identity Services resets its configuration on each call, so this
  // runs once per configure()
  initialize();
};

/**
 * Signs out a session the hosted domain doesn't allow: one restored after a
 * reload, or one from before configure() set or changed the domain. Google
 * checks the domain only when the user picks an account.
 */
const dropSessionOutsideHostedDomain = () => {
  const credential = state.lastCredential;
  if (!credential) {
    return;
  }
  let hd: string | undefined;
  try {
    hd = decodeIdToken(credential.idToken).hd;
  } catch {
    // A stored token that isn't a JWT can't prove its domain
    hd = undefined;
  }
  if (!isAllowedByHostedDomain(hd)) {
    // Automatic sign-in would otherwise pick the same account again
    state.accounts?.id.disableAutoSelect();
    clearSession();
  }
};

state.onCredential = handleCredential;

const NO_CREDENTIAL = { type: 'noSavedCredentialFound', data: null } as const;

/** The current session as a sign-in response, if its ID token is valid. */
const validSession = (): SignInResponse | null => {
  const credential = state.lastCredential;
  if (!credential || Date.now() >= credential.expiresAt) {
    return null;
  }
  return {
    type: 'success',
    data: {
      idToken: credential.idToken,
      accessToken: null,
      user: credential.user,
    },
  };
};

/**
 * Returns a valid session, or shows One Tap only when someone signed in on
 * this browser before. The configuration and in-progress checks come first,
 * so an unconfigured or busy module reports that rather than "no saved
 * credential".
 */
const silentPrompt = ({
  nonce,
  loginHint,
}: SignInOptions): Promise<PromptResult> => {
  try {
    requireAccounts();
  } catch (error) {
    return Promise.reject(error);
  }
  if (state.pending) {
    return Promise.reject(
      createErrorResponse(
        GoogleAuthErrorCodes.IN_PROGRESS,
        'A sign-in is already in progress'
      )
    );
  }
  const session = nonce ? null : validSession();
  if (session) {
    return Promise.resolve(session);
  }
  if (!hasRememberedSignIn()) {
    return Promise.resolve(NO_CREDENTIAL);
  }
  return runPrompt({ autoSelect: true, nonce, loginHint });
};

const notSignedIn = () =>
  createErrorResponse(
    GoogleAuthErrorCodes.NOT_SIGNED_IN,
    'No user is signed in'
  );

/** The tokens of the current session, or NOT_SIGNED_IN. */
const currentTokens = () => {
  const credential = state.lastCredential;
  if (!credential) {
    throw notSignedIn();
  }
  return {
    idToken: credential.idToken,
    accessToken: null,
    // The ID token's expiry, as on Android: the web has no access token at
    // sign-in
    expiresAt: credential.expiresAt,
  };
};

/** Forgets the session in memory and in this browser. */
const clearSession = () => {
  state.lastCredential = null;
  forgetSignIn();
};

const GoogleAuthWeb: Spec = {
  configure,

  signIn: (options): Promise<PromptResult> => {
    const mode = state.config?.credentialManagerMode;
    if (mode === 'interactive') {
      return notImplemented(
        'signIn',
        "credentialManagerMode: 'interactive' is not available on the web: Google's account picker opens only from a click on Google's own button. Render <GoogleAuthButton>, which draws it"
      );
    }
    // Restore the session when its ID token is still valid, as on native. A
    // nonce needs a new ID token.
    const session = options.nonce ? null : validSession();
    if (session) {
      return Promise.resolve(session);
    }
    return mode === 'silent'
      ? silentPrompt(options)
      : runPrompt({
          autoSelect: true,
          nonce: options.nonce,
          loginHint: options.loginHint,
        });
  },
  signInSilently: (options) => silentPrompt(options),
  createAccount: (options) =>
    runPrompt({
      autoSelect: false,
      context: 'signup',
      nonce: options.nonce,
      loginHint: options.loginHint,
    }),
  presentSignIn: () =>
    notImplemented(
      'presentSignIn',
      "presentSignIn() is not available on the web: Google's sign-in dialog opens only from a click on Google's own button. Render <GoogleAuthButton>, which draws it, or call signIn() to show One Tap"
    ),
  // Google Identity Services has no session query: what this browser
  // remembers is the answer
  hasPreviousSignIn: async () =>
    state.lastCredential !== null || hasRememberedSignIn(),

  signOut: async () => {
    // Cancels a One Tap prompt that is open, and stops automatic sign-in,
    // which would otherwise sign the user in again on the next prompt
    state.accounts?.id.cancel();
    state.accounts?.id.disableAutoSelect();
    clearSession();
  },

  getTokens: async () => currentTokens(),
  // The browser gets no refresh token: a new ID token comes from One Tap with
  // automatic sign-in, which may show UI. It never opens a popup.
  refreshTokens: async () => {
    // After a reload without persistSession, only the remembered ID is left
    const previousUserId =
      state.lastCredential?.user.id ?? getRememberedUserId();
    const result = await runPrompt({ autoSelect: true });
    if (result.type !== 'success') {
      throw createErrorResponse(
        GoogleAuthErrorCodes.TOKEN_REFRESH_FAILED,
        'Google did not return a new ID token without the user: sign in again'
      );
    }
    // The user can pick another account in One Tap: that is a new sign-in,
    // which the app learns about from its listeners
    if (previousUserId && result.data.user.id !== previousUserId) {
      notifyListeners(result);
    }
    return currentTokens();
  },
  // No token is held, which both native modules also report as expired
  isTokenExpired: async () =>
    !state.lastCredential || Date.now() >= state.lastCredential.expiresAt,

  requestAuthorization,
  revokeAccess: async () => {
    const accounts = requireAccounts();
    // Google Identity Services revokes by user: the signed-in one, or the one
    // this browser remembers from before a reload
    const userId = state.lastCredential?.user.id ?? getRememberedUserId();
    if (!userId) {
      throw notSignedIn();
    }
    await new Promise<void>((resolve, reject) => {
      accounts.id.revoke(userId, (response) => {
        if (response.successful) {
          resolve();
        } else {
          reject(
            createErrorResponse(
              GoogleAuthErrorCodes.REVOKE_ACCESS_ERROR,
              response.error || 'Google could not revoke access'
            )
          );
        }
      });
    });
    accounts.id.disableAutoSelect();
    clearSession();
  },
  // The web keeps no access token cache yet: nothing to clear, as on iOS
  clearCachedAccessToken: async () => {},

  // Read from the ID token of this page's sign-in. After a reload, null until
  // the user signs in again: Google Identity Services can't be asked.
  getCurrentUser: async () => state.lastCredential?.user ?? null,

  // Whether Google Identity Services has loaded. Like Android, resolves false
  // rather than rejecting.
  checkPlayServices: async () => ({ isAvailable: !!getGoogleAccounts() }),

  // App Check of GoogleSignIn exists on iOS only
  enableAppCheck: async () => {},
};

export default GoogleAuthWeb;
