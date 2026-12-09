# Changelog

All notable changes to this project are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.0.2] - 2026-12-09

Maintenance release. The app itself is unchanged since 1.0.1, so existing libraries and browser storage are unaffected.

### Added

- Browser regression suite (`npm test`, 16 tests) covering boot, totals, item operations, autosave, import and export, shopping list, bulk actions and mobile layout
- Redesign baseline record and product card audit in `docs/redesign/`
- Release workflow that publishes a GitHub release from the changelog when a `v*` tag is pushed
- `npm run check` now verifies that `package.json` and the changelog agree on the version

### Fixed

- Copyright holder name in `LICENSE`

## [1.0.1] - 2026-12-08

### Changed

- Workflows use Node 24 compatible action versions (`checkout@v6`, `setup-node@v6`, `configure-pages@v6`, `upload-pages-artifact@v5`, `deploy-pages@v5`) and build on Node 24, which removes the Node 20 deprecation warnings

## [1.0.0] - 2026-12-08

First public release.

### Added

- Repository structure for GitHub and GitHub Pages: README, user guide, data format, architecture, deployment and troubleshooting docs
- GitHub Actions workflows for validation and Pages deployment, with a minified production build
- Sample library with illustrations, so the hosted page opens with demo data
- Banner, logo, favicon, web app manifest, social preview image and screenshots
- Search and social metadata in the page head, a `noscript` message and `theme-color` for light and dark
- `npm run check` validation script
- Issue and pull request templates, contributing guide, code of conduct and security policy

### Changed

- The page declares `<meta charset="utf-8">` and supports `viewport-fit=cover`
- Trailing whitespace removed and line endings normalised

### Removed

- An unused screen-reader helper and its hidden live region. Toasts already announce themselves through their own `status` and `alert` roles

### Compatibility

- File format version stays at 8. Existing library files load unchanged
- Browser storage keys are unchanged, so existing autosaves, hotkeys and linked files keep working

[Unreleased]: https://github.com/eulercodes/Inventory/compare/v1.0.2...HEAD
[1.0.2]: https://github.com/eulercodes/Inventory/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/eulercodes/Inventory/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/eulercodes/Inventory/releases/tag/v1.0.0
