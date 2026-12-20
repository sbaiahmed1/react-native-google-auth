import 'react-native-get-random-values';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  GoogleAuth,
  GoogleAuthButton,
  GoogleAuthScopes,
  type GetTokensResponse,
  type GoogleAuthButtonShape,
  type GoogleAuthButtonTheme,
  type OneTapResponse,
  type SignInResponse,
  type User,
} from 'react-native-google-auth';
import {
  ActionRow,
  Avatar,
  Card,
  Chip,
  Field,
  LogLine,
  Segmented,
  type LogEntry,
  type Tone,
} from './components';
import { usePalette, type Palette } from './theme';

const BUTTON_THEMES = ['light', 'dark', 'neutral'] as const;
const BUTTON_SHAPES = ['rectangular', 'pill'] as const;
const MAX_LOG_ENTRIES = 6;

// isTokenExpired() and expiresAt describe the access token on iOS, and the ID
// token on Android, where sign-in returns no access token.
const EXPIRING_TOKEN = Platform.OS === 'ios' ? 'Access token' : 'ID token';

const describeError = (error: unknown): string => {
  if (error && typeof error === 'object') {
    const { code, message } = error as { code?: string; message?: string };
    if (code || message) {
      return [code, message].filter(Boolean).join(': ');
    }
  }
  return String(error);
};

const shorten = (token: string | null | undefined): string => {
  if (!token) {
    return 'none';
  }
  return token.length > 28 ? `${token.slice(0, 16)}…${token.slice(-8)}` : token;
};

/** The outcome of a call that resolved without doing what was asked. */
class NotDone {
  constructor(readonly detail: string) {}
}
const notDone = (detail: string) => new NotDone(detail);

/**
 * A nonce has to be unpredictable, so it comes from a cryptographically secure
 * random source (`crypto.getRandomValues`, provided on React Native by
 * react-native-get-random-values), never from `Math.random()`.
 */
const newNonce = (): string => {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(
    ''
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <Example />
    </SafeAreaProvider>
  );
}

