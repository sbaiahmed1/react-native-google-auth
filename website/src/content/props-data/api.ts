import type { CompatRow, FactRow, PropRow } from './types';

export const configureOptions: PropRow[] = [
  {
    name: 'webClientId',
    type: 'string',
    default: 'from your project setup',
    description: 'Sets the web client ID. Android signs in with it, and on iOS it becomes the audience of the ID token.',
  },
  {
    name: 'iosClientId',
    type: 'string',
    default: 'from your project setup',
    platform: ['iOS'],
    description: 'Sets the iOS client ID.',
  },
  {
    name: 'hostedDomain',
    type: 'string',
    default: 'none',
    description: 'Accepts only accounts of this Google Workspace domain.',
  },
  {
    name: 'scopes',
    type: 'string[]',
    default: '[]',
    platform: ['iOS'],
    description: 'Asks for these scopes during sign-in. On Android, ask for scopes with `requestAuthorization()`.',
  },
  {
    name: 'credentialManagerMode',
    type: "'auto' | 'silent' | 'interactive'",
    default: "'auto'",
    description:
      "Sets what `signIn()` does. `'auto'` restores a session or shows the dialog, `'silent'` only restores a session, and `'interactive'` always shows the dialog. With `'silent'`, iOS shows nothing, and Android can show a sheet with the accounts that already signed in, which resolves `cancelled` when the user closes it.",
  },
  {
    name: 'forceAccountPicker',
    type: 'boolean',
    default: 'false',
    platform: ['iOS'],
    description: 'Makes `signIn()` always show the sign-in screen.',
  },
  {
    name: 'profileImageSize',
    type: 'number',
    default: '120',
    platform: ['iOS'],
    description: 'Sets the size in pixels of the photo in `user.photo`.',
  },
  {
    name: 'openIdRealm',
    type: 'string',
    default: 'none',
    platform: ['iOS'],
    description: 'Sets the OpenID 2.0 realm, for apps that migrate users from OpenID 2.0.',
  },
  {
    name: 'androidBrowserClientId',
    type: 'string',
    default: 'from the Expo config plugin',
    platform: ['Android'],
    description:
      'Turns on the browser sign-in for devices without Google Play services. Pass the Android client ID that has the custom URI scheme enabled.',
  },
  {
    name: 'androidBrowserMode',
    type: "'fallback' | 'always'",
    default: "'fallback'",
    platform: ['Android'],
    description:
      "Sets when the browser sign-in is used. `'fallback'` uses it only on devices without Google Play services, and `'always'` uses it on every Android device.",
  },
  {
    name: 'androidBrowserRedirectUri',
    type: 'string',
    default: 'the Android client ID in reverse order, then `:/oauth2redirect`',
    platform: ['Android'],
    description: 'Sets the address Google sends the user back to after a browser sign-in.',
  },
  {
    name: 'androidClientId',
    type: 'string',
    default: 'none',
    platform: ['Android'],
    description: 'Does the same as `webClientId` on Android. It is deprecated, so use `webClientId`.',
  },
];

export const signInOptions: PropRow[] = [
  {
    name: 'nonce',
    type: 'string',
    default: 'none',
    description: 'Puts this value in the ID token as the `nonce` claim.',
  },
];

export const authorizationParams: PropRow[] = [
  {
    name: 'scopes',
    type: 'string[]',
    default: 'required',
    description: 'Lists the scopes to ask for. It must not be empty.',
  },
  {
    name: 'offlineAccess',
    type: 'boolean',
    default: 'false',
    description:
      'Returns a `serverAuthCode` as well. It needs a web client ID. On iOS, the code is `null` when the user already granted every scope.',
  },
  {
    name: 'forceConsent',
    type: 'boolean',
    default: 'false',
    platform: ['Android'],
    description: 'Asks for consent again, so that Google issues a new refresh token. It applies with `offlineAccess`.',
  },
];

