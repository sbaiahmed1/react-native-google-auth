/**
 * Compiled against the built package by `yarn typecheck:consumer`, once as
 * usual and once resolving `.web` files first. Never run.
 */
import {
  GoogleAuth,
  GoogleAuthButton,
  GoogleAuthScopes,
  isCancelledResponse,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse,
} from 'react-native-google-auth';
import type {
  AppCheckParams,
  AuthorizationResponse,
  AuthorizationResult,
  CancelledResponse,
  ConfigureParams,
  ExplicitSignInResponse,
  GetTokensResponse,
  GoogleAuthButtonProps,
  GoogleAuthButtonShape,
  GoogleAuthButtonSize,
  GoogleAuthButtonTheme,
  GoogleAuthButtonVariant,
  GoogleAuthErrorCode,
  GoogleAuthStatusCode,
  NoSavedCredentialFound,
  OneTapResponse,
  PlayServicesInfo,
  RefreshTokensResponse,
  RequestAuthorizationParams,
  SignInListener,
  SignInOptions,
  SignInResponse,
  User,
  WebConfigureParams,
  WebOptions,
} from 'react-native-google-auth';
import {
  mockGoogleAuthNativeModule,
  mockSignInResponse,
  mockUser,
} from 'react-native-google-auth/jest-mock';

// A type that doesn't resolve is `any`, which every other check accepts.
type IsAny<T> = 0 extends 1 & T ? true : false;
type AnyKeys<T> = { [K in keyof T]: IsAny<T[K]> extends true ? K : never };

/** Every type the package exports. */
interface PublicTypes {
  AppCheckParams: AppCheckParams;
  AuthorizationResponse: AuthorizationResponse;
  AuthorizationResult: AuthorizationResult;
  CancelledResponse: CancelledResponse;
  ConfigureParams: ConfigureParams;
  ExplicitSignInResponse: ExplicitSignInResponse;
  GetTokensResponse: GetTokensResponse;
  GoogleAuthButtonProps: GoogleAuthButtonProps;
  GoogleAuthButtonShape: GoogleAuthButtonShape;
  GoogleAuthButtonSize: GoogleAuthButtonSize;
  GoogleAuthButtonTheme: GoogleAuthButtonTheme;
  GoogleAuthButtonVariant: GoogleAuthButtonVariant;
  GoogleAuthErrorCode: GoogleAuthErrorCode;
  GoogleAuthScopes: GoogleAuthScopes;
  GoogleAuthStatusCode: GoogleAuthStatusCode;
  NoSavedCredentialFound: NoSavedCredentialFound;
  OneTapResponse: OneTapResponse;
  PlayServicesInfo: PlayServicesInfo;
  RefreshTokensResponse: RefreshTokensResponse;
  RequestAuthorizationParams: RequestAuthorizationParams;
  SignInListener: SignInListener;
  SignInOptions: SignInOptions;
  SignInResponse: SignInResponse;
  User: User;
  WebConfigureParams: WebConfigureParams;
  WebOptions: WebOptions;
}

type Unresolved = AnyKeys<PublicTypes>[keyof PublicTypes];
// Fails with the names of the types that are `any`
export const unresolved = (name: Unresolved): never => name;

export const readType = (response: ExplicitSignInResponse) => response.type;

export const narrow = (response: OneTapResponse): string => {
  if (isSuccessResponse(response)) {
    return response.data.user.email;
  }
  if (isCancelledResponse(response)) {
    const cancelled: CancelledResponse = response;
    return cancelled.type;
  }
  if (isNoSavedCredentialFoundResponse(response)) {
    return response.type;
  }
  // Every response was handled above
  const rest: never = response;
  return rest;
};

export const signIn = async (): Promise<string> => {
  await GoogleAuth.configure({ scopes: [GoogleAuthScopes.EMAIL, 'profile'] });
  const response = await GoogleAuth.presentSignIn();
  // @ts-expect-error: a sign-in result has no such field
  response.missing;
  return narrow(response);
};

export const button = (
  <GoogleAuthButton
    theme="dark"
    onPress={signIn}
    onSignIn={(response) => response.data.idToken}
  />
);

// @ts-expect-error: not a theme
export const badTheme = <GoogleAuthButton theme="purple" />;

export const mocks: [User, SignInResponse] = [mockUser, mockSignInResponse];
mockGoogleAuthNativeModule.signIn.mockResolvedValueOnce(mockSignInResponse);
