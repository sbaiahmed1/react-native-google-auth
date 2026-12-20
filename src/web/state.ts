import type { CredentialResponse } from './gsi';
import type { WebConfigureParams } from './types';

/** State of the web module, shared by its methods. */
export const state: {
  config: WebConfigureParams | null;
  /** Receives every ID token from Google Identity Services. */
  onCredential: (response: CredentialResponse) => void;
} = {
  config: null,
  onCredential: () => {},
};
