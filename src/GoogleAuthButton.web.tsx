import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type ComponentRef,
} from 'react';
import { StyleSheet, View } from 'react-native';
import type { GoogleAuthButtonProps } from './GoogleAuthButton';
import type { GsiButtonConfiguration } from './web/gsi';
import { withoutUndefined } from './web/initialize';
import { state } from './web/state';

export type {
  GoogleAuthButtonProps,
  GoogleAuthButtonShape,
  GoogleAuthButtonSize,
  GoogleAuthButtonTheme,
  GoogleAuthButtonVariant,
} from './GoogleAuthButton';

const THEMES: Record<string, GsiButtonConfiguration['theme']> = {
  light: 'outline',
  dark: 'filled_black',
  // Google's button has no light gray fill
  neutral: 'outline',
};

// The labels Google's button can show. Others fall back to Google's own,
// translated with `locale`.
const TEXTS: Record<string, GsiButtonConfiguration['text']> = {
  'Sign in with Google': 'signin_with',
  'Sign up with Google': 'signup_with',
  'Continue with Google': 'continue_with',
  'Sign in': 'signin',
};

// Heights of Google's button, so the space is kept before it draws
const HEIGHTS = { large: 40, medium: 32, small: 20 } as const;

/**
 * On the web, Google's own "Sign in with Google" button, drawn by Google
 * Identity Services once `GoogleAuth.configure()` resolved. A click signs in
 * without any call from the app: the result goes to `onSignIn` (or `onError`)
 * and to the sign-in listeners. `onPress` isn't called.
 */
export function GoogleAuthButton({
  theme = 'light',
  shape = 'rectangular',
  variant = 'standard',
  label = 'Sign in with Google',
  size = 'large',
  width,
  locale,
  logoAlignment,
  onSignIn,
  onError,
  style,
  disabled,
  testID,
}: GoogleAuthButtonProps) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const id = useId();
  // The latest callbacks, without drawing the button again when they change
  const callbacks = useRef({ onSignIn, onError });
  // Written after the commit, so a discarded render can't leave its callbacks
  useLayoutEffect(() => {
    callbacks.current = { onSignIn, onError };
  });

  useEffect(() => {
    state.buttons.set(id, {
      onSignIn: (response) => callbacks.current.onSignIn?.(response),
      onError: (error) => callbacks.current.onError?.(error),
    });

    // On react-native-web a View's ref is its DOM element
    const node = ref.current as unknown as HTMLElement | null;
    const draw = () => {
      if (state.configureError) {
        callbacks.current.onError?.(state.configureError);
        return;
      }
      if (!node || !state.accounts) {
        return;
      }
      node.replaceChildren();
      state.accounts.id.renderButton(
        node,
        withoutUndefined({
          type: variant === 'icon' ? 'icon' : 'standard',
          theme: THEMES[theme] ?? 'outline',
          shape,
          size,
          text: Object.prototype.hasOwnProperty.call(TEXTS, label)
            ? TEXTS[label]
            : undefined,
          width: width === undefined ? undefined : String(width),
          locale,
          logo_alignment: logoAlignment,
          state: id,
        })
      );
    };

    draw();
    state.initializeListeners.add(draw);
    return () => {
      state.initializeListeners.delete(draw);
      state.buttons.delete(id);
      node?.replaceChildren();
    };
  }, [id, theme, shape, variant, label, size, width, locale, logoAlignment]);

  // pointerEvents blocks the mouse only: inert also takes Google's button out
  // of keyboard focus
  useEffect(() => {
    const node = ref.current as unknown as HTMLElement | null;
    node?.toggleAttribute('inert', !!disabled);
  }, [disabled]);

  const height = HEIGHTS[size] ?? HEIGHTS.large;
  return (
    <View
      ref={ref}
      testID={testID}
      pointerEvents={disabled ? 'none' : 'auto'}
      style={[
        styles.container,
        { minHeight: height, minWidth: variant === 'icon' ? height : width },
        disabled && styles.disabled,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
  },
  disabled: {
    opacity: 0.38,
  },
});
