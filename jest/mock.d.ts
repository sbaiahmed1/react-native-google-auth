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
  | 'checkPlayServices'
  | 'enableAppCheck';

/**
 * The part of a `jest.fn()` that tests use to set answers and read calls.
 * Declared here so that these types do not depend on `@types/jest` being
 * installed and enabled in your project.
 */
export interface GoogleAuthMockFunction {
  (...args: any[]): any;
  mock: { calls: any[][]; results: { type: string; value: any }[] };
  mockClear(): this;
  mockReset(): this;
  mockImplementation(implementation: (...args: any[]) => any): this;
  mockImplementationOnce(implementation: (...args: any[]) => any): this;
  mockReturnValue(value: any): this;
  mockReturnValueOnce(value: any): this;
  mockResolvedValue(value: any): this;
  mockResolvedValueOnce(value: any): this;
  mockRejectedValue(value: any): this;
  mockRejectedValueOnce(value: any): this;
}

/** The native module mock: one `jest.fn()` per native method. */
export declare const mockGoogleAuthNativeModule: Record<
  GoogleAuthNativeMethod,
  GoogleAuthMockFunction
>;
