import { createErrorResponse, GoogleAuthErrorCodes } from '../errors';
import { getGoogleAccounts, type GoogleAccounts } from './gsi';

export const GSI_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const LOAD_TIMEOUT_MS = 10000;
const POLL_INTERVAL_MS = 50;

let loading: Promise<GoogleAccounts> | null = null;

const notAvailable = (message: string) =>
  createErrorResponse(
    GoogleAuthErrorCodes.PLAY_SERVICES_NOT_AVAILABLE,
    message
  );

/**
 * Resolves with `google.accounts` once Google Identity Services has loaded.
 * With `injectScript`, adds its script to the page if no script loads it yet.
 * Without it, waits for the app to load the script.
 */
export const loadGsi = ({
  injectScript,
}: {
  injectScript: boolean;
}): Promise<GoogleAccounts> => {
  const loaded = getGoogleAccounts();
  if (loaded) {
    return Promise.resolve(loaded);
  }
  if (typeof document === 'undefined') {
    return Promise.reject(
      notAvailable(
        'Google Identity Services needs a browser: call configure() on the client, not during server rendering'
      )
    );
  }
  if (loading) {
    return loading;
  }

  loading = new Promise<GoogleAccounts>((resolve, reject) => {
    let settled = false;
    let poll: ReturnType<typeof setInterval> | undefined;

    const finish = (accounts?: GoogleAccounts, error?: Error) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timeout);
      clearInterval(poll);
      if (accounts) {
        resolve(accounts);
      } else {
        // Let a later configure() try again
        loading = null;
        reject(error);
      }
    };

    const timeout = setTimeout(
      () =>
        finish(
          undefined,
          notAvailable(
            injectScript
              ? `Google Identity Services did not load from ${GSI_SCRIPT_URL}`
              : `Google Identity Services did not load: add a script tag for ${GSI_SCRIPT_URL}, or remove web.loadScript: false`
          )
        ),
      LOAD_TIMEOUT_MS
    );

    if (!injectScript) {
      poll = setInterval(() => {
        const accounts = getGoogleAccounts();
        if (accounts) {
          finish(accounts);
        }
      }, POLL_INTERVAL_MS);
      return;
    }

    let script = document.querySelector<HTMLScriptElement>(
      `script[src="${GSI_SCRIPT_URL}"]`
    );
    if (!script) {
      script = document.createElement('script');
      script.src = GSI_SCRIPT_URL;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', () => {
      const accounts = getGoogleAccounts();
      finish(
        accounts,
        notAvailable(
          'Google Identity Services loaded without google.accounts.id'
        )
      );
    });
    script.addEventListener('error', () =>
      finish(undefined, notAvailable(`Could not load ${GSI_SCRIPT_URL}`))
    );
  });

  return loading;
};
