/**
 * @jest-environment node
 */

// Expo Router renders pages on the server, where there is no `window`
it('loads the web module without a window', () => {
  expect(typeof window).toBe('undefined');
  expect(() => jest.requireActual('../../NativeGoogleAuth.web')).not.toThrow();
});
