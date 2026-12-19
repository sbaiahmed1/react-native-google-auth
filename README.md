<a href="https://www.npmjs.com/package/react-native-google-auth">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./.github/assets/banner-dark.png" />
    <img alt="react-native-google-auth: Sign in with Google for React Native, on Android and iOS" src="./.github/assets/banner-light.png" width="100%" />
  </picture>
</a>

<div align="center">
  <p>
    <a href="https://www.npmjs.com/package/react-native-google-auth"><img src="https://img.shields.io/npm/v/react-native-google-auth?style=for-the-badge&color=blue" alt="npm version" /></a>
    <a href="https://www.npmjs.com/package/react-native-google-auth"><img src="https://img.shields.io/npm/dm/react-native-google-auth?style=for-the-badge" alt="downloads per month" /></a>
    <a href="https://github.com/sbaiahmed1/react-native-google-auth/blob/main/LICENSE"><img src="https://img.shields.io/github/license/sbaiahmed1/react-native-google-auth?style=for-the-badge&color=orange" alt="license" /></a>
    <a href="https://github.com/sbaiahmed1/react-native-google-auth/stargazers"><img src="https://img.shields.io/github/stars/sbaiahmed1/react-native-google-auth?style=for-the-badge&color=yellow" alt="stars" /></a>
  </p>
  <p>
    <img src="https://img.shields.io/badge/Android-Credential%20Manager-34A853?style=for-the-badge&logo=android&logoColor=white" alt="Android: Credential Manager" />
    <img src="https://img.shields.io/badge/iOS-Google%20Sign--In-4285F4?style=for-the-badge&logo=apple&logoColor=white" alt="iOS: Google Sign-In" />
    <img src="https://img.shields.io/badge/Expo-Config%20plugin-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo config plugin" />
    <img src="https://img.shields.io/badge/TypeScript-Typed-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript types" />
  </p>
  <p>
    <a href="#installation"><b>Installation</b></a> ·
    <a href="#quick-start"><b>Quick start</b></a> ·
    <a href="#usage"><b>Usage</b></a> ·
    <a href="#api-reference"><b>API reference</b></a> ·
    <a href="#troubleshooting"><b>Troubleshooting</b></a>
  </p>
</div>

Sign in with Google for React Native and Expo apps, on Android and iOS, with one TypeScript API.

<p align="center">
  <img alt="The example app on iOS and Android: a Sign in with Google button, its theme and shape options, and the step-by-step sign-in methods" src="./.github/assets/hero.png" width="640" />
</p>

## Features

- **Google's current sign-in on each platform.** Credential Manager on Android and Google Sign-In on iOS, behind one API.
- **Tokens for your backend and for Google APIs.** An ID token at sign-in, and access tokens for scopes such as Drive or Calendar.
- **Every sign-in step, when you want it.** Restore a session when the app starts, offer the accounts on the device, or show the sign-in dialog.
- **Nonce, domain restriction and revocation.** A nonce for Supabase and Firebase, a Google Workspace domain filter, sign-out and access revocation.
- **A Sign in with Google button.** Light, dark and neutral themes that follow Google's branding guidelines.
- **Expo config plugin.** Reads your client IDs from the plugin options or from your Firebase files.
- **Jest mock included.** Test your sign-in code without the native module.
- **Typed results.** A sign-in resolves `success`, `cancelled` or `noSavedCredentialFound`, with type guards for each.

## Quick start

```tsx
import { useEffect, useState } from 'react';
import {
  GoogleAuth,
  GoogleAuthButton,
  isSuccessResponse,
} from 'react-native-google-auth';

export function SignInScreen() {
  const [busy, setBusy] = useState(false);

  // Configure once, when the screen appears
  useEffect(() => {
    GoogleAuth.configure({
      iosClientId: 'YOUR_IOS_CLIENT_ID.apps.googleusercontent.com',
      webClientId: 'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com',
    }).catch(console.error);
  }, []);

  const signIn = async () => {
    setBusy(true);
    try {
      const response = await GoogleAuth.signIn();
      if (isSuccessResponse(response)) {
        // Send response.data.idToken to your backend. Don't log it.
        console.log('Signed in as', response.data.user.email);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setBusy(false);
    }
  };

  return <GoogleAuthButton onPress={signIn} disabled={busy} />;
}
```

