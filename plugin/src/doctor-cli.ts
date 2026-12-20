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
  --storepass <pass>   Password of --keystore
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

export const main = (argv: string[], cwd: string): number => {
  const [command, ...rest] = argv;
  if (command === '--help' || command === '-h' || command === undefined) {
    process.stdout.write(USAGE);
    return command === undefined ? 1 : 0;
  }
  if (command !== 'doctor') {
    process.stderr.write(`Unknown command: ${command}\n\n${USAGE}`);
    return 1;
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
    } else if (FLAGS[arg] && rest[i + 1] !== undefined) {
      (options as any)[FLAGS[arg]] = rest[++i];
    } else {
      process.stderr.write(`Unknown or incomplete option: ${arg}\n\n${USAGE}`);
      return 1;
    }
  }

  const checks = runDoctor(options);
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