export const buttonProps: PropRow[] = [
  {
    name: 'theme',
    type: "'light' | 'dark' | 'neutral'",
    default: "'light'",
    description: 'Sets the colors of the button.',
  },
  {
    name: 'shape',
    type: "'rectangular' | 'pill'",
    default: "'rectangular'",
    description: 'Sets the corners of the button.',
  },
  {
    name: 'variant',
    type: "'standard' | 'icon'",
    default: "'standard'",
    description: 'Shows the logo with the label, or the logo only.',
  },
  {
    name: 'label',
    type: 'string',
    default: "'Sign in with Google'",
    description: 'Sets the text of the button and its accessibility label.',
  },
  {
    name: 'style',
    type: 'ViewStyle',
    default: 'none',
    description: 'Styles the button container, for example with a margin or a width.',
  },
  {
    name: 'textStyle',
    type: 'TextStyle',
    default: 'none',
    description: 'Styles the label, for example with a font family.',
  },
];

export const pluginOptions: PropRow[] = [
  {
    name: 'iosClientId',
    type: 'string',
    default: 'from GoogleService-Info.plist',
    description: 'Sets the iOS client ID.',
  },
  {
    name: 'webClientId',
    type: 'string',
    default: 'from google-services.json',
    description: 'Sets the web client ID. The plugin gives it to iOS only when you pass it here.',
  },
  {
    name: 'androidBrowserClientId',
    type: 'string',
    default: 'none',
    description:
      'Turns on the browser sign-in for Android devices without Google Play services, and registers the redirect scheme of this Android client ID.',
  },
  {
    name: 'iosUrlScheme',
    type: 'string',
    default: 'the iOS client ID in reverse order',
    description: 'Sets the URL scheme that brings the user back to your app on iOS.',
  },
  {
    name: 'googleServicesFile',
    type: 'string',
    default: "'./google-services.json'",
    description: 'Sets the path of `google-services.json`, from the project root.',
  },
  {
    name: 'iosGoogleServicesFile',
    type: 'string',
    default: "'./GoogleService-Info.plist'",
    description: 'Sets the path of `GoogleService-Info.plist`, from the project root.',
  },
];

export const methodRows: FactRow[] = [
  { label: '`configure(options)`', cells: ['Sets the client IDs and options. Call it before any other method.'] },
  { label: '`signIn(options?)`', cells: ['Restores the previous session, or shows the sign-in dialog. Resolves a sign-in result.'] },
  { label: '`signInSilently(options?)`', cells: ['Signs in an account that already signed in to the app. Resolves a sign-in result.'] },
  { label: '`createAccount(options?)`', cells: ['Offers every Google account on the device. Resolves a sign-in result.'] },
  { label: '`presentSignIn(options?)`', cells: ['Shows the sign-in dialog. Resolves a `success` or `cancelled` result.'] },
  { label: '`hasPreviousSignIn()`', cells: ['Resolves `true` when a session can be restored.'] },
  { label: '`getCurrentUser()`', cells: ['Resolves the signed-in user, or `null`.'] },
  { label: '`getTokens()`', cells: ['Resolves `idToken`, `accessToken` and, when known, `expiresAt`.'] },
  { label: '`refreshTokens()`', cells: ['Renews the tokens, then resolves them like `getTokens()`.'] },
  {
    label: '`isTokenExpired()`',
    cells: [
      'Resolves `true` when the token has expired or no user is signed in. It checks the access token on iOS and the ID token on Android.',
    ],
  },
  {
    label: '`requestAuthorization(params)`',
    cells: ['Asks for access to Google APIs. Resolves `accessToken`, `grantedScopes` and `serverAuthCode`, or a `cancelled` result.'],
  },
  { label: '`clearCachedAccessToken(token)`', cells: ['Removes an access token from the cache on Android. Does nothing on iOS.'] },
  { label: '`signOut()`', cells: ['Forgets the session on the device.'] },
  { label: '`revokeAccess()`', cells: ["Removes the app's access to the account, then signs the user out."] },
  {
    label: '`checkPlayServices(showErrorDialog?)`',
    cells: [
      "Resolves `{ isAvailable, status }` on Android, and can show Google's dialog to fix the problem. Resolves `{ isAvailable: true }` on iOS.",
    ],
  },
];

