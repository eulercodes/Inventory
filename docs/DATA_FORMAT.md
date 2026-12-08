# Data format

Inventory keeps everything in one JSON file, `LIBRARY.json` by default. The app reads older and looser shapes, normalises them on load and writes the current format back. A complete working example is in [`examples/LIBRARY.sample.json`](../examples/LIBRARY.sample.json).

## Top level

| Key | Type | Description |
| :-- | :-- | :-- |
| `version` | number | File format version. Currently `8`. Older files are upgraded on load |
| `title` | string | Name shown in the header and the tab |
| `emoji` | string | Up to four characters, used as icon and favicon |
| `theme` | string | `ocean`, `forest`, `sunset`, `lavender` or `graphite` (shown as Azure, Emerald, Crimson, Violet, Mono) |
| `mode` | string | `light` or `dark` |
| `currency` | string | Label shown next to prices. Free text, such as `USD` or `Toman` |
| `categories` | string[] | Section names, in display order |
| `paymentMethods` | object[] | Instalment plans: `id`, `name`, `logoUrl` |
| `view` | object | Saved filters, sorting, stat cards and collapsed groups. Managed by the app |
| `items` | object[] | The items |

Unknown keys at the top level and on items are preserved when the file is saved.

## Item

| Key | Type | Description |
| :-- | :-- | :-- |
| `id` | string | Unique. Duplicates are repaired on load |
| `category` | string | Must be one of `categories`. Missing values become `Other` |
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

## Accepted legacy shapes

To keep old files working the loader also understands `name`, `img`, `status`, `acquired`, `acquiredDate`, a top-level `sections` array, a single `shop` and `price` instead of providers, and loose cost fields such as `shippingCost` or `repairCost` (converted to extra costs). Free-text conditions such as "broken" or "fine" are mapped to the nearest condition.

## Validation

`npm run check` verifies that the sample library is valid JSON, that its version matches the app, that every item belongs to a declared section, and that every local image exists.
