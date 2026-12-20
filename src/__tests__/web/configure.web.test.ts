import { GoogleAuthErrorCodes } from '../../errors';
import type GoogleAuthWebType from '../../NativeGoogleAuth.web';

const SCRIPT = 'script[src="https://accounts.google.com/gsi/client"]';
const CLIENT_ID = 'web-client.apps.googleusercontent.com';

let GoogleAuthWeb: typeof GoogleAuthWebType;
let state: typeof import('../../web/state').state;

const installGsi = () => {
  const initialize = jest.fn();
  Object.assign(window, { google: { accounts: { id: { initialize } } } });
  return initialize;
};

beforeEach(() => {
  jest.useFakeTimers();
  // A fresh module per test: the script loader remembers its first load
  jest.isolateModules(() => {
    GoogleAuthWeb = require('../../NativeGoogleAuth.web').default;
    state = require('../../web/state').state;
  });
});

afterEach(() => {
  jest.useRealTimers();
  delete (window as { google?: unknown }).google;
  document.head.innerHTML = '';
});

describe('configure on the web', () => {
  it('requires webClientId', async () => {
    await expect(GoogleAuthWeb.configure({})).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.EMPTY_CLIENT_ID,
    });
    expect(document.querySelector(SCRIPT)).toBeNull();
  });

  it('adds the script once and initializes after it loads', async () => {
    const first = GoogleAuthWeb.configure({ webClientId: CLIENT_ID });
    const second = GoogleAuthWeb.configure({ webClientId: CLIENT_ID });

    const scripts = document.querySelectorAll(SCRIPT);
    expect(scripts).toHaveLength(1);
    expect((scripts[0] as HTMLScriptElement).async).toBe(true);

    const initialize = installGsi();
    scripts[0]!.dispatchEvent(new Event('load'));
    await Promise.all([first, second]);

    expect(initialize).toHaveBeenCalledTimes(2);
    expect(initialize).toHaveBeenCalledWith({
      client_id: CLIENT_ID,
      callback: expect.any(Function),
    });
  });

  it('uses a script the app already added', async () => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    document.head.appendChild(script);

    const configured = GoogleAuthWeb.configure({ webClientId: CLIENT_ID });
    expect(document.querySelectorAll(SCRIPT)).toHaveLength(1);

    installGsi();
    script.dispatchEvent(new Event('load'));
    await expect(configured).resolves.toBeUndefined();
  });

  it('maps the options to Google Identity Services', async () => {
    const initialize = installGsi();

    await GoogleAuthWeb.configure({
      webClientId: CLIENT_ID,
      hostedDomain: 'example.com',
      iosClientId: 'ignored.apps.googleusercontent.com',
      web: {
        autoSelect: true,
        context: 'use',
        cancelOnTapOutside: false,
        itpSupport: true,
        useFedcmForButton: true,
      },
    } as Parameters<typeof GoogleAuthWeb.configure>[0]);

    expect(initialize).toHaveBeenCalledWith({
      client_id: CLIENT_ID,
      callback: expect.any(Function),
      auto_select: true,
      hd: 'example.com',
      context: 'use',
      cancel_on_tap_outside: false,
      itp_support: true,
      use_fedcm_for_button: true,
    });
  });

  it('hands every ID token to the module state', async () => {
    const initialize = installGsi();
    await GoogleAuthWeb.configure({ webClientId: CLIENT_ID });
    state.onCredential = jest.fn();

    initialize.mock.calls[0][0].callback({ credential: 'jwt' });

    expect(state.onCredential).toHaveBeenCalledWith({ credential: 'jwt' });
  });

  it('rejects when the script fails to load, and can try again', async () => {
    const configured = GoogleAuthWeb.configure({ webClientId: CLIENT_ID });
    document.querySelector(SCRIPT)!.dispatchEvent(new Event('error'));

    await expect(configured).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.PLAY_SERVICES_NOT_AVAILABLE,
    });

    installGsi();
    await expect(
      GoogleAuthWeb.configure({ webClientId: CLIENT_ID })
    ).resolves.toBeUndefined();
  });

  it('rejects when the script never loads', async () => {
    const configured = GoogleAuthWeb.configure({ webClientId: CLIENT_ID });
    jest.advanceTimersByTime(10000);

    await expect(configured).rejects.toMatchObject({
      code: GoogleAuthErrorCodes.PLAY_SERVICES_NOT_AVAILABLE,
    });
  });

  it('waits for the app to load the script with loadScript: false', async () => {
    const configured = GoogleAuthWeb.configure({
      webClientId: CLIENT_ID,
      web: { loadScript: false },
    } as Parameters<typeof GoogleAuthWeb.configure>[0]);
    expect(document.querySelector(SCRIPT)).toBeNull();

    const initialize = installGsi();
    jest.advanceTimersByTime(50);
    await configured;

    expect(initialize).toHaveBeenCalled();
  });

  it('reports Google Identity Services as available once loaded', async () => {
    await expect(GoogleAuthWeb.checkPlayServices()).resolves.toEqual({
      isAvailable: false,
    });
    installGsi();
    await expect(GoogleAuthWeb.checkPlayServices()).resolves.toEqual({
      isAvailable: true,
    });
  });
});
