/**
 * Readers for Google's setup files. They use only Node's standard library, so
 * the config doctor can use them in apps without Expo.
 */
import * as fs from 'fs';
import * as path from 'path';

export const CLIENT_ID_SUFFIX = '.apps.googleusercontent.com';

/**
 * Convert an iOS client ID to the URL scheme Google Sign-In redirects to.
 * e.g. "123-abc.apps.googleusercontent.com" -> "com.googleusercontent.apps.123-abc"
 */
export const getUrlSchemeFromClientId = (clientId: string): string => {
  return clientId.split('.').reverse().join('.');
};

/**
 * Return the first existing file among the candidates (relative to the
 * project root), as an absolute path.
 */
export const findExistingFile = (
  projectRoot: string,
  candidates: (string | undefined | null)[]
): string | undefined => {
  for (const candidate of candidates) {
    if (!candidate) continue;
    const filePath = path.resolve(projectRoot, candidate);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      return filePath;
    }
  }
  return undefined;
};

export const readPlistString = (
  contents: string,
  key: string
): string | undefined => {
  const match = contents.match(
    new RegExp(`<key>${key}</key>\\s*<string>([^<]+)</string>`)
  );
  return match?.[1]?.trim() || undefined;
};

/**
 * Read CLIENT_ID / REVERSED_CLIENT_ID from a GoogleService-Info.plist.
 */
export const readIosServicesFile = (
  filePath: string
): { clientId?: string; reversedClientId?: string } => {
  try {
    const contents = fs.readFileSync(filePath, 'utf8');
    return {
      clientId: readPlistString(contents, 'CLIENT_ID'),
      reversedClientId: readPlistString(contents, 'REVERSED_CLIENT_ID'),
    };
  } catch {
    return {};
  }
};

/**
 * Find the web (server) client ID in a google-services.json.
 *
 * In that file `client_type: 3` is a web client and `client_type: 1` is an
 * Android client. Credential Manager needs the web client ID.
 * When `packageName` is given, the matching Android app entry is preferred.
 */
export const readWebClientIdFromServicesJson = (
  filePath: string,
  packageName?: string
): string | undefined => {
  try {
    const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const clients: any[] = Array.isArray(json?.client) ? json.client : [];
    const matching = clients.filter(
      (client) =>
        packageName != null &&
        client?.client_info?.android_client_info?.package_name === packageName
    );

    for (const client of [...matching, ...clients]) {
      const candidates: any[] = [
        ...(Array.isArray(client?.oauth_client) ? client.oauth_client : []),
        ...(Array.isArray(
          client?.services?.appinvite_service?.other_platform_oauth_client
        )
          ? client.services.appinvite_service.other_platform_oauth_client
          : []),
      ];
      const web = candidates.find(
        (oauth) => oauth?.client_type === 3 && oauth?.client_id
      );
      if (web) {
        return web.client_id;
      }
    }
  } catch {
    // Invalid or unreadable file: treated as "not found".
  }
  return undefined;
};
