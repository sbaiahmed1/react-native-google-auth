# Changelog

## [2.0.3](https://github.com/sbaiahmed1/react-native-google-auth/compare/v2.0.2...v2.0.3) (2026-12-22)

### Features

* **android:** encrypt the session with our own Keystore key; users sign in once more ([1e18235](https://github.com/sbaiahmed1/react-native-google-auth/commit/1e18235e98e6114b32d9c8fbb7f6141502d85d2e))

### Bug Fixes

* **android:** check that a new session reached the disk, and keep an open browser sign-in ([f5bfb3b](https://github.com/sbaiahmed1/react-native-google-auth/commit/f5bfb3b029cd96b68c83419b9b179233067fd7c2))
* **android:** save a sign-in in one step, and keep the session on temporary Keystore errors ([8d7997f](https://github.com/sbaiahmed1/react-native-google-auth/commit/8d7997f266cce23eb0da8c6ae4121555d7ec7583))

## [2.0.2](https://github.com/sbaiahmed1/react-native-google-auth/compare/v2.0.1...v2.0.2) (2026-12-22)

### Bug Fixes

* **android:** use the stable release of androidx.security:security-crypto ([93bd5d3](https://github.com/sbaiahmed1/react-native-google-auth/commit/93bd5d38eea27d1bc0a43051e62e7204706d9270))

### Documentation

* add the minimum Android Gradle Plugin version to the requirements ([c979c7e](https://github.com/sbaiahmed1/react-native-google-auth/commit/c979c7e6f533d6d7fbdac3136a255a28e48c384f))
* add the minimum compileSdk to the requirements ([9ce77ce](https://github.com/sbaiahmed1/react-native-google-auth/commit/9ce77cec406bbeb265c1d8beaea488c4a59f0e46))

## [2.0.1](https://github.com/sbaiahmed1/react-native-google-auth/compare/v2.0.0...v2.0.1) (2026-12-22)

### Bug Fixes

* resolve public types for consumers that resolve .web files first ([3d7ae64](https://github.com/sbaiahmed1/react-native-google-auth/commit/3d7ae648dfae78ed56401d7e8f49e902b522b78c))

### Documentation

* add a guide for migrating from google-signin ([17ec6f2](https://github.com/sbaiahmed1/react-native-google-auth/commit/17ec6f28e3133f62b34cee9a238dfdc3b992d81f))
* cover the browser sign-in and nullable codes in the google-signin guide ([f1bdd2a](https://github.com/sbaiahmed1/react-native-google-auth/commit/f1bdd2a65b7548102ef541c8df6313eb7642213d))
* narrow the IN_PROGRESS and forceConsent notes in the google-signin guide ([b613386](https://github.com/sbaiahmed1/react-native-google-auth/commit/b613386d8fe1a677e225a8ee12c596785b7e202d))
* say what the browser sign-in and the token methods reject in the google-signin guide ([dd0c8b1](https://github.com/sbaiahmed1/react-native-google-auth/commit/dd0c8b118f54e55c3bf64b5a4b943428af09969a))

## [2.0.0](https://github.com/sbaiahmed1/react-native-google-auth/compare/v1.4.0...v2.0.0) (2026-12-21)

### ⚠ BREAKING CHANGES

* iOS now depends on GoogleSignIn 9 or later. Apps that build
pods as static libraries must add "pod 'GoogleUtilities', :modular_headers => true"
and "pod 'RecaptchaInterop', :modular_headers => true" to their app target in
ios/Podfile, or pod install fails. Expo apps get them from the config plugin.
* **android:** on Android, user.id is now Google's stable account ID (the
ID token's sub claim) instead of the email address. Apps that stored the old
value as a user key must migrate, for example by matching on user.email once.

### Features

* add a doctor command that checks the sign-in setup ([dab44e4](https://github.com/sbaiahmed1/react-native-google-auth/commit/dab44e4c24e1031e036b4a9a811239a714cb53da))
* add a Jest mock of the native module ([2a6e34f](https://github.com/sbaiahmed1/react-native-google-auth/commit/2a6e34faa1256a3686da0a99ace03dad02655856))
* add a nonce option to the sign-in methods ([c253e28](https://github.com/sbaiahmed1/react-native-google-auth/commit/c253e28ea1fc71e9b27bfaf6434f3a987d85685c))
* add requestAuthorization for OAuth scopes and access tokens ([b2d8c49](https://github.com/sbaiahmed1/react-native-google-auth/commit/b2d8c49a829cd260d670675b8f0f4c0c344f7a75))
* add revokeAccess and clearCachedAccessToken ([61b3981](https://github.com/sbaiahmed1/react-native-google-auth/commit/61b3981e09640d51945bb45987cd00f9a6df7e92))
* add signInSilently, createAccount, presentSignIn and hasPreviousSignIn ([3926134](https://github.com/sbaiahmed1/react-native-google-auth/commit/3926134901caf5ccd91d18f566aee50d6f532289))
* add the GoogleAuthButton component ([930bb1b](https://github.com/sbaiahmed1/react-native-google-auth/commit/930bb1bc7136f8c92cad40c38b8297c352a2334f))
* add type guards for sign-in results ([a6c184f](https://github.com/sbaiahmed1/react-native-google-auth/commit/a6c184f947a7d8f2d6aa2e2768db6f7caad5b997))
* **android:** sign in through the browser on devices without Google Play services ([a6ffd7a](https://github.com/sbaiahmed1/react-native-google-auth/commit/a6ffd7ad97cd6294eedda2538d5ca96b85e83b6d)), closes [#5](https://github.com/sbaiahmed1/react-native-google-auth/issues/5)
* **example:** redesign the example app ([a3c1935](https://github.com/sbaiahmed1/react-native-google-auth/commit/a3c1935d5813d566d248dbef4c2ac4047693372f))
* **ios:** add Swift Package Manager support ([8bc264f](https://github.com/sbaiahmed1/react-native-google-auth/commit/8bc264fba15e0c372f858a1bd9d57679a8fac76f))
* **ios:** honor credentialManagerMode for silent and interactive sign-in ([1a33c5e](https://github.com/sbaiahmed1/react-native-google-auth/commit/1a33c5e16daa33ab52b049d97e5d5770105ef885))
* **ios:** turn on App Check with enableAppCheck() ([d80dfa4](https://github.com/sbaiahmed1/react-native-google-auth/commit/d80dfa4736ad7220f2d99a680329bc353a3f2584))
* suggest an account with loginHint ([151697c](https://github.com/sbaiahmed1/react-native-google-auth/commit/151697cebc124cb1b814127d63c4c6b3ab6e0bbf))
* support macOS with react-native-macos ([c80702f](https://github.com/sbaiahmed1/react-native-google-auth/commit/c80702f9c682cb9e13e383792e69fa8868838e08))
* **web:** keep the session across reloads with web.persistSession ([2b17416](https://github.com/sbaiahmed1/react-native-google-auth/commit/2b1741645494df42fe998cf6757da06a66f5b446))
* **web:** keep the session, return tokens, sign out and revoke ([bf0972b](https://github.com/sbaiahmed1/react-native-google-auth/commit/bf0972b3585fde68ce0dc295bb44c7586b273a34))
* **web:** load Google Identity Services and configure sign-in ([dc23f10](https://github.com/sbaiahmed1/react-native-google-auth/commit/dc23f10b7358867d8127e651f0570ba8a97e6e23))
* **web:** load the package on react-native-web ([6b0600b](https://github.com/sbaiahmed1/react-native-google-auth/commit/6b0600be6a2bdd71a74c4b5de422e3d5825bd7c6))
* **web:** render Google's own button in GoogleAuthButton ([ec2a893](https://github.com/sbaiahmed1/react-native-google-auth/commit/ec2a8932df432662c1b0853fce11e3fe0ff612e5))
* **web:** request OAuth scopes with Google's token and code clients ([b1af7d9](https://github.com/sbaiahmed1/react-native-google-auth/commit/b1af7d9290609d78222774baf2bad28c12eb628e))
* **web:** sign in with One Tap ([573807d](https://github.com/sbaiahmed1/react-native-google-auth/commit/573807d80f02ad165efaf19c29a5a31906e21ba8))

### Bug Fixes

* **android:** always drop the in-memory session and keep a newer sign-in ([da97911](https://github.com/sbaiahmed1/react-native-google-auth/commit/da97911d0824e0a3d6504ae3528230278c0466fa))
* **android:** close the remaining gaps around recovered and renewed sessions ([321099e](https://github.com/sbaiahmed1/react-native-google-auth/commit/321099ed896a3e9a6f657b9f6ba118a8ea23c117))
* **android:** discard a browser sign-in that started before a sign-out ([8a54f61](https://github.com/sbaiahmed1/react-native-google-auth/commit/8a54f61b03c98c5025cfc046a617c2ecfa0e2990))
* **android:** do not let a sign-in and a revoke overlap ([8bd6040](https://github.com/sbaiahmed1/react-native-google-auth/commit/8bd6040ef11a38c90ab12977d56006dcb78e6002))
* **android:** enforce hostedDomain on every sign-in path and test the requests ([b3c5886](https://github.com/sbaiahmed1/react-native-google-auth/commit/b3c588643791d2fd37b73759fb6062f14e266189))
* **android:** harden the browser sign-in against stale and foreign redirects ([128d12d](https://github.com/sbaiahmed1/react-native-google-auth/commit/128d12d45ab0feb3478477c52f475836b3f908f7))
* **android:** keep a browser sign-in in progress when an old session is cleared ([c3f93ec](https://github.com/sbaiahmed1/react-native-google-auth/commit/c3f93ec7b84e279f670ffc3333cc9a0990dbec11))
* **android:** let only the redirect of the open browser flow into the app ([6290391](https://github.com/sbaiahmed1/react-native-google-auth/commit/6290391597eab4491a7963a571ea677386a99aa9))
* **android:** recognize setup errors reported as a missing credential ([2d16583](https://github.com/sbaiahmed1/react-native-google-auth/commit/2d165834afd60356e3e26d3cf69b449f9cadcdb0))
* **android:** report a hosted-domain mismatch at once ([785c0f4](https://github.com/sbaiahmed1/react-native-google-auth/commit/785c0f44a8a3951cb8d4df7a7cfb0f526aea2d19))
* **android:** report setup errors in silent mode and keep the saved profile ([fa166f3](https://github.com/sbaiahmed1/react-native-google-auth/commit/fa166f36cc285315f49babe354a46b1c57991aa6))
* **android:** resolve cancelled when a silent sign-in is dismissed ([de20902](https://github.com/sbaiahmed1/react-native-google-auth/commit/de20902f603408814d919c7caf15bc12041e793d))
* **android:** return the stable account ID and consistent sign-in results ([1617486](https://github.com/sbaiahmed1/react-native-google-auth/commit/1617486c4bb5a098231399e4a14ab431219430dc))
* close two gaps between revokeAccess and concurrent calls ([b1415f6](https://github.com/sbaiahmed1/react-native-google-auth/commit/b1415f607eb8c9e85c56700961553fee9d311c30))
* **example:** adopt the scene lifecycle so the app launches on iOS 27 ([193e326](https://github.com/sbaiahmed1/react-native-google-auth/commit/193e326de188ca1960379a678c43b8f9090c5791))
* **example:** follow account changes, label the expiring token, show all scopes ([6fcfd07](https://github.com/sbaiahmed1/react-native-google-auth/commit/6fcfd07daf5045d483dd1489da78bd6e7c3f7b6a))
* **example:** keep the sign-in buttons inside the card on narrow screens ([ac94793](https://github.com/sbaiahmed1/react-native-google-auth/commit/ac9479335f6601eae117b21c9fb94e9d09992ee3))
* **example:** refresh the expiry status after getting tokens ([85a92cf](https://github.com/sbaiahmed1/react-native-google-auth/commit/85a92cfecc5dd56fffc6f296b113dc232746f26c))
* harden requestAuthorization against teardown and overlapping calls ([0bd51d2](https://github.com/sbaiahmed1/react-native-google-auth/commit/0bd51d284dda4a61c28f59342cc40c74f10277a1))
* **ios:** do not start a sign-in while access is being revoked ([bfb8b76](https://github.com/sbaiahmed1/react-native-google-auth/commit/bfb8b761a9bc82b1a214e9362996044ae26ad7c3))
* **ios:** reject configure() on failure and honor profile options ([0b98426](https://github.com/sbaiahmed1/react-native-google-auth/commit/0b9842657ecc7b9445042716753bbba66a5225e8))
* **ios:** reject the new sign-in methods while access is being revoked ([75db9aa](https://github.com/sbaiahmed1/react-native-google-auth/commit/75db9aa5beeeb2f3a2a8472c6d16e5f0464d27dd))
* **ios:** run one session operation at a time and check the hosted domain ([aec47d6](https://github.com/sbaiahmed1/react-native-google-auth/commit/aec47d6b9ab4f6a383e3a817a0bac3ba9b44acba))
* keep the doctor's --json output valid when the app config prints ([fd81097](https://github.com/sbaiahmed1/react-native-google-auth/commit/fd810976ac30c100ffa8a675429ee8b4e664f6b6))
* keep the Jest mock registered across module resets ([e27c5ef](https://github.com/sbaiahmed1/react-native-google-auth/commit/e27c5ef2c9d451b07299cfcab52478756064435c))
* keep the native module spec readable by React Native 0.88 codegen ([dcd8f96](https://github.com/sbaiahmed1/react-native-google-auth/commit/dcd8f96d5216cedb693a8e75c35da3e464347020))
* let the GoogleAuthButton label shrink in a narrow button ([73630fb](https://github.com/sbaiahmed1/react-native-google-auth/commit/73630fbd0d15458c53578bc0e1eb5de355507f3c))
* make the Jest mock usable from an installed package ([614c322](https://github.com/sbaiahmed1/react-native-google-auth/commit/614c3224ceb0fcef544400ee5f51b5980d072d5b))
* **plugin:** accept a comment after the Podfile target declaration ([98b856b](https://github.com/sbaiahmed1/react-native-google-auth/commit/98b856b528fd9ff765e379590bbba3ab0d51b7dc))
* **plugin:** add the modular headers to the app target ([ff5203b](https://github.com/sbaiahmed1/react-native-google-auth/commit/ff5203bd1b03c9572a8bb7c3e105f4f0bfc36a23))
* read APKs with apksigner and app.config.js through Expo in the doctor ([c45daf8](https://github.com/sbaiahmed1/react-native-google-auth/commit/c45daf8edc3287109b11ff27593a39b1dd2f77d7))
* read commented plists, string references and failed Expo configs in the doctor ([6b092b7](https://github.com/sbaiahmed1/react-native-google-auth/commit/6b092b7ebaa277c7d3d319ca9293766c884ed437))
* reject a null nonce instead of ignoring it ([9b3a9c1](https://github.com/sbaiahmed1/react-native-google-auth/commit/9b3a9c156dd8075965fd60c664360089ab90309a))
* tighten the doctor's checks after review ([4ad2bb8](https://github.com/sbaiahmed1/react-native-google-auth/commit/4ad2bb891533b258237cb91a4c58b7f84da071ca))
* **web:** address review of One Tap sign-in ([728d2ba](https://github.com/sbaiahmed1/react-native-google-auth/commit/728d2baffb689710f09b98e702db42b39d2cd185))
* **web:** address review of the Google button ([fedab28](https://github.com/sbaiahmed1/react-native-google-auth/commit/fedab28e8627cbd6a8c8f0b325fe4cdf0c168a70))
* **web:** compare with the remembered user after a reload in refreshTokens() ([dcaf027](https://github.com/sbaiahmed1/react-native-google-auth/commit/dcaf0276f0b17549ef349f13f9d9b37d3039791d))
* **web:** keep the login hint to its One Tap prompt ([389cc92](https://github.com/sbaiahmed1/react-native-google-auth/commit/389cc92202a7976bc608876b8ea75c1344ea58dc))
* **web:** resolve noSavedCredentialFound when One Tap times out ([c4cd4a0](https://github.com/sbaiahmed1/react-native-google-auth/commit/c4cd4a0a4b6ac63be0d63c01caaa8c257e9c6b2d))
* **web:** sign out a kept session outside the hosted domain ([fe60fad](https://github.com/sbaiahmed1/react-native-google-auth/commit/fe60fad294f3a5d1ba92a6d70ae4862b6ddcf6ce))
* **website:** keep the site out of the library build and publish it by hand for now ([eca810b](https://github.com/sbaiahmed1/react-native-google-auth/commit/eca810b523397c79e7202f858895c43a5ee54e7b))
* **web:** tell the sign-in listeners when refreshTokens() switches accounts ([e51f023](https://github.com/sbaiahmed1/react-native-google-auth/commit/e51f02358b8dcbbb360c2314cdde041882adddda))

### Documentation

* add the documentation website ([9f5af62](https://github.com/sbaiahmed1/react-native-google-auth/commit/9f5af62e0c634bf24193239d7ef1950474d3888d))
* clear the mock's call history in the Jest example ([91c9650](https://github.com/sbaiahmed1/react-native-google-auth/commit/91c9650fded00dd28c78ba1e41f7de6bc7704064))
* correct the Expo plugin troubleshooting entry and keep the hero source ([768e997](https://github.com/sbaiahmed1/react-native-google-auth/commit/768e997409dc2d44d2c90d24f40a012bd57ad8c8))
* correct the quick start and six platform statements in the README ([f93069f](https://github.com/sbaiahmed1/react-native-google-auth/commit/f93069f8a5ccb0d163475ce91edfb81419855ab1))
* describe the platform differences for overlapping calls and server auth codes ([98a1dbc](https://github.com/sbaiahmed1/react-native-google-auth/commit/98a1dbc59e977fc5504d1b104085bac678527b8d))
* describe the sign-in result types and drop options that do nothing ([b729d11](https://github.com/sbaiahmed1/react-native-google-auth/commit/b729d115654919f6cccbd08b514366d6687df7a1))
* document requestAuthorization and add it to the example app ([ee03366](https://github.com/sbaiahmed1/react-native-google-auth/commit/ee0336693971a9a74c8c052e696935a8405128c2))
* explain how to install with Swift Package Manager ([8e134f3](https://github.com/sbaiahmed1/react-native-google-auth/commit/8e134f300505e7d11d2f2d6bbec64a43530a5ca4))
* give the README a banner, badges, a hero image and a quick start ([5438ecb](https://github.com/sbaiahmed1/react-native-google-auth/commit/5438ecb57b81500cbac0279371152728c20fbcce))
* list every breaking change of version 2 in the migration page ([9412c78](https://github.com/sbaiahmed1/react-native-google-auth/commit/9412c78e0c9cc72e0a6d7c19d119b604906c552d))
* point the installation guide's API link at the site ([14f66d7](https://github.com/sbaiahmed1/react-native-google-auth/commit/14f66d74faa44d69432b0f963bfaec24c28cbbbb))
* rewrite the README ([1cd5c5c](https://github.com/sbaiahmed1/react-native-google-auth/commit/1cd5c5cdcfaf867e98406e276a73904b7f2fe939))
* shorten the README and link the documentation site ([04a9ea3](https://github.com/sbaiahmed1/react-native-google-auth/commit/04a9ea3d9cc408a434f2daa6c15424c8e32b4193))
* **web:** address review of the web docs ([d20df3a](https://github.com/sbaiahmed1/react-native-google-auth/commit/d20df3a89abd3c26f8fc72f8c134028b7964c0ec))
* **web:** document web support and build the example for the web in CI ([370d1ff](https://github.com/sbaiahmed1/react-native-google-auth/commit/370d1ffd1e1476586c66bb76b0f39ec349df393a))
* **web:** note the unchecked kept session and an account change on refresh ([57f3473](https://github.com/sbaiahmed1/react-native-google-auth/commit/57f347312aff60c69c76043caa6c640dac0d7f48))

## [1.4.0](https://github.com/sbaiahmed1/react-native-google-auth/compare/v1.3.0...v1.4.0) (2026-12-18)

### Bug Fixes

* **expo:** clear a stale GIDServerClientID and keep manual Android values ([b447b25](https://github.com/sbaiahmed1/react-native-google-auth/commit/b447b25bfd236dee9b184171414af8765ab6341c))
* **expo:** decide whether the app defines GIDServerClientID before mods run ([5677b08](https://github.com/sbaiahmed1/react-native-google-auth/commit/5677b08864ac0b3a23835638efb3d188f816f1b1))
* **expo:** make the config plugin work without options and configure Android ([1f326e8](https://github.com/sbaiahmed1/react-native-google-auth/commit/1f326e8cd590b6cc6e698b965592e95aea5e9085))
* **expo:** only write GIDServerClientID for an explicit webClientId ([0843028](https://github.com/sbaiahmed1/react-native-google-auth/commit/0843028ecaee15a9f542e9a06350c0f4356515e4))
* **expo:** track generated values and keep the runtime client ID order ([9aa7df4](https://github.com/sbaiahmed1/react-native-google-auth/commit/9aa7df47c86bd64b27bcf97f87e0c1606b0d820b))
* replaced java.util.base64 with android.util.base64 for backwad compatibility ([03cd89a](https://github.com/sbaiahmed1/react-native-google-auth/commit/03cd89a6f89fbef853858d697b579395836ae8c3))
* use URL_SAFE decode flag ([3f5a6c8](https://github.com/sbaiahmed1/react-native-google-auth/commit/3f5a6c8756822f424edd33979b08275b5d1a7234))

### Documentation

* describe which client ID Android uses when both are passed ([e480055](https://github.com/sbaiahmed1/react-native-google-auth/commit/e480055b9d946abc672de5f6e4812cdfc385baa4))
* document Android client ID setup and the Google Play services requirement ([eb3a39d](https://github.com/sbaiahmed1/react-native-google-auth/commit/eb3a39dee4e8b8332842ab11530cfe669221dd93))
