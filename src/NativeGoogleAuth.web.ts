/**
 * The web version of the native module. On react-native-web, Metro loads this
 * file in place of NativeGoogleAuth.ts, so the package imports without a
 * TurboModule. Codegen ignores files with a platform suffix.
 *
 * Sign-in on the web is built on Google Identity Services. The methods it
 * doesn't cover yet reject with NOT_IMPLEMENTED.
 */
import type { Spec } from './NativeGoogleAuth';
import { createErrorResponse, GoogleAuthErrorCodes } from './errors';
import { handleCredential } from './web/credentials';
import { notImplemented } from './web/errors';
import { getGoogleAccounts, type IdConfiguration } from './web/gsi';
import { initialize, setIdConfig } from './web/initialize';
import { loadGsi } from './web/loadGsi';
import { runPrompt, type PromptResult } from './web/prompt';
import { state } from './web/state';
import { hasRememberedSignIn } from './web/storage';
import type { WebConfigureParams } from './web/types';

/**
 * A copy of the enum in NativeGoogleAuth.ts. Codegen reads the enum from that
 * file only, and that file looks up the native module when it loads, so the
 * web can't import it. A test keeps the two copies equal.
 */
export enum GoogleAuthScopes {
  // OpenID Connect scopes
  OPENID = 'openid',
  EMAIL = 'email',
  PROFILE = 'profile',

  // Google API scopes
  DRIVE = 'https://www.googleapis.com/auth/drive',
  DRIVE_FILE = 'https://www.googleapis.com/auth/drive.file',
  DRIVE_READONLY = 'https://www.googleapis.com/auth/drive.readonly',
  GMAIL_READONLY = 'https://www.googleapis.com/auth/gmail.readonly',
  GMAIL_MODIFY = 'https://www.googleapis.com/auth/gmail.modify',
  GMAIL_COMPOSE = 'https://www.googleapis.com/auth/gmail.compose',
  CALENDAR = 'https://www.googleapis.com/auth/calendar',
  CALENDAR_READONLY = 'https://www.googleapis.com/auth/calendar.readonly',
  CONTACTS = 'https://www.googleapis.com/auth/contacts',
  CONTACTS_READONLY = 'https://www.googleapis.com/auth/contacts.readonly',
  YOUTUBE = 'https://www.googleapis.com/auth/youtube',
  YOUTUBE_READONLY = 'https://www.googleapis.com/auth/youtube.readonly',
  PHOTOS = 'https://www.googleapis.com/auth/photoslibrary',
  PHOTOS_READONLY = 'https://www.googleapis.com/auth/photoslibrary.readonly',
  SPREADSHEETS = 'https://www.googleapis.com/auth/spreadsheets',
  SPREADSHEETS_READONLY = 'https://www.googleapis.com/auth/spreadsheets.readonly',
  DOCUMENTS = 'https://www.googleapis.com/auth/documents',
  DOCUMENTS_READONLY = 'https://www.googleapis.com/auth/documents.readonly',
  PRESENTATIONS = 'https://www.googleapis.com/auth/presentations',
  PRESENTATIONS_READONLY = 'https://www.googleapis.com/auth/presentations.readonly',
  CLOUD_PLATFORM = 'https://www.googleapis.com/auth/cloud-platform',
  CLOUD_PLATFORM_READONLY = 'https://www.googleapis.com/auth/cloud-platform.read-only',
  USERINFO_EMAIL = 'https://www.googleapis.com/auth/userinfo.email',
  USERINFO_PROFILE = 'https://www.googleapis.com/auth/userinfo.profile',
  PLUS_ME = 'https://www.googleapis.com/auth/plus.me',
  ANALYTICS = 'https://www.googleapis.com/auth/analytics',
  ANALYTICS_READONLY = 'https://www.googleapis.com/auth/analytics.readonly',
  ADWORDS = 'https://www.googleapis.com/auth/adwords',
  BLOGGER = 'https://www.googleapis.com/auth/blogger',
  FITNESS_ACTIVITY_READ = 'https://www.googleapis.com/auth/fitness.activity.read',
  FITNESS_BODY_READ = 'https://www.googleapis.com/auth/fitness.body.read',
  FITNESS_LOCATION_READ = 'https://www.googleapis.com/auth/fitness.location.read',
}

const configure = async (params: WebConfigureParams): Promise<void> => {
  const { webClientId, hostedDomain, web = {} } = params;
  if (!webClientId?.trim()) {
    throw createErrorResponse(
      GoogleAuthErrorCodes.EMPTY_CLIENT_ID,
      'webClientId is required on the web: pass the client ID of your "Web application" OAuth client'
    );
  }

  const accounts = await loadGsi({ injectScript: web.loadScript !== false });

  state.accounts = accounts;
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
  // Google Identity Services resets its configuration on each call, so this
  // runs once per configure()
  initialize();
};

state.onCredential = handleCredential;

const NO_CREDENTIAL = { type: 'noSavedCredentialFound', data: null } as const;

const GoogleAuthWeb: Spec = {
  configure,

  signIn: (options): Promise<PromptResult> => {
    if (state.config?.credentialManagerMode === 'interactive') {
      return notImplemented(
        'signIn',
        "credentialManagerMode: 'interactive' is not available on the web: no API opens Google's account picker. Render <GoogleAuthButton> instead"
      );
    }
    return runPrompt({ autoSelect: true, nonce: options.nonce });
  },
  signInSilently: async (options): Promise<PromptResult> => {
    // Nobody signed in on this browser: don't show One Tap
    if (!hasRememberedSignIn()) {
      return NO_CREDENTIAL;
    }
    return runPrompt({ autoSelect: true, nonce: options.nonce });
  },
  createAccount: (options) =>
    runPrompt({ autoSelect: false, context: 'signup', nonce: options.nonce }),
  presentSignIn: () =>
    notImplemented(
      'presentSignIn',
      "presentSignIn() is not available on the web: no API opens Google's sign-in dialog. Render <GoogleAuthButton> instead"
    ),
  hasPreviousSignIn: () => notImplemented('hasPreviousSignIn'),

  signOut: () => notImplemented('signOut'),

  getTokens: () => notImplemented('getTokens'),
  refreshTokens: () => notImplemented('refreshTokens'),
  // No token is held, which both native modules also report as expired
  isTokenExpired: async () => true,

  requestAuthorization: () => notImplemented('requestAuthorization'),
  revokeAccess: () => notImplemented('revokeAccess'),
  clearCachedAccessToken: () => notImplemented('clearCachedAccessToken'),

  getCurrentUser: () => notImplemented('getCurrentUser'),

  // Whether Google Identity Services has loaded. Like Android, resolves false
  // rather than rejecting.
  checkPlayServices: async () => ({ isAvailable: !!getGoogleAccounts() }),
};

export default GoogleAuthWeb;
