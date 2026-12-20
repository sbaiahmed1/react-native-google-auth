/**
 * The parts of Google Identity Services this library uses.
 * Reference: https://developers.google.com/identity/gsi/web/reference/js-reference
 */

export interface CredentialResponse {
  /** The ID token, a JWT */
  credential: string;
  select_by?: string;
}

export interface IdConfiguration {
  client_id: string;
  callback: (response: CredentialResponse) => void;
  auto_select?: boolean;
  hd?: string;
  nonce?: string;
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
  disableAutoSelect(): void;
  revoke(
    hint: string,
    callback: (response: { successful: boolean; error?: string }) => void
  ): void;
}

export interface GoogleAccounts {
  id: GoogleAccountsId;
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
