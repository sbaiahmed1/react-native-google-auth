/**
 * The parts of Google Identity Services this library uses.
 * Reference: https://developers.google.com/identity/gsi/web/reference/js-reference
 */

export interface CredentialResponse {
  /** The ID token, a JWT */
  credential: string;
  select_by?: string;
  /** The `state` of the button that was clicked */
  state?: string;
}

export interface GsiButtonConfiguration {
  type: 'standard' | 'icon';
  theme?: 'outline' | 'filled_blue' | 'filled_black';
  size?: 'large' | 'medium' | 'small';
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
  shape?: 'rectangular' | 'pill' | 'circle' | 'square';
  logo_alignment?: 'left' | 'center';
  /** Minimum width in pixels, at most 400 */
  width?: string;
  locale?: string;
  click_listener?: () => void;
  /** Returned in the CredentialResponse of a click on this button */
  state?: string;
}

export interface IdConfiguration {
  client_id: string;
  callback: (response: CredentialResponse) => void;
  auto_select?: boolean;
  hd?: string;
  nonce?: string;
  /** An email address or `sub`: Google skips the account choice for it */
  login_hint?: string;
  context?: 'signin' | 'signup' | 'use';
  cancel_on_tap_outside?: boolean;
  itp_support?: boolean;
  use_fedcm_for_button?: boolean;
}

/** What One Tap reports through the `prompt()` listener. */
export interface PromptMomentNotification {
  // Classic One Tap only: FedCM leaves these out
  isNotDisplayed?(): boolean;
  getNotDisplayedReason?(): string | undefined;
  isSkippedMoment(): boolean;
  getSkippedReason(): string | undefined;
  isDismissedMoment(): boolean;
  getDismissedReason(): string | undefined;
}

export interface GoogleAccountsId {
  initialize(config: IdConfiguration): void;
  prompt(listener?: (notification: PromptMomentNotification) => void): void;
  cancel(): void;
  renderButton(parent: HTMLElement, options: GsiButtonConfiguration): void;
  disableAutoSelect(): void;
  revoke(
    hint: string,
    callback: (response: { successful: boolean; error?: string }) => void
  ): void;
}

/** What the OAuth popup reports. Reference: https://developers.google.com/identity/oauth2/web/reference/js-reference */
export interface OAuthResponse {
  /** Token client only */
  access_token?: string;
  /** Code client only */
  code?: string;
  /** The scopes granted, space-separated */
  scope?: string;
  /** An OAuth error, such as access_denied */
  error?: string;
  error_description?: string;
  error_uri?: string;
}

/** A failure outside OAuth: popup_failed_to_open, popup_closed or unknown */
export interface OAuthPopupError {
  type: string;
  message?: string;
}

interface OAuthClientConfig {
  client_id: string;
  scope: string;
  include_granted_scopes?: boolean;
  login_hint?: string;
  hd?: string;
  callback: (response: OAuthResponse) => void;
  error_callback?: (error: OAuthPopupError) => void;
}

export interface TokenClientConfig extends OAuthClientConfig {
  prompt?: string;
}

export interface CodeClientConfig extends OAuthClientConfig {
  ux_mode?: 'popup' | 'redirect';
  select_account?: boolean;
}

export interface GoogleAccountsOAuth2 {
  initTokenClient(config: TokenClientConfig): {
    requestAccessToken(): void;
  };
  initCodeClient(config: CodeClientConfig): { requestCode(): void };
}

export interface GoogleAccounts {
  id: GoogleAccountsId;
  /** The script loads both; typed optional so a partial mock is caught */
  oauth2?: GoogleAccountsOAuth2;
}

/** `window.google.accounts`, once the script has loaded. */
export const getGoogleAccounts = (): GoogleAccounts | undefined => {
  if (typeof window === 'undefined') {
    return undefined;
  }
  const { google } = window as unknown as {
    google?: { accounts?: GoogleAccounts };
  };
  return google?.accounts?.id ? google.accounts : undefined;
};
