/**
 * The native module. On the web, googleAuthModule.web.ts replaces this file.
 *
 * This is the only file that picks the platform, and it exports no types: a
 * project that resolves `.web` files first would look for them in the web
 * version. Types come from ./types.
 */
export { default } from './NativeGoogleAuth';
