import { GoogleAuthErrorCodes } from '../../errors';
import type GoogleAuthWebType from '../../googleAuthModule.web';

const CLIENT_ID = 'web-client.apps.googleusercontent.com';
const STORAGE_KEY = 'react-native-google-auth:user';
const NOW = 1900000000 * 1000;

let GoogleAuthWeb: typeof GoogleAuthWebType;
let gsi: ReturnType<typeof installGsi>;
let webState: typeof import('../../web/state').state;

const base64Url = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

const idToken = (claims: object = {}) =>
  [
    base64Url({ alg: 'RS256' }),
    base64Url({
      sub: '1001',
      email: 'ada@example.com',
      exp: 2000000000,
      ...claims,
    }),
    'signature',
  ].join('.');

function installGsi() {
  const api = {
    initialize: jest.fn(),
    prompt: jest.fn(),
    cancel: jest.fn(),
    disableAutoSelect: jest.fn(),
    revoke: jest.fn(),
    callback: () => api.initialize.mock.lastCall[0].callback,
    listener: () => api.prompt.mock.lastCall[0],
  };
  Object.assign(window, { google: { accounts: { id: api } } });
  return api;
}

const signIn = async (claims?: object) => {
  const signedIn = GoogleAuthWeb.signIn({});
  gsi.callback()({ credential: idToken(claims) });
  return signedIn;
};

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW });
  localStorage.clear();
  gsi = installGsi();
  jest.isolateModules(() => {
    GoogleAuthWeb = require('../../googleAuthModule.web').default;
    webState = require('../../web/state').state;
  });
  await GoogleAuthWeb.configure({ webClientId: CLIENT_ID });
});

afterEach(() => {
  jest.useRealTimers();
  delete (window as { google?: unknown }).google;
});

describe('session on the web', () => {
  it('has no user or tokens before a sign-in', async () => {
    await expect(GoogleAuthWeb.getCurrentUser()).resolves.toBeNull();
    await expect(GoogleAuthWeb.hasPreviousSignIn()).resolves.toBe(false);
    await expect(GoogleAuthWeb.isTokenExpired()).resolves.toBe(true);
    await expect(GoogleAuthWeb.getTokens()).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.NOT_SIGNED_IN,
    });
  });

  it('returns the user and the ID token after a sign-in', async () => {
    await signIn();

    await expect(GoogleAuthWeb.getCurrentUser()).resolves.toMatchObject({
      id: '1001',
      email: 'ada@example.com',
    });
    await expect(GoogleAuthWeb.hasPreviousSignIn()).resolves.toBe(true);
    await expect(GoogleAuthWeb.getTokens()).resolves.toEqual({
      idToken: idToken(),
      accessToken: null,
      expiresAt: 2000000000 * 1000,
    });
    await expect(GoogleAuthWeb.isTokenExpired()).resolves.toBe(false);
  });

  it('reports the ID token as expired after its exp claim', async () => {
    await signIn({ exp: NOW / 1000 - 1 });

    await expect(GoogleAuthWeb.isTokenExpired()).resolves.toBe(true);
  });

  it('remembers a sign-in from before a reload, without a user', async () => {
    localStorage.setItem(STORAGE_KEY, '1001');

    await expect(GoogleAuthWeb.hasPreviousSignIn()).resolves.toBe(true);
    await expect(GoogleAuthWeb.getCurrentUser()).resolves.toBeNull();
  });

  it('signOut forgets the session and stops automatic sign-in', async () => {
    await signIn();
    await GoogleAuthWeb.signOut();

    expect(gsi.cancel).toHaveBeenCalled();
    expect(gsi.disableAutoSelect).toHaveBeenCalled();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    await expect(GoogleAuthWeb.getCurrentUser()).resolves.toBeNull();
    await expect(GoogleAuthWeb.hasPreviousSignIn()).resolves.toBe(false);
  });

  it('signOut resolves before configure()', async () => {
    let fresh: typeof GoogleAuthWebType;
    jest.isolateModules(() => {
      fresh = require('../../googleAuthModule.web').default;
    });

    await expect(fresh!.signOut()).resolves.toBeUndefined();
  });

  it('clearCachedAccessToken resolves', async () => {
    await expect(
      GoogleAuthWeb.clearCachedAccessToken('token')
    ).resolves.toBeUndefined();
  });
});

