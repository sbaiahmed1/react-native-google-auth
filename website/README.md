# Website

The documentation site of react-native-google-auth, built with Astro. It is published at https://sbaiahmed1.github.io/react-native-google-auth/ by the "Deploy website" workflow when `main` changes.

```sh
yarn install
yarn dev        # the site at http://localhost:4321/react-native-google-auth
yarn build      # the static site in dist/
yarn check:dist # checks the built site
yarn test       # the unit tests
```

The pages are the `.mdx` files in `src/content/docs`. The tables read their rows from `src/content/props-data`.