The client IDs come from the Google Cloud console. [Create the client IDs](#create-the-client-ids) shows how to get them.

## Requirements

- Android 7.0 (API level 24) or later, on a device with Google Play services.
- iOS 15.1 or later with React Native 0.81. The library follows the minimum iOS version of your React Native version.
- Expo SDK 52 or later for Expo apps. The library contains native code, so it doesn't run in Expo Go.

## Installation

```sh
npm install react-native-google-auth
```

With Expo:

```sh
npx expo install react-native-google-auth
```

Then follow these three sections in order: create the client IDs, set up your project, and call the library.

## Create the client IDs

Google identifies your app by OAuth client IDs. You create them once in the [Google Cloud console](https://console.cloud.google.com/), under **APIs & Services** > **Credentials**.

1. Configure the OAuth consent screen if the project doesn't have one yet.
1. Create a client of type **Web application**. Its client ID is your **web client ID**. Android uses it to sign in, and your backend uses it to verify ID tokens.
1. Create a client of type **iOS** with your app's bundle identifier. Its client ID is your **iOS client ID**.
1. Create a client of type **Android** with your app's package name and the SHA-1 fingerprint of the certificate that signs the app. You never pass this client ID to the library. Google uses it to recognize your app.

Add one Android client for each signing certificate: your debug key, your release key and, if you publish on Google Play, the Play app signing key.

To print the SHA-1 fingerprint of the debug key:

```sh
keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android
```

For an Expo build, run `eas credentials -p android`.

If your project uses Firebase, the same client IDs are in `google-services.json` and `GoogleService-Info.plist`, and the library can read them from there.

## Set up an Expo project

Add the config plugin to `app.json` with your client IDs:

```json
{
  "expo": {
    "ios": { "bundleIdentifier": "com.yourcompany.yourapp" },
    "android": { "package": "com.yourcompany.yourapp" },
    "plugins": [
      [
        "react-native-google-auth",
        {
          "iosClientId": "YOUR_IOS_CLIENT_ID.apps.googleusercontent.com",
          "webClientId": "YOUR_WEB_CLIENT_ID.apps.googleusercontent.com"
        }
      ]
    ]
  }
}
```

Then create a development build, for example with `npx expo run:android`, `npx expo run:ios` or `eas build --profile development`.

With Firebase files, the plugin doesn't need options. Put `google-services.json` and `GoogleService-Info.plist` in the project root, or set `android.googleServicesFile` and `ios.googleServicesFile`, and write `"plugins": ["react-native-google-auth"]`.

The plugin gives iOS a web client ID only when you pass `webClientId` in its options. Pass it there, or to `configure()`, when your backend verifies iOS ID tokens against the web client ID, or when you call `requestAuthorization()` with `offlineAccess` on iOS.

Run `npx expo prebuild` again after you change the plugin options. The plugin prints a warning during prebuild when it doesn't find a client ID.

The [plugin README](./plugin/README.md) lists every option and every native setting the plugin writes.

## Set up a React Native CLI project

### iOS

1. Add these two lines inside your app target in `ios/Podfile`, unless your Podfile uses `use_frameworks!`. They let CocoaPods install Google Sign-In in a project that builds pods as static libraries, which is the React Native default.

   ```ruby
   target 'YourApp' do
     pod 'GoogleUtilities', :modular_headers => true
     pod 'RecaptchaInterop', :modular_headers => true
     # ...
   end
   ```

1. Install the pods:

   ```sh
   cd ios && pod install
   ```

1. Add your iOS client ID and its URL scheme to `ios/YourApp/Info.plist`. The URL scheme is the client ID with its parts in reverse order.

   ```xml
   <key>GIDClientID</key>
   <string>YOUR_IOS_CLIENT_ID.apps.googleusercontent.com</string>
   <key>CFBundleURLTypes</key>
   <array>
     <dict>
       <key>CFBundleURLSchemes</key>
       <array>
         <string>com.googleusercontent.apps.YOUR_IOS_CLIENT_ID</string>
       </array>
     </dict>
   </array>
   ```

1. Pass the URL that Google opens back to Google Sign-In, in `AppDelegate.swift`:

   ```swift
   import GoogleSignIn

   func application(
     _ app: UIApplication,
     open url: URL,
     options: [UIApplication.OpenURLOptionsKey: Any] = [:]
   ) -> Bool {
     return GIDSignIn.sharedInstance.handle(url)
   }
   ```

   If your app has a scene delegate, do the same in `scene(_:openURLContexts:)`.

### Android

Add your web client ID to `android/app/src/main/res/values/strings.xml`:

```xml
<string name="google_auth_web_client_id" translatable="false">YOUR_WEB_CLIENT_ID.apps.googleusercontent.com</string>
```

If your app already applies the Google Services Gradle plugin with a `google-services.json`, skip this step. The library reads the web client ID that the Gradle plugin generates.

## Usage

### Configure the library

Call `configure()` once, before any other method, for example when your app starts:

```tsx
import { GoogleAuth } from 'react-native-google-auth';

await GoogleAuth.configure({});
```

With an empty object, the library uses the client IDs from your project setup. You can also pass them in code, and they then take priority:

```tsx
await GoogleAuth.configure({
  iosClientId: 'YOUR_IOS_CLIENT_ID.apps.googleusercontent.com',
  webClientId: 'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com',
});
```

`configure()` rejects when it doesn't find a client ID or when an option isn't valid. The [configuration options](#configuration-options) table lists every option.

### Sign in

`signIn()` restores the previous session when there is one, and shows Google's sign-in dialog otherwise:

```tsx
import {
  GoogleAuth,
  isCancelledResponse,
  isSuccessResponse,
} from 'react-native-google-auth';

const response = await GoogleAuth.signIn();

if (isSuccessResponse(response)) {
  const { idToken, user } = response.data;
  // Send idToken to your backend
} else if (isCancelledResponse(response)) {
  // The user closed the dialog
}
```

A sign-in resolves with one of three results. It rejects only on an error, such as a wrong setup.

| Result `type` | Meaning | `data` |
| --- | --- | --- |
| `'success'` | The user is signed in. | Contains `idToken`, `accessToken` and `user`. |
| `'cancelled'` | The user closed the dialog. | Is `null`. |
| `'noSavedCredentialFound'` | No account has signed in to this app before. | Is `null`. |

The type guards `isSuccessResponse`, `isCancelledResponse` and `isNoSavedCredentialFoundResponse` test for each result and narrow the type in TypeScript.

`user.id` is Google's stable identifier of the account. Use it, and not the email address, as the key of a user.

### Choose each sign-in step

When you want control over each step, call the steps yourself:

| Method | When to call it | On Android | On iOS |
| --- | --- | --- | --- |
| `signInSilently()` | Call it when the app starts. | Signs in an account that already signed in to the app. Doesn't show anything when there is one such account. | Restores the previous sign-in without showing anything. |
| `createAccount()` | Call it after `signInSilently()` found nothing. | Shows a sheet with every Google account on the device. | Shows the Google sign-in screen. |
| `presentSignIn()` | Call it when the user taps your sign-in button. | Shows the Sign in with Google dialog, which can also add an account to the device. | Shows the Google sign-in screen. |
| `hasPreviousSignIn()` | Call it to decide which screen to show first. | Returns `true` when a session is saved on the device. | Returns `true` when a previous sign-in can be restored. |

```tsx
import {
  GoogleAuth,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse,
} from 'react-native-google-auth';

// When the app starts
let response = await GoogleAuth.signInSilently();
if (isNoSavedCredentialFoundResponse(response)) {
  response = await GoogleAuth.createAccount();
}
if (isSuccessResponse(response)) {
  console.log(response.data.user.email);
}

// When the user taps your sign-in button
const result = await GoogleAuth.presentSignIn();
```

`createAccount()` resolves `noSavedCredentialFound` on Android when the device has no Google account, or when Google isn't showing the sheet for now because the user closed it several times. Offer a button that calls `presentSignIn()` in that case.

### Send a nonce

Pass a `nonce` to any sign-in method, and Google puts it in the ID token as the `nonce` claim. Your backend checks it to make sure the token was issued for this sign-in. Supabase and Firebase Authentication use it.

```tsx
const response = await GoogleAuth.presentSignIn({ nonce });
```

- Generate the nonce with a cryptographically secure random source, such as `crypto.getRandomValues` from [react-native-get-random-values](https://github.com/LinusU/react-native-get-random-values) or `expo-crypto`. Don't build it from `Math.random()`. The example app shows one way.
- Pass the value your auth provider expects in the token. Some compare the raw nonce, and others compare its SHA-256 hash.
- On iOS, a restored session returns the ID token of the original sign-in, which can't contain a new nonce. With a nonce, `signInSilently()` resolves `noSavedCredentialFound`, and `signIn()` shows the sign-in screen.
- With `credentialManagerMode: 'silent'`, `signIn({ nonce })` doesn't show anything on iOS and resolves `noSavedCredentialFound`. Call `presentSignIn({ nonce })` instead.

### Restrict sign-in to one domain

Pass `hostedDomain` to `configure()`, and every sign-in method accepts only accounts of that domain:

```tsx
await GoogleAuth.configure({ hostedDomain: 'yourcompany.com' });
```

An account of another domain rejects with `HOSTED_DOMAIN_MISMATCH`. This happens on Android when the user picks such an account in the account sheet, which can't filter the accounts it offers. It happens on both platforms when the restored account signed in before you configured the domain. On iOS, the rejected account is also signed out.

Check the `hd` claim of the ID token on your backend as well.

### Read the user and the tokens

```tsx
const user = await GoogleAuth.getCurrentUser(); // null when signed out
const tokens = await GoogleAuth.getTokens();
const fresh = await GoogleAuth.refreshTokens();
const expired = await GoogleAuth.isTokenExpired();
```

On iOS, the tokens include an access token. On Android, `accessToken` is `null` here, because signing in only returns an ID token. Use `requestAuthorization()` to get an access token on both platforms.

On Android, `getTokens()` returns the saved ID token without checking whether it has expired. Call `isTokenExpired()` first, and `refreshTokens()` when it resolves `true`. `refreshTokens()` gets a new ID token from Google, and can show the account sheet to do so.

### Request access to Google APIs

`requestAuthorization()` asks the user for access to Google APIs and returns an access token for them. It doesn't show anything when the user already granted every scope.

```tsx
import { GoogleAuth, GoogleAuthScopes } from 'react-native-google-auth';

const result = await GoogleAuth.requestAuthorization({
  scopes: [GoogleAuthScopes.DRIVE_READONLY],
});

if (result.type === 'success') {
  const { accessToken, grantedScopes } = result.data;
}
```

- The result has `type: 'cancelled'` when the user closes the consent screen.
- On iOS, the user must be signed in first, and the call rejects with `NOT_SIGNED_IN` otherwise. On Android, it also works without a sign-in.
- Pass `offlineAccess: true` to also get a `serverAuthCode`, which your backend exchanges for a refresh token. It needs a web client ID.
- On iOS, Google returns a `serverAuthCode` only when it shows the consent screen. When the user already granted every scope, `serverAuthCode` is `null`, also with `offlineAccess: true`.
- If a Google API rejects an access token on Android, call `clearCachedAccessToken(accessToken)` and request the authorization again. Android keeps access tokens in a cache on the device.

### Sign out and revoke access

```tsx
await GoogleAuth.signOut();
```

`signOut()` forgets the session on the device. The user can sign in again without being asked for consent.

```tsx
await GoogleAuth.revokeAccess();
```

`revokeAccess()` removes the access the user gave to your app, and signs the user out. Google asks for consent again at the next sign-in. Call it when a user deletes their account. It rejects with `NOT_SIGNED_IN` when no user is signed in.

### Show the sign-in button

`GoogleAuthButton` draws a button that follows [Google's branding guidelines](https://developers.google.com/identity/branding-guidelines). It only draws the button, so call a sign-in method in `onPress`:

```tsx
import { GoogleAuth, GoogleAuthButton } from 'react-native-google-auth';

<GoogleAuthButton onPress={() => GoogleAuth.presentSignIn()} />

<GoogleAuthButton
  theme="dark"
  shape="pill"
  label="Continue with Google"
  onPress={() => GoogleAuth.presentSignIn()}
/>
```

- Translate `label` to the language of your app. Google's guidelines allow "Sign in with Google," "Sign up with Google," and "Continue with Google."
- The guidelines ask for the Google Sans Medium font, which the library doesn't include. The label uses the system font at weight 500. If your app ships Google Sans, pass it in `textStyle`.
- The button is as wide as its content. Pass a `style` to place it or to give it a width.

The [button props](#button-props) table lists every prop.

### Handle errors

A rejected call has a `code`. Test for it with `isErrorWithCode`:

```tsx
import {
  GoogleAuth,
  GoogleAuthErrorCodes,
  isErrorWithCode,
} from 'react-native-google-auth';

try {
  await GoogleAuth.signIn();
} catch (error) {
  if (isErrorWithCode(error)) {
    if (error.code === GoogleAuthErrorCodes.IN_PROGRESS) {
      // Another sign-in is still running
    }
  }
}
```

The [error codes](#error-codes) table lists the codes and what to do about each.

Some calls reject with `IN_PROGRESS` when another call is still running:

| Call | On Android | On iOS |
| --- | --- | --- |
| A sign-in method | Rejects while a revoke is running. Two sign-in calls can run at the same time. | Rejects while another sign-in, a consent screen or a revoke is running. |
| `requestAuthorization()` | Rejects while another authorization is running. | Rejects while a revoke is running. When it has to show the consent screen, it also rejects while a sign-in or another consent screen is running. |
| `revokeAccess()` | Rejects while a sign-in or another revoke is running. | Rejects while a sign-in, a consent screen or another revoke is running. |

Android doesn't reject a second sign-in call, so disable your sign-in button while a sign-in is running.

## Test your code

The native module doesn't exist in Jest. Add the setup file to your Jest configuration to replace it with a mock, and add the library to the packages that Jest transforms:

```json
{
  "jest": {
    "preset": "react-native",
    "setupFiles": ["react-native-google-auth/jest-setup"],
    "transformIgnorePatterns": [
      "node_modules/(?!((jest-)?react-native|@react-native(-community)?|react-native-google-auth)/)"
    ]
  }
}
```

The `transformIgnorePatterns` line is the React Native preset's own pattern with `react-native-google-auth` added. Without it, Jest fails with the error `Cannot use import statement outside a module`. If you already have this setting, add `react-native-google-auth` to your list.

With pnpm, use this pattern instead:

```json
"transformIgnorePatterns": [
  "node_modules/(?!(\\.pnpm/|((jest-)?react-native|@react-native(-community)?|react-native-google-auth)/))"
]
```

Your code then runs against a mock in which every method succeeds: `signIn()` resolves a signed-in user, `getTokens()` resolves tokens, and so on.

To test another outcome, change the answer of one call. The mock and its data come from `react-native-google-auth/jest-mock`:

```tsx
import { GoogleAuth, isCancelledResponse } from 'react-native-google-auth';
import {
  mockGoogleAuthNativeModule,
  mockUser,
} from 'react-native-google-auth/jest-mock';

// The mock keeps its call history between tests unless you clear it
beforeEach(() => {
  jest.clearAllMocks();
});

it('handles a cancelled sign-in', async () => {
  mockGoogleAuthNativeModule.signIn.mockResolvedValueOnce({
    type: 'cancelled',
    data: null,
  });

  expect(isCancelledResponse(await GoogleAuth.signIn())).toBe(true);
});

it('signs in', async () => {
  const response = await GoogleAuth.signIn();

  expect(response.type === 'success' && response.data.user).toEqual(mockUser);
  expect(mockGoogleAuthNativeModule.signIn).toHaveBeenCalledTimes(1);
});
```

Each method of the mock is a `jest.fn()`. If your Jest configuration sets `resetMocks: true`, Jest removes the default answers before every test, so set the answers you need in each test.

## API reference

### Methods

Every method is on the `GoogleAuth` object and returns a promise.

| Method | Description |
| --- | --- |
| `configure(options)` | Sets the client IDs and options. Call it before any other method. |
| `signIn(options?)` | Restores the previous session, or shows the sign-in dialog. Resolves a [sign-in result](#sign-in). |
| `signInSilently(options?)` | Signs in an account that already signed in to the app. Resolves a sign-in result. |
| `createAccount(options?)` | Offers every Google account on the device. Resolves a sign-in result. |
| `presentSignIn(options?)` | Shows the sign-in dialog. Resolves a `success` or `cancelled` result. |
| `hasPreviousSignIn()` | Resolves `true` when a session can be restored. |
| `getCurrentUser()` | Resolves the signed-in user, or `null`. |
| `getTokens()` | Resolves `idToken`, `accessToken` and, when known, `expiresAt`. |
| `refreshTokens()` | Renews the tokens, then resolves them like `getTokens()`. |
| `isTokenExpired()` | Resolves `true` when the token has expired or no user is signed in. It checks the access token on iOS and the ID token on Android. |
| `requestAuthorization(params)` | Asks for access to Google APIs. Resolves `accessToken`, `grantedScopes` and `serverAuthCode`, or a `cancelled` result. |
| `clearCachedAccessToken(token)` | Removes an access token from the cache on Android. Does nothing on iOS. |
| `signOut()` | Forgets the session on the device. |
| `revokeAccess()` | Removes the app's access to the account, then signs the user out. |
| `checkPlayServices(showErrorDialog?)` | Resolves `{ isAvailable, status }` on Android, and can show Google's dialog to fix the problem. Resolves `{ isAvailable: true }` on iOS. |

The sign-in methods take one option:

| Option | Type | Description |
| --- | --- | --- |
| `nonce` | `string` | Puts this value in the ID token as the `nonce` claim. |

`requestAuthorization()` takes these parameters:

| Parameter | Type | Description |
| --- | --- | --- |
| `scopes` | `string[]` | Lists the scopes to ask for. It must not be empty. |
| `offlineAccess` | `boolean` | Returns a `serverAuthCode` as well. It needs a web client ID. On iOS, the code is `null` when the user already granted every scope. |
| `forceConsent` | `boolean` | Asks for consent again on Android, so that Google issues a new refresh token. It applies with `offlineAccess`. |

### Configuration options

Every option of `configure()` is optional.

| Option | Type | Description |
| --- | --- | --- |
| `webClientId` | `string` | Sets the web client ID. Android signs in with it, and on iOS it becomes the audience of the ID token. |
| `iosClientId` | `string` | Sets the iOS client ID. |
| `hostedDomain` | `string` | Accepts only accounts of this Google Workspace domain. |
| `scopes` | `string[]` | Asks for these scopes during sign-in on iOS. On Android, ask for scopes with `requestAuthorization()`. |
| `credentialManagerMode` | `'auto' \| 'silent' \| 'interactive'` | Sets what `signIn()` does. `'auto'` restores a session or shows the dialog, `'silent'` only restores a session, and `'interactive'` always shows the dialog. With `'silent'`, iOS shows nothing, and Android can show a sheet with the accounts that already signed in, which resolves `cancelled` when the user closes it. The default is `'auto'`. |
| `forceAccountPicker` | `boolean` | Makes `signIn()` always show the sign-in screen on iOS. The default is `false`. |
| `profileImageSize` | `number` | Sets the size in pixels of the photo in `user.photo` on iOS. The default is 120. |
| `openIdRealm` | `string` | Sets the OpenID 2.0 realm on iOS, for apps that migrate users from OpenID 2.0. |
| `androidClientId` | `string` | Does the same as `webClientId` on Android. It's deprecated, so use `webClientId`. |

The options `offlineAccess`, `forceCodeForRefreshToken` and `accountName` are deprecated and have no effect.

### The user object

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Contains Google's stable identifier of the account. |
| `email` | `string` | Contains the email address of the account. |
| `name` | `string \| null` | Contains the full name. |
| `givenName` | `string \| null` | Contains the first name. |
| `familyName` | `string \| null` | Contains the last name. |
| `photo` | `string \| null` | Contains the URL of the profile photo. |

### Button props

The button also takes the props of `Pressable`, such as `onPress` and `disabled`.

| Prop | Type | Description |
| --- | --- | --- |
| `theme` | `'light' \| 'dark' \| 'neutral'` | Sets the colors of the button. The default is `'light'`. |
| `shape` | `'rectangular' \| 'pill'` | Sets the corners of the button. The default is `'rectangular'`. |
| `variant` | `'standard' \| 'icon'` | Shows the logo with the label, or the logo only. The default is `'standard'`. |
| `label` | `string` | Sets the text of the button and its accessibility label. The default is `'Sign in with Google'`. |
| `style` | `ViewStyle` | Styles the button container, for example with a margin or a width. |
| `textStyle` | `TextStyle` | Styles the label, for example with a font family. |

### Error codes

`GoogleAuthErrorCodes` lists every code. These are the ones you are most likely to handle:

| Code | Meaning |
| --- | --- |
| `NOT_CONFIGURED` | Means that a method was called before `configure()`. |
| `INVALID_CONFIG` | Means that `configure()` didn't find a client ID, or that an option isn't valid. |
| `DEVELOPER_ERROR` | Means that the OAuth setup is wrong on Android. See [Troubleshooting](#troubleshooting). |
| `IN_PROGRESS` | Means that a call that can't run at the same time is still running. See [Handle errors](#handle-errors) for the rules on each platform. |
| `NOT_SIGNED_IN` | Means that the method needs a signed-in user. |
| `SIGN_IN_REQUIRED`, `GET_TOKENS_ERROR`, `REFRESH_FAILED`, `REFRESH_ERROR` | Mean that `getTokens()` or `refreshTokens()` couldn't get tokens on Android, for example because the user closed the account sheet or no account is saved any more. Ask the user to sign in again. |
| `TOKEN_REFRESH_ERROR` | Means that the tokens couldn't be renewed on iOS. |
| `HOSTED_DOMAIN_MISMATCH` | Means that the account is outside the configured `hostedDomain`. |
| `INVALID_NONCE` | Means that the `nonce` isn't a non-empty string. |
| `INVALID_SCOPES_TYPE` | Means that `scopes` isn't a non-empty list of strings. |
| `AUTHORIZATION_ERROR` | Means that `requestAuthorization()` failed. |
| `REVOKE_ACCESS_ERROR` | Means that `revokeAccess()` failed. Usually Google didn't revoke the access and the user is still signed in. On Android, it can also mean that Google revoked the access but the saved session couldn't be removed, and the message says so. |
| `NO_ACTIVITY` | Means that the app isn't in the foreground on Android. |
| `NO_VIEW_CONTROLLER` | Means that no screen is available to show the dialog on iOS. |
| `SIGN_IN_ERROR` | Means that the sign-in failed for another reason. The message has the details. |

### Types and helpers

The library exports these TypeScript types and helper functions.

| Export | Description |
| --- | --- |
| `ConfigureParams` | Describes the options of `configure()`. |
| `SignInOptions` | Describes the option of the sign-in methods. |
| `User` | Describes the user object. |
| `SignInResponse`, `CancelledResponse`, `NoSavedCredentialFound` | Describe the three sign-in results. |
| `OneTapResponse` | Describes any of the three sign-in results. |
| `ExplicitSignInResponse` | Describes the result of `presentSignIn()`: a success or a cancellation. |
| `GetTokensResponse`, `RefreshTokensResponse` | Describe the tokens that `getTokens()` and `refreshTokens()` resolve. |
| `RequestAuthorizationParams` | Describes the parameters of `requestAuthorization()`. |
| `AuthorizationResponse`, `AuthorizationResult` | Describe a granted authorization, and a granted or cancelled one. |
| `PlayServicesInfo` | Describes the result of `checkPlayServices()`. |
| `GoogleAuthButtonProps`, `GoogleAuthButtonTheme`, `GoogleAuthButtonShape`, `GoogleAuthButtonVariant` | Describe the props of the button and the values of three of them. |
| `GoogleAuthErrorCode`, `GoogleAuthStatusCode` | Describe the values of `GoogleAuthErrorCodes` and `GoogleAuthStatusCodes`. |
| `GoogleAuthStatusCodes` | Lists the status names the library uses, such as `NO_SAVED_CREDENTIAL_FOUND`. |
| `GoogleAuthError` | Is the error class of the errors the library creates in JavaScript, such as `INVALID_NONCE`. |
| `isGoogleAuthError(error)` | Returns `true` when the error is a `GoogleAuthError`. |
| `isErrorWithCode(error)` | Returns `true` when the error has a `code` and a `message`. |
| `createErrorResponse(code, message)` | Returns a new `GoogleAuthError`. |
| `mapNativeErrorCode(nativeCode)` | Returns the `GoogleAuthErrorCodes` value for an error code of the native side. |

### Scopes

`GoogleAuthScopes` has constants for common scopes, such as `EMAIL`, `PROFILE`, `DRIVE_READONLY`, `CALENDAR` and `GMAIL_READONLY`. Any scope string works where a scope is expected.

## Troubleshooting

### The sign-in rejects with `DEVELOPER_ERROR` on Android

Google doesn't recognize the app. Check these points:

- The client ID you configured is the **web** client ID, not the Android one.
- An Android client exists with your app's package name.
- That Android client has the SHA-1 fingerprint of the certificate that signed this build. A debug build, a release build and a Google Play build are signed with different certificates.

### The sign-in fails on a device without Google Play services

Sign-in on Android needs Google Play services. Call `checkPlayServices()` and offer another sign-in method when `isAvailable` is `false`.

### `pod install` fails and mentions `AppCheckCore`

The error says that the Swift pod `AppCheckCore` depends upon `GoogleUtilities` and `RecaptchaInterop`, which don't define modules. Add the two lines from [the iOS setup](#ios) to your Podfile, then run `pod install` again. With Expo, run `npx expo prebuild`, and the config plugin adds them.

### The iOS build fails with a deployment target error

Recent Xcode versions refuse to build pods that declare an old iOS deployment target, and some dependencies of Google Sign-In still do. Raise the deployment target of every pod in the `post_install` block of your `ios/Podfile`:

```ruby
post_install do |installer|
  # ...keep the existing react_native_post_install(...) call

  installer.pods_project.targets.each do |target|
    target.build_configurations.each do |config|
      current = config.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
      if current.nil? || Gem::Version.new(current) < Gem::Version.new(min_ios_version_supported)
        config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = min_ios_version_supported
      end
    end
  end
end
```

### The app doesn't return from the Google sign-in screen on iOS

Check that the URL scheme in `Info.plist` is your iOS client ID in reverse order, and that your app delegate passes the URL to `GIDSignIn.sharedInstance.handle(url)`.

### Expo reports that the package has no valid config plugin

Version 1.0.0 shipped a plugin that Expo could not load. Update the library to 1.4.0 or later, then run `npx expo prebuild` again. On Expo SDK 51 or earlier, also write the plugin as `"react-native-google-auth/app.plugin.js"` in `app.json`.

## Upgrading from 1.x

Version 2 changes four things that can affect your app.

- **`user.id` on Android.** It was the email address, and it's now Google's stable account identifier, as on iOS. If you stored `user.id` as a key, match existing users by email once and store the new value.
- **Google Sign-In 9 on iOS.** A React Native CLI project must add two lines to its Podfile, as described in [the iOS setup](#ios). The Expo plugin adds them.
- **Results and errors.** A cancelled sign-in and a missing credential carry `data: null`. A wrong OAuth setup on Android rejects with `DEVELOPER_ERROR`. `configure()` rejects on iOS when the configuration isn't valid.
- **Server auth code.** The `offlineAccess` option of `configure()` has no effect. Call `requestAuthorization({ scopes, offlineAccess: true })`.

## Example app

The [example](./example) folder holds an app that uses every method of the library. To run it with your own Google Cloud project, put your client IDs in `example/src/App.tsx`, and replace the URL scheme in `example/ios/GoogleAuthExample/Info.plist` with the one of your iOS client ID. Then run `yarn example android` or `yarn example ios` from the repository root.

## Contributing

See the [contributing guide](./CONTRIBUTING.md).

## License

MIT
