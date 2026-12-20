import { createErrorResponse, GoogleAuthErrorCodes } from '../errors';
import type { GoogleAccounts, IdConfiguration } from './gsi';
import { state } from './state';

export const withoutUndefined = <T extends object>(value: T): T =>
  Object.fromEntries(
    Object.entries(value).filter(([, field]) => field !== undefined)
  ) as T;

/** `google.accounts`, or a NOT_CONFIGURED error before configure(). */
export const requireAccounts = (): GoogleAccounts => {
  if (!state.accounts || !state.idConfig) {
    throw createErrorResponse(
      GoogleAuthErrorCodes.NOT_CONFIGURED,
      'Call GoogleAuth.configure() first'
    );
  }
  return state.accounts;
};

/**
 * Calls google.accounts.id.initialize() with the configuration of
 * configure(), plus the given overrides. Google Identity Services keeps one
 * configuration for the page, and each call replaces it.
 */
export const initialize = (overrides: Partial<IdConfiguration> = {}) => {
  const accounts = requireAccounts();
  accounts.id.initialize(
    withoutUndefined({ ...state.idConfig!, ...withoutUndefined(overrides) })
  );
  // A new configuration may detach the rendered buttons: draw them again
  state.initializeListeners.forEach((listener) => listener());
};

export const setIdConfig = (config: IdConfiguration) => {
  state.idConfig = withoutUndefined(config);
};
