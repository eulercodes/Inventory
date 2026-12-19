<div align="center">

<img src="assets/banner.svg" alt="Inventory: workspaces for your gear, prices and shopping lists" width="100%">

<br>

[![Deploy to GitHub Pages](https://github.com/eulercodes/Inventory/actions/workflows/pages.yml/badge.svg)](https://github.com/eulercodes/Inventory/actions/workflows/pages.yml)
[![Checks](https://github.com/eulercodes/Inventory/actions/workflows/ci.yml/badge.svg)](https://github.com/eulercodes/Inventory/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-1d4ea8.svg)](LICENSE)
![Dependencies: none](https://img.shields.io/badge/runtime%20dependencies-none-17703f)
![Library format 9](https://img.shields.io/badge/library%20format-9-5b3cc4)

**[Live demo](https://eulercodes.github.io/Inventory/)** · **[User guide](docs/USER_GUIDE.md)** · **[Data format](docs/DATA_FORMAT.md)** · **[Deploy your own](docs/DEPLOYMENT.md)**

</div>

<p align="center">
  <img src="assets/screenshots/hero-light.webp" alt="Inventory with a workspace sidebar, totals strip and item cards" width="100%">
</p>

Inventory is an offline-first tracker for the things you own and the things you still want to buy. Your data lives in one JSON file that you control. There is no server, no account and no runtime dependency.

The interface uses a liquid glass look. Split your stuff into **workspaces** such as Camping, Workshop or Wishlist. Track each item with photos, several shops, prices, quantities, extra costs, discounts, payment plans and condition. See totals at a glance, get reminders when something has sat unresolved for too long, and print a clean shopping list.

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Quick start](#quick-start)
- [Workspaces](#workspaces)
- [Automatic library upgrades](#automatic-library-upgrades)
- [How your data is stored](#how-your-data-is-stored)
- [Browser support](#browser-support)
- [Documentation](#documentation)
- [Project layout](#project-layout)
- [Contributing](#contributing)
- [License](#license)

## Features

**Organise**

- Workspaces with their own sections, items and view settings, an Overview with totals for all of them, and one-step moves between workspaces
- Items grouped into sections and into status groups: To buy, Owned (good), Needs repair, To replace, Switched off
- Several photos per item, several providers per item, each with its own link, price and stock status
- Quantity, extra costs, percentage or fixed discounts, payment plans, weight, packed size and custom spec fields
- A grouped item editor with inline validation and one-line group summaries, and optional second names for local names or model numbers, with right-to-left support
- Guidance for new libraries, and search across all workspaces from the Overview

**Work quickly**

- Compact cards with one fixed size collapsed and one fixed size expanded, and a single actions menu
- Drag and drop to reorder, select mode for bulk changes, starred items that jump to the top
- A quick filter row with search, section chips and status chips, and a one-list layout that merges sections. Filters, sorting and layout are saved per workspace
- Undo and redo with a full action history, and custom keyboard shortcuts
- Reminders for items stuck in To buy or Needs repair for 30 days or more

**Get things out**

- Printable and shareable shopping list with configurable columns, copy as text, CSV, or a standalone page
- Export everything as JSON or CSV

**Looks and accessibility**

- Every piece of text keeps at least 4.5:1 contrast on the glass, checked from rendered pixels in every theme and mode, with solid panels when the system asks for reduced transparency

- A liquid glass interface: translucent, blurred panels over a soft backdrop that follows the theme, in five themes with light and dark mode
- Responsive layout with a slide-in sidebar on phones and 44 px touch targets
- Keyboard-accessible menus and dialogs, visible focus, reduced-motion support
- Works offline after the first visit: a small service worker caches the app, and your data stays in the browser or in your linked file

## Screenshots

| Overview of all workspaces | Dark mode |
| :---: | :---: |
| <img src="assets/screenshots/overview.webp" alt="Overview of all workspaces"> | <img src="assets/screenshots/hero-dark.webp" alt="Dark mode"> |

| Card details and actions menu | Shopping list |
| :---: | :---: |
| <img src="assets/screenshots/card-menu.webp" alt="Product card with details and the actions menu open"> | <img src="assets/screenshots/shopping-list.webp" alt="Shopping list dialog"> |

| Item editor | Automatic upgrade notice |
| :---: | :---: |
| <img src="assets/screenshots/item-editor.webp" alt="Item editor dialog"> | <img src="assets/screenshots/migration.webp" alt="Notice shown after an older library was upgraded"> |

<p align="center">
  <img src="assets/screenshots/themes.webp" alt="The five built-in themes" width="100%">
</p>

<p align="center">
  <img src="assets/screenshots/mobile.webp" alt="Inventory on a phone" width="240">
  &nbsp;&nbsp;
  <img src="assets/screenshots/mobile-nav.webp" alt="Workspace drawer on a phone" width="240">
</p>

## Quick start

### Use it online

Open the live demo, or deploy your own copy with [GitHub Pages](docs/DEPLOYMENT.md). The repository ships a sample `LIBRARY.json` with two workspaces, so the page opens with demo data. Replace that file with your own to make it yours.

### Use it locally

1. Download or clone this repository.
2. Serve the folder with any static server, for example:

   ```bash
   python3 -m http.server 8000
   ```

   Then open <http://localhost:8000>.
3. Or open `index.html` straight from disk. Browsers block loading `LIBRARY.json` automatically from `file://`, so the app asks you to pick the file instead. Everything else works.

### First run

1. Choose **Load an existing JSON file** or **Create a new one**.
2. Name your tracker and pick an icon, theme and currency label.
3. Click **Link LIBRARY.json** in a Chromium browser so edits are written straight to the file, or use **Save changes** to download an updated copy.

## Workspaces

The sidebar lists your workspaces. Click one to switch, the pencil to rename, duplicate or delete it, and **+** to add one. **Overview** shows owned value, value still to buy, totals and items needing attention for every workspace, and opens any of them.

To move items, use **Select items** then **Move to workspace…**, or open the three dots menu on a card. A toast offers Undo. Workspaces are addressable by link (`#/ws-id`), so the browser's back button works.

## Automatic library upgrades

When you open a library that was saved by an older version, Inventory detects its format, upgrades it in memory through a chain of migrations, keeps a backup of the original in your browser and offers it as a download, and tells you exactly what changed. Nothing is overwritten until you save. A file from a newer version is refused with a clear message instead of being silently damaged. Details are in the [data format guide](docs/DATA_FORMAT.md#upgrading-older-files).

## How your data is stored

| What | Where |
| :-- | :-- |
| Your inventory | One JSON file, `LIBRARY.json`, that you own |
| Photos | Embedded in the JSON, or in an `images/` folder next to the page |
| Unsaved edits | An autosave in your browser's local storage until the file is written |
| Pre-upgrade backup | Browser local storage, plus an optional download |
| Link to your file | A file handle kept in the browser's IndexedDB (Chromium only) |
| Hotkeys and tips | Browser local storage |

Nothing is uploaded anywhere. The page only requests its own `LIBRARY.json` from the same origin. Item links and remote image URLs are fetched by your browser only when you open or view them.

> [!WARNING]
> A public repository publishes every file in it. If your real inventory contains prices, photos or links you want to keep private, use a private repository, or keep your real `LIBRARY.json` out of the repository and link it from disk.

## Browser support

| Feature | Chrome, Edge, Opera, Brave | Firefox, Safari |
| :-- | :-: | :-: |
| Full app, workspaces, themes, shopping list, CSV and JSON export | Yes | Yes |
| Link a file and save edits in place | Yes | No, use Import and Save changes |
| Move photos into an `images/` folder | Yes | No |

## Documentation

| Document | Contents |
| :-- | :-- |
| [User guide](docs/USER_GUIDE.md) | Every feature, workflow and shortcut |
| [Data format](docs/DATA_FORMAT.md) | The `LIBRARY.json` schema, migrations and compatibility |
| [Deployment](docs/DEPLOYMENT.md) | GitHub Pages, other static hosts, custom domains |
| [Architecture](docs/ARCHITECTURE.md) | File layout, load order, storage keys, design decisions |
| [Design system](docs/redesign/DESIGN_SYSTEM.md) | Tokens, components and the principles behind the interface |
| [Troubleshooting](docs/TROUBLESHOOTING.md) | Common problems and fixes |
| [Roadmap and limits](docs/ROADMAP.md) | What is not done yet and where to extend it |
| [Redesign notes](docs/redesign/BASELINE.md) | Baseline record, card audit and UX review |
| [Changelog](CHANGELOG.md) | Release notes |

## Project layout

```text
Inventory/
├── index.html              Page generated from src/ (do not edit by hand)
├── src/                    index.template.html and partials/ (markup source)
├── css/                    tokens, base, layout, card, dialogs, overview and glass stylesheets
├── js/                     Numbered classic scripts, loaded in filename order
├── LIBRARY.json            Sample data with two workspaces, loaded on startup
├── images/                 Illustrations used by the sample data
├── favicon.svg
├── manifest.webmanifest
├── sw.js                   Service worker for offline use
├── 404.html
├── assets/                 Banner, logo, icons, social preview, screenshots
├── docs/                   User guide, data format, architecture, deployment
├── examples/               Standalone copy of the sample library
├── tests/                  Browser regression suite and fixtures
├── scripts/                build-html, check and build
└── .github/                Workflows, issue and pull request templates
```

There is no bundler and no module system to learn. Scripts are plain classic scripts that share one scope, exactly like the original single file, so the app also runs from `file://`.

## Contributing

Bug reports and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first. Edit the files in `src/`, `css/` and `js/`, run `npm run build:html`, then `npm run check` and `npm test` before you open a pull request. Report security problems as described in [SECURITY.md](SECURITY.md).

## License

Released under the [MIT License](LICENSE).
