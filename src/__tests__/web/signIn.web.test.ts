import { GoogleAuthErrorCodes } from '../../errors';
import type GoogleAuthWebType from '../../googleAuthModule.web';
import type { PromptMomentNotification } from '../../web/gsi';

const CLIENT_ID = 'web-client.apps.googleusercontent.com';
const STORAGE_KEY = 'react-native-google-auth:user';

let GoogleAuthWeb: typeof GoogleAuthWebType;
let webState: typeof import('../../web/state').state;
let gsi: ReturnType<typeof installGsi>;

const base64Url = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

const idToken = (claims: object = {}) =>
  [
    base64Url({ alg: 'RS256' }),
    base64Url({
      sub: '1001',
      email: 'ada@example.com',
      name: 'Ada Lovelace',
      given_name: 'Ada',
      family_name: 'Lovelace',
      picture: 'https://example.com/ada.png',
      exp: 2000000000,
      ...claims,
    }),
    'signature',
  ].join('.');

const moment = (
  fields: Partial<{ notDisplayed: string; skipped: string; dismissed: string }>
): PromptMomentNotification => ({
  isNotDisplayed: () => fields.notDisplayed !== undefined,
  getNotDisplayedReason: () => fields.notDisplayed,
  isSkippedMoment: () => fields.skipped !== undefined,
  getSkippedReason: () => fields.skipped,
  isDismissedMoment: () => fields.dismissed !== undefined,
  getDismissedReason: () => fields.dismissed,
});

function installGsi() {
  const api = {
    initialize: jest.fn(),
    prompt: jest.fn(),
    cancel: jest.fn(),
    /** What the page's credential callback is now */
    callback: () => api.initialize.mock.lastCall[0].callback,
    /** The listener of the last prompt() */
    listener: () => api.prompt.mock.lastCall[0],
  };
  Object.assign(window, { google: { accounts: { id: api } } });
  return api;
}

const configure = (extra: object = {}) =>
  GoogleAuthWeb.configure({
    webClientId: CLIENT_ID,
    ...extra,
  } as Parameters<typeof GoogleAuthWeb.configure>[0]);

const ada = {
  type: 'success',
  data: {
    idToken: expect.any(String),
    accessToken: null,
    user: {
      id: '1001',
      email: 'ada@example.com',
      name: 'Ada Lovelace',
      givenName: 'Ada',
      familyName: 'Lovelace',
      photo: 'https://example.com/ada.png',
    },
  },
};

beforeEach(() => {
  jest.useFakeTimers();
  localStorage.clear();
  gsi = installGsi();
  jest.isolateModules(() => {
    GoogleAuthWeb = require('../../googleAuthModule.web').default;
    webState = require('../../web/state').state;
  });
});

afterEach(() => {
  jest.useRealTimers();
  delete (window as { google?: unknown }).google;
});

