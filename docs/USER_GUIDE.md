# User guide

This guide covers every part of Inventory. For a short introduction, see the [README](../README.md).

## Contents

- [Concepts](#concepts)
- [Workspaces](#workspaces)
- [Getting started](#getting-started)
- [Working with items](#working-with-items)
- [Sections and status groups](#sections-and-status-groups)
- [Totals](#totals)
- [Filters, sorting and search](#filters-sorting-and-search)
- [Select mode](#select-mode)
- [Undo, redo and history](#undo-redo-and-history)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Shopping list](#shopping-list)
- [Reminders](#reminders)
- [Import and export](#import-and-export)
- [Photos](#photos)
- [Saving](#saving)
- [Appearance](#appearance)

## Concepts

| Term | Meaning |
| :-- | :-- |
| Workspace | A separate list with its own sections, items and view settings |
| Item | One thing you own or want to buy |
| Section | A group you define, such as Camping or Kitchen |
| Status | Where an item stands: To buy, Owned (good), Needs repair, To replace, or Switched off |
| Provider | A shop that sells an item, with its own link, price and stock status |
| Library file | The JSON file that holds all your data, `LIBRARY.json` by default |

## Workspaces

The sidebar on the left lists your workspaces. On a phone it opens from the menu button.

| Action | How |
| :-- | :-- |
| Switch | Click a workspace. The address changes to `#/workspace-id`, so the browser back button returns to the previous one |
| Create | Click **+** next to Workspaces, or **New workspace** on the Overview |
| Rename, change icon, duplicate, delete | Hover a workspace and click the pencil |
| Overview | Click **Overview** for owned value, value to buy, totals and items needing attention across all workspaces |
| Move items | **Select items**, tick items, **Move to workspace…**. Or open a card's three dots menu and choose **Move to workspace…**. A toast offers Undo |

A workspace name must be unique. You cannot delete the last workspace. Sections, filters, sorting and display settings belong to one workspace. Currency, theme, icon and payment methods are shared by all of them.

## Getting started

On first launch the app asks where your data lives.

- **Reconnect to the last file** appears when the browser still remembers a file you linked before.
- **Load an existing JSON file** opens a file you already have. Older files are upgraded automatically, nothing is discarded, and a dialog lists what changed and offers a backup download.
- **Create a new one** asks for a name, an icon, a theme and a currency label, then starts with one empty workspace named Main.

When the page is served together with a `LIBRARY.json`, that file loads automatically.

## Working with items

Open the quick menu (the round `+` button at the bottom right) and choose **Add new item**, or press `n`. You can also click the **Add item** tile in a section. The editor is split into groups, and only the name is required.

| Group | Contents |
| :-- | :-- |
| Basics | Name (required), second name or note, section, quantity |
| Photos | Upload photos or paste links. Click a photo to make it the main image |
| Price and shops | A price, used until you add a shop. Shops, each with a link, a price and a stock flag. The card shows the active shop, and you can switch it from the card |
| Status and payment | Condition, acquired date and payment methods. Closed for a new item and opened automatically when the item has data |
| Specifications | Weight, packed size and your own fields. Same behavior |

Each group header shows a short summary, so you can see what an item has without opening everything. A missing name is shown right under the field. If you add an item that already exists in the section, the app asks whether to merge the shops into the existing item or add it separately.

### The card

All cards share one fixed size, and all expanded cards share a second fixed size, so rows stay aligned. Long names are cut off with an ellipsis (the full name is in the editor), and the details area scrolls if an item has many extra costs.

A card shows the photo, name, price, quantity, line total and status. Warning badges appear only when something needs attention: Out of stock, No price, Needs repair, To replace, Instalments and Switched off. Price and quantity are editable right on the card.

Click a card, or its **Details** button, to expand it. The expanded area holds the acquisition date and condition, payment method and stock chips, extra costs such as shipping or repair, a discount as a percentage or fixed amount, and the provider picker.

The **⋯** menu on a card has **Edit**, **Specifications** (weight, packed size and custom fields), **Open shop**, **Count in totals** (the on and off switch) and **Delete**. It works with the keyboard: arrow keys move, Escape closes.

### Status

- The chip next to **Edit** flips an item between To buy and Owned.
- Click the status chip on an owned item to cycle through good, needs repair and to replace.
- **Count in totals** in the card menu keeps an item on the list without planning to buy it. Switched-off items are excluded from totals and from the shopping list.
- Star an item that is in To buy to pin it to the top of its section.

## Sections and status groups

Create sections from the quick menu with **Add new section**. Drag the grip handle on a section to reorder sections. Drag a card to reorder items, or drop it onto a status group such as Needs repair to change its status. You can collapse a single status group, or every group at once with **Collapse all**.

## Totals

The cards at the top show owned value, value still to buy, overall total, extra costs, discount total, items needing attention, total weight and total volume. The weight and volume cards tell you how many items are missing data. Use the display settings button next to **Collapse all** to choose which cards are visible and how volume is calculated.

## Finding things across workspaces

On the **Overview**, the search box looks through every workspace at once. Results show the workspace, section and price, and clicking one opens the item in its workspace. `Esc` clears the search.

## Finding things

Under the toolbar, the quick filter row narrows the list as you type or click.

| Control | What it does |
| :-- | :-- |
| Search box | Matches name, second name, note and section. `Esc` clears it. Press `/` anywhere to jump to it |
| Section chips | Click one or more sections to show only those. **All sections** resets. Each chip shows how many items the section has |
| Status chips | To buy, Owned, Needs repair, To replace. **Hide switched off** hides items you switched off |
| By section / One list | By section shows each section as its own block. One list merges everything into one list, keeps the status groups and tags each card with its section |
| Clear filters | Appears when anything is filtered |

These choices belong to the workspace and are saved in the library file. When nothing matches, the list says so and offers **Clear filters**.

## Filters, sorting and search

Open **Filters & sorting** or press `/` to jump to search. You can filter by text, price range and status, show or hide switched-off items, and sort items and sections by different criteria. Your choices are saved in the library file, so they come back next time.

## Select mode

Click **Select items**, or hold `Ctrl`, `Cmd` or `Shift` while clicking a card, to start selecting. Then tick several cards. The bar at the bottom lets you mark them as owned, move them to another section, set a status, delete them, clear the selection or leave select mode.

## Undo, redo and history

After a deletion or a quick status change, a toast offers **Undo** for a few seconds. Independently of that, press `z` to undo and `Shift` + `z` to redo. **Hotkeys** also opens the full action history.

## Keyboard shortcuts

Defaults:

| Key | Action |
| :-: | :-- |
| `/` | Jump to search |
| `n` | Add an item |
| `z` | Undo |
| `Shift` + `z` | Redo |

Open **Hotkeys** to add your own. Each shortcut can run any action in the list: search and filters, adding items and sections, card actions (edit, delete, star, change status, change quantity, open the shop link), selection, scrolling and jumping between sections, opening the shopping list, toggling dark mode, saving, linking a file, and opening help or the history. Shortcuts that browsers reserve, such as `Ctrl` + `T`, cannot be assigned. Shortcuts are stored in your browser, not in the library file.

## Shopping list

**Shopping list** collects everything that is switched on and not yet owned.

- Choose which columns appear: names, picture, shop link, weight, dimensions, quantity, price per unit, extra costs and total.
- Choose a layout: tick boxes, grouping by section, totals at the bottom.
- Choose how a link is shown: the full link or only the shop's domain.
- Output with **Print**, **Copy as text**, **Download CSV** or **Download page**. The downloaded page is a standalone HTML file you can send to someone.

## Reminders

The bell in the quick menu lists items that have been in To buy or Needs repair for 30 days or more, so nothing gets forgotten. The badge on the bell shows how many there are.

## Import and export

The quick menu offers:

- **Export JSON** and **Import JSON**
- **Export inventory as CSV**
- **Reload from file**, which discards what is on screen and reads the linked file again
- **Reset all acquired**, which turns every owned item back into To buy

## Photos

Photos you upload are resized and embedded in the JSON. For a large library, use **Move images out of the JSON into a folder** in the quick menu. Choose the folder that contains `index.html` and the app writes the pictures to `images/` and replaces the embedded copies with relative paths. This needs a Chromium browser. Commit the `images/` folder together with `LIBRARY.json` when you publish.

## Saving

Edits are saved about half a second after you stop typing. What happens depends on your browser:

| Situation | Behaviour |
| :-- | :-- |
| File linked (Chromium) | Changes are written straight into the file. The note beside the link button shows the last save time |
| Not linked | Changes are autosaved in this browser. Use **Save changes** to download an updated `LIBRARY.json` |
| File changed outside the page | You are asked whether to keep your version or load the file |
| Autosave found at startup | You are asked whether to restore it or keep the file as it is |

## Appearance

**Dark mode** at the bottom of the sidebar toggles light and dark. The theme (Azure, Emerald, Crimson, Violet or Mono), the icon, the name and the currency label are set in the title editor (the pencil next to the name) and are stored in the library file.
