/**
 * @jest-environment node
 */

// Expo Router renders pages on the server, where there is no `window`
it('loads the web module without a window', () => {
  expect(typeof window).toBe('undefined');
  expect(() => jest.requireActual('../../googleAuthModule.web')).not.toThrow();
});

it('rejects configure() during server rendering', async () => {
  const GoogleAuthWeb = jest.requireActual(
    '../../googleAuthModule.web'
  ).default;

  await expect(
    GoogleAuthWeb.configure({ webClientId: 'web.apps.googleusercontent.com' })
  ).rejects.toMatchObject({ code: 'PLAY_SERVICES_NOT_AVAILABLE' });
});
