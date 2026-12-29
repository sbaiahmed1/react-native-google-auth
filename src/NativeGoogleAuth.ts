import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

// The spec for React Native's codegen, with every type it uses: codegen doesn't
// follow imports. The rest of the library imports these types from ./types.
// Don't add a `.web` or `.native` version of this file: see ./types.

/**
 * Predefined OAuth 2.0 scopes for Google APIs
 * Codegen reads this copy. The library exports the one in ./types, and a test
 * keeps the two equal.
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

export interface ConfigureParams {
  /**
   * Web application client ID from Google Cloud Console.
   * Used as the server client ID for Android sign-in (Credential Manager)
   * and for server-side verification on iOS.
   * If not provided on Android, it is detected from the
   * `google_auth_web_client_id` / `default_web_client_id` string resources.
   */
  webClientId?: string;

  /**
   * iOS client ID from Google Cloud Console
   * If not provided, will automatically detect from:
   * 1. GIDClientID key in Info.plist
   * 2. CLIENT_ID key in GoogleService-Info.plist
   */
  iosClientId?: string;

  /**
   * @deprecated Use `webClientId`. Kept for backwards compatibility: when set,
   * it must contain the Web application client ID (not the Android OAuth
   * client ID), and it is used instead of `webClientId` on Android.
   */
  androidClientId?: string;

  /**
   * OAuth 2.0 scopes to request during sign-in
   * Use GoogleAuthScopes enum for type safety or provide custom scope strings
   * Examples: [GoogleAuthScopes.DRIVE, GoogleAuthScopes.EMAIL] or ['https://www.googleapis.com/auth/drive', 'email']
   */
  scopes?: (GoogleAuthScopes | string)[];

  /**
   * G Suite hosted domain for domain-restricted sign-in
   * Only users from this domain will be allowed to sign in. An account of
   * another domain rejects with `HOSTED_DOMAIN_MISMATCH`: one picked in the
   * Android bottom sheet, or one restored from an earlier sign-in.
   */
  hostedDomain?: string;

  /**
   * @deprecated This option has no effect. To get a server auth code, call
   * `GoogleAuth.requestAuthorization({ scopes, offlineAccess: true })`.
   */
  offlineAccess?: boolean;

  /**
   * @deprecated This option has no effect. Use `forceConsent` in
   * `GoogleAuth.requestAuthorization()`.
   */
  forceCodeForRefreshToken?: boolean;

  /**
   * @deprecated Not implemented: this option has no effect on either platform.
   * Pass `loginHint` to the sign-in call instead.
   */
  accountName?: string;

  /**
   * Size in pixels of the profile photo URL returned in `user.photo`.
   * Default: 120
   * @platform iOS
   */
  profileImageSize?: number;

  /**
   * OpenID 2.0 realm, for apps migrating users from OpenID 2.0.
   * @platform iOS
   */
  openIdRealm?: string;

  /**
   * Force the account picker to show even if a user is already signed in
   * When true, skips silent sign-in and always shows the account selection UI
   * Useful when you want users to explicitly choose between multiple Google accounts
   * Default: false
   * @platform iOS
   */
  forceAccountPicker?: boolean;

  /**
   * Turns on signing in through the browser, for Android devices without
   * Google Play services, such as Huawei phones. Pass the client ID of your
   * **Android** OAuth client, with "Custom URI scheme" enabled under its
   * advanced settings in the Google Cloud console.
   *
   * Without this option, sign-in rejects on those devices. With it, the
   * library opens Google's sign-in page in a browser tab there. The ID token
   * of a browser sign-in has the web client ID as its audience, as on other
   * devices, when this client and the web client are in the same Google Cloud
   * project. With clients of two projects, the audience is this client ID,
   * and the library logs a warning at `configure()`.
   * @platform Android
   */
  androidBrowserClientId?: string;

  /**
   * When the browser sign-in is used:
   * - 'fallback': only on devices without Google Play services (default)
   * - 'always': on every Android device
   * @platform Android
   */
  androidBrowserMode?: 'fallback' | 'always';

  /**
   * The address Google redirects to after a browser sign-in. The default is
   * the Android client ID with its parts in reverse order, followed by
   * `:/oauth2redirect`, which is what the Expo config plugin registers.
   * @platform Android
   */
  androidBrowserRedirectUri?: string;

  /**
   * How signIn() behaves:
   * - 'silent': only restore an account that already signed in to this app,
   *   without showing any UI. Resolves `noSavedCredentialFound` when there is none.
   * - 'interactive': always show the Google account picker
   * - 'auto': try silent sign-in first, fall back to interactive (default)
   *
   * The name comes from Android's Credential Manager; iOS honors the same
   * modes using GoogleSignIn's restorePreviousSignIn.
   * Default: 'auto'
   */
  credentialManagerMode?: 'silent' | 'interactive' | 'auto';
}

export interface SignInOptions {
  /**
   * A nonce to put in the ID token (its `nonce` claim), which your backend
   * checks to make sure the token was issued for this sign-in. Pass the value
   * your auth provider expects: some want the raw nonce, others its SHA-256
   * hash.
   *
   * On iOS a restored session cannot carry a new nonce. With a nonce,
   * `signInSilently()` resolves `noSavedCredentialFound` and `signIn()` shows
   * the sign-in screen. With `credentialManagerMode: 'silent'`, which never
   * shows UI, `signIn({ nonce })` resolves `noSavedCredentialFound` too: use
   * `presentSignIn({ nonce })` there.
   */
  nonce?: string;

