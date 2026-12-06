# Design system

## Identity

TabTidy's one recurring shape is the **browser-tab silhouette**: a rounded trapezoid. It's the logo (three tab strips filed in a diagonal step, the front one coral), the colour chips for collections, the folder tabs on workspace cards and popup tiles, and the strip of chips in the popup hero, where each chip is one of your real open tabs, coloured by its predicted category. Pressing Tidy slides those chips into clusters, so the hero illustration is also the progress feedback.

Everything else stays quiet: paper and ink, one accent, generous spacing.

## Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| paper / `--tt-bg` | #FAF8F3 | #18171D | Page background |
| surface | #FFFFFF | #211F27 | Cards, panels |
| ink / `--tt-fg` | #24232B | #F3F0E9 | Text |
| muted | #6F6B76 | #AAA6B0 | Secondary text |
| line | #E8E5DF | #312F38 | Borders, dividers |
| coral | #FF725E | same | The single action colour: primary buttons, logo, badges for things needing attention |
| cobalt | #526BFF | #7D8EFF | Focus rings, selection, switches, links |
| lavender / mint / butter | #DCD5FF / #CDE9D5 / #F5DDAA | same | Category tints and small accents only (search highlight is butter) |

Category colours mirror Chrome's nine group colours (tuned in `components/ui/tokens.ts`) so the UI matches the tab strip.

## Type

- **Archivo** (variable, with a width axis): every statement. Condensed and black (`.display-x`, 62% width, weight 900) for oversized numerals, page titles and the landing headlines; slightly wider (`.display`, 78%, weight 800) for headings and group names; normal width for small kickers such as section numbers.
- **Geist** (variable): everything you read. 14 px body in the app, 13 px secondary, 12 px meta. Tabular numerals for counts.
- Tight condensed tracking is balanced with a little extra word spacing so large lines don't run together.
- Both are bundled locally; nothing loads from a font CDN.

## Editorial system

- Section numbers (`01`–`06`) mark the workspace page's sections and the landing page's story, followed by a 2 px ink rule.
- Colour is used as flat fields: ink hero blocks, cobalt and ink bands, pastel tiles and workspace cards that carry their own folder tab.
- Real screens are set like printed plates: slightly rotated, overlapping coloured tab shapes, with hard offset shadows in a pastel.
- A faint paper grain sits under everything.

## Spacing, radius, depth

- 8 px base grid (Tailwind spacing).
- Radius by size: controls 8–10 px, buttons 10–12 px, cards 14–20 px, panels and dialogs 20–24 px.
- Two shadows only: `card` (hairline plus soft 8 px) and `pop` (menus, dialogs, toasts).

## Motion

- One orchestrated moment per surface: in the popup, your real tabs (as coloured chips) slide from a jumble into clusters while tidying; on the landing page, a scrambled tab strip sorts itself into named groups; preview rows arrive from a scattered pile.
- Everything else is a response to an action (expand, dialog open, toast) at 150–250 ms.
- `prefers-reduced-motion` and the in-app "Reduce motion" setting both cut durations to ~0.

## Icons

Lucide throughout; no emoji as functional icons. Favicons come from Chrome's cache with a lettered-tile fallback.

## Voice

Plain verbs, sentence case, specific. Buttons say what happens ("Group 20 tabs", "Close 2 tabs"); toasts use the same verb ("Closed 2 duplicate tabs"). Errors state what happened and what to do, and say when nothing was changed.