describe('signIn on the web', () => {
  it('rejects before configure()', async () => {
    await expect(GoogleAuthWeb.signIn({})).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.NOT_CONFIGURED,
    });
  });

  it('shows One Tap with automatic sign-in and resolves the ID token', async () => {
    await configure();
    const signedIn = GoogleAuthWeb.signIn({});

    expect(gsi.initialize).toHaveBeenLastCalledWith(
      expect.objectContaining({ client_id: CLIENT_ID, auto_select: true })
    );
    gsi.listener()(moment({ dismissed: 'credential_returned' }));
    gsi.callback()({ credential: idToken() });

    await expect(signedIn).resolves.toEqual(ada);
    expect(localStorage.getItem(STORAGE_KEY)).toBe('1001');
    expect(webState.lastCredential?.expiresAt).toBe(2000000000 * 1000);
  });

  it('passes the nonce to Google Identity Services', async () => {
    await configure();
    GoogleAuthWeb.signIn({ nonce: 'n-1' });

    expect(gsi.initialize).toHaveBeenLastCalledWith(
      expect.objectContaining({ nonce: 'n-1' })
    );
  });

  it.each([
    ['signIn', (options: object) => GoogleAuthWeb.signIn(options)],
    [
      'createAccount',
      (options: object) => GoogleAuthWeb.createAccount(options),
    ],
  ])('%s passes the login hint to One Tap', async (_, call) => {
    await configure();
    call({ loginHint: 'ada@example.com' });

    expect(gsi.initialize).toHaveBeenLastCalledWith(
      expect.objectContaining({ login_hint: 'ada@example.com' })
    );
  });

  it('signInSilently passes the login hint to One Tap', async () => {
    await configure();
    localStorage.setItem(STORAGE_KEY, '1001');
    GoogleAuthWeb.signInSilently({ loginHint: 'ada@example.com' });

    expect(gsi.initialize).toHaveBeenLastCalledWith(
      expect.objectContaining({ login_hint: 'ada@example.com' })
    );
  });

  it('removes the login hint from the page once the prompt ends', async () => {
    await configure();
    const signedIn = GoogleAuthWeb.signIn({ loginHint: 'ada@example.com' });
    gsi.callback()({ credential: idToken() });
    await signedIn;
    expect(gsi.initialize.mock.lastCall[0]).toHaveProperty('login_hint');

    jest.advanceTimersByTime(0);

    expect(gsi.initialize.mock.lastCall[0]).not.toHaveProperty('login_hint');
  });

  it('drops the login hint from the next prompt', async () => {
    await configure();
    GoogleAuthWeb.signIn({ loginHint: 'ada@example.com' });
    gsi.listener()({
      isSkippedMoment: () => true,
      getSkippedReason: () => 'auto_cancel',
      isDismissedMoment: () => false,
      getDismissedReason: () => undefined,
    });
    await Promise.resolve();
    GoogleAuthWeb.signIn({});

    expect(gsi.initialize.mock.lastCall[0]).not.toHaveProperty('login_hint');
  });

  it.each([
    [
      'not displayed',
      { notDisplayed: 'opt_out_or_no_session' },
      'noSavedCredentialFound',
    ],
    ['skipped by Google', { skipped: 'auto_cancel' }, 'noSavedCredentialFound'],
    ['closed by the user', { skipped: 'user_cancel' }, 'cancelled'],
    ['clicked outside', { skipped: 'tap_outside' }, 'cancelled'],
    ['dismissed', { dismissed: 'flow_restarted' }, 'cancelled'],
  ])('resolves when One Tap is %s', async (_, fields, type) => {
    await configure();
    const signedIn = GoogleAuthWeb.signIn({});
    gsi.listener()(moment(fields));

    await expect(signedIn).resolves.toEqual({ type, data: null });
  });

  it('resolves noSavedCredentialFound when One Tap never reports', async () => {
    await configure({ web: { promptTimeoutMs: 5000 } });
    const signedIn = GoogleAuthWeb.signIn({});
    // Like Google Identity Services, report cancel() as a dismissed moment
    gsi.cancel.mockImplementation(() =>
      gsi.listener()(moment({ dismissed: 'cancel_called' }))
    );
    jest.advanceTimersByTime(5000);

    await expect(signedIn).resolves.toEqual({
      type: 'noSavedCredentialFound',
      data: null,
    });
    expect(gsi.cancel).toHaveBeenCalled();
  });

  it('hands an ID token that arrives later to the listeners', async () => {
    await configure();
    const signedIn = GoogleAuthWeb.signIn({});
    gsi.listener()(moment({ skipped: 'auto_cancel' }));
    await signedIn;

    const listener = jest.fn();
    webState.listeners.add(listener);
    gsi.callback()({ credential: idToken() });

    expect(listener).toHaveBeenCalledWith(ada);
  });

  it('keeps notifying listeners after one throws', async () => {
    await configure();
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const second = jest.fn();
    webState.listeners.add(() => {
      throw new Error('boom');
    });
    webState.listeners.add(second);

    expect(() => gsi.callback()({ credential: idToken() })).not.toThrow();
    expect(second).toHaveBeenCalledWith(ada);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('rejects a second sign-in while one is pending', async () => {
    await configure();
    GoogleAuthWeb.signIn({});

    await expect(GoogleAuthWeb.createAccount({})).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.IN_PROGRESS,
    });
  });

  it('rejects an account outside the hosted domain', async () => {
    await configure({ hostedDomain: 'example.com' });
    const signedIn = GoogleAuthWeb.signIn({});
    gsi.callback()({ credential: idToken({ hd: 'other.com' }) });

    await expect(signedIn).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.HOSTED_DOMAIN_MISMATCH,
    });
    expect(webState.lastCredential).toBeNull();
  });

  it('accepts any Workspace account with hostedDomain *', async () => {
    await configure({ hostedDomain: '*' });
    const signedIn = GoogleAuthWeb.signIn({});
    gsi.callback()({ credential: idToken({ hd: 'any.com' }) });

    await expect(signedIn).resolves.toMatchObject({ type: 'success' });
  });

  it('rejects a token that is not a JWT', async () => {
    await configure();
    const signedIn = GoogleAuthWeb.signIn({});
    gsi.callback()({ credential: 'not-a-jwt' });

    await expect(signedIn).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.INVALID_TOKEN,
    });
  });

  it('decodes UTF-8 names', async () => {
    await configure();
    const signedIn = GoogleAuthWeb.signIn({});
    gsi.callback()({ credential: idToken({ name: 'Zoë Ñandú' }) });

    await expect(signedIn).resolves.toMatchObject({
      data: { user: { name: 'Zoë Ñandú' } },
    });
  });

  it("refuses credentialManagerMode: 'interactive'", async () => {
    await configure({ credentialManagerMode: 'interactive' });

    await expect(GoogleAuthWeb.signIn({})).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.NOT_IMPLEMENTED,
    });
    expect(gsi.prompt).not.toHaveBeenCalled();
  });
});

