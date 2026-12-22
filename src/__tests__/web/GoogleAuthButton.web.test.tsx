import { GoogleAuthErrorCodes } from '../../errors';
import type { GoogleAuthButtonProps } from '../../buttonTypes';
import type * as ButtonModule from '../../GoogleAuthButton.web';
import type GoogleAuthWebType from '../../googleAuthModule.web';
import type { GsiButtonConfiguration } from '../../web/gsi';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const CLIENT_ID = 'web-client.apps.googleusercontent.com';

let GoogleAuthWeb: typeof GoogleAuthWebType;
let GoogleAuthButton: typeof ButtonModule.GoogleAuthButton;
let webState: typeof import('../../web/state').state;
let gsi: ReturnType<typeof installGsi>;
let container: HTMLDivElement;
// react-dom has no type package here
let root: { render(node: React.ReactNode): void; unmount(): void };
// From the same module registry as the component, so one React runs both
let act: typeof import('react').act;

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
    renderButton: jest.fn(
      (parent: HTMLElement, _options: GsiButtonConfiguration) => {
        parent.appendChild(document.createElement('iframe'));
      }
    ),
    /** The options of the last renderButton() */
    options: () => api.renderButton.mock.lastCall![1],
    /** The page's credential callback */
    callback: () => api.initialize.mock.lastCall[0].callback,
  };
  Object.assign(window, { google: { accounts: { id: api } } });
  return api;
}

const configure = (extra: object = {}) =>
  act(() =>
    GoogleAuthWeb.configure({
      webClientId: CLIENT_ID,
      ...extra,
    } as Parameters<typeof GoogleAuthWeb.configure>[0])
  );

const render = (props: GoogleAuthButtonProps = {}) =>
  act(() => root.render(<GoogleAuthButton testID="button" {...props} />));

const host = () =>
  container.querySelector('[data-testid="button"]') as HTMLElement;