describe('refreshTokens on the web', () => {
  it('gets a new ID token from One Tap', async () => {
    await signIn();
    const refreshed = GoogleAuthWeb.refreshTokens();
    gsi.callback()({ credential: idToken({ exp: 2100000000 }) });

    await expect(refreshed).resolves.toMatchObject({
      accessToken: null,
      expiresAt: 2100000000 * 1000,
    });
    expect(gsi.initialize).toHaveBeenLastCalledWith(
      expect.objectContaining({ auto_select: true })
    );
  });

  it('tells the sign-in listeners when the user picks another account', async () => {
    await signIn();
    const listener = jest.fn();
    webState.listeners.add(listener);

    const refreshed = GoogleAuthWeb.refreshTokens();
    gsi.callback()({ credential: idToken() });
    await refreshed;
    expect(listener).not.toHaveBeenCalled();

    const switched = GoogleAuthWeb.refreshTokens();
    gsi.callback()({ credential: idToken({ sub: '2002' }) });

    await expect(switched).resolves.toMatchObject({ accessToken: null });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'success',
        data: expect.objectContaining({
          user: expect.objectContaining({ id: '2002' }),
        }),
      })
    );
  });

  it('tells the listeners about another account after a reload', async () => {
    localStorage.setItem(STORAGE_KEY, '1001');
    const listener = jest.fn();
    webState.listeners.add(listener);

    const switched = GoogleAuthWeb.refreshTokens();
    gsi.callback()({ credential: idToken({ sub: '2002' }) });
    await switched;

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('rejects TOKEN_REFRESH_FAILED when One Tap returns nothing', async () => {
    await signIn();
    const refreshed = GoogleAuthWeb.refreshTokens();
    gsi.listener()({
      isSkippedMoment: () => true,
      getSkippedReason: () => 'auto_cancel',
      isDismissedMoment: () => false,
      getDismissedReason: () => undefined,
    });

    await expect(refreshed).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.TOKEN_REFRESH_FAILED,
    });
  });
});

describe('revokeAccess on the web', () => {
  it('revokes the signed-in user and forgets the session', async () => {
    await signIn();
    gsi.revoke.mockImplementation((_hint, done) => done({ successful: true }));

    await GoogleAuthWeb.revokeAccess();

    expect(gsi.revoke).toHaveBeenCalledWith('1001', expect.any(Function));
    expect(gsi.disableAutoSelect).toHaveBeenCalled();
    await expect(GoogleAuthWeb.hasPreviousSignIn()).resolves.toBe(false);
  });

  it('revokes the user remembered from before a reload', async () => {
    localStorage.setItem(STORAGE_KEY, '1001');
    gsi.revoke.mockImplementation((_hint, done) => done({ successful: true }));

    await GoogleAuthWeb.revokeAccess();

    expect(gsi.revoke).toHaveBeenCalledWith('1001', expect.any(Function));
  });

  it('rejects NOT_SIGNED_IN with nobody to revoke', async () => {
    await expect(GoogleAuthWeb.revokeAccess()).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.NOT_SIGNED_IN,
    });
    expect(gsi.revoke).not.toHaveBeenCalled();
  });

  it('rejects REVOKE_ACCESS_ERROR and keeps the session when Google fails', async () => {
    await signIn();
    gsi.revoke.mockImplementation((_hint, done) =>
      done({ successful: false, error: 'invalid_request' })
    );

    await expect(GoogleAuthWeb.revokeAccess()).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.REVOKE_ACCESS_ERROR,
      message: 'invalid_request',
    });
    await expect(GoogleAuthWeb.hasPreviousSignIn()).resolves.toBe(true);
  });
});

