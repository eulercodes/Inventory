# Changelog

All notable changes to this project are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [2.4.0] - 2026-12-16

Offline support. Libraries from earlier versions open unchanged.

### Added

- A service worker (`sw.js`). After one visit over https, the page, its styles, scripts, icons, the sample library and its images are cached, and the app reloads and works with no connection. The shell is refreshed in the background, so a new release appears on the next reload. `LIBRARY.json` and page loads go to the network first and fall back to the cache
- Notices when the connection drops and when it returns. Changes always stay in the browser or in the linked file
- The production build stamps the cache with the package version and removes caches from older releases
- On localhost the worker stays off unless the address has `?sw=1`, so development is never served from a stale cache
- Three regression tests, including a real offline reload and a check that hostile names and links in a library are shown as text and never run (67 in total)
- `docs/ROADMAP.md` lists what is deliberately not done and where to extend the project

### Removed

- A leftover section parser and two unused style rules

## [2.3.0] - 2026-12-15

A calmer item editor, guidance for new libraries and search across workspaces. Libraries from earlier versions open unchanged.

### Added

- Item editor in groups: Basics (name, second name, section, quantity), Photos, Price and shops, Status and payment, and Specifications. Photos and Price and shops start open. Status and payment and Specifications stay closed for a new item and open on their own when an item already has data. Every group shows a one-line summary such as "2 shops" or "Needs repair · 1 instalment plan"
- Inline validation: a missing name is shown under the field and the field is focused. Shop link and second name problems appear in a message above the Save button instead of a brief toast
- A required marker on Name, a sticky Save and Cancel row, and Enter in the name field saves
- First-use guidance: a new library shows three steps (create a section, add the first item, mark it as owned). Once a section exists but no item does, a hint points to Add item
- Search across all workspaces on the Overview, with results that show the workspace, section and price and open the item in its workspace
- Six regression tests (64 in total)

### Changed

- Adding an item that already exists in the section now asks with an in-app dialog (Merge into existing or Add separately) instead of the browser's own confirm box
- The Condition list uses the same words as the cards: Not set, Good, Needs repair, To replace
- The price field says it is used until you add a shop

### Fixed

- Confirmation dialogs that open from another dialog appeared behind it and could not be clicked

## [2.2.0] - 2026-12-14

A faster way to find things: search, section and status chips, and a one-list layout. Libraries from earlier versions open unchanged.

### Added

- Quick filter row under the toolbar: a search box, chips for each section with item counts, chips for To buy, Owned, Needs repair and To replace, a Hide switched off chip, and Clear filters. Chips update the list immediately and show their state to screen readers
- One list layout. A switch above the list changes between By section and One list. One list merges every section into a single list under All items, keeps the status groups, tags each card with its section, and the Add item tile uses the selected section
- Filters and layout are saved per workspace in the library file (`view.layout`, `view.filters.categories`)
- A message when nothing matches the search or chips, with a button to clear them
- Pressing `/` now focuses the quick search
- Six regression tests (57 in total) and a phone test that uses real mobile emulation

### Changed

- The Filters & sorting dialog keeps the section chips when it is applied
- On phones the chip rows scroll sideways instead of wrapping into many lines

## [2.1.1] - 2026-12-13

Bug fixes from a sweep of the whole interface. No change to the library format.

### Fixed

- Quick menu entries lost their text when the pointer was over them, for example after scrolling the page with the menu open. The app's tooltip script removes a button's `title` while it is hovered, and the labels were drawn from that attribute. Labels are now real text
- Escape did not close the Tips and help, Reminders and shop chooser dialogs
- Closing a dialog now returns keyboard focus to the button that opened it, and switching workspace from the keyboard keeps focus on the sidebar instead of dropping it to the page
- A section whose status groups were collapsed, with long item names, made the whole page scroll sideways
- Large libraries scrolled slowly because every card was blurred. Above 60 cards the cards use a lighter, unblurred glass
- Opening the page from disk logged a console error for the blocked fetch. It now goes straight to the welcome dialog
- Help and setup text still described the old layout (the dark mode switch at the top right, the add button at the bottom left, the On/Off switch)

### Added

- `js/24-focus.js` for focus restoration
- Seven regression tests covering the fixes above (51 in total)

## [2.1.0] - 2026-12-12

Liquid glass interface and a redesigned Overview. No change to the library format.

### Added

- Liquid glass material: translucent, blurred and saturated panels with a specular edge, floating over a soft colored backdrop that follows the theme. It covers the sidebar, header, cards, menus, dialogs, toasts and floating controls, and lives in one file, `css/glass.css`
- Solid fallbacks when `backdrop-filter` is unsupported or when the system asks for reduced transparency
- Overview redesign: a hero panel with the total value and an owned versus to buy bar, workspace cards with photo thumbnails, a donut for the owned share, three money lines and status chips, and a sticky Needs attention list that opens the item in its workspace. New workspace is a slim row instead of a tall tile
- `css/overview.css` for the overview layout
- Four new tests for overview structure, the attention list, the new workspace row and the glass layer (44 in total)

### Changed

