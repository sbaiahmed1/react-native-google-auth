/**
 * Remembers across reloads that a user signed in, so that signInSilently()
 * doesn't show One Tap to someone who never signed in. Only the user ID is
 * stored, never a token.
 */
const KEY = 'react-native-google-auth:user';

const storage = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    // Some browsers throw when storage is disabled
    return null;
  }
};

export const rememberSignIn = (userId: string) => {
  try {
    storage()?.setItem(KEY, userId);
  } catch {
    // Storage is full or disabled: signInSilently() then behaves as after a
    // sign-out
  }
};

export const forgetSignIn = () => {
  try {
    storage()?.removeItem(KEY);
  } catch {}
};

/** The ID of the user who last signed in on this browser, if any. */
export const getRememberedUserId = (): string | null => {
  try {
    return storage()?.getItem(KEY) || null;
  } catch {
    return null;
  }
};

export const hasRememberedSignIn = (): boolean => !!getRememberedUserId();
