# React Native Google Auth - Expo Plugin

An Expo config plugin that configures Google Sign-In for `react-native-google-auth` during `expo prebuild`.

## Requirements

- Expo SDK 52 or newer
- A development build (the library contains native code and does not run in Expo Go)

## Installation

```bash
npx expo install react-native-google-auth
```

## Configuration

### Automatic (Google service files)

Place your Google service files in the project root, next to `app.json`:

- `GoogleService-Info.plist` (iOS)
- `google-services.json` (Android)

Then add the plugin:

```json
{
  "expo": {
    "plugins": ["react-native-google-auth"]
  }
}
```

The plugin reads the iOS client ID from `GoogleService-Info.plist` and the web client ID from `google-services.json`.

### Explicit client IDs

```json
{
  "expo": {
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

Android sign-in uses the Credential Manager API, which requires the **Web application** OAuth client ID. There is no separate Android client ID to configure in the app.

## Options

| Option | Type | Description |
|--------|------|-------------|
| `iosClientId` | `string` | iOS OAuth client ID. Default: `CLIENT_ID` from `GoogleService-Info.plist` |
| `webClientId` | `string` | Web OAuth client ID. Default: the web client (`client_type: 3`) in `google-services.json` |
| `iosUrlScheme` | `string` | iOS URL scheme. Default: the reversed iOS client ID |
| `googleServicesFile` | `string` | Path to `google-services.json`, relative to the project root |
| `iosGoogleServicesFile` | `string` | Path to `GoogleService-Info.plist`, relative to the project root |
| `androidClientId` | `string` | Deprecated and ignored. Use `webClientId` |

Client IDs must end with `.apps.googleusercontent.com`; the plugin throws otherwise.

### Where the service files are looked up

For each platform the first existing file wins:

1. the plugin option (`googleServicesFile` / `iosGoogleServicesFile`)
2. the Expo config key (`android.googleServicesFile` / `ios.googleServicesFile`)
3. `google-services.json` / `GoogleService-Info.plist` in the project root

## What the plugin changes

### iOS (`Info.plist`)

- `GIDClientID`: the iOS client ID
- `GIDServerClientID`: the web client ID, only when `webClientId` is passed to the plugin. It becomes the audience (`aud`) of the ID token returned on iOS; without it the audience is the iOS client ID
- `CFBundleURLTypes`: the Google redirect URL scheme (for example `com.googleusercontent.apps.123-abc`)

When `webClientId` is later removed from the plugin options, the next prebuild removes the `GIDServerClientID` it generated. A value you set yourself (in `ios.infoPlist` or in the native project) is left alone.

### iOS (`Podfile`)

- `pod 'GoogleUtilities', :modular_headers => true` and `pod 'RecaptchaInterop', :modular_headers => true` inside the app target. GoogleSignIn 9 and later need them to install when pods are built as static libraries

### Android

- `res/values/strings.xml`: the web client ID as `google_auth_web_client_id`. The native module uses it when `GoogleAuth.configure()` is called without a client ID. A `google_auth_web_client_id` you added by hand is never overwritten with nothing or removed
- `AndroidManifest.xml`: the `INTERNET` permission, if missing
- `android/app/google-services.json`: a copy of your `google-services.json`, when one is found

The plugin does not apply the Google Services Gradle plugin. If you use Firebase, set `android.googleServicesFile` and `ios.googleServicesFile` in your Expo config and Expo applies it as usual.

Client IDs passed to `GoogleAuth.configure()` at runtime take precedence over the values written by the plugin.

## Troubleshooting

**`No iOS client ID found` warning during prebuild**

Add `GoogleService-Info.plist` to the project root, or pass `iosClientId` to the plugin.

**`No web client ID found` warning during prebuild**

Pass `webClientId` to the plugin. A `google-services.json` only contains a web client if one exists in the same Google Cloud project.

**`Package "react-native-google-auth" does not contain a valid config plugin`**

You are on Expo SDK 51 or older, or on a `react-native-google-auth` version older than 1.1.0. Upgrade both, or reference the plugin file directly: `"plugins": ["react-native-google-auth/app.plugin.js"]`.

**Changes are not applied**

Run `npx expo prebuild --clean` and rebuild the app after changing the plugin configuration.

## License

This plugin is part of the react-native-google-auth package.