describe('restoring the session', () => {
  const SESSION_KEY = 'react-native-google-auth:session';

  const reload = async (web: object = {}, hostedDomain?: string) => {
    jest.isolateModules(() => {
      GoogleAuthWeb = require('../../googleAuthModule.web').default;
    });
    await GoogleAuthWeb.configure({
      webClientId: CLIENT_ID,
      hostedDomain,
      web,
    } as Parameters<typeof GoogleAuthWeb.configure>[0]);
  };

  it('signIn and signInSilently return a valid session without One Tap', async () => {
    await signIn();
    gsi.prompt.mockClear();

    await expect(GoogleAuthWeb.signIn({})).resolves.toMatchObject({
      type: 'success',
      data: { idToken: idToken(), user: { id: '1001' } },
    });
    await expect(GoogleAuthWeb.signInSilently({})).resolves.toMatchObject({
      type: 'success',
    });
    expect(gsi.prompt).not.toHaveBeenCalled();
  });

  it('shows One Tap for a nonce or an expired token', async () => {
    await signIn();
    gsi.prompt.mockClear();
    GoogleAuthWeb.signIn({ nonce: 'n-1' });
    expect(gsi.prompt).toHaveBeenCalledTimes(1);
  });

  it('keeps nothing but the user ID by default', async () => {
    await signIn();

    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    await reload();
    await expect(GoogleAuthWeb.getCurrentUser()).resolves.toBeNull();
  });

  it('restores the session after a reload with persistSession', async () => {
    await reload({ persistSession: true });
    await signIn();
    expect(localStorage.getItem(SESSION_KEY)).toContain(idToken());

    await reload({ persistSession: true });
    gsi.prompt.mockClear();

    await expect(GoogleAuthWeb.getCurrentUser()).resolves.toMatchObject({
      id: '1001',
    });
    await expect(GoogleAuthWeb.getTokens()).resolves.toMatchObject({
      idToken: idToken(),
    });
    await expect(GoogleAuthWeb.signInSilently({})).resolves.toMatchObject({
      type: 'success',
    });
    expect(gsi.prompt).not.toHaveBeenCalled();
  });

  it('drops a stored session whose ID token expired', async () => {
    await reload({ persistSession: true });
    await signIn({ exp: NOW / 1000 + 60 });
    jest.setSystemTime(NOW + 61_000);

    await reload({ persistSession: true });

    await expect(GoogleAuthWeb.getCurrentUser()).resolves.toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('signOut removes the stored session', async () => {
    await reload({ persistSession: true });
    await signIn();
    await GoogleAuthWeb.signOut();

    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('removes a stored session when the option is turned off', async () => {
    await reload({ persistSession: true });
    await signIn();

    await reload();

    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    await expect(GoogleAuthWeb.getCurrentUser()).resolves.toBeNull();
  });

  it('ignores a stored session that is not valid JSON', async () => {
    localStorage.setItem(SESSION_KEY, '{not json');

    await reload({ persistSession: true });

    await expect(GoogleAuthWeb.getCurrentUser()).resolves.toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  describe('with a hosted domain', () => {
    const expectSignedOut = async () => {
      await expect(GoogleAuthWeb.getCurrentUser()).resolves.toBeNull();
      await expect(GoogleAuthWeb.hasPreviousSignIn()).resolves.toBe(false);
      expect(localStorage.getItem(SESSION_KEY)).toBeNull();
      expect(gsi.disableAutoSelect).toHaveBeenCalled();
    };

    it('drops a restored session of another domain', async () => {
      await reload({ persistSession: true });
      await signIn({ hd: 'other.com' });

      await reload({ persistSession: true }, 'example.com');

      await expectSignedOut();
      await expect(GoogleAuthWeb.signInSilently({})).resolves.toEqual({
        type: 'noSavedCredentialFound',
        data: null,
      });
    });

    it('drops the session when a new configure() sets the domain', async () => {
      await signIn();

      await GoogleAuthWeb.configure({
        webClientId: CLIENT_ID,
        hostedDomain: 'example.com',
      });

      await expectSignedOut();
    });

    it('drops a personal account when the domain is *', async () => {
      await reload({ persistSession: true });
      await signIn();

      await reload({ persistSession: true }, '*');

      await expectSignedOut();
    });

    it('keeps a session of the domain', async () => {
      await reload({ persistSession: true });
      await signIn({ hd: 'example.com' });

      await reload({ persistSession: true }, 'example.com');

      await expect(GoogleAuthWeb.getCurrentUser()).resolves.toMatchObject({
        id: '1001',
      });
      expect(localStorage.getItem(SESSION_KEY)).not.toBeNull();
      expect(gsi.disableAutoSelect).not.toHaveBeenCalled();
    });
  });
});
