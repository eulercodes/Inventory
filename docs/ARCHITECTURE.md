# Architecture

## Goals

- One file that works when copied anywhere
- No server, no account, no build step required to use it
- Your data stays in a plain JSON file you can read, diff and back up
- Old files keep working

## Structure of `index.html`

The file has three inline parts, in this order:

1. **`<style>`**: design tokens as CSS custom properties, one block per theme and mode, then layout and components. Themes override variables such as `--accent`, `--bg` and the two shadow colours, so a component is written once and works in every theme.
2. **`<body>`**: static shell only: header, toolbar, quick menu, and every dialog. Cards and lists are rendered by script into `#content`.
3. **`<script>`**: all behaviour, roughly in this order: constants and normalisation, persistence, rendering, dialogs, drag and drop, shopping list, boot sequence, history and hotkeys.

## Data flow

```text
LIBRARY.json ──parse + normalise──▶ state ──render()──▶ DOM
      ▲                               │
      └──── serialize + write ◀── persist (debounced 500 ms)
```

- `parseLibrary` accepts current and legacy shapes and returns a normalised state. Unknown keys are kept in `extra` objects and written back.
- `serializeForFile` produces the current format (`FILE_VERSION`).
- `render` rebuilds the visible sections and cards from state. Derived values such as price, link and stock come from the active provider (`syncDerived`).

## Boot sequence

1. Restore a linked file handle from IndexedDB, if the browser supports it and permission is still granted.
2. Otherwise fetch `./LIBRARY.json` from the same origin.
3. Look for a browser autosave and offer to restore it if one exists.
4. If nothing loads, show the welcome dialog.

## Storage

| Store | Key | Purpose |
| :-- | :-- | :-- |
| localStorage | `gearTracker.autosave.v2:*` and `gearTracker.autosave.index.v2` | Unsaved edits, per library title |
| localStorage | `gearTracker.autosave.v1` | Read once for migration from older versions |
| localStorage | `gearTracker.tipsSeen.v1` | Whether the tips dialog was shown |
| localStorage | `inventory.hotkeys.v1` | Custom shortcuts |
| IndexedDB | `gearTracker.handles` | The File System Access handle of the linked file |

The `gearTracker` prefix comes from the project's earlier name. It is kept on purpose: renaming the keys would orphan every existing user's autosaves and linked file. Do not change these keys without a migration.

## Browser capabilities

| API | Used for | Fallback |
| :-- | :-- | :-- |
| File System Access (`showOpenFilePicker`) | Linking and saving in place | Import, then **Save changes** downloads a copy |
| File System Access (`showDirectoryPicker`) | Moving photos to `images/` | Feature is hidden or explains the limit |
| IndexedDB | Remembering the linked file | Pick the file again |
| `fetch` of `./LIBRARY.json` | Automatic load when hosted | Welcome dialog |

## Design decisions

- **A single file.** Easy to copy, email, archive and audit. The cost is size; the Pages build minifies it.
- **Neumorphic styling with variables.** A theme is a handful of variables, so new themes are cheap.
- **Safe rendering.** User text is escaped before it is placed in markup, and direction is set with `dir="auto"`.
- **Tolerant loader, strict writer.** Reading accepts old shapes. Writing always emits one canonical shape.
- **No telemetry, no third-party requests.**

## Build and release

`scripts/check.mjs` validates the project. `scripts/build.mjs` copies the site into `dist/`, fills in `__SITE_URL__` and minifies `index.html` with `html-minifier-terser`. GitHub Actions runs both on every push to `main`.
