# Contributing

Thanks for helping improve Inventory.

## Ground rules

- Keep the app free of runtime dependencies and of network requests of its own. It must keep working from `file://`, so use plain classic scripts and linked stylesheets, not ES modules.
- Do not break existing library files. Loading an older file must keep working and must not lose data.
- Do not rename browser storage keys. See [Architecture](docs/ARCHITECTURE.md#storage).
- Keep the code free of comments, as it is now. Explain intent through names and structure, and put longer explanations in `docs/`.
- New scripts go into `js/` with the next number and must also be added to `src/partials/scripts.html`. Keep the load order in mind (see [Architecture](docs/ARCHITECTURE.md#files)).
- Style with the tokens in `css/tokens.css`. Do not hard-code colors.

## Setup

```bash
git clone https://github.com/eulercodes/Inventory.git
cd Inventory
npm install
npm run serve
```

Open <http://localhost:8000>. Edit the markup in `src/`, the styles in `css/` and the scripts in `js/`, run `npm run build:html` whenever you change anything in `src/`, and reload.

## Before you open a pull request

1. Run `npm run build:html`, then `npm run check`.
2. Run `npm run build` and confirm it finishes.
3. Run `npx playwright install chromium` once, then `npm test`.
4. Test in a Chromium browser and in Firefox or Safari. File linking is Chromium only.
5. Test light and dark mode and at least two themes.
6. Test on a narrow screen.
7. If you change the file format, raise `FILE_VERSION`, keep reading the old shape, update `LIBRARY.json`, `examples/LIBRARY.sample.json` and [docs/DATA_FORMAT.md](docs/DATA_FORMAT.md).
8. Add a line to [CHANGELOG.md](CHANGELOG.md) under an Unreleased heading.

## Commit messages

Short imperative summaries are fine: `Fix discount rounding on percent values`.

## Reporting bugs and requesting features

Use the issue templates. Include your browser, what you did, what you expected and what happened. Remove private data from anything you attach.

## Versioning and releases

The project follows [Semantic Versioning](https://semver.org/). The version lives in `package.json` and must match the newest release heading in `CHANGELOG.md`; `npm run check` enforces this.

| Change | Bump |
| :-- | :-: |
| Fixes, docs, tests, tooling | patch |
| New features that keep old libraries working | minor |
| Anything that drops support for older library files or storage keys | major |

To release:

1. Move the Unreleased notes under a new `## [x.y.z] - YYYY-MM-DD` heading and add the compare link at the bottom of the changelog.
2. Set `version` in `package.json` to `x.y.z`.
3. Commit, then tag and push:

```bash
git tag -a vx.y.z -m "x.y.z"
git push origin main --tags
```

The release workflow checks that the tag matches `package.json` and publishes a GitHub release with the changelog notes. The Pages workflow deploys `main` as usual.