export const resultRows: FactRow[] = [
  { label: "`'success'`", cells: ['The user is signed in.', 'Contains `idToken`, `accessToken` and `user`.'] },
  { label: "`'cancelled'`", cells: ['The user closed the dialog.', 'Is `null`.'] },
  { label: "`'noSavedCredentialFound'`", cells: ['No account has signed in to this app before.', 'Is `null`.'] },
];

export const stepRows: FactRow[] = [
  {
    label: '`signInSilently()`',
    cells: [
      'Call it when the app starts.',
      "Signs in an account that already signed in to the app. Doesn't show anything when there is one such account.",
      'Restores the previous sign-in without showing anything.',
    ],
  },
  {
    label: '`createAccount()`',
    cells: [
      'Call it after `signInSilently()` found nothing.',
      'Shows a sheet with every Google account on the device.',
      'Shows the Google sign-in screen.',
    ],
  },
  {
    label: '`presentSignIn()`',
    cells: [
      'Call it when the user taps your sign-in button.',
      'Shows the Sign in with Google dialog, which can also add an account to the device.',
      'Shows the Google sign-in screen.',
    ],
  },
  {
    label: '`hasPreviousSignIn()`',
    cells: [
      'Call it to decide which screen to show first.',
      'Returns `true` when a session is saved on the device.',
      'Returns `true` when a previous sign-in can be restored.',
    ],
  },
];

export const userFields: FactRow[] = [
  { label: '`id`', cells: ['`string`', "Contains Google's stable identifier of the account."] },
  { label: '`email`', cells: ['`string`', 'Contains the email address of the account.'] },
  { label: '`name`', cells: ['`string | null`', 'Contains the full name.'] },
  { label: '`givenName`', cells: ['`string | null`', 'Contains the first name.'] },
  { label: '`familyName`', cells: ['`string | null`', 'Contains the last name.'] },
  { label: '`photo`', cells: ['`string | null`', 'Contains the URL of the profile photo.'] },
];

export const errorRows: FactRow[] = [
  { label: '`NOT_CONFIGURED`', cells: ['Means that a method was called before `configure()`.'] },
  { label: '`INVALID_CONFIG`', cells: ["Means that `configure()` didn't find a client ID, or that an option isn't valid."] },
  { label: '`DEVELOPER_ERROR`', cells: ['Means that the OAuth setup is wrong on Android. The troubleshooting page lists what to check.'] },
  {
    label: '`IN_PROGRESS`',
    cells: ["Means that a call that can't run at the same time is still running. The error handling guide has the rules on each platform."],
  },
  { label: '`NOT_SIGNED_IN`', cells: ['Means that the method needs a signed-in user.'] },
  {
    label: '`SIGN_IN_REQUIRED`, `GET_TOKENS_ERROR`, `REFRESH_FAILED`, `REFRESH_ERROR`',
    cells: [
      "Mean that `getTokens()` or `refreshTokens()` couldn't get tokens on Android, for example because the user closed the account sheet or no account is saved any more. Ask the user to sign in again.",
    ],
  },
  { label: '`TOKEN_REFRESH_ERROR`', cells: ["Means that the tokens couldn't be renewed on iOS."] },
  { label: '`HOSTED_DOMAIN_MISMATCH`', cells: ['Means that the account is outside the configured `hostedDomain`.'] },
  { label: '`INVALID_NONCE`', cells: ["Means that the `nonce` isn't a non-empty string."] },
  { label: '`INVALID_SCOPES_TYPE`', cells: ["Means that `scopes` isn't a non-empty list of strings."] },
  { label: '`AUTHORIZATION_ERROR`', cells: ['Means that `requestAuthorization()` failed.'] },
  {
    label: '`REVOKE_ACCESS_ERROR`',
    cells: [
      "Means that `revokeAccess()` failed. Usually Google didn't revoke the access and the user is still signed in. On Android, it can also mean that Google revoked the access but the saved session couldn't be removed, and the message says so.",
    ],
  },
  { label: '`NO_ACTIVITY`', cells: ["Means that the app isn't in the foreground on Android."] },
  { label: '`NO_VIEW_CONTROLLER`', cells: ['Means that no screen is available to show the dialog on iOS.'] },
  { label: '`NO_BROWSER`', cells: ['Means that no browser could open the sign-in page, on an Android device without Google Play services.'] },
  { label: '`SIGN_IN_ERROR`', cells: ['Means that the sign-in failed for another reason. The message has the details.'] },
];

