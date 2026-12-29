import type { CompatRow, FactRow, PropRow } from './types';

export const configureOptions: PropRow[] = [
  {
    name: 'webClientId',
    type: 'string',
    default: 'from your project setup',
    description:
      'Sets the web client ID. Android and the web sign in with it, and on iOS it becomes the audience of the ID token. It is required on the web.',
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
      'Turns on the browser sign-in for devices without Google Play services. Pass the Android client ID that has the custom URI scheme enabled. Take it from the Google Cloud project of the web client, so that the ID tokens have the web client ID as their audience.',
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
  {
    name: 'web',
    type: 'WebOptions',
    default: '{}',
    platform: ['Web'],
    description: 'Sets the options of the web, which the web page lists. iOS and Android ignore it.',
  },
];

export const webOptions: PropRow[] = [
  {
    name: 'loadScript',
    type: 'boolean',
    default: 'true',
    description:
      "Adds Google's script to the page. Set it to `false` when your page loads `https://accounts.google.com/gsi/client` itself, for example to give it a Content Security Policy nonce.",
  },
  {
    name: 'autoSelect',
    type: 'boolean',
    default: 'false',
    description:
      'Signs in without a click when the browser has exactly one Google account that already approved the app. It applies to the setup that `configure()` does: `signIn()`, `signInSilently()` and `refreshTokens()` always sign in without a click when they can, and `createAccount()` never does.',
  },
  {
    name: 'context',
    type: "'signin' | 'signup' | 'use'",
    default: "'signin'",
    description: 'Sets the title of the One Tap prompt.',
  },
  {
    name: 'cancelOnTapOutside',
    type: 'boolean',
    default: 'true',
    description: 'Closes the One Tap prompt when the user clicks outside it.',
  },
  {
    name: 'itpSupport',
    type: 'boolean',
    default: 'false',
    description: 'Shows One Tap in Safari, Firefox and the browsers of iOS, which block third-party cookies.',
  },
  {
    name: 'useFedcmForButton',
    type: 'boolean',
    default: 'false',
    description: "Uses the browser's own account picker for Google's button.",
  },
  {
    name: 'persistSession',
    type: 'boolean',
    default: 'false',
    description:
      'Keeps the user and the ID token in `localStorage`, and restores the session after a reload while the ID token is valid. Any script on the page can read the stored token.',
  },
  {
    name: 'promptTimeoutMs',
    type: 'number',
    default: '60000',
    description:
      'Sets how long a sign-in waits for One Tap to report a result, in milliseconds. Some browsers never report one.',
  },
];

export const signInOptions: PropRow[] = [
  {
    name: 'nonce',
    type: 'string',
    default: 'none',
    description: 'Puts this value in the ID token as the `nonce` claim.',
  },
  {
    name: 'loginHint',
    type: 'string',
    default: 'none',
    description:
      "Suggests an account, by its email address or the `sub` of an earlier ID token. Google preselects it or fills it in, and the user can still pick another. It works on iOS, on the web and in the browser sign-in on Android, because Android's account sheet takes no hint.",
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
    description:
      'Asks for consent again, so that Google issues a new refresh token. It applies with `offlineAccess`. The web has no equivalent.',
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
    description: 'Styles the label, for example with a font family. The web ignores it, because Google draws the label.',
  },
  {
    name: 'onSignIn',
    type: '(response: SignInResponse) => void',
    default: 'none',
    platform: ['Web'],
    description: 'Called with the result when a click on the button signed in.',
  },
  {
    name: 'onError',
    type: '(error: unknown) => void',
    default: 'none',
    platform: ['Web'],
    description:
      "Called when a click on the button didn't sign in, for example with an account outside `hostedDomain`, or when `configure()` failed.",
  },
  {
    name: 'size',
    type: "'large' | 'medium' | 'small'",
    default: "'large'",
    platform: ['Web'],
    description: 'Sets the height of the button to 40, 32 or 20 pixels.',
  },
  {
    name: 'width',
    type: 'number',
    default: 'none',
    platform: ['Web'],
    description: 'Sets the minimum width of the button in pixels, up to 400.',
  },
  {
    name: 'locale',
    type: 'string',
    default: "the browser's language",
    platform: ['Web'],
    description: 'Sets the language of the button, such as `fr`.',
  },
  {
    name: 'logoAlignment',
    type: "'left' | 'center'",
    default: "'left'",
    platform: ['Web'],
    description: 'Places the Google logo at the left or in the center.',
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
  {
    name: 'iosAppCheck',
    type: 'boolean',
    default: 'false',
    platform: ['iOS'],
    description:
      'Adds the App Attest capability, set to its production environment, which App Check needs on iOS.',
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
    label: '`addSignInListener(listener)`',
    cells: [
      'Calls `listener` with each sign-in on the web that no call waits for, such as a late One Tap result or another account picked during `refreshTokens()`, and returns a function that removes it. Does nothing on iOS and Android.',
    ],
  },
  {
    label: '`checkPlayServices(showErrorDialog?)`',
    cells: [
      "Resolves `{ isAvailable, status }` on Android, and can show Google's dialog to fix the problem. Resolves `{ isAvailable: true }` on iOS.",
    ],
  },
  {
    label: '`enableAppCheck(params?)`',
    cells: [
      'Turns on App Check on iOS, so that Google accepts sign-ins only from your own app on a real device. Does nothing on Android and the web.',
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
  { label: '`INVALID_CONFIG`', cells: ["Means that `configure()` didn't find a client ID, that an option isn't valid, or that Google refused the web client ID as the audience of a browser sign-in on Android."] },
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
  { label: '`APP_CHECK_ERROR`', cells: ["Means that `enableAppCheck()` couldn't set up App Check on iOS."] },
  { label: '`NO_ACTIVITY`', cells: ["Means that the app isn't in the foreground on Android."] },
  { label: '`NO_VIEW_CONTROLLER`', cells: ['Means that no screen or window is available to show the dialog on iOS or macOS.'] },
  { label: '`NO_BROWSER`', cells: ['Means that no browser could open the sign-in page, on an Android device without Google Play services.'] },
  { label: '`SIGN_IN_ERROR`', cells: ['Means that the sign-in failed for another reason. The message has the details.'] },
  { label: '`EMPTY_CLIENT_ID`', cells: ['Means that `configure()` got no `webClientId` on the web.'] },
  {
    label: '`PLAY_SERVICES_NOT_AVAILABLE`',
    cells: ["Means on the web that Google's script didn't load, for example because the network or a content blocker stopped it."],
  },
  {
    label: '`NOT_IMPLEMENTED`',
    cells: [
      "Means that the web can't do it: `presentSignIn()`, and `signIn()` with `credentialManagerMode: 'interactive'`. Render `GoogleAuthButton` instead.",
    ],
  },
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
    label:
      '`GoogleAuthButtonProps`, `GoogleAuthButtonTheme`, `GoogleAuthButtonShape`, `GoogleAuthButtonVariant`, `GoogleAuthButtonSize`',
    cells: ['Describe the props of the button and the values of four of them.'],
  },
  { label: '`WebConfigureParams`, `WebOptions`', cells: ['Describe the options of `configure()` with the `web` options.'] },
  { label: '`SignInListener`', cells: ['Describes the function that `addSignInListener()` takes.'] },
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

export const webMethodRows: FactRow[] = [
  {
    label: '`signIn()`',
    cells: [
      "Returns the session while its ID token is valid, or shows One Tap. Rejects with `NOT_IMPLEMENTED` when `credentialManagerMode` is `'interactive'`.",
    ],
  },
  {
    label: '`signInSilently()`',
    cells: [
      'Shows One Tap when an account signed in on this browser before. Otherwise resolves `noSavedCredentialFound` without showing anything.',
    ],
  },
  { label: '`createAccount()`', cells: ['Shows One Tap with the sign-up title, and never signs in without a click.'] },
  { label: '`presentSignIn()`', cells: ['Rejects with `NOT_IMPLEMENTED`. Render `GoogleAuthButton` instead.'] },
  { label: '`hasPreviousSignIn()`', cells: ["Returns `true` when an account signed in on this browser and didn't sign out."] },
  {
    label: '`getCurrentUser()`',
    cells: ['Returns the user of the last sign-in. After a reload it returns `null`, unless `persistSession` is on.'],
  },
  { label: '`getTokens()`', cells: ['Returns the ID token and its expiry, with `accessToken` set to `null`.'] },
  {
    label: '`refreshTokens()`',
    cells: [
      'Gets a new ID token from One Tap, which can show the prompt. Rejects with `TOKEN_REFRESH_FAILED` when none comes back.',
    ],
  },
  { label: '`isTokenExpired()`', cells: ['Checks the ID token.'] },
  { label: '`requestAuthorization()`', cells: ["Opens Google's popup each time, even when every scope was granted."] },
  { label: '`clearCachedAccessToken()`', cells: ['Does nothing.'] },
  { label: '`signOut()`', cells: ['Forgets the session and stops the automatic sign-in.'] },
  { label: '`checkPlayServices()`', cells: ["Returns `{ isAvailable: true }` once Google's script has loaded."] },
];
