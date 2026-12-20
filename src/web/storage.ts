import type { User } from '../NativeGoogleAuth';

/**
 * Remembers across reloads that a user signed in, so that signInSilently()
 * doesn't show One Tap to someone who never signed in. Only the user ID is
 * stored, unless the app turns on web.persistSession.
 */
const KEY = 'react-native-google-auth:user';
const SESSION_KEY = 'react-native-google-auth:session';

export interface StoredSession {
  idToken: string;
  user: User;
  /** Expiry of the ID token, in milliseconds since the epoch */
  expiresAt: number;
}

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
  forgetSession();
};

/** Keeps the session, ID token included, until the token expires. */
export const saveSession = (session: StoredSession) => {
  try {
    storage()?.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {}
};

export const forgetSession = () => {
  try {
    storage()?.removeItem(SESSION_KEY);
  } catch {}
};

/** The stored session, if its ID token hasn't expired. */
export const loadSession = (): StoredSession | null => {
  try {
    const session = JSON.parse(
      storage()?.getItem(SESSION_KEY) ?? 'null'
    ) as StoredSession | null;
    if (
      typeof session?.idToken === 'string' &&
      typeof session.user?.id === 'string' &&
      typeof session.expiresAt === 'number' &&
      Date.now() < session.expiresAt
    ) {
      return session;
    }
  } catch {}
  forgetSession();
  return null;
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
