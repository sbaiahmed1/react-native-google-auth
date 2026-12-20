import type { ConfigureParams } from '../NativeGoogleAuth';

/** Options that apply on the web only. iOS and Android never receive them. */
export interface WebOptions {
  /**
   * Load Google Identity Services by adding its script to the page. Set it to
   * false when the app loads `https://accounts.google.com/gsi/client` itself,
   * for example for a Content Security Policy nonce. Default: true.
   */
  loadScript?: boolean;
  /**
   * Sign in without a tap when exactly one Google session has already approved
   * the app (`auto_select`). Default: false.
   */
  autoSelect?: boolean;
  /** Title of the One Tap prompt (`context`). Default: 'signin'. */
  context?: 'signin' | 'signup' | 'use';
  /** Close the One Tap prompt on a click outside it. Default: true. */
  cancelOnTapOutside?: boolean;
  /**
   * Show the upgraded One Tap in Safari, Firefox and Chrome on iOS, which
   * block third-party cookies (`itp_support`). Default: false.
   */
  itpSupport?: boolean;
  /** Use the browser's FedCM sign-in for Google's button. Default: false. */
  useFedcmForButton?: boolean;
  /**
   * How long a sign-in waits for One Tap to report a result, in milliseconds.
   * Browsers may never report one. Default: 60000.
   */
  promptTimeoutMs?: number;
}

export interface WebConfigureParams extends ConfigureParams {
  /** Options for the web. Ignored on iOS and Android. */
  web?: WebOptions;
}
