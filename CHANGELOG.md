# Changelog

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