beforeEach(() => {
  localStorage.clear();
  gsi = installGsi();
  jest.isolateModules(() => {
    GoogleAuthWeb = require('../../googleAuthModule.web').default;
    GoogleAuthButton = require('../../GoogleAuthButton.web').GoogleAuthButton;
    webState = require('../../web/state').state;
    act = require('react').act;
    const { createRoot } = require('react-dom/client');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  delete (window as { google?: unknown }).google;
});

describe('GoogleAuthButton on the web', () => {
  it("draws Google's button in its own DOM element", async () => {
    await configure();
    await render();

    expect(gsi.renderButton).toHaveBeenCalledTimes(1);
    expect(gsi.renderButton.mock.lastCall![0]).toBe(host());
    expect(host().querySelector('iframe')).not.toBeNull();
    expect(gsi.options()).toEqual({
      type: 'standard',
      theme: 'outline',
      shape: 'rectangular',
      size: 'large',
      text: 'signin_with',
      state: expect.any(String),
    });
  });

  it('waits for configure() when it mounts first', async () => {
    await render();
    expect(gsi.renderButton).not.toHaveBeenCalled();

    await configure();

    expect(gsi.renderButton).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ theme: 'dark' }, { theme: 'filled_black' }],
    [{ theme: 'neutral' }, { theme: 'outline' }],
    [{ shape: 'pill' }, { shape: 'pill' }],
    [{ variant: 'icon' }, { type: 'icon' }],
    [{ label: 'Continue with Google' }, { text: 'continue_with' }],
    [{ label: 'Sign up with Google' }, { text: 'signup_with' }],
    [
      { size: 'small', width: 240 },
      { size: 'small', width: '240' },
    ],
    [
      { locale: 'fr', logoAlignment: 'center' },
      { locale: 'fr', logo_alignment: 'center' },
    ],
  ] as const)('maps %j to %j', async (props, options) => {
    await configure();
    await render(props);

    expect(gsi.options()).toMatchObject(options);
  });

  it("leaves a label Google can't show to Google's own text", async () => {
    await configure();
    await render({ label: 'Mit Google anmelden' });

    expect(gsi.options()).not.toHaveProperty('text');
  });

  it.each(['constructor', 'toString'])(
    'leaves out the text for the label %s',
    async (label) => {
      await configure();
      await render({ label });

      expect(gsi.options()).not.toHaveProperty('text');
    }
  );

  it('draws again when a prop changes', async () => {
    await configure();
    await render({ theme: 'light' });
    await render({ theme: 'dark' });

    expect(gsi.renderButton).toHaveBeenCalledTimes(2);
    expect(host().querySelectorAll('iframe')).toHaveLength(1);
  });

  it('draws again after initialize() replaced the configuration', async () => {
    await configure();
    await render();
    act(() => {
      GoogleAuthWeb.signIn({});
    });

    expect(gsi.renderButton).toHaveBeenCalledTimes(2);
  });

  it('gives its sign-in to onSignIn and to the listeners', async () => {
    await configure();
    const onSignIn = jest.fn();
    const listener = jest.fn();
    webState.listeners.add(listener);
    await render({ onSignIn });

    gsi.callback()({
      credential: idToken(),
      select_by: 'btn',
      state: gsi.options().state,
    });

    const result = expect.objectContaining({
      type: 'success',
      data: expect.objectContaining({
        user: expect.objectContaining({ id: '1001' }),
      }),
    });
    expect(onSignIn).toHaveBeenCalledWith(result);
    expect(listener).toHaveBeenCalledWith(result);
  });

  it('only tells the button that was clicked', async () => {
    await configure();
    const first = jest.fn();
    const second = jest.fn();
    await act(() =>
      root.render(
        <>
          <GoogleAuthButton onSignIn={first} />
          <GoogleAuthButton onSignIn={second} />
        </>
      )
    );
    const secondState = gsi.renderButton.mock.calls[1]![1].state;

    gsi.callback()({ credential: idToken(), state: secondState });

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalled();
  });

  it('settles a pending sign-in call too, without the listeners', async () => {
    await configure();
    const onSignIn = jest.fn();
    const listener = jest.fn();
    webState.listeners.add(listener);
    await render({ onSignIn });
    let signedIn!: ReturnType<typeof GoogleAuthWeb.signIn>;
    act(() => {
      signedIn = GoogleAuthWeb.signIn({});
    });

    gsi.callback()({ credential: idToken(), state: gsi.options().state });

    await expect(signedIn).resolves.toMatchObject({ type: 'success' });
    expect(onSignIn).toHaveBeenCalled();
    expect(listener).not.toHaveBeenCalled();
  });

  it('still tells the listeners when onSignIn throws', async () => {
    await configure();
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const listener = jest.fn();
    webState.listeners.add(listener);
    await render({
      onSignIn: () => {
        throw new Error('boom');
      },
    });

    expect(() =>
      gsi.callback()({ credential: idToken(), state: gsi.options().state })
    ).not.toThrow();
    expect(listener).toHaveBeenCalled();
    error.mockRestore();
  });

  it('reports an account outside the hosted domain to onError', async () => {
    await configure({ hostedDomain: 'example.com' });
    const onError = jest.fn();
    await render({ onError });

    gsi.callback()({
      credential: idToken({ hd: 'other.com' }),
      state: gsi.options().state,
    });

    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({
        code: GoogleAuthErrorCodes.HOSTED_DOMAIN_MISMATCH,
      })
    );
  });

  it("reports a script that didn't load to onError", async () => {
    jest.useFakeTimers();
    delete (window as { google?: unknown }).google;
    const onError = jest.fn();
    await render({ onError });

    const configured = GoogleAuthWeb.configure({
      webClientId: CLIENT_ID,
      web: { loadScript: false },
    } as Parameters<typeof GoogleAuthWeb.configure>[0]).catch(() => {});
    await act(async () => {
      jest.advanceTimersByTime(10000);
      await configured;
    });
    jest.useRealTimers();

    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({
        code: GoogleAuthErrorCodes.PLAY_SERVICES_NOT_AVAILABLE,
      })
    );
  });

  it('reports a missing webClientId to onError, now and on a later mount', async () => {
    const onError = jest.fn();
    await render({ onError });

    await act(() =>
      GoogleAuthWeb.configure({ webClientId: '' }).catch(() => {})
    );

    const missing = expect.objectContaining({
      code: GoogleAuthErrorCodes.EMPTY_CLIENT_ID,
    });
    expect(onError).toHaveBeenCalledWith(missing);
    const later = jest.fn();
    act(() => root.render(null));
    await act(() => root.render(<GoogleAuthButton onError={later} />));
    expect(later).toHaveBeenCalledWith(missing);
  });

  it('forgets the button when it unmounts', async () => {
    await configure();
    await render();
    expect(webState.buttons.size).toBe(1);

    act(() => root.render(null));

    expect(webState.buttons.size).toBe(0);
  });

  it('blocks clicks and keyboard focus when disabled', async () => {
    await configure();
    await render({ disabled: true });

    expect(getComputedStyle(host()).pointerEvents).toBe('none');
    expect(host().hasAttribute('inert')).toBe(true);

    await render({ disabled: false });
    expect(host().hasAttribute('inert')).toBe(false);
  });
});
