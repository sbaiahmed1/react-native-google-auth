<a href="https://sbaiahmed1.github.io/react-native-google-auth/">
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
    <img src="https://img.shields.io/badge/Web-Google%20Identity%20Services-EA4335?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Web: Google Identity Services" />
    <img src="https://img.shields.io/badge/macOS-Google%20Sign--In-555555?style=for-the-badge&logo=apple&logoColor=white" alt="macOS: Google Sign-In" />
    <img src="https://img.shields.io/badge/Expo-Config%20plugin-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo config plugin" />
    <img src="https://img.shields.io/badge/TypeScript-Typed-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript types" />
  </p>
  <p>
    <a href="https://sbaiahmed1.github.io/react-native-google-auth/"><img src="https://img.shields.io/badge/Docs-sbaiahmed1.github.io-111318?style=for-the-badge" alt="Documentation" /></a>
  </p>
</div>

Sign in with Google for React Native and Expo apps, on Android, iOS, the web and macOS, with one TypeScript API.

<p align="center">
  <img alt="The example app on iOS and Android: a Sign in with Google button, its theme and shape options, and the step-by-step sign-in methods" src="./.github/assets/hero.png" width="640" />
</p>

## Features

- **Google's current sign-in on each platform.** Credential Manager on Android, Google Sign-In on iOS and Google Identity Services on the web, behind one API.
- **Tokens for your backend and for Google APIs.** An ID token at sign-in, and access tokens for scopes such as Drive or Calendar.
- **Every sign-in step, when you want it.** Restore a session when the app starts, offer the accounts on the device, or show the sign-in dialog.
- **Nonce, domain restriction and revocation.** A nonce for Supabase and Firebase, a Google Workspace domain filter, sign-out and access revocation.
- **A Sign in with Google button.** Light, dark and neutral themes that follow Google's branding guidelines.
- **Devices without Google Play services.** An optional browser sign-in for phones such as recent Huawei models.
- **Expo config plugin.** Reads your client IDs from the plugin options or from your Firebase files.
- **Jest mock included.** Test your sign-in code without the native module.
- **Typed results.** A sign-in resolves `success`, `cancelled` or `noSavedCredentialFound`, with type guards for each.

## Installation

```sh
npm install react-native-google-auth
```

With Expo:

```sh
npx expo install react-native-google-auth
```

Requirements:

- Android 7.0+ (API 24). Devices without Google Play services sign in through the browser, once you set it up
- Android Gradle Plugin 8.1.1+ and `compileSdk` 34+, which are the defaults from React Native 0.73
- iOS 15.1+ with React Native 0.81. The library follows the minimum iOS version of your React Native version
- On iOS, CocoaPods or [Swift Package Manager](https://sbaiahmed1.github.io/react-native-google-auth/docs/react-native-cli/#swift-package-manager) (tested with React Native 0.88)
- Expo SDK 52+, in a development build (Expo Go isn't supported)
- On the web, react-native-web, for example Expo for web, and your site's addresses in the web client. The [web page](https://sbaiahmed1.github.io/react-native-google-auth/docs/web/) has the setup
- On macOS, react-native-macos 0.83+ on macOS 14+, an Apple developer team and a keychain entitlement. The [macOS page](https://sbaiahmed1.github.io/react-native-google-auth/docs/macos/) has the setup

The library needs client IDs from Google and a few native settings. The docs cover both: [create the client IDs](https://sbaiahmed1.github.io/react-native-google-auth/docs/client-ids/), then set up [Expo](https://sbaiahmed1.github.io/react-native-google-auth/docs/expo/) or [React Native CLI](https://sbaiahmed1.github.io/react-native-google-auth/docs/react-native-cli/).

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

  return (
    <GoogleAuthButton
      onPress={signIn}
      // On the web the button is Google's own: a click signs in by itself
      // and calls onSignIn instead of onPress
      onSignIn={(response) =>
        console.log('Signed in as', response.data.user.email)
      }
      onError={console.error}
      disabled={busy}
    />
  );
}
```

## Documentation

Every method, option and platform difference is on the [docs site](https://sbaiahmed1.github.io/react-native-google-auth/docs/):

- [Installation](https://sbaiahmed1.github.io/react-native-google-auth/docs/installation/), [client IDs](https://sbaiahmed1.github.io/react-native-google-auth/docs/client-ids/), [Expo](https://sbaiahmed1.github.io/react-native-google-auth/docs/expo/) and [React Native CLI](https://sbaiahmed1.github.io/react-native-google-auth/docs/react-native-cli/)
- [Sign in](https://sbaiahmed1.github.io/react-native-google-auth/docs/sign-in/), [choose each sign-in step](https://sbaiahmed1.github.io/react-native-google-auth/docs/sign-in-steps/) and [send a nonce](https://sbaiahmed1.github.io/react-native-google-auth/docs/nonce/)
- [Tokens](https://sbaiahmed1.github.io/react-native-google-auth/docs/tokens/), [access to Google APIs](https://sbaiahmed1.github.io/react-native-google-auth/docs/google-apis/) and [sign out and revoke](https://sbaiahmed1.github.io/react-native-google-auth/docs/sign-out/)
- [GoogleAuthButton](https://sbaiahmed1.github.io/react-native-google-auth/docs/google-auth-button/)
- [Errors](https://sbaiahmed1.github.io/react-native-google-auth/docs/errors/) and [testing with Jest](https://sbaiahmed1.github.io/react-native-google-auth/docs/testing/)
- [API reference](https://sbaiahmed1.github.io/react-native-google-auth/docs/api/) and [config plugin](https://sbaiahmed1.github.io/react-native-google-auth/docs/expo-plugin/)
- [Troubleshooting](https://sbaiahmed1.github.io/react-native-google-auth/docs/troubleshooting/)
- [Upgrading from 1.x](https://sbaiahmed1.github.io/react-native-google-auth/docs/migration/) and [migrating from google-signin](https://sbaiahmed1.github.io/react-native-google-auth/docs/migrating-from-google-signin/)

## Example app

The [example](./example) folder has an Expo app that uses every method of the library. Its native projects aren't committed: `expo prebuild` generates them, and the library's config plugin writes the Google settings. To run it with your own Google Cloud project, put your client IDs in `example/app.json` and `example/src/App.tsx`. Then run `yarn example prebuild`, so that the native projects get the new client IDs and URL schemes, and `yarn example android` or `yarn example ios` from the repository root.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md). Bugs and ideas go to [Issues](https://github.com/sbaiahmed1/react-native-google-auth/issues).

## License

MIT
