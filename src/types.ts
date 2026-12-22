/**
 * The types that the native and web code share. Import them from here.
 *
 * They are declared in NativeGoogleAuth.ts, because React Native's codegen
 * reads only the types in the file of the spec. Neither file may get a `.web`
 * or `.native` version: projects that resolve those suffixes first (TypeScript's
 * `moduleSuffixes`) would lose the types.
 *
 * Only types come from NativeGoogleAuth.ts, which looks up the native module
 * when it loads and so can't load on the web.
 */
export type {
  ConfigureParams,
  SignInOptions,
  AppCheckParams,
  User,
  SignInResponse,
  NoSavedCredentialFound,
  CancelledResponse,
  OneTapResponse,
  ExplicitSignInResponse,
  GetTokensResponse,
  RefreshTokensResponse,
  RequestAuthorizationParams,
  AuthorizationResponse,
  AuthorizationResult,
  PlayServicesInfo,
  Spec,
} from './NativeGoogleAuth';

/**
 * Predefined OAuth 2.0 scopes for Google APIs
 * Use these constants for type safety and better developer experience
 *
 * NativeGoogleAuth.ts declares the same enum for codegen, and the web can't
 * load that file. A test keeps the two equal.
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
