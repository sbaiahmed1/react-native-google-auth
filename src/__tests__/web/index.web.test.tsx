import {
  GoogleAuth,
  GoogleAuthErrorCodes,
  GoogleAuthScopes,
} from '../../index';

describe('package on the web', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('imports without a TurboModule and exports the scopes', () => {
    expect(GoogleAuthScopes.EMAIL).toBe('email');
  });

  it('passes NOT_IMPLEMENTED through the public API', async () => {
    await expect(GoogleAuth.presentSignIn()).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.NOT_IMPLEMENTED,
    });
  });

  it('passes the web options to the web module', async () => {
    const initialize = jest.fn();
    Object.assign(window, { google: { accounts: { id: { initialize } } } });

    await GoogleAuth.configure({
      webClientId: 'web.apps.googleusercontent.com',
      web: { autoSelect: true },
    });

    expect(initialize).toHaveBeenCalledWith(
      expect.objectContaining({ auto_select: true })
    );
    delete (window as { google?: unknown }).google;
  });
});

it('opens the authorization popup synchronously through the public API', async () => {
  const requestAccessToken = jest.fn();
  Object.assign(window, {
    google: {
      accounts: {
        id: { initialize: jest.fn() },
        oauth2: { initTokenClient: () => ({ requestAccessToken }) },
      },
    },
  });
  await GoogleAuth.configure({ webClientId: 'web.apps.googleusercontent.com' });

  GoogleAuth.requestAuthorization({ scopes: ['email'] });

  expect(requestAccessToken).toHaveBeenCalledTimes(1);
  delete (window as { google?: unknown }).google;
});

it('adds and removes sign-in listeners on the web', () => {
  const { state } = jest.requireActual('../../web/state');
  const listener = jest.fn();

  const unsubscribe = GoogleAuth.addSignInListener(listener);
  expect(state.listeners.has(listener)).toBe(true);

  unsubscribe();
  expect(state.listeners.has(listener)).toBe(false);
});
