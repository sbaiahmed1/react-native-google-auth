import type { FactRow } from './types';

export const methodMapRows: FactRow[] = [
  {
    label: '`configure(options)`',
    cells: ['`configure(options)`', 'Returns a promise now. Wait for it before you call another method.'],
  },
  {
    label: '`signIn()`',
    cells: [
      '`presentSignIn()`',
      'Always shows the dialog, as before. `signIn()` exists too, but it restores the previous session first.',
    ],
  },
  {
    label: '`signInSilently()`',
    cells: [
      '`signInSilently()`',
      'Can show a sheet on Android when several accounts signed in to the app, so it can also resolve `cancelled`.',
    ],
  },
  {
    label: '`addScopes({ scopes })`',
    cells: [
      '`requestAuthorization({ scopes })`',
      'Resolves the access token and the granted scopes, not the user.',
    ],
  },
  {
    label: '`getTokens()`',
    cells: [
      '`getTokens()`',
      'Resolves `accessToken: null` on Android, except after a browser sign-in. Get the access token from `requestAuthorization()`.',
    ],
  },
  {
    label: '`getCurrentUser()`',
    cells: [
      '`await getCurrentUser()`',
      'Returns a promise now, and resolves the user itself. Read `user.email`, not `user.user.email`.',
    ],
  },
  { label: '`hasPreviousSignIn()`', cells: ['`await hasPreviousSignIn()`', 'Returns a promise now.'] },
  {
    label: '`hasPlayServices()`',
    cells: [
      '`checkPlayServices()`',
      'Resolves `{ isAvailable, status }` on Android. It resolves `isAvailable: false` where `hasPlayServices()` rejected. Pass `true` to show the update dialog.',
    ],
  },
  { label: '`signOut()`', cells: ['`signOut()`', 'Works the same way.'] },
  {
    label: '`revokeAccess()`',
    cells: ['`revokeAccess()`', 'Rejects with `NOT_SIGNED_IN` when no user is signed in.'],
  },
  { label: '`clearCachedAccessToken(token)`', cells: ['`clearCachedAccessToken(token)`', 'Works the same way.'] },
];

export const optionMapRows: FactRow[] = [
  { label: '`webClientId`', cells: ['Keep it. The value stays the same.'] },
  { label: '`iosClientId`', cells: ['Keep it. The value stays the same.'] },
  {
    label: '`hostedDomain`',
    cells: ['Keep it. An account from another domain now rejects with `HOSTED_DOMAIN_MISMATCH`.'],
  },
  { label: '`profileImageSize`, `openIdRealm`', cells: ['Keep them. They apply to iOS only, as before.'] },
  {
    label: '`scopes`',
    cells: ['Pass the scopes to `requestAuthorization()`. In `configure()`, they apply only on iOS and in the browser sign-in on Android.'],
  },
  { label: '`offlineAccess`', cells: ['Pass it to `requestAuthorization()` to ask for a `serverAuthCode`. The code can be `null` on iOS. The browser sign-in on Android rejects this option with `INVALID_CONFIG`.'] },
  {
    label: '`forceCodeForRefreshToken`',
    cells: ['Pass `forceConsent: true` to `requestAuthorization()`. It has an effect only together with `offlineAccess: true`, which the browser sign-in on Android rejects.'],
  },
  {
    label: '`accountName`',
    cells: ["Pass `loginHint` to the sign-in method instead. It works on iOS and in the browser sign-in on Android. The account sheet of Credential Manager takes no hint."],
  },
  {
    label: '`googleServicePlistPath`',
    cells: ['Remove it, and pass the client ID of that file as `iosClientId`.'],
  },
];

export const errorMapRows: FactRow[] = [
  { label: '`IN_PROGRESS`', cells: ['`IN_PROGRESS`'] },
  {
    label: '`PLAY_SERVICES_NOT_AVAILABLE`',
    cells: ['No error. Read `isAvailable` from `checkPlayServices()`.'],
  },
  { label: '`SIGN_IN_CANCELLED`', cells: ['No error. The sign-in resolves `cancelled`.'] },
  { label: '`SIGN_IN_REQUIRED`', cells: ['No error from `signInSilently()`, which resolves `noSavedCredentialFound`. On Android, `getTokens()` and `refreshTokens()` can still reject with `SIGN_IN_REQUIRED`. On iOS, they reject with `NOT_SIGNED_IN`.'] },
  { label: '`NULL_PRESENTER`', cells: ['`NO_ACTIVITY` on Android, and `NO_VIEW_CONTROLLER` on iOS.'] },
];
