# Design system

## Identity

TabTidy's one recurring shape is the **browser-tab silhouette**: a rounded trapezoid. It's the logo (three tab strips filed in a diagonal step, the front one coral), the colour chips for collections, the folder tab on workspace cards, and the "confetti" in the popup hero, where each chip is one of your real open tabs, coloured by its predicted category. Pressing Tidy sends those chips into neat stacks, so the hero illustration is also the progress feedback.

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

- **Bricolage Grotesque** (variable): display only, for page titles, the hero line and big numbers. Tight tracking (−0.025 to −0.035em).
- **Geist** (variable): everything else. 14 px body in the app, 13 px secondary, 12 px meta. Tabular numerals for all counts.
- Both are bundled locally; nothing loads from a font CDN.

## Spacing, radius, depth

- 8 px base grid (Tailwind spacing).
- Radius by size: controls 8–10 px, buttons 10–12 px, cards 14–20 px, panels and dialogs 20–24 px.
- Two shadows only: `card` (hairline plus soft 8 px) and `pop` (menus, dialogs, toasts).

## Motion

- One orchestrated moment per surface: the hero confetti settling into stacks; preview rows arriving from a scattered pile.
- Everything else is a response to an action (expand, dialog open, toast) at 150–250 ms.
- `prefers-reduced-motion` and the in-app "Reduce motion" setting both cut durations to ~0.

## Icons

Lucide throughout; no emoji as functional icons. Favicons come from Chrome's cache with a lettered-tile fallback.

## Voice

Plain verbs, sentence case, specific. Buttons say what happens ("Group 20 tabs", "Close 2 tabs"); toasts use the same verb ("Closed 2 duplicate tabs"). Errors state what happened and what to do, and say when nothing was changed.
