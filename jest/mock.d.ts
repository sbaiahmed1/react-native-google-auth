import type {
  AuthorizationResponse,
  GetTokensResponse,
  PlayServicesInfo,
  SignInResponse,
  User,
} from 'react-native-google-auth';

export declare const mockUser: User;
export declare const mockIdToken: string;
export declare const mockAccessToken: string;
export declare const mockSignInResponse: SignInResponse;
export declare const mockTokens: GetTokensResponse;
export declare const mockAuthorizationResponse: AuthorizationResponse;
export declare const mockPlayServicesInfo: PlayServicesInfo;

export type GoogleAuthNativeMethod =
  | 'configure'
  | 'signIn'
  | 'signInSilently'
  | 'createAccount'
  | 'presentSignIn'
  | 'hasPreviousSignIn'
  | 'signOut'
  | 'revokeAccess'
  | 'clearCachedAccessToken'
  | 'getTokens'
  | 'refreshTokens'
  | 'isTokenExpired'
  | 'requestAuthorization'
  | 'getCurrentUser'
  | 'checkPlayServices';

/** The native module mock: one `jest.fn()` per native method. */
export declare const mockGoogleAuthNativeModule: Record<
  GoogleAuthNativeMethod,
  jest.Mock
>;
