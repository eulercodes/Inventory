# Baseline record

This record describes the app before the card redesign (release 1.0.2). The card redesign shipped in 1.1.0 and the full interface redesign with workspaces in 2.0.0; see the changelog.

Reference point for the workspaces and UX redesign. Compare every later change against this.

| Item | Value |
| :-- | :-- |
| Release | 1.0.2 (app unchanged since 1.0.1) |
| `index.html` SHA-256 (first 16) | `e790bbfd45c4d3bf` |
| `index.html` size | 404,411 bytes source, about 313 KB minified |
| File format version | 8 |
| Sample library | `LIBRARY.json`, 16 items, 4 sections, 2 payment methods |
| Recorded totals | Owned 936, To buy 531.15, Total 1,467.15, Extra costs 17, Discount total -26.85, Needs attention 2, Weight 3.35 kg, Volume 9.02 L |
| Browser used | Chromium 158 |

Create the branch and tag the baseline in your clone:

```bash
git checkout main
git tag -a v1.0.2 -m "1.0.2"
git checkout -b feat/workspaces-and-ux
```

## Automated checks

| Command | What it does |
| :-- | :-- |
| `npm run check` | Static validation of the project and the sample data |
| `npm run build` | Production build into `dist/` |
| `npm test` | 16 browser regression tests against the real page |

`npm test` needs Chromium once: `npx playwright install chromium`.

## Workflows covered by `npm test`

| Area | Covered |
| :-- | :-- |
| Boot | Sample loads, title shown, no console errors |
| Totals | Owned and Total match the recorded baseline |
| Items | Add, edit, delete with undo, mark owned, change quantity |
| Persistence | Autosave offered after reload, restore, keep file |
| Import and export | JSON export, re-import round trip, legacy array-shaped file, malformed file rejected |
| Output | Shopping list includes wanted items and excludes owned and switched-off items |
| Bulk | Select two items and delete them |
| Display | Dark mode toggle, 390 px viewport without horizontal overflow |

## Not covered yet

Add these before Phase 3 changes the data model.

- Linked file handle and the File System Access save path (Chromium only, needs a real picker)
- Reminders dialog contents and the 30 day rule
- Drag and drop reordering and status changes
- Providers, extra costs, discounts, payment plans and spec editing in the editor
- Image upload and moving images to a folder
- Hotkey customisation and the history dialog
- Large library performance

## Known issues in the baseline

None found in the checks above. Record anything that fails later here, so it is not blamed on the redesign.

## Manual check log

| Check | Result |
| :-- | :-- |
| Desktop 1440 x 900 | Renders correctly, no console errors |
| Mobile 390 x 844 | Renders correctly, no horizontal overflow |
| Light and dark | Both render |
| Five themes | All five render |
