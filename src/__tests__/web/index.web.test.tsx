import {
  GoogleAuth,
  GoogleAuthErrorCodes,
  GoogleAuthScopes,
} from '../../index';

describe('package on the web', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('imports without a TurboModule and exports the scopes', () => {
    expect(GoogleAuthScopes.EMAIL).toBe('email');
  });

  it('passes NOT_IMPLEMENTED through the public API', async () => {
    await expect(
      GoogleAuth.configure({ webClientId: 'web.apps.googleusercontent.com' })
    ).rejects.toMatchObject({ code: GoogleAuthErrorCodes.NOT_IMPLEMENTED });
  });
});
