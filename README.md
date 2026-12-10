<div align="center">

<img src="assets/banner.svg" alt="Inventory: one HTML file for your gear, prices and shopping lists" width="100%">

<br>

[![Deploy to GitHub Pages](https://github.com/eulercodes/Inventory/actions/workflows/pages.yml/badge.svg)](https://github.com/eulercodes/Inventory/actions/workflows/pages.yml)
[![Checks](https://github.com/eulercodes/Inventory/actions/workflows/ci.yml/badge.svg)](https://github.com/eulercodes/Inventory/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-1d4ea8.svg)](LICENSE)
![Dependencies: none](https://img.shields.io/badge/dependencies-none-17703f)
![Single file](https://img.shields.io/badge/app-single%20HTML%20file-5b3cc4)

**[Live demo](https://eulercodes.github.io/Inventory/)** · **[User guide](docs/USER_GUIDE.md)** · **[Data format](docs/DATA_FORMAT.md)** · **[Deploy your own](docs/DEPLOYMENT.md)**

</div>

<p align="center">
  <img src="assets/screenshots/hero-light.png" alt="Inventory in light mode, showing totals and item cards" width="100%">
</p>

Inventory is an offline-first tracker for the things you own and the things you still want to buy. The whole app is one HTML file. Your data lives in one JSON file that you control. There is no server, no account, no build step and no dependency.

Track each item with photos, several shops per item, prices, quantities, extra costs, discounts, payment plans and condition. See running totals at a glance, get reminders when something has sat unresolved for too long, and print a clean shopping list of everything left to buy.

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Quick start](#quick-start)
- [How your data is stored](#how-your-data-is-stored)
- [Browser support](#browser-support)
- [Documentation](#documentation)
- [Project layout](#project-layout)
- [Contributing](#contributing)
- [License](#license)

## Features

**Tracking**

- Items grouped into sections and into status groups: To buy, Owned (good), Needs repair, To replace, Switched off
- Compact cards that show price, quantity, total and status, with details on demand and one actions menu
- Clear status colors: green for owned, amber for attention, red for destructive actions and replacements
- Several photos per item, with a lightbox and a main image
- Several providers per item, each with its own link, price and stock status
- Quantity, extra costs (shipping, repair, customs), percentage or fixed discounts
- Payment methods per item: cash or one or more instalment plans
- Weight, packed size and custom spec fields, with weight and volume totals
- Optional second name for local names or model numbers, with full right-to-left support

**Workflow**

- Drag and drop to reorder items and sections, or to change status
- Select mode for moving, re-statusing and deleting many items at once
- Star items you need now so they jump to the top of their section
- Undo and redo with a full action history
- Custom keyboard shortcuts, with `/`, `n`, `z` and `Shift` + `z` set up by default
- Filters, sorting and search over name, price range and status
- Reminders for items stuck in To buy or Needs repair for 30 days or more

**Output**

- Printable and shareable shopping list with configurable columns
- Copy the list as text, download it as CSV, or download it as a standalone page
- Export the whole inventory as JSON or CSV

**Polish**

- Five themes (Azure, Emerald, Crimson, Violet, Mono), each with light and dark modes
- Responsive layout that works on phones
- Keyboard-accessible dialogs, focus handling and reduced-motion support
- Works fully offline once loaded

## Screenshots

| Dark mode | Shopping list |
| :---: | :---: |
| <img src="assets/screenshots/hero-dark.png" alt="Dark mode"> | <img src="assets/screenshots/shopping-list.png" alt="Shopping list dialog"> |

| Item editor | Filters and sorting |
| :---: | :---: |
| <img src="assets/screenshots/item-editor.png" alt="Item editor dialog"> | <img src="assets/screenshots/filters.png" alt="Filters and sorting dialog"> |

| Card menu | Reminders |
| :---: | :---: |
| <img src="assets/screenshots/card-menu.png" alt="Product card with its actions menu open"> | <img src="assets/screenshots/reminders.png" alt="Reminders dialog"> |

| Hotkeys |
| :---: |
| <img src="assets/screenshots/hotkeys.png" alt="Hotkeys dialog" width="50%"> |

<p align="center">
  <img src="assets/screenshots/themes.png" alt="The five built-in themes" width="100%">
</p>

<p align="center">
  <img src="assets/screenshots/mobile.png" alt="Inventory on a phone" width="280">
</p>

## Quick start

### Use it online

Open the live demo, or deploy your own copy in a few minutes with [GitHub Pages](docs/DEPLOYMENT.md). The repository ships a sample `LIBRARY.json`, so the page opens with demo data. Replace that file with your own to make it yours.

### Use it locally

1. Download or clone this repository.
2. Serve the folder with any static server, for example:

   ```bash
   python3 -m http.server 8000
   ```

   Then open <http://localhost:8000>.
3. Or open `index.html` straight from disk. Browsers block loading `LIBRARY.json` automatically from `file://`, so the app asks you to pick the file instead.

### First run

1. Choose **Load an existing JSON file** or **Create a new one**.
2. Name your tracker and pick an icon, theme and currency label.
3. Click **Link LIBRARY.json** in a Chromium browser so edits are written straight to the file, or use **Save changes** to download an updated copy.

## How your data is stored

| What | Where |
| :-- | :-- |
| Your inventory | One JSON file, `LIBRARY.json`, that you own |
| Photos | Embedded in the JSON, or in an `images/` folder next to the page |
| Unsaved edits | An autosave in your browser's local storage until the file is written |
| Link to your file | A file handle kept in the browser's IndexedDB (Chromium only) |
| Hotkeys and tips | Browser local storage |

Nothing is uploaded anywhere. The page only requests its own `LIBRARY.json` from the same origin. Item links and remote image URLs are fetched by your browser only when you open or view them.

> [!WARNING]
> A public repository publishes every file in it. If your real inventory contains prices, photos or links you want to keep private, use a private repository, or keep your real `LIBRARY.json` out of the repository and link it from disk.

## Browser support

| Feature | Chrome, Edge, Opera, Brave | Firefox, Safari |
| :-- | :-: | :-: |
| Full app, themes, shopping list, CSV and JSON export | Yes | Yes |
| Link a file and save edits in place | Yes | No, use Import and Save changes |
| Move photos into an `images/` folder | Yes | No |

## Documentation

| Document | Contents |
| :-- | :-- |
| [User guide](docs/USER_GUIDE.md) | Every feature, workflow and shortcut |
| [Data format](docs/DATA_FORMAT.md) | The `LIBRARY.json` schema, with examples |
| [Deployment](docs/DEPLOYMENT.md) | GitHub Pages, other static hosts, custom domains |
| [Architecture](docs/ARCHITECTURE.md) | How the single file is organised, storage keys, design decisions |
| [Troubleshooting](docs/TROUBLESHOOTING.md) | Common problems and fixes |
| [Redesign notes](docs/redesign/BASELINE.md) | Baseline record and card audit for the workspaces redesign |
| [Changelog](CHANGELOG.md) | Release notes |

## Project layout

```text
Inventory/
├── index.html              The whole app: markup, styles and script
├── LIBRARY.json            Sample data loaded on startup
├── images/                 Illustrations used by the sample data
├── favicon.svg
├── manifest.webmanifest
├── 404.html
├── assets/                 Banner, logo, icons, social preview, screenshots
├── docs/                   User guide, data format, architecture, deployment
├── examples/               Standalone copy of the sample library
├── scripts/                check.mjs (validation) and build.mjs (Pages build)
├── tests/                  Browser regression suite and fixtures
└── .github/                Workflows, issue and pull request templates
```

## Contributing

Bug reports and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first. Run `npm run check` before you open a pull request. Report security problems as described in [SECURITY.md](SECURITY.md).

## License

Released under the [MIT License](LICENSE).