describe('signInSilently on the web', () => {
  it('rejects before configure(), even with nobody signed in', async () => {
    await expect(GoogleAuthWeb.signInSilently({})).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.NOT_CONFIGURED,
    });
  });

  it('rejects while a sign-in is pending, even with nobody signed in', async () => {
    await configure();
    GoogleAuthWeb.createAccount({});

    await expect(GoogleAuthWeb.signInSilently({})).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.IN_PROGRESS,
    });
  });

  it("is what signIn() does with credentialManagerMode: 'silent'", async () => {
    await configure({ credentialManagerMode: 'silent' });

    await expect(GoogleAuthWeb.signIn({})).resolves.toEqual({
      type: 'noSavedCredentialFound',
      data: null,
    });
    expect(gsi.prompt).not.toHaveBeenCalled();
  });

  it('resolves noSavedCredentialFound without UI when nobody signed in', async () => {
    await configure();

    await expect(GoogleAuthWeb.signInSilently({})).resolves.toEqual({
      type: 'noSavedCredentialFound',
      data: null,
    });
    expect(gsi.prompt).not.toHaveBeenCalled();
  });

  it('shows One Tap with automatic sign-in after an earlier sign-in', async () => {
    localStorage.setItem(STORAGE_KEY, '1001');
    await configure();
    const signedIn = GoogleAuthWeb.signInSilently({});
    gsi.callback()({ credential: idToken() });

    await expect(signedIn).resolves.toEqual(ada);
    expect(gsi.initialize).toHaveBeenLastCalledWith(
      expect.objectContaining({ auto_select: true })
    );
  });
});

describe('createAccount and presentSignIn on the web', () => {
  it('createAccount shows One Tap for sign-up, without automatic sign-in', async () => {
    await configure();
    const signedIn = GoogleAuthWeb.createAccount({});

    expect(gsi.initialize).toHaveBeenLastCalledWith(
      expect.objectContaining({ auto_select: false, context: 'signup' })
    );
    gsi.callback()({ credential: idToken() });
    await expect(signedIn).resolves.toEqual(ada);
  });

  it('presentSignIn points to the button and to One Tap', async () => {
    await configure();

    await expect(GoogleAuthWeb.presentSignIn({})).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.NOT_IMPLEMENTED,
      message: expect.stringMatching(/<GoogleAuthButton>.*signIn\(\)/),
    });
  });
});
