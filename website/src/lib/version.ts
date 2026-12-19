import library from '../../../package.json';

/** The library's major version, read when the site is built. */
export const MAJOR_VERSION = library.version.split('.')[0];

/** The major version whose API the pages describe. It is ahead of the released one until that version is published. */
export const DOCUMENTED_MAJOR_VERSION = '2';
