const mockConfigure = jest.fn();

jest.mock('../NativeGoogleAuth', () => ({
  __esModule: true,
  default: { configure: (...args: unknown[]) => mockConfigure(...args) },
  GoogleAuthScopes: {},
}));

import { GoogleAuth } from '../index';

it('keeps the web options from the native module', async () => {
  mockConfigure.mockResolvedValue(undefined);

  await GoogleAuth.configure({
    webClientId: 'web.apps.googleusercontent.com',
    web: { autoSelect: true },
  });

  expect(mockConfigure).toHaveBeenCalledWith({
    webClientId: 'web.apps.googleusercontent.com',
  });
});

it('addSignInListener does nothing on native', () => {
  const unsubscribe = GoogleAuth.addSignInListener(jest.fn());

  expect(unsubscribe).toEqual(expect.any(Function));
  expect(() => unsubscribe()).not.toThrow();
});