  /**
   * The email address, or the `sub` of an earlier ID token, of the account to
   * suggest. Google preselects it or fills it in, and the user can still
   * pick another account. A restored session is returned as it is.
   *
   * Used by the sign-in screen on iOS, by One Tap on the web, and by the
   * browser sign-in on Android. Android's account sheet takes no hint.
   */
  loginHint?: string;
}

export interface AppCheckParams {
  /**
   * The iOS API key of your Google Cloud project. With it, App Check uses its
   * debug provider, for simulators and CI. Leave it out in release builds,
   * which then use App Attest.
   */
  debugProviderApiKey?: string;
}

export interface User {
  /**
   * Google's stable, unique identifier for the account (the `sub` claim of
   * the ID token). Use this, not the email, as the key for a user.
   */
  id: string;
  name: string | null;
  email: string;
  photo: string | null;
  familyName: string | null;
  givenName: string | null;
}

export interface SignInResponse {
  type: 'success';
  data: {
    idToken: string;
    accessToken: string | null;
    user: User;
  };
}

/**
 * No account has signed in to this app before. Returned with
 * `credentialManagerMode: 'silent'`.
 */
export interface NoSavedCredentialFound {
  type: 'noSavedCredentialFound';
  data: null;
}

export interface CancelledResponse {
  type: 'cancelled';
  data: null;
}

export type OneTapResponse =
  | SignInResponse
  | NoSavedCredentialFound
  | CancelledResponse;

/** Result of a sign-in that always shows Google's sign-in UI. */
export type ExplicitSignInResponse = SignInResponse | CancelledResponse;

export interface GetTokensResponse {
  idToken: string;
  accessToken: string | null; // null on Android due to Credential Manager API limitations
  expiresAt?: number; // Unix timestamp when token expires
}

export interface RefreshTokensResponse {
  idToken: string;
  accessToken: string | null; // null on Android due to Credential Manager API limitations
  expiresAt?: number;
}

export interface RequestAuthorizationParams {
  /**
   * OAuth 2.0 scopes to request access for, e.g.
   * [GoogleAuthScopes.DRIVE_READONLY]. Must not be empty.
   */
  scopes: (GoogleAuthScopes | string)[];

  /**
   * Also return a server auth code, which a backend can exchange for a
   * refresh token. Needs a web client ID (`webClientId`, or one configured
   * natively).
   *
   * On iOS a server auth code is returned whenever a web client ID is
   * configured, and only when the user is asked for consent.
   *
   * On the web the result then has a server auth code and no access token.
   */
  offlineAccess?: boolean;

  /**
   * With `offlineAccess`, ask for consent again so that Google issues a new
   * refresh token, even if the user already granted the scopes.
   * @platform Android
   */
  forceConsent?: boolean;
}

export interface AuthorizationResponse {
  type: 'success';
  data: {
    /** Short-lived OAuth 2.0 access token for the granted scopes. */
    accessToken: string | null;
    /** All scopes the user has granted to the app so far. */
    grantedScopes: string[];
    /** Present when offline access was requested and consent was given. */
    serverAuthCode: string | null;
  };
}

export type AuthorizationResult = AuthorizationResponse | CancelledResponse;

// What the Spec below declares for the responses above. React Native 0.88's
// codegen rejects a bare `null` type, and that error stops code generation for
// every library in the app, so these allow undefined too. The native modules
// always resolve null, and index.tsx returns the exact public types.
interface NativeNoSavedCredentialFound {
  type: 'noSavedCredentialFound';
  data: null | undefined;
}

interface NativeCancelledResponse {
  type: 'cancelled';
  data: null | undefined;
}

type NativeOneTapResponse =
  | SignInResponse
  | NativeNoSavedCredentialFound
  | NativeCancelledResponse;

type NativeExplicitSignInResponse = SignInResponse | NativeCancelledResponse;

type NativeAuthorizationResult =
  | AuthorizationResponse
  | NativeCancelledResponse;

export interface PlayServicesInfo {
  isAvailable: boolean;
  status?: number;
}

export interface Spec extends TurboModule {
  // Configuration
  configure(params: ConfigureParams): Promise<void>;

  // Sign-in methods
  signIn(options: SignInOptions): Promise<NativeOneTapResponse>;
  signInSilently(options: SignInOptions): Promise<NativeOneTapResponse>;
  createAccount(options: SignInOptions): Promise<NativeOneTapResponse>;
  presentSignIn(options: SignInOptions): Promise<NativeExplicitSignInResponse>;
  hasPreviousSignIn(): Promise<boolean>;

  // Sign-out
  signOut(): Promise<void>;

  // Token management
  getTokens(): Promise<GetTokensResponse>;
  refreshTokens(): Promise<RefreshTokensResponse>;
  isTokenExpired(): Promise<boolean>;

  // Authorization (access to Google APIs)
  requestAuthorization(
    params: RequestAuthorizationParams
  ): Promise<NativeAuthorizationResult>;

  // Revoke the app's access to the account, and clear a cached access token
  revokeAccess(): Promise<void>;
  clearCachedAccessToken(token: string): Promise<void>;

  // Profile management
  getCurrentUser(): Promise<User | null>;

  // Utility methods
  checkPlayServices(showErrorDialog?: boolean): Promise<PlayServicesInfo>;

  // App Check for Google's sign-in endpoints (iOS)
  enableAppCheck(params: AppCheckParams): Promise<void>;

  // Legacy method for testing
}

export default TurboModuleRegistry.getEnforcing<Spec>('GoogleAuth');