- Sidebar and header float as rounded glass panels. Buttons are capsules with a gloss, the primary button is glossy, and cards and menus have larger radii
- Secondary text, counts and some chips use stronger colors so every piece of text keeps at least 4.5:1 contrast on the glass in all five themes and both modes. This was measured from rendered pixels, not only from colors
- Theme accents also drive the backdrop colors

## [2.0.0] - 2026-12-11

A new interface, workspaces, automatic upgrades of older libraries, and a multi-file source layout. Libraries from earlier versions open unchanged and are upgraded in memory.

### Added

- Workspaces: separate lists with their own sections, items and view settings. Sidebar navigation, an Overview with totals for all workspaces, create, rename, duplicate and delete, moving items between workspaces from select mode or the card menu with Undo, and address routing (`#/id`) so the back button works
- Library format 9. Files from older versions are detected, upgraded through a migration chain, explained in a dialog, and backed up in browser storage with a download option. Files from newer versions are refused with a clear message
- Design system document, new tokens file with five themes in light and dark mode, and a slide-in sidebar on phones
- `npm run build:html`, which composes `index.html` from `src/`, and a check that fails when `index.html` is stale
- 12 new regression tests for workspaces, migration, newer files and the sidebar (40 in total)

### Changed

- The interface is redesigned: a flat, bordered, neutral look replaces the soft shadow style. Text is neutral, the accent is used for actions and location, and status colors carry meaning
- Sidebar on the left holds the title, workspaces and dark mode switch. The header shows the workspace name and a single strip of totals. The floating add button opens a labelled menu
- The app is split into `src/` partials, `css/` stylesheets and 23 ordered `js/` scripts. It still runs from `file://` and needs no tooling to use
- The production build bundles and minifies scripts and styles into `app.js` and `app.css`
- The sample library has two workspaces, Camping and Workshop
- Text contrast was measured across all themes and modes with no failures

### Compatibility

- Browser storage keys are unchanged
- Exported files are format 9. Older versions of the app cannot open them

## [1.2.0] - 2026-12-10

Fixed card sizes and an accessibility pass on the styling, guided by the UI/UX Pro Max rule set. No library or storage changes.

### Added

- Two fixed card sizes: every card is the same height collapsed and the same height expanded. Names, second names and badges have reserved slots, long text is truncated with an ellipsis, and the details area has a fixed height with its own scroll when it holds more than fits
- A counted `+N` badge when an item has more than two warnings, with the full list as its accessible name
- Details area is a keyboard-scrollable region with a short fade-in that respects reduced motion
- Visible 1 px boundaries on form fields that meet the 3:1 non-text contrast guideline in light and dark mode
- Touch devices get 44 px targets for the card menu, details toggle and menu items, and 40 px quantity buttons
- Pointer cursor on cards, which now expand on click
- Six regression tests for fixed sizes, truncation, badge overflow, field borders and touch targets (28 in total)

### Changed

- Interface text smaller than 12 px was raised to 12 px
- Cards use an 8 px spacing rhythm and a shorter image

## [1.1.0] - 2026-12-10

Product cards and status colors are redesigned. Library files and browser storage are unchanged, so existing data loads exactly as before.

### Added

- Compact product card: image, name, price and quantity, total and status at a glance, with a Details toggle for payment method, extra costs, discount, provider and acquisition info. Cards are about 45 percent shorter
- A single menu on each card with Edit, Specifications, Open shop, Count in totals and Delete. It opens with the mouse or keyboard, supports arrow keys and Escape, and closes on outside click
- Warning badges with text labels: Out of stock, No price, Needs repair, To replace, Instalments, Switched off
- Real semantic colors for success, warning and danger in light and dark mode, all meeting 4.5:1 text contrast. Owned values are green, attention and repair are amber, and delete is red
- Danger styling and specific button labels on destructive confirmations (Delete, Replace, Reset all)
- Six new regression tests for the card, menu, flags and colors (22 in total)

### Changed

- Clicking a card now expands its details. Selecting cards uses Select items, the checkbox, or Ctrl, Cmd or Shift with a click
- The On/Off switch moved into the card menu and is labelled Count in totals
- Shadows are about 40 percent softer, and rows of cards no longer stretch to the tallest card
- The Cash chip uses the neutral accent color instead of the success color
- The empty library now explains what a section is

### Fixed

- Discount total showed "-0" when there were no discounts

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

[Unreleased]: https://github.com/eulercodes/Inventory/compare/v2.4.0...HEAD
[2.4.0]: https://github.com/eulercodes/Inventory/compare/v2.3.0...v2.4.0
[2.3.0]: https://github.com/eulercodes/Inventory/compare/v2.2.0...v2.3.0
[2.2.0]: https://github.com/eulercodes/Inventory/compare/v2.1.1...v2.2.0
[2.1.1]: https://github.com/eulercodes/Inventory/compare/v2.1.0...v2.1.1
[2.1.0]: https://github.com/eulercodes/Inventory/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/eulercodes/Inventory/compare/v1.2.0...v2.0.0
[1.2.0]: https://github.com/eulercodes/Inventory/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/eulercodes/Inventory/compare/v1.0.2...v1.1.0
[1.0.2]: https://github.com/eulercodes/Inventory/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/eulercodes/Inventory/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/eulercodes/Inventory/releases/tag/v1.0.0
