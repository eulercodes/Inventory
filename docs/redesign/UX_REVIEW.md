# UX review

Update for 2.0.0: the review below led to replacing the soft shadow style with the flat, bordered design described in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). The note about rejecting a flat style applied to the 1.2.0 pass, where the soft identity was kept. Request from the owner: the interface should look entirely different.

A design review of the interface using the UI/UX Pro Max rule set (github.com/nextlevelbuilder/ui-ux-pro-max-skill). The skill is a local search tool over style, color, typography and UX guideline data. Its output is treated as advice, checked against this product, and applied only where it fits.

## What was rejected

| Suggestion | Reason |
| :-- | :-- |
| Landing page pattern ("Product Demo + Features") | Inventory is a working tool, not a marketing page |
| Glassmorphism, flat design, handwritten or teal and orange palettes | The soft, tactile identity is established and users know it. Blur and transparency would also reduce contrast on dense data |
| Web fonts | The app has no network dependencies by design |

## What was applied

| Rule | Priority | Change |
| :-- | :-- | :-- |
| Contrast 4.5:1 for text | Accessibility | Measured every text node in all five themes and both modes. No failures. Semantic colors were chosen to pass |
| Control boundaries 3:1 | Accessibility | Neumorphism has a high accessibility risk because controls rely on shadows. Form fields now have a visible border token |
| Keyboard navigation and labels | Accessibility | Card menu follows the menu pattern with arrow keys and Escape. The details area is a labelled, focusable region |
| Touch targets | Touch | 44 px targets on coarse pointers, 8 px gaps |
| Reserve space | Performance | Fixed card sizes remove layout jumps when badges or names change |
| Compact labels stay on one line | Layout | Badges never wrap. Extra badges become a counted chip |
| Minimum text size | Typography | 12 px floor for interface text |
| Semantic color tokens | Color | Success, warning, danger and info tokens drive every status color |
| Motion conveys meaning, reduced motion respected | Animation | Details fade in for 160 ms and are disabled when reduced motion is requested. Height is never animated |
| Progressive disclosure | Forms | Price and quantity stay on the card. Rarely used fields live behind Details |

## Left for later

- Keyboard-reachable drag and drop alternative for reordering
- A visible focus ring audit across every dialog
- Right-to-left review of the card layout