export const inProgressRows: CompatRow[] = [
  {
    feature: 'A sign-in method',
    ios: 'Rejects while another sign-in, a consent screen or a revoke is running.',
    android: 'Rejects while a revoke is running. Two sign-in calls can run at the same time.',
  },
  {
    feature: '`requestAuthorization()`',
    ios: 'Rejects while a revoke is running. When it has to show the consent screen, it also rejects while a sign-in or another consent screen is running.',
    android: 'Rejects while another authorization is running.',
  },
  {
    feature: '`revokeAccess()`',
    ios: 'Rejects while a sign-in, a consent screen or another revoke is running.',
    android: 'Rejects while a sign-in or another revoke is running.',
  },
];

export const typeRows: FactRow[] = [
  { label: '`ConfigureParams`', cells: ['Describes the options of `configure()`.'] },
  { label: '`SignInOptions`', cells: ['Describes the option of the sign-in methods.'] },
  { label: '`User`', cells: ['Describes the user object.'] },
  { label: '`SignInResponse`, `CancelledResponse`, `NoSavedCredentialFound`', cells: ['Describe the three sign-in results.'] },
  { label: '`OneTapResponse`', cells: ['Describes any of the three sign-in results.'] },
  { label: '`ExplicitSignInResponse`', cells: ['Describes the result of `presentSignIn()`, which is a success or a cancellation.'] },
  {
    label: '`GetTokensResponse`, `RefreshTokensResponse`',
    cells: ['Describe the tokens that `getTokens()` and `refreshTokens()` resolve.'],
  },
  { label: '`RequestAuthorizationParams`', cells: ['Describes the parameters of `requestAuthorization()`.'] },
  {
    label: '`AuthorizationResponse`, `AuthorizationResult`',
    cells: ['Describe a granted authorization, and a granted or cancelled one.'],
  },
  { label: '`PlayServicesInfo`', cells: ['Describes the result of `checkPlayServices()`.'] },
  {
    label: '`GoogleAuthButtonProps`, `GoogleAuthButtonTheme`, `GoogleAuthButtonShape`, `GoogleAuthButtonVariant`',
    cells: ['Describe the props of the button and the values of three of them.'],
  },
  {
    label: '`GoogleAuthErrorCode`, `GoogleAuthStatusCode`',
    cells: ['Describe the values of `GoogleAuthErrorCodes` and `GoogleAuthStatusCodes`.'],
  },
  { label: '`GoogleAuthErrorCodes`', cells: ['Lists every error code.'] },
  { label: '`GoogleAuthStatusCodes`', cells: ['Lists the status names the library uses, such as `NO_SAVED_CREDENTIAL_FOUND`.'] },
  { label: '`GoogleAuthScopes`', cells: ['Has constants for common scopes, such as `EMAIL`, `PROFILE`, `DRIVE_READONLY` and `CALENDAR`.'] },
  {
    label: '`GoogleAuthError`',
    cells: ['Is the error class of the errors the library creates in JavaScript, such as `INVALID_NONCE`.'],
  },
  { label: '`isSuccessResponse(response)`', cells: ['Returns `true` when the sign-in result is a success.'] },
  { label: '`isCancelledResponse(response)`', cells: ['Returns `true` when the user closed the dialog.'] },
  { label: '`isNoSavedCredentialFoundResponse(response)`', cells: ['Returns `true` when no account was found.'] },
  { label: '`isGoogleAuthError(error)`', cells: ['Returns `true` when the error is a `GoogleAuthError`.'] },
  { label: '`isErrorWithCode(error)`', cells: ['Returns `true` when the error has a `code` and a `message`.'] },
  { label: '`createErrorResponse(code, message)`', cells: ['Returns a new `GoogleAuthError`.'] },
  { label: '`mapNativeErrorCode(nativeCode)`', cells: ['Returns the `GoogleAuthErrorCodes` value for an error code of the native side.'] },
];
