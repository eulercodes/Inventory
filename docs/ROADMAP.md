# Roadmap and known limits

What the project does not do yet, and why. None of these block everyday use.

## Not done

| Item | Why it is open |
| :-- | :-- |
| Keyboard way to reorder sections and manual item order | Status changes, moves between sections and moves between workspaces already work from the keyboard. Only dragging to reorder needs a mouse |
| Currency per workspace | Currency, theme, icon and payment methods are shared by every workspace on purpose, so totals on the Overview add up. A per-workspace currency would need exchange rates |
| Stable ids for sections | Sections are matched by name inside a workspace. Renaming a section renames it everywhere, and names are unique per workspace. The file format would need a new version to change this |
| Right-to-left review of the sidebar and Overview | Item names and notes support right-to-left text. The page chrome is laid out left to right |
| Linked-file saving in Firefox and Safari | Those browsers do not offer the File System Access API. Use Import and Save changes |
| Automated tests for the linked-file save path | It needs a real file picker, which browsers do not allow automation to drive |

## Design limits worth knowing

- One user, one browser at a time. There is no sync. Open the same linked file in two tabs and the app asks which version to keep
- Photos embedded in the JSON make a large file. Move them to an `images/` folder from the quick menu in Chromium
- The glass look blurs what is behind each panel. Above 60 cards the cards switch to a lighter, unblurred version, and the system setting for reduced transparency turns blur off everywhere

## Where to start if you want to extend it

| Goal | Start here |
| :-- | :-- |
| New file format version | `js/05-migrate.js`, `js/02-constants.js`, `js/07-pricing-serialize.js`, then a fixture and a test |
| New theme | `css/tokens.css` (one accent per mode and the backdrop colors) and the theme list in `js/02-constants.js` |
| New dialog | A partial in `src/partials/`, styles in `css/dialogs.css`, and add it to the Escape list in `js/17-sections-files.js` |
| New card badge | `cardFlagsHtml` in `js/11-render.js` |