function Example() {
  const { palette, isDark } = usePalette();

  const [configured, setConfigured] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [tokens, setTokens] = useState<GetTokensResponse | null>(null);
  const [tokenExpired, setTokenExpired] = useState<boolean | null>(null);
  const [grantedScopes, setGrantedScopes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [sendNonce, setSendNonce] = useState(false);
  const [buttonTheme, setButtonTheme] =
    useState<GoogleAuthButtonTheme>('light');
  const [buttonShape, setButtonShape] = useState<GoogleAuthButtonShape>('pill');
  const [log, setLog] = useState<LogEntry[]>([]);
  const nextLogId = useRef(1);

  const addLog = useCallback((title: string, detail: string, tone: Tone) => {
    const id = nextLogId.current++;
    setLog((entries) =>
      [{ id, title, detail, tone }, ...entries].slice(0, MAX_LOG_ENTRIES)
    );
  }, []);

  /**
   * Run one action at a time, and report what it did in the activity card.
   * An action returns its outcome as text. Wrap it in `notDone()` when the
   * call resolved without doing what was asked, such as a cancelled sign-in.
   */
  const run = useCallback(
    async (title: string, action: () => Promise<string | NotDone | void>) => {
      if (busy) {
        return;
      }
      setBusy(title);
      try {
        const outcome = await action();
        if (outcome instanceof NotDone) {
          addLog(title, outcome.detail, 'warning');
        } else {
          addLog(title, outcome ?? 'Done', 'success');
        }
      } catch (error) {
        addLog(title, describeError(error), 'danger');
      } finally {
        setBusy(null);
      }
    },
    [addLog, busy]
  );

  const clearSession = () => {
    setUser(null);
    setTokens(null);
    setTokenExpired(null);
    setGrantedScopes(null);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await GoogleAuth.configure({
          iosClientId:
            '113079111701-d5prah7tuib9jt47g1t948v9kn38l3gh.apps.googleusercontent.com',
          // The web OAuth client ID (see the README for why the option has this name)
          androidClientId:
            '113079111701-d91tmclfhambj5f0ul3fk5t81opa6o79.apps.googleusercontent.com',
          // The same web client, for sign-in in a browser
          webClientId:
            '113079111701-d91tmclfhambj5f0ul3fk5t81opa6o79.apps.googleusercontent.com',
          // In a browser, keep the session across reloads until the ID token
          // expires. Ignored on iOS and Android.
          web: { persistSession: true },
          scopes: [GoogleAuthScopes.EMAIL, GoogleAuthScopes.PROFILE],
          // Turns on the browser sign-in for devices without Google Play services
          androidBrowserClientId:
            '113079111701-d5prah7tuib9jt47g1t948v9kn38l3gh.apps.googleusercontent.com',
        });
        const [currentUser, expired] = await Promise.all([
          GoogleAuth.getCurrentUser(),
          GoogleAuth.isTokenExpired(),
        ]);
        if (cancelled) {
          return;
        }
        setUser(currentUser);
        setTokenExpired(currentUser ? expired : null);
        setConfigured(true);
      } catch (error) {
        if (!cancelled) {
          setConfigError(describeError(error));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const signInWith = (
    title: string,
    method: (options?: { nonce?: string }) => Promise<OneTapResponse>
  ) =>
    run(title, async () => {
      const nonce = sendNonce ? newNonce() : undefined;
      const response = await method(nonce ? { nonce } : undefined);
      if (response.type !== 'success') {
        return notDone(
          response.type === 'cancelled'
            ? 'Cancelled by the user'
            : 'No saved credential found'
        );
      }
      setUser(response.data.user);
      setTokens(null);
      setGrantedScopes(null);
      setTokenExpired(await GoogleAuth.isTokenExpired());
      return nonce
        ? `Signed in as ${response.data.user.email}\nnonce sent: ${nonce}`
        : `Signed in as ${response.data.user.email}`;
    });

  // On the web the button is Google's own, and signs in without onPress
  const buttonSignedIn = (response: SignInResponse) => {
    setUser(response.data.user);
    setTokens(null);
    setGrantedScopes(null);
    GoogleAuth.isTokenExpired().then(setTokenExpired);
    addLog(
      'Sign in with Google',
      `Signed in as ${response.data.user.email}`,
      'success'
    );
  };

  const buttonFailed = (error: unknown) =>
    addLog('Sign in with Google', describeError(error), 'danger');

  /**
   * Getting or refreshing tokens can sign in another account on Android, when
   * the user picks one in the sheet. Show that account, and drop the grants
   * of the previous one.
   */
  const followSessionUser = async () => {
    const current = await GoogleAuth.getCurrentUser();
    if (current && current.id !== user?.id) {
      setUser(current);
      setGrantedScopes(null);
    }
  };

  const getTokens = () =>
    run('Get tokens', async () => {
      const result = await GoogleAuth.getTokens();
      setTokens(result);
      // Getting tokens can refresh them, or switch accounts
      setTokenExpired(await GoogleAuth.isTokenExpired());
      await followSessionUser();
      return `ID token ${shorten(result.idToken)}`;
    });

  const refreshTokens = () =>
    run('Refresh tokens', async () => {
      const result = await GoogleAuth.refreshTokens();
      setTokens(result);
      setTokenExpired(false);
      await followSessionUser();
      return `ID token ${shorten(result.idToken)}`;
    });

  const checkExpiration = () =>
    run('Check token expiration', async () => {
      const expired = await GoogleAuth.isTokenExpired();
      setTokenExpired(expired);
      return expired
        ? `The ${EXPIRING_TOKEN.toLowerCase()} has expired`
        : `The ${EXPIRING_TOKEN.toLowerCase()} is still valid`;
    });

  const requestDriveAccess = () =>
    run('Request Drive access', async () => {
      const result = await GoogleAuth.requestAuthorization({
        scopes: [GoogleAuthScopes.DRIVE_READONLY],
      });
      if (result.type !== 'success') {
        return notDone('Cancelled by the user');
      }
      setGrantedScopes(result.data.grantedScopes);
      return `Access token ${shorten(result.data.accessToken)}`;
    });

  const hasPreviousSignIn = () =>
    run('Has previous sign-in', async () =>
      String(await GoogleAuth.hasPreviousSignIn())
    );

  const checkPlayServices = () =>
    run('Check Play services', async () => {
      const info = await GoogleAuth.checkPlayServices(true);
      return info.isAvailable
        ? 'Available'
        : notDone(`Not available (status ${info.status})`);
    });

  const signOut = () =>
    run('Sign out', async () => {
      await GoogleAuth.signOut();
      clearSession();
      return 'Signed out';
    });

  const revokeAccess = () =>
    run('Revoke access', async () => {
      await GoogleAuth.revokeAccess();
      clearSession();
      return 'The app no longer has access to the account';
    });

  const isBusy = busy !== null;
  const rowProps = (title: string) => ({
    palette,
    title,
    busy: busy === title,
    disabled: isBusy,
  });

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: palette.background }]}
      edges={['top', 'left', 'right']}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: palette.text }]}>
            Google Auth
          </Text>
          <Text style={[styles.subtitle, { color: palette.textMuted }]}>
            react-native-google-auth example
          </Text>
          <View style={styles.headerChips}>
            <Chip
              palette={palette}
              label={
                configError
                  ? 'Configuration failed'
                  : configured
                    ? 'Configured'
                    : 'Configuring…'
              }
              tone={configError ? 'danger' : configured ? 'success' : 'neutral'}
            />
            {configured ? (
              <Chip
                palette={palette}
                label={user ? 'Signed in' : 'Signed out'}
                tone={user ? 'accent' : 'neutral'}
              />
            ) : null}
          </View>
        </View>

        {configError ? (
          <Card palette={palette} title="Configuration failed">
            <Text style={[styles.body, { color: palette.danger }]}>
              {configError}
            </Text>
          </Card>
        ) : null}

        {configured && !user ? (
          <SignedOut
            palette={palette}
            busy={isBusy}
            buttonTheme={buttonTheme}
            buttonShape={buttonShape}
            onButtonTheme={setButtonTheme}
            onButtonShape={setButtonShape}
            sendNonce={sendNonce}
            onSendNonce={setSendNonce}
            onSignIn={() => signInWith('Sign in', GoogleAuth.signIn)}
            onButtonSignIn={buttonSignedIn}
            onButtonError={buttonFailed}
            rows={
              <>
                <ActionRow
                  {...rowProps('Sign in silently')}
                  description="Restore an account that already signed in, without a picker"
                  onPress={() =>
                    signInWith('Sign in silently', GoogleAuth.signInSilently)
                  }
                />
                <ActionRow
                  {...rowProps('Create account')}
                  description="Offer every Google account on the device"
                  onPress={() =>
                    signInWith('Create account', GoogleAuth.createAccount)
                  }
                />
                <ActionRow
                  {...rowProps('Present sign-in')}
                  description="The Sign in with Google dialog, for a button tap"
                  onPress={() =>
                    signInWith('Present sign-in', GoogleAuth.presentSignIn)
                  }
                />
                <ActionRow
                  {...rowProps('Has previous sign-in')}
                  description="Whether a session can be restored"
                  onPress={hasPreviousSignIn}
                  isLast={Platform.OS !== 'android'}
                />
                {Platform.OS === 'android' ? (
                  <ActionRow
                    {...rowProps('Check Play services')}
                    description="Google Play services availability"
                    onPress={checkPlayServices}
                    isLast
                  />
                ) : null}
              </>
            }
          />
        ) : null}

        {configured && user ? (
          <>
            <Card palette={palette}>
              <View style={styles.profile}>
                <Avatar
                  palette={palette}
                  uri={user.photo}
                  name={user.name ?? user.email}
                />
                <View style={styles.profileText}>
                  <Text
                    style={[styles.profileName, { color: palette.text }]}
                    numberOfLines={1}
                  >
                    {user.name ?? user.email}
                  </Text>
                  <Text
                    style={[styles.body, { color: palette.textMuted }]}
                    numberOfLines={1}
                  >
                    {user.email}
                  </Text>
                </View>
              </View>
              <Field
                palette={palette}
                label="User ID"
                value={user.id}
                mono
                maxLines={1}
              />
            </Card>

            <Card
              palette={palette}
              title="Tokens"
              subtitle={`Tokens for your backend. The status below is the ${EXPIRING_TOKEN.toLowerCase()}'s`}
            >
              <View style={styles.chipRow}>
                <Chip
                  palette={palette}
                  label={
                    tokenExpired === null
                      ? 'Not checked'
                      : tokenExpired
                        ? 'Expired'
                        : 'Valid'
                  }
                  tone={
                    tokenExpired === null
                      ? 'neutral'
                      : tokenExpired
                        ? 'warning'
                        : 'success'
                  }
                />
              </View>
              {tokens ? (
                <>
                  <Field
                    palette={palette}
                    label="ID token"
                    value={shorten(tokens.idToken)}
                    mono
                    maxLines={1}
                  />
                  <Field
                    palette={palette}
                    label="Access token"
                    value={shorten(tokens.accessToken)}
                    mono
                    maxLines={1}
                  />
                  {tokens.expiresAt ? (
                    <Field
                      palette={palette}
                      label={`${EXPIRING_TOKEN} expires`}
                      value={new Date(tokens.expiresAt).toLocaleString()}
                      maxLines={1}
                    />
                  ) : null}
                </>
              ) : null}
              <View style={styles.rows}>
                <ActionRow {...rowProps('Get tokens')} onPress={getTokens} />
                <ActionRow
                  {...rowProps('Refresh tokens')}
                  onPress={refreshTokens}
                />
                <ActionRow
                  {...rowProps('Check token expiration')}
                  onPress={checkExpiration}
                  isLast
                />
              </View>
            </Card>

            <Card
              palette={palette}
              title="Google APIs"
              subtitle="Ask for a scope and get an access token for it"
            >
              {grantedScopes ? (
                <Field
                  palette={palette}
                  label="Granted scopes"
                  value={grantedScopes.join('\n')}
                  mono
                />
              ) : null}
              <View style={styles.rows}>
                <ActionRow
                  {...rowProps('Request Drive access')}
                  description="Read-only access to Google Drive"
                  onPress={requestDriveAccess}
                  isLast
                />
              </View>
            </Card>

            <Card palette={palette} title="Session">
              <View style={styles.rows}>
                {Platform.OS === 'android' ? (
                  <ActionRow
                    {...rowProps('Check Play services')}
                    onPress={checkPlayServices}
                  />
                ) : null}
                <ActionRow
                  {...rowProps('Sign out')}
                  description="Forget the session on this device"
                  onPress={signOut}
                />
                <ActionRow
                  {...rowProps('Revoke access')}
                  description="Remove the app's access to the account, then sign out"
                  tone="danger"
                  onPress={revokeAccess}
                  isLast
                />
              </View>
            </Card>
          </>
        ) : null}

        {log.length > 0 ? (
          <Card palette={palette} title="Activity">
            {log.map((entry) => (
              <LogLine key={entry.id} palette={palette} entry={entry} />
            ))}
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function SignedOut({
  palette,
  busy,
  buttonTheme,
  buttonShape,
  onButtonTheme,
  onButtonShape,
  sendNonce,
  onSendNonce,
  onSignIn,
  onButtonSignIn,
  onButtonError,
  rows,
}: {
  palette: Palette;
  busy: boolean;
  buttonTheme: GoogleAuthButtonTheme;
  buttonShape: GoogleAuthButtonShape;
  onButtonTheme: (theme: GoogleAuthButtonTheme) => void;
  onButtonShape: (shape: GoogleAuthButtonShape) => void;
  sendNonce: boolean;
  onSendNonce: (value: boolean) => void;
  onSignIn: () => void;
  onButtonSignIn: (response: SignInResponse) => void;
  onButtonError: (error: unknown) => void;
  rows: React.ReactNode;
}) {
  return (
    <>
      <Card
        palette={palette}
        title="Sign in"
        subtitle="signIn() restores the previous session, or shows Google's sign-in dialog"
      >
        <View style={styles.buttonStage}>
          <GoogleAuthButton
            theme={buttonTheme}
            shape={buttonShape}
            onPress={onSignIn}
            onSignIn={onButtonSignIn}
            onError={onButtonError}
            disabled={busy}
            style={styles.signInButton}
          />
          <GoogleAuthButton
            theme={buttonTheme}
            shape={buttonShape}
            variant="icon"
            onPress={onSignIn}
            onSignIn={onButtonSignIn}
            onError={onButtonError}
            disabled={busy}
          />
        </View>
        <Segmented
          palette={palette}
          options={BUTTON_THEMES}
          value={buttonTheme}
          onChange={onButtonTheme}
        />
        <Segmented
          palette={palette}
          options={BUTTON_SHAPES}
          value={buttonShape}
          onChange={onButtonShape}
        />
        <View style={styles.switchRow}>
          <View style={styles.profileText}>
            <Text style={[styles.switchTitle, { color: palette.text }]}>
              Send a nonce
            </Text>
            <Text style={[styles.body, { color: palette.textMuted }]}>
              {Platform.OS === 'web'
                ? "Put a one-time value in the ID token. Step by step only: Google's button takes no nonce"
                : 'Put a one-time value in the ID token'}
            </Text>
          </View>
          <Switch
            value={sendNonce}
            onValueChange={onSendNonce}
            accessibilityLabel="Send a nonce"
          />
        </View>
      </Card>

      <Card
        palette={palette}
        title="Step by step"
        subtitle="Choose the sign-in step yourself"
      >
        <View style={styles.rows}>{rows}</View>
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  header: {
    marginTop: 8,
    marginBottom: 20,
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 14,
    marginTop: 2,
  },
  headerChips: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  body: {
    fontSize: 13,
    lineHeight: 18,
  },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  profileText: {
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '600',
  },
  chipRow: {
    marginTop: 10,
  },
  rows: {
    marginTop: 8,
    marginBottom: -8,
  },
  buttonStage: {
    flexDirection: 'row',
    // The buttons go on two lines when one line is too narrow for them
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 20,
  },
  signInButton: {
    // Lets the label be cut instead of the button leaving the card
    flexShrink: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 16,
  },
  switchTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
});
