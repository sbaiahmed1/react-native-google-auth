# React Native Google Authentication Library | Modern Google Sign-In SDK

[![npm version](https://badge.fury.io/js/react-native-google-auth.svg)](https://badge.fury.io/js/react-native-google-auth)
[![npm downloads](https://img.shields.io/npm/d18m/react-native-google-auth.svg)](https://img.shields.io/npm/d18m/react-native-google-auth.svg)
[![GitHub stars](https://img.shields.io/github/stars/sbaiahmed1/react-native-google-auth.svg)](https://github.com/sbaiahmed1/react-native-google-auth/stargazers)

**react-native-google-auth** is a comprehensive React Native Google Authentication library that provides seamless Google Sign-In integration for iOS and Android applications. Built with modern APIs including Google Sign-In SDK for iOS and Android Credential Manager, this library offers the most up-to-date Google authentication solution for React Native developers.

## 📋 Table of Contents

- [Why Choose react-native-google-auth?](#why-choose-react-native-google-auth)
- [Key Features & Benefits](#key-features--benefits)
- [Installation](#installation)
- [🚀 Quick Start](#-quick-start)
- [📱 Platform Setup](#-platform-setup)
  - [Expo Setup (Recommended)](#expo-setup-recommended)
  - [React Native CLI Setup](#react-native-cli-setup)
- [🔧 Google Cloud Console Setup](#-google-cloud-console-setup)
- [💻 Usage](#-usage)
- [🔍 API Reference](#-api-reference)
- [🐛 Troubleshooting](#-troubleshooting)
- [📚 Examples](#-examples)

## Why Choose react-native-google-auth?

This React Native Google Sign-In library stands out from other Google authentication solutions by leveraging the latest Google APIs and providing a unified, type-safe interface for both iOS and Android platforms. Perfect for developers looking to implement Google OAuth, Google Login, or Google SSO in their React Native mobile applications.

## Key Features & Benefits

### 🚀 Modern Google Authentication APIs
- ✅ **Latest Google Sign-In SDK**: Uses Google Sign-In SDK for iOS and Android Credential Manager (not deprecated GoogleSignIn)
- ✅ **Google One Tap Sign-In**: Seamless authentication experience with saved credentials
- ✅ **OAuth 2.0 Compliant**: Full OAuth 2.0 and OpenID Connect support
- ✅ **Token Management**: Automatic token refresh and expiration handling

### 💻 Developer Experience
- ✅ **Full TypeScript Support**: Complete TypeScript definitions and IntelliSense
- ✅ **Cross-Platform Compatibility**: Works seamlessly on both iOS and Android
- ✅ **Expo Config Plugin**: Zero-configuration setup for Expo projects
- ✅ **Comprehensive Documentation**: Detailed guides and API reference

### 🔒 Security & Reliability
- ✅ **Secure Token Storage**: Secure credential storage using platform keychain
- ✅ **Error Handling**: Comprehensive error codes and user-friendly messages
- ✅ **Production Ready**: Battle-tested authentication flows
- ✅ **Google Play Services**: Automatic Google Play Services availability checking

### 🎯 Use Cases
- **React Native Google Login**: Implement Google sign-in in React Native apps
- **Mobile OAuth Authentication**: Secure user authentication for mobile apps
- **Social Login Integration**: Add Google as a social login provider
- **Enterprise SSO**: Single Sign-On for enterprise applications
- **User Profile Management**: Access Google user profile information

## Installation

Install the React Native Google Authentication library using your preferred package manager:

```bash
# Using Yarn (Recommended)
yarn add react-native-google-auth

# Using NPM
npm install react-native-google-auth

# Using pnpm
pnpm add react-native-google-auth

# For Expo projects
npx expo install react-native-google-auth
```

## 🚀 Quick Start

Get started with Google Sign-In in your React Native app in just 3 steps:

1. **Install the package** (see above)
2. **Configure your Google OAuth credentials** (see setup guides below)
3. **Initialize and use** the authentication methods

```typescript
import { GoogleAuth, GoogleAuthScopes } from 'react-native-google-auth';

// Configure once in your app
await GoogleAuth.configure({
  iosClientId: 'YOUR_IOS_CLIENT_ID.apps.googleusercontent.com',
  webClientId: 'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com', // Web OAuth client ID, used for Android sign-in
  scopes: [GoogleAuthScopes.EMAIL, GoogleAuthScopes.PROFILE]
});

// Sign in users
const response = await GoogleAuth.signIn();
if (response.type === 'success') {
  console.log('User signed in:', response.data.user);
}
```

> **Android Note:** Android sign-in uses `webClientId`, which must be a **Web application OAuth client ID** (not Android OAuth client), as required by the Android Credential Manager API.

## 📱 Platform Setup

### Expo Setup (Recommended)

> **⚠️ Important**: This library requires native code and is **not compatible with Expo Go**. You must use **Expo Development Build** or eject to a bare React Native project.

#### Prerequisites

- Expo SDK 52 or newer
- Expo Development Build configured
- EAS CLI installed: `npm install -g @expo/eas-cli` or local dev server

#### Step 1: Install the Package

```bash
npx expo install react-native-google-auth
```

#### Step 2: Configure the Expo Plugin

Add the plugin to your `app.json` or `app.config.js`:

```json
{
  "expo": {
    "name": "Your App Name",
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

> Android sign-in (Credential Manager) uses the **Web application** OAuth client ID, so the plugin takes `webClientId` rather than an Android client ID.

**Alternative: Automatic Configuration**

Place your Google configuration files in your project root and let the plugin auto-detect them:

1. Download `GoogleService-Info.plist` from Firebase Console (iOS)
2. Download `google-services.json` from Firebase Console (Android)
3. Place both files in your project root (same level as `app.json`)

The plugin reads the iOS client ID from `GoogleService-Info.plist` and the web client ID from `google-services.json` (the OAuth client with `client_type: 3`). If you already set `ios.googleServicesFile` / `android.googleServicesFile` in your Expo config, those paths are used instead of the project root.

```json
{
  "expo": {
    "plugins": [
      "react-native-google-auth"
    ]
  }
}
```

#### Step 3: Set Your App Identifiers

Make sure `ios.bundleIdentifier` and `android.package` match the identifiers registered for your OAuth clients:

```json
{
  "expo": {
    "ios": { "bundleIdentifier": "com.yourcompany.yourapp" },
    "android": { "package": "com.yourcompany.yourapp" }
  }
}
```

Run `npx expo prebuild` (or create a new build) after changing the plugin configuration. If the plugin cannot find a client ID it prints a warning during prebuild.

#### Step 4: Create Development Build

```bash
# Login to EAS (if not already logged in)
eas login

# Configure your project (if first time)
eas build:configure

# Create development build
eas build --profile development --platform all

# Or for specific platform
eas build --profile development --platform ios
eas build --profile development --platform android
```

#### Step 5: Install and Test

1. Install the development build on your device
2. Start the development server:
   ```bash
   npx expo start --dev-client
   ```

#### Step 6: Use in Your App

```typescript
import { GoogleAuth, GoogleAuthScopes } from 'react-native-google-auth';
import { useEffect } from 'react';

export default function App() {
  useEffect(() => {
    configureGoogleAuth();
  }, []);

  const configureGoogleAuth = async () => {
    try {
      await GoogleAuth.configure({
        // Client IDs are automatically detected from plugin configuration
        scopes: [GoogleAuthScopes.EMAIL, GoogleAuthScopes.PROFILE]
      });
      console.log('Google Auth configured successfully');
    } catch (error) {
      console.error('Google Auth configuration failed:', error);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      const response = await GoogleAuth.signIn();

      if (response.type === 'success') {
        console.log('User signed in:', response.data.user);
        // Handle successful sign-in
      } else if (response.type === 'cancelled') {
        console.log('Sign in cancelled by user');
      }
    } catch (error) {
      console.error('Sign in failed:', error);
    }
  };

  // Your app components...
}
```

#### Expo Plugin Options

The config plugin accepts the following options:

```typescript
interface GoogleAuthPluginOptions {
  iosClientId?: string;              // iOS OAuth client ID (default: CLIENT_ID from GoogleService-Info.plist)
  webClientId?: string;              // Web OAuth client ID (default: web client from google-services.json)
  iosUrlScheme?: string;             // iOS URL scheme (default: reversed iOS client ID)
  googleServicesFile?: string;       // Path to google-services.json (default: './google-services.json')
  iosGoogleServicesFile?: string;    // Path to GoogleService-Info.plist (default: './GoogleService-Info.plist')
}
```

What the plugin writes during prebuild:

| Platform | Output |
|----------|--------|
| iOS | `GIDClientID` and the Google URL scheme in `Info.plist`, plus `GIDServerClientID` when `webClientId` is passed to the plugin (it then becomes the `aud` of the iOS ID token) |
| Android | the web client ID as the string resource `google_auth_web_client_id`, read by the native module when `configure()` is called without client IDs |

Client IDs passed to `GoogleAuth.configure()` at runtime always take precedence over the values written by the plugin.

**Example with custom file paths:**

```json
{
  "expo": {
    "plugins": [
      [
        "react-native-google-auth",
        {
          "googleServicesFile": "./config/google-services.json",
          "iosGoogleServicesFile": "./config/GoogleService-Info.plist"
        }
      ]
    ]
  }
}
```

### React Native CLI Setup

#### iOS Setup

1. **Give the Google Sign-In dependencies module maps.** The library uses GoogleSignIn 9 or later, and CocoaPods cannot install it in a static-library project without these two lines. Add them inside your app target in `ios/Podfile` (not needed when you use `use_frameworks!`; the Expo config plugin adds them for you):
   ```ruby
   target 'YourApp' do
     pod 'GoogleUtilities', :modular_headers => true
     pod 'RecaptchaInterop', :modular_headers => true
     # ...
   end
   ```

2. **Install pods:**
   ```bash
   cd ios && pod install
   ```

3. **Configure Client ID (Choose one method):**

   **Method A: Automatic Detection from Info.plist (Recommended)**

   Add your iOS client ID to `ios/YourApp/Info.plist`:
   ```xml
   <key>GIDClientID</key>
   <string>YOUR_IOS_CLIENT_ID.apps.googleusercontent.com</string>
   ```

   **Method B: Manual Configuration**

   Provide the client ID directly in your configuration:
   ```typescript
   await GoogleAuth.configure({
     iosClientId: 'YOUR_IOS_CLIENT_ID.apps.googleusercontent.com',
     webClientId: 'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com'
   });
   ```

4. **Add URL schemes to `ios/YourApp/Info.plist`:**
   ```xml
   <key>CFBundleURLTypes</key>
   <array>
     <dict>
       <key>CFBundleURLName</key>
       <string>com.yourcompany.yourapp</string>
       <key>CFBundleURLSchemes</key>
       <array>
         <string>com.googleusercontent.apps.YOUR_IOS_CLIENT_ID</string>
       </array>
     </dict>
   </array>
   ```

5. **Configure URL handling in your `AppDelegate.swift`:**
   ```swift
   import GoogleSignIn

   // Add this method to handle URL schemes
   func application(
     _ app: UIApplication,
     open url: URL,
     options: [UIApplication.OpenURLOptionsKey: Any] = [:]
   ) -> Bool {
     return GIDSignIn.sharedInstance.handle(url)
   }
   ```

#### Android Setup

1. **Configure Client ID (Choose one method):**

   **Method A: String resource (Recommended)**

   Add your **Web application** client ID to `android/app/src/main/res/values/strings.xml`:
   ```xml
   <string name="google_auth_web_client_id" translatable="false">YOUR_WEB_CLIENT_ID.apps.googleusercontent.com</string>
   ```

   **Method B: Google Services Gradle plugin**

   If your app already applies the [Google Services Gradle plugin](https://developers.google.com/android/guides/google-services-plugin) with a `google-services.json` in `android/app/`, nothing else is needed: the plugin generates the `default_web_client_id` string resource and the library reads it. Placing `google-services.json` in `android/app/` without applying the Gradle plugin has no effect.

   **Method C: Manual Configuration**

   Provide the **Web application** client ID directly in your configuration:
   ```typescript
   await GoogleAuth.configure({
     webClientId: 'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com',
     iosClientId: 'YOUR_IOS_CLIENT_ID.apps.googleusercontent.com'
   });
   ```

   > **Note:** Android sign-in uses the Credential Manager API, which needs your **Web application OAuth client ID** (client_type: 3 in google-services.json), not the Android OAuth client ID. The Android OAuth client is only used to link your package name and SHA-1 certificate to the project. `androidClientId` is still accepted for backwards compatibility and must also contain the Web client ID; when both are passed to `configure()`, `androidClientId` is the one used on Android.

2. **Device requirements**

   Sign-in on Android requires **Google Play services**. Devices without it (for example Huawei devices without Google Mobile Services) are not supported and fail with `GetCredentialProviderConfigurationException`. Use `GoogleAuth.checkPlayServices()` to detect this and offer another sign-in method on those devices.

## 🔧 Google Cloud Console Setup

### Step 1: Create a Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the **Google Sign-In API**

### Step 2: Configure OAuth Consent Screen

1. Go to **APIs & Services** → **OAuth consent screen**
2. Choose **External** (for public apps) or **Internal** (for G Suite domains)
3. Fill in the required information:
  - App name
  - User support email
  - Developer contact information
4. Add scopes (at minimum: `email`, `profile`, `openid`)
5. Save and continue

### Step 3: Create OAuth 2.0 Client IDs

#### For iOS:
1. Go to **Credentials** → **Create Credentials** → **OAuth 2.0 Client IDs**
2. Application type: **iOS**
3. Name: Your app name (iOS)
4. Bundle ID: Your iOS app's bundle identifier (e.g., `com.yourcompany.yourapp`)
5. Click **Create**
6. Copy the **Client ID** (ends with `.apps.googleusercontent.com`)

#### For Android:

**Important:** For Android, you need to create **both** an Android OAuth client AND a Web application OAuth client.

**Step 1: Create Android OAuth Client (for SHA-1 certificate)**
1. Go to **Credentials** → **Create Credentials** → **OAuth 2.0 Client IDs**
2. Application type: **Android**
3. Name: Your app name (Android)
4. Package name: Your Android app's package name (e.g., `com.yourcompany.yourapp`)
5. SHA-1 certificate fingerprint:

   **For development:**
   ```bash
   keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android
   ```

   **For Expo development builds:**
   ```bash
   eas credentials -p android
   ```

   **For production:**
   ```bash
   keytool -list -v -keystore path/to/your/release.keystore -alias your-key-alias
   ```

6. Click **Create**

**Step 2: Create Web Application OAuth Client (Required for Android Authentication)**
1. Go to **Credentials** → **Create Credentials** → **OAuth 2.0 Client IDs**
2. Application type: **Web application**
3. Name: Your app name (Web)
4. Click **Create**
5. **Copy this Client ID** - this is what you'll use for `webClientId` in your configuration

> **Why do I need a Web client ID for Android?**
>
> The Android Credential Manager API requires a Web OAuth client ID (client_type: 3) for authentication. This is used to generate ID tokens and authenticate with your backend server. The Android OAuth client (created in Step 1) is only used for associating your app's package name and SHA-1 certificate with your project.
>
> When you download `google-services.json`, look for the `oauth_client` entry with `"client_type": 3` - this is the Web client ID you should use in your `androidClientId` configuration.

### Step 4: Download Configuration Files (Optional but Recommended)

#### For iOS:
1. In your OAuth 2.0 client, click **Download plist**
2. Save as `GoogleService-Info.plist`
3. Place in your project root (for Expo) or `ios/YourApp/` (for React Native CLI)

#### For Android:
1. Go to **Firebase Console** → **Project Settings** → **General**
2. Add your Android app if not already added
3. Download `google-services.json`
4. Place in your project root (for Expo) or `android/app/` (for React Native CLI)

## 💻 Usage

### Import

```typescript
import { GoogleAuth, GoogleAuthScopes } from 'react-native-google-auth';
```

### Configure (Required - Call this first)

```typescript
const configure = async () => {
  try {
    await GoogleAuth.configure({
      iosClientId: 'YOUR_IOS_CLIENT_ID.apps.googleusercontent.com', // Optional on iOS - auto-detected from Info.plist
      webClientId: 'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com', // Web client ID: used for Android sign-in and as the server client ID on iOS. Optional when configured natively or by the Expo plugin
      hostedDomain: 'yourdomain.com', // Optional - for G Suite domains
      forceAccountPicker: true, // Optional (iOS only) - always show account picker, even if user is already signed in
      scopes: [ // Optional - additional OAuth scopes
        GoogleAuthScopes.EMAIL,
        GoogleAuthScopes.PROFILE,
        'https://www.googleapis.com/auth/drive.readonly',
        'https://www.googleapis.com/auth/calendar.readonly'
      ]
    });
    console.log('Google Auth configured successfully');
  } catch (error) {
    console.error('Configuration failed:', error);
  }
};
```

#### Force Account Picker (iOS)

By default, the library attempts silent sign-in first, which automatically signs in the user with their previously used Google account. To force the account picker to always show (useful when users have multiple Google accounts), use the `forceAccountPicker` option:

```typescript
await GoogleAuth.configure({
  iosClientId: 'YOUR_IOS_CLIENT_ID.apps.googleusercontent.com',
  forceAccountPicker: true, // Always show account picker on iOS
});
```

> **Note:** This option only affects iOS. On Android, the Credential Manager API handles account selection automatically.

### Sign In

```typescript
const signIn = async () => {
  try {
    const response = await GoogleAuth.signIn();

    if (response.type === 'success') {
      const { user, idToken, accessToken } = response.data;
      console.log('User:', user);
      console.log('Access Token:', accessToken); // null on Android
      console.log('ID Token:', idToken);
    } else if (response.type === 'cancelled') {
      console.log('Sign in was cancelled');
    }
  } catch (error) {
    console.error('Sign in failed:', error);
  }
};
```

#### Checking the result

`signIn()` resolves a result object rather than throwing when the user cancels. Type guards make the three cases easy to tell apart, and narrow the type in TypeScript:

```typescript
import {
  GoogleAuth,
  isSuccessResponse,
  isCancelledResponse,
  isNoSavedCredentialFoundResponse,
} from 'react-native-google-auth';

const response = await GoogleAuth.signIn();

if (isSuccessResponse(response)) {
  console.log(response.data.user.email);
} else if (isCancelledResponse(response)) {
  // the user dismissed the sign-in screen
} else if (isNoSavedCredentialFoundResponse(response)) {
  // silent mode: nobody has signed in to this app on the device yet
}
```

### Choosing Each Sign-In Step

`signIn()` decides for you. When you want control over each step, call the steps yourself:

| Method | When to call it | Android | iOS |
|---|---|---|---|
| `signInSilently()` | When the app starts | Signs in an account that already signed in to the app, with no UI when there is one such account | Restores the previous sign-in, with no UI |
| `createAccount()` | After `signInSilently()` found nothing | Bottom sheet with every Google account on the device | Google sign-in screen |
| `presentSignIn()` | When the user taps your sign-in button | Sign in with Google dialog, which can also add an account to the device | Google sign-in screen |
| `hasPreviousSignIn()` | To decide which screen to show first | `true` when a session is saved on the device | `true` when a previous sign-in can be restored |

```typescript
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

With `hostedDomain` configured, every sign-in method only accepts accounts of that domain, and rejects with `HOSTED_DOMAIN_MISMATCH` otherwise. That happens on Android when the user picks an account of another domain in the bottom sheet, which cannot filter the accounts it offers, and on both platforms when the restored account signed in before the domain was configured. On iOS a rejected account is also signed out. Check the `hd` claim of the ID token on your backend as well.

`signInSilently()` and `createAccount()` resolve `noSavedCredentialFound` when there is nothing to show. For `createAccount()` on Android that means the device has no Google account, or Google is not showing the sheet for now because the user dismissed it several times. Offer a button that calls `presentSignIn()` in that case.

### Nonce

Pass a `nonce` to any sign-in method to have Google put it in the ID token (the `nonce` claim). Your backend checks it to make sure the token was issued for this sign-in. Supabase and Firebase Auth use it.

```typescript
const response = await GoogleAuth.presentSignIn({ nonce });
```

- Generate the nonce with a cryptographically secure random source, such as `crypto.getRandomValues` from [react-native-get-random-values](https://github.com/LinusU/react-native-get-random-values) or `expo-crypto`. Do not build it from `Math.random()`. The example app shows one way.
- Pass the value your auth provider expects in the token. Some compare the raw nonce, others its SHA-256 hash.
- On iOS a restored session returns the ID token of the original sign-in, which cannot carry a new nonce. With a nonce, `signInSilently()` resolves `noSavedCredentialFound`, and `signIn()` shows the sign-in screen. The exception is `credentialManagerMode: 'silent'`, which never shows UI: there `signIn({ nonce })` also resolves `noSavedCredentialFound`, so call `presentSignIn({ nonce })` to sign in with a nonce.
- A nonce that is not a non-empty string rejects with `INVALID_NONCE`.

### Sign in with Google Button

`GoogleAuthButton` draws a button that follows [Google's branding guidelines](https://developers.google.com/identity/branding-guidelines). It only draws the button, so call a sign-in method in `onPress`.

```tsx
import { GoogleAuth, GoogleAuthButton } from 'react-native-google-auth';

<GoogleAuthButton onPress={() => GoogleAuth.signIn()} />

<GoogleAuthButton
  theme="dark"
  shape="pill"
  label="Continue with Google"
  onPress={() => GoogleAuth.signIn()}
/>
```

| Prop | Values | Default |
|---|---|---|
| `theme` | `'light'`, `'dark'`, `'neutral'` | `'light'` |
| `shape` | `'rectangular'`, `'pill'` | `'rectangular'` |
| `variant` | `'standard'` (logo and label), `'icon'` (logo only) | `'standard'` |
| `label` | The button text and accessibility label | `'Sign in with Google'` |
| `style` | Style of the container, for example a margin or `alignSelf` | |
| `textStyle` | Style of the label, for example a `fontFamily` | |

It also takes the props of `Pressable`, such as `onPress` and `disabled`.

- Translate `label` to the language of your app. Google's guidelines allow "Sign in with Google", "Sign up with Google" and "Continue with Google".
- The guidelines ask for the Google Sans Medium font, which the library does not bundle. The label uses the system font at weight 500. If your app ships Google Sans, pass it in `textStyle`.
- The button sizes to its content. Pass a `style` to place it or to give it a width.

### Sign Out

```typescript
const signOut = async () => {
  try {
    await GoogleAuth.signOut();
    console.log('User signed out successfully');
  } catch (error) {
    console.error('Sign out failed:', error);
  }
};
```

### Get Tokens

```typescript
const getTokens = async () => {
  try {
    const tokens = await GoogleAuth.getTokens();
    console.log('ID Token:', tokens.idToken);
    console.log('Access Token:', tokens.accessToken); // null on Android
    console.log('User:', tokens.user);
  } catch (error) {
    console.error('Failed to get tokens:', error);
  }
};
```

### Get Current User

```typescript
const getCurrentUser = async () => {
  try {
    const user = await GoogleAuth.getCurrentUser();
    if (user) {
      console.log('Current user:', user);
    } else {
      console.log('No user is currently signed in');
    }
  } catch (error) {
    console.error('Failed to get current user:', error);
  }
};
```

### Refresh Tokens

```typescript
const refreshTokens = async () => {
  try {
    const tokens = await GoogleAuth.refreshTokens();
    console.log('Refreshed ID Token:', tokens.idToken);
    console.log('Refreshed Access Token:', tokens.accessToken); // null on Android
    console.log('User:', tokens.user);
    console.log('Expires At:', tokens.expiresAt);
  } catch (error) {
    console.error('Token refresh failed:', error);
  }
};
```

### Check Token Expiration

```typescript
const checkTokenExpiration = async () => {
  try {
    const isExpired = await GoogleAuth.isTokenExpired();
    console.log('Token expired:', isExpired);

    if (isExpired) {
      // Refresh tokens if expired
      await refreshTokens();
    }
  } catch (error) {
    console.error('Failed to check token expiration:', error);
  }
};
```

### Request Access to Google APIs

Signing in gives you an ID token. To call Google APIs (Drive, Calendar, ...) you also need the user's permission for the matching OAuth scopes, and an access token:

```typescript
const result = await GoogleAuth.requestAuthorization({
  scopes: [GoogleAuthScopes.DRIVE_READONLY],
});

if (result.type === 'success') {
  const { accessToken, grantedScopes, serverAuthCode } = result.data;
  // Call the Google API with `Authorization: Bearer ${accessToken}`
} else {
  // result.type === 'cancelled': the user dismissed the consent screen
}
```

- No UI is shown when the user already granted every requested scope; you just get a fresh access token.
- Ask for scopes when the user reaches the feature that needs them, not at sign-in.
- **Server auth code:** pass `offlineAccess: true` to also receive `serverAuthCode`, which your backend exchanges for a refresh token. This needs a web client ID. On Android, add `forceConsent: true` to make Google issue a new refresh token for a user who already granted the scopes.
- **iOS:** the user must be signed in first, otherwise the call rejects with `NOT_SIGNED_IN`. A server auth code is returned only when the user is shown the consent screen.
- **Android:** it also works without a prior sign-in; Google then lets the user pick the account.

### Check Play Services (Android)

```typescript
const checkPlayServices = async () => {
  try {
    const playServicesInfo = await GoogleAuth.checkPlayServices(true); // Show error dialog if needed
    console.log('Play Services available:', playServicesInfo.isAvailable);
    console.log('Play Services status:', playServicesInfo.status); // Android only
  } catch (error) {
    console.error('Failed to check Play Services:', error);
  }
};
```

### Revoke Access

`revokeAccess()` removes the access the user gave to your app and signs them out. Google revokes every scope the app was granted, so the user is asked for consent again the next time. Call it when a user deletes their account.

```typescript
try {
  await GoogleAuth.revokeAccess();
} catch (error) {
  // 'NOT_SIGNED_IN' when no user is signed in, 'REVOKE_ACCESS_ERROR' otherwise
}
```

### Clear a Cached Access Token

On Android, access tokens returned by `requestAuthorization()` are cached on the device. If a Google API rejects a token, remove it from the cache so that the next `requestAuthorization()` call gets a new one:

```typescript
await GoogleAuth.clearCachedAccessToken(accessToken);
```

On iOS this does nothing, because tokens are refreshed automatically.

## 🧪 Testing with Jest

The native module does not exist in Jest. Add the bundled setup file to your Jest configuration to mock it, and add the library to the packages that Jest transforms:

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

The `transformIgnorePatterns` line is the React Native preset's own pattern with `react-native-google-auth` added. The library ships ES modules, and without it Jest fails with "Cannot use import statement outside a module". If you already have this setting, add `react-native-google-auth` to your list.

With pnpm, packages live under `node_modules/.pnpm`, which the pattern above excludes as a whole. Use this one instead:

```json
"transformIgnorePatterns": [
  "node_modules/(?!(\\.pnpm/|((jest-)?react-native|@react-native(-community)?|react-native-google-auth)/))"
]
```

The mock stays registered when Jest resets its module registry (`jest.resetModules()` or `resetModules: true`), and tests keep the same `mockGoogleAuthNativeModule` object.

The real `GoogleAuth` API then runs against a mocked native module whose methods resolve with success data: `signIn()` resolves a signed-in user, `getTokens()` resolves tokens, and so on.

To test another outcome, change the answer of the native method for one call. The mock and its data are exported from `react-native-google-auth/jest-mock`:

```typescript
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

Each native method is a `jest.fn()`. If your Jest configuration sets `resetMocks: true`, the default answers are removed before every test, so set the answers you need in each test.

## 🔍 API Reference

### GoogleAuth

#### Methods

- `configure(options: GoogleAuthConfig): Promise<void>`
- `signIn(options?: { nonce?: string }): Promise<GoogleAuthResponse>`
- `signInSilently(options?: { nonce?: string }): Promise<GoogleAuthResponse>`
- `createAccount(options?: { nonce?: string }): Promise<GoogleAuthResponse>`
- `presentSignIn(options?: { nonce?: string }): Promise<SignInResponse | CancelledResponse>`
- `hasPreviousSignIn(): Promise<boolean>`
- `signOut(): Promise<void>`
- `getCurrentUser(): Promise<GoogleUser | null>`
- `getTokens(): Promise<GoogleTokens>`
- `refreshTokens(): Promise<GoogleTokens>`
- `isTokenExpired(): Promise<boolean>`
- `requestAuthorization(params: RequestAuthorizationParams): Promise<AuthorizationResult>`
- `revokeAccess(): Promise<void>`
- `clearCachedAccessToken(token: string): Promise<void>`
- `checkPlayServices(showErrorDialog?: boolean): Promise<PlayServicesInfo>`

#### Types

```typescript
interface GoogleAuthConfig {
  iosClientId?: string;
  webClientId?: string;
  androidClientId?: string; // deprecated, use webClientId
  hostedDomain?: string;
  scopes?: string[];
  forceAccountPicker?: boolean; // iOS only - forces account picker to show even if user is already signed in
  credentialManagerMode?: 'silent' | 'interactive' | 'auto'; // default 'auto'; 'silent' never shows UI
  profileImageSize?: number; // iOS only - size in pixels of the profile photo URL, default 120
  openIdRealm?: string; // iOS only - OpenID 2.0 realm
}

type GoogleAuthResponse =
  | {
      type: 'success';
      data: {
        user: GoogleUser;
        idToken: string;
        accessToken: string | null; // null on Android due to Credential Manager API limitations
      };
    }
  | { type: 'cancelled'; data: null }
  // Nobody has signed in to this app on the device yet
  // (only with credentialManagerMode: 'silent')
  | { type: 'noSavedCredentialFound'; data: null };

interface GoogleUser {
  id: string; // Google's stable account ID (the ID token's `sub` claim), not the email
  email: string;
  name: string | null;
  photo: string | null;
  familyName: string | null;
  givenName: string | null;
}

interface RequestAuthorizationParams {
  scopes: string[]; // must not be empty
  offlineAccess?: boolean; // also return a server auth code (needs a web client ID)
  forceConsent?: boolean; // Android only - with offlineAccess, ask for consent again
}

type AuthorizationResult =
  | {
      type: 'success';
      data: {
        accessToken: string | null;
        grantedScopes: string[];
        serverAuthCode: string | null;
      };
    }
  | { type: 'cancelled'; data: null };

interface GoogleTokens {
  idToken: string;
  accessToken: string | null; // null on Android due to Credential Manager API limitations
  user?: GoogleUser;
  expiresAt?: number;
}

interface PlayServicesInfo {
  isAvailable: boolean;
  status?: number; // Android only - Google Play Services status code
}
```

### GoogleAuthScopes

Common OAuth scopes:

```typescript
enum GoogleAuthScopes {
  EMAIL = 'email',
  PROFILE = 'profile',
  OPENID = 'openid',
  DRIVE = 'https://www.googleapis.com/auth/drive',
  DRIVE_READONLY = 'https://www.googleapis.com/auth/drive.readonly',
  CALENDAR = 'https://www.googleapis.com/auth/calendar',
  CALENDAR_READONLY = 'https://www.googleapis.com/auth/calendar.readonly',
}
```

## 🐛 Troubleshooting

### Common Issues

#### Expo-Specific Issues

**1. "Google Auth not configured" in Expo**
- Ensure you've added the config plugin to `app.json`
- Rebuild your development build after adding the plugin
- Verify client IDs are correctly set in the plugin configuration

**2. "Invalid client ID" in Expo**
- Check that your bundle identifier (iOS) and package name (Android) match your Google Cloud Console configuration
- Ensure you're using the correct client IDs for your platform
- Verify the client IDs include the full `.apps.googleusercontent.com` suffix

**3. Build fails with Google Auth**
- Make sure you're using Expo SDK 52 or newer
- Clear your build cache: `eas build --clear-cache`
- Verify `google-services.json` and `GoogleService-Info.plist` are in the project root

**4. Sign-in doesn't work in development build**
- Ensure you're testing on a physical device (not Expo Go)
- Check that Google Play Services are installed and updated (Android)
- Verify your app's SHA-1 fingerprint is added to Google Cloud Console (Android)

#### General Issues

**1. "DEVELOPER_ERROR" on Android**
- Verify your package name matches Google Cloud Console
- Check SHA-1 fingerprint is correctly added to the Android OAuth client
- Ensure you're using the **Web application OAuth client ID** (client_type: 3), not the Android OAuth client ID
- If you pass a client ID to `configure()`, make sure `webClientId` is your Web OAuth client ID

**"no provider dependencies found" / `GetCredentialProviderConfigurationException` on Android**
- The device has no Google Play services (for example Huawei devices without Google Mobile Services). These devices are not supported; check `GoogleAuth.checkPlayServices()` and fall back to another sign-in method

If the OAuth setup is wrong, `signIn()` rejects with the error code `DEVELOPER_ERROR` on Android.

**2. "SIGN_IN_REQUIRED" error**
- User needs to sign in first
- Check if user session has expired

**`pod install` fails with "The Swift pod `AppCheckCore` depends upon `GoogleUtilities` and `RecaptchaInterop`, which do not define modules"**

GoogleSignIn 9 and later depend on AppCheckCore, a Swift pod. Add these lines inside your app target in `ios/Podfile`, then run `pod install` again. With Expo, run `npx expo prebuild` and the config plugin adds them.

```ruby
pod 'GoogleUtilities', :modular_headers => true
pod 'RecaptchaInterop', :modular_headers => true
```

**iOS build fails with "deployment target ... is set to 9.0/10.0, but the range of supported deployment target versions is ..."**

Recent Xcode versions refuse to build pods that declare an old iOS deployment target, which Google Sign-In's dependencies (AppAuth, GTMAppAuth, GTMSessionFetcher) still do. Raise the pod deployment targets in the `post_install` block of your `ios/Podfile`:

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

**3. iOS URL scheme not working**
- Verify URL scheme is correctly added to Info.plist
- Check AppDelegate.swift has the URL handling code
- Ensure the scheme matches your client ID (reversed)

**4. Network errors**
- Check internet connectivity
- Verify Google Play Services are available (Android)
- Check if your app is properly configured in Google Cloud Console

#### Platform Differences

**Important Note about Access Tokens:**
- **iOS**: `signIn()` and `getTokens()` return both `idToken` and `accessToken`
- **Android**: `signIn()` and `getTokens()` return `idToken`, and `accessToken` is `null`

Android's Credential Manager handles authentication (ID tokens) only. To get an access token on Android, call `GoogleAuth.requestAuthorization({ scopes })`, which works on both platforms (see [Request Access to Google APIs](#request-access-to-google-apis)).

### Getting Help

1. Check the [GitHub Issues](https://github.com/sbaiahmed1/react-native-google-auth/issues)
2. Review the [troubleshooting guide](./docs/troubleshooting.md)
3. Join our [Discord community](https://discord.gg/your-discord)

## 📚 Examples

### Complete Expo Example

```typescript
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { GoogleAuth, GoogleAuthScopes, GoogleUser } from 'react-native-google-auth';

export default function App() {
  const [user, setUser] = useState<GoogleUser | null>(null);
  const [isConfigured, setIsConfigured] = useState(false);

  useEffect(() => {
    configureGoogleAuth();
  }, []);

  const configureGoogleAuth = async () => {
    try {
      await GoogleAuth.configure({
        scopes: [GoogleAuthScopes.EMAIL, GoogleAuthScopes.PROFILE]
      });
      setIsConfigured(true);

      // Check if user is already signed in
      const currentUser = await GoogleAuth.getCurrentUser();
      setUser(currentUser);
    } catch (error) {
      console.error('Google Auth configuration failed:', error);
      Alert.alert('Configuration Error', 'Failed to configure Google Auth');
    }
  };

  const handleSignIn = async () => {
    if (!isConfigured) {
      Alert.alert('Error', 'Google Auth is not configured');
      return;
    }

    try {
      const response = await GoogleAuth.signIn();

      if (response.type === 'success') {
        setUser(response.data.user);
        Alert.alert('Success', `Welcome ${response.data.user.name}!`);
      } else if (response.type === 'cancelled') {
        Alert.alert('Cancelled', 'Sign in was cancelled');
      }
    } catch (error) {
      console.error('Sign in failed:', error);
      Alert.alert('Sign In Error', 'Failed to sign in with Google');
    }
  };

  const handleSignOut = async () => {
    try {
      await GoogleAuth.signOut();
      setUser(null);
      Alert.alert('Success', 'Signed out successfully');
    } catch (error) {
      console.error('Sign out failed:', error);
      Alert.alert('Sign Out Error', 'Failed to sign out');
    }
  };

  return (
    <View style={styles.container}>
    <Text style={styles.title}>Google Auth Example</Text>

  {user ? (
    <View style={styles.userInfo}>
    <Text style={styles.userText}>Welcome, {user.name}!</Text>
    <Text style={styles.userText}>Email: {user.email}</Text>
  <TouchableOpacity style={styles.button} onPress={handleSignOut}>
  <Text style={styles.buttonText}>Sign Out</Text>
  </TouchableOpacity>
  </View>
  ) : (
    <TouchableOpacity
      style={[styles.button, !isConfigured && styles.buttonDisabled]}
    onPress={handleSignIn}
    disabled={!isConfigured}
  >
    <Text style={styles.buttonText}>
      {isConfigured ? 'Sign In with Google' : 'Configuring...'}
      </Text>
      </TouchableOpacity>
  )}
  </View>
);
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 30,
  },
  userInfo: {
    alignItems: 'center',
  },
  userText: {
    fontSize: 16,
    marginBottom: 10,
  },
  button: {
    backgroundColor: '#4285F4',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 20,
  },
  buttonDisabled: {
    backgroundColor: '#ccc',
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
```

### React Native CLI Example

```typescript
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { GoogleAuth, GoogleAuthScopes, GoogleUser } from 'react-native-google-auth';

const App = () => {
  const [user, setUser] = useState<GoogleUser | null>(null);

  useEffect(() => {
    configureGoogleAuth();
  }, []);

  const configureGoogleAuth = async () => {
    try {
      await GoogleAuth.configure({
        iosClientId: 'YOUR_IOS_CLIENT_ID.apps.googleusercontent.com',
        webClientId: 'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com',
        scopes: [GoogleAuthScopes.EMAIL, GoogleAuthScopes.PROFILE]
      });

      // Check if user is already signed in
      const currentUser = await GoogleAuth.getCurrentUser();
      setUser(currentUser);
    } catch (error) {
      console.error('Configuration failed:', error);
    }
  };

  const signIn = async () => {
    try {
      const response = await GoogleAuth.signIn();
      if (response.type === 'success') {
        setUser(response.data.user);
      }
    } catch (error) {
      console.error('Sign in failed:', error);
    }
  };

  const signOut = async () => {
    try {
      await GoogleAuth.signOut();
      setUser(null);
    } catch (error) {
      console.error('Sign out failed:', error);
    }
  };

  return (
    <View style={styles.container}>
      {user ? (
          <View>
            <Text>Welcome, {user.name}!</Text>
          <TouchableOpacity style={styles.button} onPress={signOut}>
        <Text style={styles.buttonText}>Sign Out</Text>
      </TouchableOpacity>
      </View>
  ) : (
    <TouchableOpacity style={styles.button} onPress={signIn}>
  <Text style={styles.buttonText}>Sign In with Google</Text>
  </TouchableOpacity>
    )}
  </View>
);
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  button: {
    backgroundColor: '#4285F4',
    padding: 15,
    borderRadius: 8,
    margin: 10,
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default App;
```

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guide](CONTRIBUTING.md) for details.

## 📞 Support

- 🐛 Issues: [GitHub Issues](https://github.com/sbaiahmed1/react-native-google-auth/issues)

---

Made with ❤️ by @sbaiahmed1
