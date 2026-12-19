# Website

The documentation site of react-native-google-auth, built with Astro. The "Deploy website" workflow publishes it at https://sbaiahmed1.github.io/react-native-google-auth/. Start that workflow by hand from the Actions tab: it does not run on a push until version 2.0.0 is released.

```sh
yarn install
yarn dev        # the site at http://localhost:4321/react-native-google-auth
yarn build      # the static site in dist/
yarn check:dist # checks the built site
yarn test       # the unit tests
```

The pages are the `.mdx` files in `src/content/docs`. The tables read their rows from `src/content/props-data`.
