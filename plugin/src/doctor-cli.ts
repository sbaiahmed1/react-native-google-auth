#!/usr/bin/env node
/**
 * npx react-native-google-auth doctor [options]
 */
import { type Check, type DoctorOptions, runDoctor } from './doctor';

const USAGE = `Usage: npx react-native-google-auth doctor [options]

Checks the Google sign-in setup of the app in the current folder.

Options:
  --package <id>       Android package name, when the project doesn't say
  --keystore <file>    Also check the SHA-1 of this keystore
  --alias <name>       Key alias in --keystore
  --storepass-env <variable>
                       Environment variable holding the password of --keystore
  --storepass <pass>   Password of --keystore, which other users of the
                       machine can see in the process list
  --apk <file>         Also check the certificate of a signed APK or AAB
  --json               Print the checks as JSON
  --help               Show this help
`;

const SYMBOLS: Record<Check['status'], string> = {
  ok: '✓',
  warning: '!',
  error: '✗',
  info: 'i',
};

const FLAGS: Record<string, keyof DoctorOptions> = {
  '--package': 'packageName',
  '--keystore': 'keystore',
  '--alias': 'keystoreAlias',
  '--storepass': 'keystorePassword',
  '--apk': 'apk',
};

const OPTIONS = [...Object.keys(FLAGS), '--storepass-env', '--json', '--help'];

/** An Android application ID: two or more segments, each a Java name. */
const PACKAGE_NAME = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/;

const fail = (message: string) => {
  process.stderr.write(`${message}\n\n${USAGE}`);
  return 1;
};

export const main = (
  argv: string[],
  cwd: string,
  env: NodeJS.ProcessEnv = process.env
): number => {
  const [command, ...rest] = argv;
  if (command === '--help' || command === '-h' || command === undefined) {
    process.stdout.write(USAGE);
    return command === undefined ? 1 : 0;
  }
  if (command !== 'doctor') {
    return fail(`Unknown command: ${command}`);
  }

  const options: DoctorOptions = { projectRoot: cwd };
  let json = false;
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i]!;
    if (arg === '--json') {
      json = true;
    } else if (arg === '--help' || arg === '-h') {
      process.stdout.write(USAGE);
      return 0;
    } else if (FLAGS[arg] || arg === '--storepass-env') {
      const value = rest[i + 1];
      // `--package --json` is a missing value, not a package named --json.
      // Other values may start with a dash, as a password can.
      if (value === undefined || OPTIONS.includes(value)) {
        return fail(`${arg} needs a value.`);
      }
      i++;
      if (arg === '--storepass-env') {
        const password = env[value];
        if (password === undefined) {
          return fail(`The environment variable ${value} isn't set.`);
        }
        options.keystorePassword = password;
      } else {
        if (arg === '--package' && !PACKAGE_NAME.test(value)) {
          return fail(`${value} isn't an Android package name.`);
        }
        (options as any)[FLAGS[arg]!] = value;
      }
    } else {
      return fail(`Unknown option: ${arg}`);
    }
  }

  // Expo may print while it evaluates app.config.js. Send that to stderr,
  // so that stdout holds the report alone and --json stays valid JSON.
  const stdoutWrite = process.stdout.write;
  process.stdout.write = process.stderr.write.bind(
    process.stderr
  ) as typeof process.stdout.write;
  let checks: Check[];
  try {
    checks = runDoctor(options);
  } finally {
    process.stdout.write = stdoutWrite;
  }
  const failed = checks.some((check) => check.status === 'error');
  if (json) {
    process.stdout.write(`${JSON.stringify(checks, null, 2)}\n`);
    return failed ? 1 : 0;
  }

  let platform: string | undefined;
  for (const check of checks) {
    if (check.platform !== platform) {
      platform = check.platform;
      process.stdout.write(`\n${platform}\n`);
    }
    process.stdout.write(`  ${SYMBOLS[check.status]} ${check.message}\n`);
    if (check.hint) {
      process.stdout.write(`    ${check.hint}\n`);
    }
  }
  const errors = checks.filter((check) => check.status === 'error').length;
  const warnings = checks.filter((check) => check.status === 'warning').length;
  process.stdout.write(
    `\n${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}.\n`
  );
  return failed ? 1 : 0;
};

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2), process.cwd());
}
