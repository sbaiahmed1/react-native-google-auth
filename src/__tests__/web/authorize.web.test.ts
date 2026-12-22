import { GoogleAuthErrorCodes } from '../../errors';
import type GoogleAuthWebType from '../../googleAuthModule.web';
import type { CodeClientConfig, TokenClientConfig } from '../../web/gsi';

const CLIENT_ID = 'web-client.apps.googleusercontent.com';
const DRIVE = 'https://www.googleapis.com/auth/drive.readonly';

let GoogleAuthWeb: typeof GoogleAuthWebType;
let gsi: ReturnType<typeof installGsi>;

const base64Url = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

const idToken = () =>
  [
    base64Url({ alg: 'RS256' }),
    base64Url({
      sub: '1001',
      email: 'ada@example.com',
      hd: 'example.com',
      exp: 2000000000,
    }),
    'signature',
  ].join('.');

function installGsi() {
  const requestAccessToken = jest.fn();
  const requestCode = jest.fn();
  const api = {
    id: {
      initialize: jest.fn(),
      prompt: jest.fn(),
      cancel: jest.fn(),
    },
    oauth2: {
      initTokenClient: jest.fn((_: TokenClientConfig) => ({
        requestAccessToken,
      })),
      initCodeClient: jest.fn((_: CodeClientConfig) => ({ requestCode })),
    },
    requestAccessToken,
    requestCode,
    /** The config of the last token client */
    token: () => api.oauth2.initTokenClient.mock.lastCall![0],
    /** The config of the last code client */
    code: () => api.oauth2.initCodeClient.mock.lastCall![0],
  };
  Object.assign(window, {
    google: { accounts: { id: api.id, oauth2: api.oauth2 } },
  });
  return api;
}

const configure = (extra: object = {}) =>
  GoogleAuthWeb.configure({
    webClientId: CLIENT_ID,
    ...extra,
  } as Parameters<typeof GoogleAuthWeb.configure>[0]);

beforeEach(() => {
  localStorage.clear();
  gsi = installGsi();
  jest.isolateModules(() => {
    GoogleAuthWeb = require('../../googleAuthModule.web').default;
  });
});

afterEach(() => {
  delete (window as { google?: unknown }).google;
});

describe('requestAuthorization on the web', () => {
  it('rejects before configure()', async () => {
    await expect(
      GoogleAuthWeb.requestAuthorization({ scopes: [DRIVE] })
    ).rejects.toMatchObject({ code: GoogleAuthErrorCodes.NOT_CONFIGURED });
    expect(gsi.requestAccessToken).not.toHaveBeenCalled();
  });

  it('opens the popup synchronously, inside the click handler', async () => {
    await configure();

    GoogleAuthWeb.requestAuthorization({ scopes: [DRIVE] });

    // Nothing awaited: an await here would lose the user gesture
    expect(gsi.requestAccessToken).toHaveBeenCalledTimes(1);
  });

  it('resolves the access token and the granted scopes', async () => {
    await configure();
    const authorized = GoogleAuthWeb.requestAuthorization({
      scopes: ['email', DRIVE],
    });

    expect(gsi.token()).toMatchObject({
      client_id: CLIENT_ID,
      scope: `email ${DRIVE}`,
      include_granted_scopes: true,
    });
    gsi.token().callback({
      access_token: 'ya29.token',
      scope: `email ${DRIVE}`,
    });

    await expect(authorized).resolves.toEqual({
      type: 'success',
      data: {
        accessToken: 'ya29.token',
        grantedScopes: ['email', DRIVE],
        serverAuthCode: null,
      },
    });
  });

  it('resolves a server auth code with offlineAccess', async () => {
    await configure();
    const authorized = GoogleAuthWeb.requestAuthorization({
      scopes: [DRIVE],
      offlineAccess: true,
    });

    expect(gsi.requestCode).toHaveBeenCalledTimes(1);
    expect(gsi.requestAccessToken).not.toHaveBeenCalled();
    expect(gsi.code()).toMatchObject({ ux_mode: 'popup', scope: DRIVE });
    gsi.code().callback({ code: '4/auth-code', scope: DRIVE });

    await expect(authorized).resolves.toEqual({
      type: 'success',
      data: {
        accessToken: null,
        grantedScopes: [DRIVE],
        serverAuthCode: '4/auth-code',
      },
    });
  });

  it('hints the signed-in user and the hosted domain', async () => {
    await configure({ hostedDomain: 'example.com' });
    const signedIn = GoogleAuthWeb.signIn({});
    gsi.id.initialize.mock.lastCall[0].callback({
      credential: idToken(),
    });
    await signedIn;

    GoogleAuthWeb.requestAuthorization({ scopes: [DRIVE] });

    expect(gsi.token()).toMatchObject({
      login_hint: 'ada@example.com',
      hd: 'example.com',
    });
  });

  it('leaves out the hints it has no value for', async () => {
    await configure({ hostedDomain: '*' });

    GoogleAuthWeb.requestAuthorization({ scopes: [DRIVE] });

    expect(gsi.token()).not.toHaveProperty('login_hint');
    expect(gsi.token()).not.toHaveProperty('hd');
  });

  it.each([
    ['the popup is closed', 'error', { type: 'popup_closed' }],
    ['the user denies access', 'callback', { error: 'access_denied' }],
  ] as const)('resolves cancelled when %s', async (_, handler, response) => {
    await configure();
    const authorized = GoogleAuthWeb.requestAuthorization({ scopes: [DRIVE] });

    if (handler === 'error') {
      gsi.token().error_callback!(response as { type: string });
    } else {
      gsi.token().callback(response);
    }

    await expect(authorized).resolves.toEqual({
      type: 'cancelled',
      data: null,
    });
  });

  it('rejects AUTHORIZATION_ERROR when the popup is blocked', async () => {
    await configure();
    const authorized = GoogleAuthWeb.requestAuthorization({ scopes: [DRIVE] });
    gsi.token().error_callback!({ type: 'popup_failed_to_open' });

    await expect(authorized).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.AUTHORIZATION_ERROR,
      message: expect.stringContaining('click handler'),
      userInfo: { type: 'popup_failed_to_open' },
    });
  });

  it('rejects AUTHORIZATION_ERROR on another OAuth error', async () => {
    await configure();
    const authorized = GoogleAuthWeb.requestAuthorization({ scopes: [DRIVE] });
    gsi.token().callback({
      error: 'invalid_scope',
      error_description: 'Bad scope',
    });

    await expect(authorized).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.AUTHORIZATION_ERROR,
      message: 'Bad scope',
      userInfo: { error: 'invalid_scope' },
    });
  });

  it('rejects a second request while the popup is open', async () => {
    await configure();
    GoogleAuthWeb.requestAuthorization({ scopes: [DRIVE] });

    await expect(
      GoogleAuthWeb.requestAuthorization({ scopes: [DRIVE] })
    ).rejects.toMatchObject({ code: GoogleAuthErrorCodes.IN_PROGRESS });
  });

  it('accepts a new request once the last one settled', async () => {
    await configure();
    const first = GoogleAuthWeb.requestAuthorization({ scopes: [DRIVE] });
    gsi.token().error_callback!({ type: 'popup_closed' });
    await first;

    GoogleAuthWeb.requestAuthorization({ scopes: [DRIVE] });

    expect(gsi.requestAccessToken).toHaveBeenCalledTimes(2);
  });
});
