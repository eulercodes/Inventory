# Product card audit

Status: implemented in 1.1.0. Decisions taken: clicking the card expands details, price stays editable inline, and the on and off switch lives in the card menu as Count in totals. Cards are now about 360 px tall at rest.

Measured on the sample library at 1440 px wide. Every control below is rendered on every card.

## Size

| Measure | Value |
| :-- | :-- |
| Card size | 321 x 658 px (676 px with several providers) |
| Controls per card | 20 to 22 |
| Controls visible at rest | 11 to 13 |
| Controls hidden behind **Show details** | 8 (extra costs and discount) |

At this height only two rows of cards fit on a laptop screen, so a section of six items needs about two screens of scrolling.

## Everything rendered today

| Group | Element | Visible at rest | Needed at a glance |
| :-- | :-- | :-: | :-: |
| Header | Select checkbox (select mode only) | no | no |
| Header | Drag handle | yes | no |
| Header | Show details | yes | no |
| Header | Priority star | yes | sometimes |
| Header | On/Off switch | yes | no |
| Image | Photo carousel or placeholder | yes | yes |
| Title | Name | yes | yes |
| Title | Second name or note | yes | sometimes |
| Status | Acquired date line | yes | no |
| Status | Condition chip (owned items) | yes | yes |
| Status | Owned / To buy chip | yes | yes |
| Money | Payment method chip | yes | only when not cash |
| Money | Stock chip | yes | only when out of stock |
| Money | Price input | yes | yes |
| Money | Quantity stepper | yes | yes |
| Money | Total line, with the pre-discount price struck through | yes | yes |
| Details | Extra costs list and add form | no | no |
| Details | Discount type, value, clear | no | no |
| Footer | Provider select | yes | only with several providers |
| Footer | Edit | yes | no, once the card itself opens the editor |
| Footer | Delete | yes | no |
| Footer | Shop link | yes | sometimes |

## Findings

1. Four controls on the card edit the same thing as the editor (name, price, providers, payment). Inline editing of price and quantity is useful, the rest duplicates the editor.
2. Delete sits next to Edit with the same weight. One misclick starts a delete flow.
3. Stock and payment chips are always shown, so the cases that matter (out of stock, instalments) do not stand out.
4. Three different interaction patterns are mixed: toggles, chips that act as buttons, and text fields.
5. Status is communicated by a small chip and a card border. There is no text label for the group on the card itself.

## Proposed hierarchy (needs your decision)

**Always visible**

1. Image, with a shorter aspect ratio than today
2. Name, with the second name muted underneath
3. Price per unit and quantity as one line, for example `94 USD × 2`
4. Line total, with the struck-through original when a discount applies
5. Status chip with a text label
6. Warning badges only when relevant: out of stock, instalment plan, needs repair
7. A single **⋯** menu

**Behind the ⋯ menu:** Edit, Pin, Switch off, Move to section, Open shop link, Delete (in danger styling, with the existing confirmation).

**In an expandable details area:** providers and alternatives, extra costs, discount, specifications, acquired date, payment details, notes.

**Interactions**

- Clicking the card body toggles details. Buttons never trigger it.
- Price and quantity stay editable inline, since they are the most common edits.
- Drag handle appears on hover and in select mode, and always on touch screens.

Target height at rest is about 340 px, roughly half of today.

## Decisions needed before implementation

1. Should clicking the card open the full editor, or only expand the details?
2. Should price stay editable inline on the card?
3. Keep the On/Off switch visible, or move it into the ⋯ menu?
