/**
 * The web version of the native module. On react-native-web, Metro loads this
 * file in place of NativeGoogleAuth.ts, so the package imports without a
 * TurboModule. Codegen ignores files with a platform suffix.
 *
 * Sign-in on the web is built on Google Identity Services. Until it is, every
 * method that needs it rejects with NOT_IMPLEMENTED.
 */
import type { Spec } from './NativeGoogleAuth';
import { notImplemented } from './web/errors';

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

const GoogleAuthWeb: Spec = {
  configure: () => notImplemented('configure'),

  signIn: () => notImplemented('signIn'),
  signInSilently: () => notImplemented('signInSilently'),
  createAccount: () => notImplemented('createAccount'),
  presentSignIn: () => notImplemented('presentSignIn'),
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

  // Google Identity Services isn't loaded yet. Android also resolves false here
  // rather than rejecting.
  checkPlayServices: async () => ({ isAvailable: false }),
};

export default GoogleAuthWeb;
