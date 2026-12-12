# Design system

The interface is liquid glass over a quiet, neutral structure. Panels are translucent and blurred, so the soft colored backdrop shows through. Color in the content is reserved for meaning: the accent marks what you can act on and where you are, and the semantic colors mark status. Everything is driven by variables in `css/tokens.css`, and the glass material lives in `css/glass.css`.

## Principles

1. Neutral surfaces, one accent. Text is near-black or near-white. The accent colors links, the active workspace, primary buttons and focus.
2. Status is never color alone. Every status has a label or icon next to its color.
3. Depth comes from the glass material: translucency, backdrop blur, a bright specular edge on top and a soft colored shadow. Content inside a panel stays flat.
4. Controls look like controls. Fields have a border that meets 3:1 contrast against their surface.
5. Reserve space. Cards have two fixed sizes, so nothing shifts when badges or names change.
6. Touch first where it matters. Coarse pointers get 44 px targets.

## Tokens

| Group | Tokens |
| :-- | :-- |
| Surfaces | `--bg` canvas, `--panel` raised surface, `--panel-2` subtle fill, `--input-bg`, `--img-bg` |
| Text | `--text`, `--sec`, `--muted` (all at least 4.5:1 on their surfaces) |
| Lines | `--border`, `--field-border` (3:1 or more) |
| Accent | `--accent`, `--primary`, `--primary-hover`, `--primary-text`, `--accent-soft`, `--focus` |
| Status | `--success`, `--warning`, `--danger`, `--info` with `-soft` and `-tint` variants |
| Shape | `--radius-sm` 6, `--radius` 10, `--radius-lg` 14, `--radius-xl` 18 |
| Elevation | `--shadow`, `--card-shadow`, `--card-hover-shadow`, `--raise`, `--raise-lg`, `--modal-shadow` |
| Layout | `--sidebar-w` 264 px, `--card-h` 372 px, `--details-h` 296 px |
| Glass | `--glass-tint`, `--glass-tint-strong`, `--glass-tint-soft`, `--glass-sheen`, `--glass-edge`, `--glass-line`, `--glass-shadow`, `--glass-blur`, `--glass-sat` |
| Backdrop | `--ambient-a` to `--ambient-d`, set per theme and mode |

## Themes

A theme sets one accent color and the text color used on top of it. Neutrals are shared.

| Theme | Key in the file | Light accent | Dark accent |
| :-- | :-- | :-: | :-: |
| Azure | `ocean` | `#2457d6` | `#7ca2ff` |
| Emerald | `forest` | `#047857` | `#3ddc97` |
| Crimson | `sunset` | `#c4244a` | `#ff7a93` |
| Violet | `lavender` | `#6a3fd8` | `#b49bff` |
| Mono | `graphite` | `#1f2937` | `#e2e8f0` |

## Components

| Component | Notes |
| :-- | :-- |
| Sidebar | Brand, Overview, workspace list with counts, dark mode switch. A drawer under 960 px |
| Header | Page title and item count, link and save buttons, one bordered strip of totals. Compacts when scrolled |
| Buttons | Default, primary, warn (danger), attention, linked. 36 px high. Icon buttons are 32 px |
| Cards | 14 px radius, 1 px border. Status shown as a chip with text. Pinned, owned, repair and replace states tint the border |
| Chips and flags | 12 px text, pill shape, status colors with labels |
| Menus | Bordered popover, 12 px radius. Arrow keys, Home, End and Escape |
| Dialogs | 16 px radius, one title, actions in a footer row. Bottom sheets under 600 px |
| Floating add button | Opens a labelled menu, not an icon-only fan |
| Toasts | Bottom center, colored left edge for success, error and info |

## Glass rules

| Rule | Reason |
| :-- | :-- |
| Panels use a tint of at least 60 percent opacity, and menus, dialogs and toasts at least 84 percent | Text stays readable wherever the backdrop is brightest |
| Text contrast is measured from rendered pixels with the text hidden | Translucent panels cannot be checked from color values alone |
| Blur is applied to the outer panel only | A blurred panel inside another blurred panel stops seeing the page behind it |
| The dialog scrim dims but does not blur | The dialog itself carries the blur |
| `prefers-reduced-transparency` and missing `backdrop-filter` switch to solid panels | Accessibility and older browsers |
| Motion uses springy easing only when the system allows motion | Respects `prefers-reduced-motion` |

## Overview

The Overview is built from three parts: a hero panel with the total value across workspaces and an owned versus to buy bar, one card per workspace, and a Needs attention list. Workspace cards have one fixed structure (header, thumbnails, donut with three money lines, status chips) so they line up. The list beside them stays in view while you scroll and opens the item in its workspace.
