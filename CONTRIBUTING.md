# Contributing

Thanks for helping improve Inventory.

## Ground rules

- Keep the app a single `index.html` with no runtime dependencies and no network requests of its own.
- Do not break existing library files. Loading an older file must keep working and must not lose data.
- Do not rename browser storage keys. See [Architecture](docs/ARCHITECTURE.md#storage).
- Keep the code free of comments, as it is now. Explain intent through names and structure, and put longer explanations in `docs/`.

## Setup

```bash
git clone https://github.com/eulercodes/Inventory.git
cd Inventory
npm install
npm run serve
```

Open <http://localhost:8000>. Edit `index.html` and reload.

## Before you open a pull request

1. Run `npm run check`.
2. Run `npm run build` and confirm it finishes.
3. Test in a Chromium browser and in Firefox or Safari. File linking is Chromium only.
4. Test light and dark mode and at least two themes.
5. Test on a narrow screen.
6. If you change the file format, raise `FILE_VERSION`, keep reading the old shape, update `LIBRARY.json`, `examples/LIBRARY.sample.json` and [docs/DATA_FORMAT.md](docs/DATA_FORMAT.md).
7. Add a line to [CHANGELOG.md](CHANGELOG.md) under an Unreleased heading.

## Commit messages

Short imperative summaries are fine: `Fix discount rounding on percent values`.

## Reporting bugs and requesting features

Use the issue templates. Include your browser, what you did, what you expected and what happened. Remove private data from anything you attach.
