import { createErrorResponse, GoogleAuthErrorCodes } from '../errors';

/** Rejects a call to a method that the web doesn't support yet. */
export const notImplemented = (method: string): Promise<never> =>
  Promise.reject(
    createErrorResponse(
      GoogleAuthErrorCodes.NOT_IMPLEMENTED,
      `${method}() is not available on the web yet`
    )
  );
