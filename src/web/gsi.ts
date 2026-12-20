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

export interface GoogleAccountsId {
  initialize(config: IdConfiguration): void;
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
