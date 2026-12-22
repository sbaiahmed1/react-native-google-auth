import { Image, Platform, Pressable, StyleSheet, Text } from 'react-native';
import type { ViewStyle } from 'react-native';
import type {
  GoogleAuthButtonProps,
  GoogleAuthButtonTheme,
} from './buttonTypes';

const COLORS: Record<
  GoogleAuthButtonTheme,
  { fill: string; stroke: string | null; text: string }
> = {
  light: { fill: '#FFFFFF', stroke: '#747775', text: '#1F1F1F' },
  dark: { fill: '#131314', stroke: '#8E918F', text: '#E3E3E3' },
  neutral: { fill: '#F2F2F2', stroke: null, text: '#1F1F1F' },
};

// Sizes from Google's "Sign in with Google" button assets: 44pt high with
// 16/12/16 spacing on iOS, 40dp high with 12/10/12 spacing elsewhere.
const METRICS = Platform.select({
  ios: { height: 44, logoStart: 16, logoEnd: 12, textEnd: 16 },
  default: { height: 40, logoStart: 12, logoEnd: 10, textEnd: 12 },
});

const LOGO_SIZE = 20;
const RECTANGULAR_RADIUS = 4;

/**
 * A "Sign in with Google" button that follows Google's branding guidelines
 * (https://developers.google.com/identity/branding-guidelines).
 *
 * It only draws the button: call a sign-in method in `onPress`. On the web it
 * is Google's own button, which signs in by itself: see `onSignIn`.
 *
 * @example
 * <GoogleAuthButton onPress={() => GoogleAuth.signIn()} />
 */
export function GoogleAuthButton({
  theme = 'light',
  shape = 'rectangular',
  variant = 'standard',
  label = 'Sign in with Google',
  style,
  textStyle,
  disabled,
  // Web only
  onSignIn: _onSignIn,
  onError: _onError,
  size: _size,
  width: _width,
  locale: _locale,
  logoAlignment: _logoAlignment,
  ...pressableProps
}: GoogleAuthButtonProps) {
  const colors = COLORS[theme] ?? COLORS.light;
  const iconOnly = variant === 'icon';

  const containerStyle: ViewStyle = {
    height: METRICS.height,
    borderRadius: shape === 'pill' ? METRICS.height / 2 : RECTANGULAR_RADIUS,
    backgroundColor: colors.fill,
    borderWidth: colors.stroke ? 1 : 0,
    borderColor: colors.stroke ?? 'transparent',
    ...(iconOnly
      ? { width: METRICS.height, justifyContent: 'center' }
      : { paddingStart: METRICS.logoStart, paddingEnd: METRICS.textEnd }),
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      {...pressableProps}
      disabled={disabled}
      style={({ pressed }) => [
        styles.container,
        containerStyle,
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      <Image
        source={require('./assets/google-g.png')}
        style={styles.logo}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
      {iconOnly ? null : (
        <Text
          numberOfLines={1}
          style={[
            styles.label,
            { color: colors.text, marginStart: METRICS.logoEnd },
            textStyle,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  logo: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
  },
  label: {
    // Lets a long label be cut with an ellipsis inside a narrow button
    flexShrink: 1,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  pressed: {
    opacity: 0.88,
  },
  disabled: {
    opacity: 0.38,
  },
});
