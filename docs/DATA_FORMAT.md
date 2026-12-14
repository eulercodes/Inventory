# Data format

Inventory keeps everything in one JSON file, `LIBRARY.json` by default. The app reads older and looser shapes, normalises them on load and writes the current format back. A complete working example is in [`examples/LIBRARY.sample.json`](../examples/LIBRARY.sample.json).

## Top level

| Key | Type | Description |
| :-- | :-- | :-- |
| `version` | number | File format version. Currently `9`. Older files are upgraded on load |
| `title` | string | Name shown in the sidebar and the tab |
| `emoji` | string | Up to four characters, used as icon and favicon |
| `theme` | string | `ocean`, `forest`, `sunset`, `lavender` or `graphite` (shown as Azure, Emerald, Crimson, Violet, Mono) |
| `mode` | string | `light` or `dark` |
| `currency` | string | Label shown next to prices. Free text, such as `USD` or `Toman` |
| `paymentMethods` | object[] | Instalment plans shared by all workspaces: `id`, `name`, `logoUrl` |
| `activeWorkspace` | string | `id` of the workspace that opens first |
| `workspaces` | object[] | The workspaces, in sidebar order |

Unknown keys at the top level, on workspaces and on items are preserved when the file is saved.

## Workspace

| Key | Type | Description |
| :-- | :-- | :-- |
| `id` | string | Unique within the file. Letters, digits, `_` and `-` |
| `name` | string | Shown in the sidebar. Unique, compared case-insensitively |
| `emoji` | string | Optional icon, up to four characters |
| `categories` | string[] | Section names in display order |
| `view` | object | Saved layout (`sections` or `combined`), filters including `categories`, sorting, stat cards and collapsed groups. Managed by the app |
| `items` | object[] | The items |

## Item

| Key | Type | Description |
| :-- | :-- | :-- |
| `id` | string | Unique within its workspace. Duplicates are repaired on load |
| `category` | string | Must be one of the workspace's `categories`. Missing values become `Other` |
| `nameEn` | string | Main name |
| `nameFa` | string | Optional second name or note |
| `count` | number | Quantity, at least 1 |
| `images` | string[] | URLs, relative paths such as `images/tent.svg`, or `data:` URIs. The first is the main image |
| `providers` | object[] | See below. When present, the active provider supplies price, link and stock |
| `primaryProviderId` | string | `id` of the active provider |
| `price` | number | Used only when there are no providers |
| `inStock` | boolean | Used only when there are no providers |
| `shop` | string | Link used only when there are no providers |
| `checked` | boolean | `true` when owned |
| `enabled` | boolean | `false` means switched off |
| `condition` | string | `good`, `repair` or `replace`. Meaningful only when `checked` is true |
| `acquiredAt`, `addedAt`, `conditionAt` | string | Dates as `YYYY-MM-DD` |
| `pinned` | boolean | Starred, so it sorts first in its section |
| `order` | number | Position, renumbered by the app |
| `purchase` | object | `{ "cash": true, "bnpl": ["<paymentMethod id>"] }`. Choosing an instalment plan turns `cash` off |
| `extraCosts` | object[] | `{ "id", "label", "amount" }` |
| `discount` | object | `{ "type": "percent" or "amount", "value": number }`. Percent is capped at 100 |
| `specs` | object | `weightKg`, `packed` (`l`, `w`, `h` in cm), `dimsUnpacked`, custom fields |

### Provider

```json
{ "id": "p-tent-1", "url": "https://example.com/shop/trailhead-ul2", "price": 289, "inStock": true }
```

### How totals are calculated

```text
line total = (price x count + sum of extra costs) - discount
```

A percent discount applies to the amount before the discount, and a discount can never push a line below zero.

## Status mapping

The status shown in the app is derived, not stored:

| `enabled` | `checked` | `condition` | Shown as |
| :-: | :-: | :-: | :-- |
| false | any | any | Switched off |
| true | false | any | To buy |
| true | true | `good` or empty | Owned, good |
| true | true | `repair` | Needs repair |
| true | true | `replace` | To replace |

## Upgrading older files

Every file is checked on load. The app reads the `version` number (a bare array or a file without one counts as version 0) and compares it with the version it writes.

| File version | What happens |
| :-: | :-- |
| Same as the app | Loaded as is |
| Older | Upgraded in memory through the migration chain below, then explained in a dialog |
| Newer | Refused with a message that names both versions. Nothing is changed |

| Step | From | To | What it does |
| :-: | :-: | :-: | :-- |
| 1 | 0 to 7 | 8 | Converts the older shapes: a bare array of items, `sections` instead of `categories`, and drops sections that no item uses |
| 2 | 8 | 9 | Moves `items`, `categories` and `view` into one workspace named Main and sets it as the active workspace |

Before any migration the app saves the original file text in browser storage under `inventory.backup.v<version>` and offers it as **Download backup** in the dialog. Nothing is written back to your file until you save, so closing the page without saving leaves the original untouched.

To add a migration in the future, append an entry to `MIGRATIONS` in `js/05-migrate.js`, raise `FILE_VERSION` in `js/02-constants.js`, update the writer in `js/07-pricing-serialize.js`, keep the previous version's file as a fixture in `tests/fixtures/` and add a test that opens it.

## Accepted legacy shapes

Inside each item the loader also understands `name`, `img`, `status`, `acquired`, `acquiredDate`, a single `shop` and `price` instead of providers, and loose cost fields such as `shippingCost` or `repairCost` (converted to extra costs). Free-text conditions such as "broken" or "fine" are mapped to the nearest condition.

## Validation

`npm run check` verifies that the sample library is valid JSON, that its version matches the app, that every item belongs to a declared section of its workspace, that ids are unique and that every local image exists.
