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

export const hasRememberedSignIn = (): boolean => {
  try {
    return !!storage()?.getItem(KEY);
  } catch {
    return false;
  }
};
