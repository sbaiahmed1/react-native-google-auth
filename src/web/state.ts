import type { SignInResponse, User } from '../NativeGoogleAuth';
import type {
  CredentialResponse,
  GoogleAccounts,
  IdConfiguration,
} from './gsi';
import type { WebConfigureParams } from './types';

export type SignInListener = (response: SignInResponse) => void;

/** The callbacks of a mounted GoogleAuthButton. */
export interface ButtonCallbacks {
  onSignIn?: (response: SignInResponse) => void;
  onError?: (error: unknown) => void;
}

/** A sign-in promise waiting for an ID token. */
export interface PendingSignIn {
  onCredential: (response: CredentialResponse) => void;
}

/** State of the web module, shared by its methods. */
export const state: {
  config: WebConfigureParams | null;
  accounts: GoogleAccounts | null;
  /** What configure() passed to initialize(), before per-call overrides */
  idConfig: IdConfiguration | null;
  /** Receives every ID token from Google Identity Services. */
  onCredential: (response: CredentialResponse) => void;
  /** The sign-in call waiting for an ID token, if any */
  pending: PendingSignIn | null;
  /** Called for sign-ins that no pending call is waiting for */
  listeners: Set<SignInListener>;
  /** Mounted buttons, by the state string each passes to renderButton() */
  buttons: Map<string, ButtonCallbacks>;
  /** Called after each initialize() and failed configure(): buttons redraw */
  initializeListeners: Set<() => void>;
  /** Why the last configure() failed, for the buttons to report */
  configureError: unknown;
  lastCredential: {
    idToken: string;
    user: User;
    /** Expiry of the ID token, in milliseconds since the epoch */
    expiresAt: number;
  } | null;
} = {
  config: null,
  accounts: null,
  idConfig: null,
  onCredential: () => {},
  pending: null,
  listeners: new Set(),
  buttons: new Map(),
  initializeListeners: new Set(),
  configureError: null,
  lastCredential: null,
};
