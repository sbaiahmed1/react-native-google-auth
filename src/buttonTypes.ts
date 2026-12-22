import type {
  PressableProps,
  StyleProp,
  TextStyle,
  ViewStyle,
} from 'react-native';
import type { SignInResponse } from './types';

export type GoogleAuthButtonTheme = 'light' | 'dark' | 'neutral';
export type GoogleAuthButtonShape = 'rectangular' | 'pill';
export type GoogleAuthButtonVariant = 'standard' | 'icon';
export type GoogleAuthButtonSize = 'large' | 'medium' | 'small';

export interface GoogleAuthButtonProps
  extends Omit<PressableProps, 'children' | 'style'> {
  /**
   * Colors of the button. Default: 'light'.
   * - 'light': white with a gray outline
   * - 'dark': near-black with a gray outline
   * - 'neutral': light gray, no outline
   */
  theme?: GoogleAuthButtonTheme;

  /** Corners of the button. Default: 'rectangular'. */
  shape?: GoogleAuthButtonShape;

  /**
   * 'standard' shows the Google logo and the label. 'icon' shows the logo
   * only, in a square or (with `shape="pill"`) round button. Default: 'standard'.
   */
  variant?: GoogleAuthButtonVariant;

  /**
   * Text of the button, and its accessibility label. Translate it to the
   * language of your app. Google's guidelines allow "Sign in with Google",
   * "Sign up with Google" and "Continue with Google".
   * Default: 'Sign in with Google'.
   */
  label?: string;

  /** Style of the button container, for example margins or a width. */
  style?: StyleProp<ViewStyle>;

  /**
   * Style of the label, for example a custom `fontFamily`. Ignored on the
   * web, where Google draws the label.
   */
  textStyle?: StyleProp<TextStyle>;

  /**
   * On the web the button is Google's own, and a click signs in by itself:
   * `onPress` isn't called there. These props apply to the web only.
   */

  /**
   * Called with the result when a click on the button signed in.
   * @platform web
   */
  onSignIn?: (response: SignInResponse) => void;

  /**
   * Called when a click on the button didn't sign in, for example with an
   * account outside `hostedDomain`, or when Google's script didn't load.
   * @platform web
   */
  onError?: (error: unknown) => void;

  /**
   * Height of Google's button: 40, 32 or 20 pixels. Default: 'large'.
   * @platform web
   */
  size?: GoogleAuthButtonSize;

  /**
   * Minimum width of Google's button in pixels, at most 400.
   * @platform web
   */
  width?: number;

  /**
   * Language of Google's button, such as 'fr'. Default: the browser's.
   * Google translates its label when `label` isn't one of its three texts.
   * @platform web
   */
  locale?: string;

  /**
   * Position of the Google logo. Default: 'left'.
   * @platform web
   */
  logoAlignment?: 'left' | 'center';
}
