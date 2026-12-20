import { createErrorResponse, GoogleAuthErrorCodes } from '../errors';

/** Rejects a call to a method that the web doesn't support (yet). */
export const notImplemented = (
  method: string,
  message = `${method}() is not available on the web yet`
): Promise<never> =>
  Promise.reject(
    createErrorResponse(GoogleAuthErrorCodes.NOT_IMPLEMENTED, message)
  );
