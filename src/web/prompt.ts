import type { SignInResponse } from '../NativeGoogleAuth';
import { createErrorResponse, GoogleAuthErrorCodes } from '../errors';
import { toSignInResponse } from './credentials';
import { initialize, requireAccounts } from './initialize';
import { state, type PendingSignIn } from './state';

export type PromptResult =
  | SignInResponse
  | { type: 'noSavedCredentialFound'; data: null }
  | { type: 'cancelled'; data: null };

const DEFAULT_TIMEOUT_MS = 60000;
const NO_CREDENTIAL = { type: 'noSavedCredentialFound', data: null } as const;
const CANCELLED = { type: 'cancelled', data: null } as const;

// Skipped because the user closed the prompt, rather than because Google
// didn't show it
const USER_SKIP_REASONS = ['user_cancel', 'tap_outside'];

/**
 * Shows One Tap and settles on the first of: an ID token (success), the user
 * closing the prompt (cancelled), Google not showing it (no saved credential),
 * or the timeout. Browsers may never report a result, hence the timeout.
 * An ID token that arrives after that goes to the sign-in listeners.
 */
export const runPrompt = ({
  autoSelect,
  context,
  nonce,
  loginHint,
}: {
  autoSelect: boolean;
  context?: 'signin' | 'signup' | 'use';
  nonce?: string;
  loginHint?: string;
}): Promise<PromptResult> => {
  let accounts: ReturnType<typeof requireAccounts>;
  try {
    accounts = requireAccounts();
  } catch (error) {
    return Promise.reject(error);
  }
  if (state.pending) {
    return Promise.reject(
      createErrorResponse(
        GoogleAuthErrorCodes.IN_PROGRESS,
        'A sign-in is already in progress'
      )
    );
  }

  // The configuration is global: the per-call fields need a new initialize()
  initialize({
    auto_select: autoSelect,
    context: context ?? state.config?.web?.context,
    nonce,
    login_hint: loginHint,
  });

  return new Promise<PromptResult>((resolve, reject) => {
    const pending: PendingSignIn = {
      onCredential: (response) => {
        let result: SignInResponse;
        try {
          result = toSignInResponse(response);
        } catch (error) {
          settle(() => reject(error));
          return;
        }
        settle(() => resolve(result));
      },
    };

    const settle = (done: () => void) => {
      if (state.pending !== pending) {
        return;
      }
      state.pending = null;
      clearTimeout(timeout);
      done();
      if (loginHint !== undefined) {
        // The hint is for this prompt only: a click on GoogleAuthButton must
        // not carry it. Once Google's callback has returned, put back the
        // configuration of configure(), unless another prompt started.
        setTimeout(() => {
          if (!state.pending) {
            initialize();
          }
        }, 0);
      }
    };

    const timeout = setTimeout(() => {
      // Settle first: cancel() makes Google report a dismissed moment
      // (cancel_called) right away, which would otherwise resolve cancelled
      settle(() => resolve(NO_CREDENTIAL));
      accounts.id.cancel();
    }, state.config?.web?.promptTimeoutMs ?? DEFAULT_TIMEOUT_MS);

    state.pending = pending;

    accounts.id.prompt((notification) => {
      if (notification.isNotDisplayed?.()) {
        // Google didn't show One Tap, for example opt_out_or_no_session
        settle(() => resolve(NO_CREDENTIAL));
      } else if (notification.isSkippedMoment()) {
        const reason = notification.getSkippedReason();
        settle(() =>
          resolve(
            reason && USER_SKIP_REASONS.includes(reason)
              ? CANCELLED
              : NO_CREDENTIAL
          )
        );
      } else if (
        notification.isDismissedMoment() &&
        // The ID token reaches the callback right after this notification
        notification.getDismissedReason() !== 'credential_returned'
      ) {
        settle(() => resolve(CANCELLED));
      }
    });
  });
};
