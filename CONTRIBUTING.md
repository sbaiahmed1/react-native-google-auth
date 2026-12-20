# Contributing to react-native-google-auth

Welcome to the **react-native-google-auth** community! We're excited that you want to contribute to our React Native Google Authentication library. Whether you're fixing bugs, adding features, improving documentation, or helping with testing, every contribution makes this Google Sign-In library better for developers worldwide.

## Why Contribute?

- **Impact**: Help thousands of React Native developers implement Google OAuth authentication
- **Learning**: Gain experience with Google Sign-In APIs, OAuth 2.0, and React Native
- **Community**: Join a growing community of mobile authentication experts
- **Recognition**: Get credited for your contributions to open source

We want this community to be friendly and respectful to each other. Please follow our guidelines in all your interactions with the project. Before contributing, please read the [code of conduct](./CODE_OF_CONDUCT.md).

## Table of Contents

- [Quick Start for Contributors](#development-workflow)
- [Types of Contributions](#types-of-contributions)
- [Development Workflow](#development-workflow)
- [Testing Guidelines](#testing-guidelines)
- [Code Standards](#linting-and-tests)
- [Commit Guidelines](#commit-message-convention)
- [Pull Request Process](#sending-a-pull-request)
- [Release Process](#publishing-to-npm)

## Types of Contributions

We welcome various types of contributions to improve React Native Google authentication:

### 🐛 Bug Fixes
- Fix Google Sign-In authentication issues
- Resolve iOS/Android platform-specific problems
- Fix token refresh and management bugs
- Address Google Play Services compatibility issues

### ✨ New Features
- Add new Google authentication methods
- Implement Google One Tap Sign-In enhancements
- Add support for additional Google APIs
- Improve OAuth 2.0 and OpenID Connect features

### 📚 Documentation
- Improve installation and setup guides
- Add code examples and tutorials
- Create troubleshooting guides
- Enhance API reference documentation

### 🧪 Testing
- Add unit tests for authentication flows
- Create integration tests for iOS/Android
- Add E2E tests for complete sign-in processes
- Improve test coverage for edge cases

### 🚀 Performance
- Optimize authentication performance
- Reduce bundle size
- Improve memory usage
- Enhance startup time

## Development workflow

This project is a monorepo managed using [Yarn workspaces](https://yarnpkg.com/features/workspaces). It contains the following packages:

- The library package in the root directory.
- An Expo example app in the `example/` directory.

To get started with the project, make sure you have the correct version of [Node.js](https://nodejs.org/) installed. See the [`.nvmrc`](./.nvmrc) file for the version used in this project.

Run `yarn` in the root directory to install the required dependencies for each package:

```sh
yarn
```

> Since the project relies on Yarn workspaces, you cannot use [`npm`](https://github.com/npm/cli) for development without manually migrating.

The [example app](/example/) demonstrates usage of the library. You need to run it to test any changes you make.

It is configured to use the local version of the library, so any changes you make to the library's source code will be reflected in the example app. Changes to the library's JavaScript code will be reflected in the example app without a rebuild, but native code changes will require a rebuild of the example app.

The example is an Expo app, and its `android` and `ios` folders aren't committed. `yarn example android` and `yarn example ios` generate them with `expo prebuild` on the first run, from `example/app.json` and the library's config plugin. After you change `app.json` or the plugin, regenerate them. This also builds the plugin first:

```sh
yarn example prebuild
```

To edit the native code in Android Studio or Xcode, generate the folders first. Then open `example/android` in Android Studio and find the Kotlin files at `react-native-google-auth` under `Android`. Or open `example/ios/GoogleAuthExample.xcworkspace` in Xcode and find the Swift files at `Pods > Development Pods > react-native-google-auth`.

You can use various commands from the root directory to work with the project.

To start the packager:

```sh
yarn example start
```

To run the example app on Android:

```sh
yarn example android
```

To run the example app on iOS:

```sh
yarn example ios
```

To confirm that the app is running with the new architecture, you can check the Metro logs for a message like this:

```sh
Running "main" with {"fabric":true,"initialProps":{"concurrentRoot":true},"rootTag":1}
```

Note the `"fabric":true` and `"concurrentRoot":true` properties.

Make sure your code passes TypeScript and ESLint. Run the following to verify:

```sh
yarn typecheck
yarn lint
```

To fix formatting errors, run the following:

```sh
yarn lint --fix
```

Remember to add tests for your change if possible. Run the unit tests by:

```sh
yarn test
```

### Commit message convention

We follow the [conventional commits specification](https://www.conventionalcommits.org/en) for our commit messages:

- `fix`: bug fixes, e.g. fix crash due to deprecated method.
- `feat`: new features, e.g. add new method to the module.
- `refactor`: code refactor, e.g. migrate from class components to hooks.
- `docs`: changes into documentation, e.g. add usage example for the module..
- `test`: adding or updating tests, e.g. add integration tests using detox.
- `chore`: tooling changes, e.g. change CI config.

Our pre-commit hooks verify that your commit message matches this format when committing.

### Linting and tests

[ESLint](https://eslint.org/), [Prettier](https://prettier.io/), [TypeScript](https://www.typescriptlang.org/)

We use [TypeScript](https://www.typescriptlang.org/) for type checking, [ESLint](https://eslint.org/) with [Prettier](https://prettier.io/) for linting and formatting the code, and [Jest](https://jestjs.io/) for testing.

Our pre-commit hooks verify that the linter and tests pass when committing.

### Publishing to npm

A release is made by pushing a branch named `release/<version>`. Nothing is released from `main`.

1. Make sure the commits on `main` follow [Conventional Commits](https://www.conventionalcommits.org/en). They become the changelog: `feat:` under Features, `fix:` under Bug Fixes, `perf:`, `revert:` and `docs:` in their own sections, and `BREAKING CHANGE` footers at the top. `chore:`, `ci:`, `test:`, `build:`, `refactor:` and `style:` commits are left out.
2. Create the release branch from the commit on `main` you want to release and push it. The branch name is the version, and the workflow refuses a branch that does not start from a commit on `main`:

   ```sh
   git checkout -b release/1.5.0 origin/main
   git push origin release/1.5.0
   ```

   `release/2.0.0-beta.1` releases a beta, published under the npm tag `beta`.
3. The push starts the **Release** workflow. It runs lint, typecheck and tests, builds the package, then runs `yarn release` ([release-it](https://github.com/release-it/release-it)). That bumps `package.json`, updates `CHANGELOG.md`, commits and tags `vx.y.z` on the release branch, and creates the GitHub release with the changelog as its notes. It then starts CI on the release tag and publishes to npm.
4. Open a pull request from the release branch into `main`, so `main` gets the version bump and the changelog.

If the npm publish fails after the tag was pushed, re-run the failed run (**Re-run jobs**) or push again to the same release branch. A version that is already tagged but not on npm is treated as a retry: the run checks out the tag, runs the checks and the build on it, and only publishes it.

Publishing uses npm [trusted publishing](https://docs.npmjs.com/trusted-publishers), so no npm token is stored in the repository. The package's trusted publisher on npmjs.com points at this repository and the `release.yml` workflow.

### Scripts

The `package.json` file contains various scripts for common tasks:

- `yarn`: setup project by installing dependencies.
- `yarn typecheck`: type-check files with TypeScript.
- `yarn lint`: lint files with ESLint.
- `yarn test`: run unit tests with Jest.
- `yarn example start`: start the Metro server for the example app.
- `yarn example android`: run the example app on Android.
- `yarn example ios`: run the example app on iOS.
- `yarn example prebuild`: generate the example's `android` and `ios` folders again.

### Sending a pull request

> **Working on your first pull request?** You can learn how from this _free_ series: [How to Contribute to an Open Source Project on GitHub](https://app.egghead.io/playlists/how-to-contribute-to-an-open-source-project-on-github).

When you're sending a pull request:

- Prefer small pull requests focused on one change.
- Verify that linters and tests are passing.
- Review the documentation to make sure it looks good.
- Follow the pull request template when opening a pull request.
- For pull requests that change the API or implementation, discuss with maintainers first by opening an issue.
