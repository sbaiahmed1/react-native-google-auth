jest.mock('../NativeGoogleAuth', () => ({
  __esModule: true,
  default: {},
  GoogleAuthScopes: {},
}));

import { Image, Platform, StyleSheet, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import type { ReactTestRenderer } from 'react-test-renderer';
import { GoogleAuthButton } from '../index';
import type { GoogleAuthButtonProps } from '../index';

const render = (props: GoogleAuthButtonProps = {}) => {
  let renderer: ReactTestRenderer | undefined;
  act(() => {
    renderer = TestRenderer.create(<GoogleAuthButton {...props} />);
  });
  const root = renderer!.root;
  const button = root.findByProps({ accessibilityRole: 'button' });
  const style = (state: { pressed: boolean } = { pressed: false }) =>
    StyleSheet.flatten(
      typeof button.props.style === 'function'
        ? button.props.style(state)
        : button.props.style
    );
  return { root, button, style };
};

describe('GoogleAuthButton', () => {
  it('shows the Google logo and the default label', () => {
    const { root, button } = render();

    expect(root.findByType(Text).props.children).toBe('Sign in with Google');
    expect(root.findAllByType(Image)).toHaveLength(1);
    expect(button.props.accessibilityLabel).toBe('Sign in with Google');
  });

  it.each([
    ['light', '#FFFFFF', '#747775', 1, '#1F1F1F'],
    ['dark', '#131314', '#8E918F', 1, '#E3E3E3'],
    ['neutral', '#F2F2F2', 'transparent', 0, '#1F1F1F'],
  ] as const)(
    'uses the %s colors of the branding guidelines',
    (theme, fill, stroke, strokeWidth, textColor) => {
      const { root, style } = render({ theme });

      expect(style()).toMatchObject({
        backgroundColor: fill,
        borderColor: stroke,
        borderWidth: strokeWidth,
      });
      expect(
        StyleSheet.flatten(root.findByType(Text).props.style)
      ).toMatchObject({ color: textColor, fontSize: 14, lineHeight: 20 });
    }
  );

  it('rounds the corners fully for the pill shape', () => {
    const height = Platform.OS === 'ios' ? 44 : 40;

    expect(render().style()).toMatchObject({ height, borderRadius: 4 });
    expect(render({ shape: 'pill' }).style()).toMatchObject({
      height,
      borderRadius: height / 2,
    });
  });

  it('shows only the logo for the icon variant, and keeps the label for screen readers', () => {
    const { root, button, style } = render({
      variant: 'icon',
      label: 'Continue with Google',
    });

    expect(root.findAllByType(Text)).toHaveLength(0);
    expect(root.findAllByType(Image)).toHaveLength(1);
    expect(style().width).toBe(style().height);
    expect(button.props.accessibilityLabel).toBe('Continue with Google');
  });

  it('cuts a long label inside a button with a fixed width', () => {
    const { root, style } = render({
      label: 'Se connecter avec un compte Google professionnel',
      style: { width: 160 },
    });
    const text = root.findByType(Text);

    expect(style().width).toBe(160);
    expect(text.props.numberOfLines).toBe(1);
    expect(StyleSheet.flatten(text.props.style).flexShrink).toBe(1);
  });

  it('keeps the web-only props off the Pressable', () => {
    const { button } = render({
      onSignIn: jest.fn(),
      onError: jest.fn(),
      size: 'small',
      width: 200,
      locale: 'fr',
      logoAlignment: 'center',
    });

    for (const prop of [
      'onSignIn',
      'onError',
      'size',
      'width',
      'locale',
      'logoAlignment',
    ]) {
      expect(button.props).not.toHaveProperty(prop);
    }
  });

  it('calls onPress', () => {
    const onPress = jest.fn();
    const { button } = render({ onPress });

    act(() => button.props.onPress?.({}));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is dimmed and reported as disabled when disabled', () => {
    const { button, style } = render({ disabled: true });

    expect(style().opacity).toBe(0.38);
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('applies custom container and text styles last', () => {
    const { root, style } = render({
      style: { marginTop: 8, alignSelf: 'stretch' },
      textStyle: { fontFamily: 'GoogleSans-Medium' },
    });

    expect(style()).toMatchObject({ marginTop: 8, alignSelf: 'stretch' });
    expect(
      StyleSheet.flatten(root.findByType(Text).props.style).fontFamily
    ).toBe('GoogleSans-Medium');
  });
});
