# LOT design system

One system for HIGHWAYLOT and every LOT product (valueLOT, wikiLOT, partsLOT,
and whatever comes next). The aim: a calm, sourced reference that people
check before they buy, not a store trying to sell to them.

## Philosophy (unchanged)

- **shadcn Nova as the base.** We use its component library, spacing scale,
  type and radius. We don't invent styling values.
- **Geist** for everything, self-hosted. Mono (`font-mono`) only for small
  technical labels: kickers, years, counts, codes.
- **The brand yellow is the one accent.** Use `bg-primary` for fills (buttons,
  the selected bar, matrix cells, likelihood meters) and `text-primary-text`
  for accent text. Everything else is Nova grays.
- **Tokens, not colors.** Every color comes from `src/index.css`
  (`background`, `card`, `muted`, `border`, `foreground`, `muted-foreground`,
  `primary`, `good`/`warn`/`bad`), so light and dark mode both work with no
  extra code.
- **Honesty is part of the design.** Fit, verification and data gaps get
  visible status pills, and missing data is shown as missing, never as zero.

## Ideas taken from the partsLOT prototype

See `docs/partslot/redesign-prototype/`. We took its ideas, not its palette.

- The **selected vehicle is the centerpiece**: an identity card in the page
  header and an active car carried across every page.
- **Small mono kickers** over headings, hairline section rules, and generous
  editorial spacing.
- **Data shown as data**: year bar charts, a system × year matrix, and big
  figures instead of plain sentences.
- **Filterable directories** with status pills in place of plain lists.
- **One sculptural image, labeled honestly.** It's an illustration, not a
  specific part, per the image rules in
  `docs/partslot/handoff-v0.1/spec/05_MODEL_AND_IMAGE_GUIDE.md`.

## Building blocks (`src/lot/ui.jsx`)

| Component | Use |
|---|---|
| `Kicker` | Mono uppercase label above a heading or panel |
| `SectionRule` | Numbered section heading with a hairline (`n`, `title`, `lede`, `id`) |
| `Panel` | Bordered card surface with an optional kicker row |
| `StatusPill` | Tones `good`, `warn`, `bad`, `accent`, `neutral`, `outline`, for fit, link and data status |
| `BarChart` | Horizontal bars; `value: null` draws "no data", never zero; `onSelect` makes rows toggle buttons |
| `Matrix` | Table of rows × columns shaded by value in the accent; a dot means no value |
| `FilterChips` | Toggle-button filter row with counts |
| `Figure` | Big number with a kicker label and a note |
| `Meter` | 1–3 step meter (likelihood, confidence) |

## Garage (`src/lot/garage.js`, `src/lot/Garage.jsx`)

- `useGarage()` returns the cars, the active car, the service log and saved
  parts. It's shared by every page and synced across tabs.
- `useActiveCar()` returns the `[car, setCar]` pair partsLOT uses.
- `CarPicker`, `GarageButton` (top bar), `GarageSwitcher`, `LotCarStrip`
  (cross-product strip on model pages), and `GaragePage` at `/garage`.
- Stored in localStorage for now, with an empty server snapshot so
  prerendered HTML never mismatches. Accounts and server sync come later,
  per `spec/02_DIGITAL_GARAGE.md`.

## Rules for new LOT pages

1. Start from these blocks and the Nova components before writing new markup.
2. Use the page header pattern: breadcrumb, kicker, H1, lede, and an optional
   identity card on the right.
3. Number the sections with `SectionRule`, and keep the text to about 3xl
   width (reference pages up to 5xl).
4. Every figure needs its source and its limits right next to it.
5. Check both themes, a 390 px width, and React hydration (no #418 or #425
   errors).

## December 2026 handoff (outside designer)

Saved as delivered in `docs/design-handoff-2026-12/`. We took direction A
("Reference desk"). Applied:

- Home: left-aligned; one card each for valueLOT, wikiLOT and partsLOT, with
  the yellow fill only on "Get my estimate"; a Garage strip ("Saved on this
  device"). H1, title and meta unchanged.
- Nav: the current product is semibold, `text-primary-text`, yellow
  underline, `aria-current="page"`.
- Contrast: no `text-muted-foreground` on a `bg-muted` surface (4.34:1 in
  light mode). Use `text-foreground` there. The neutral pill follows this.
- Small text: 12px (`text-xs`) is the floor; no `text-[10px]`.
- Main actions on home are at least 44px tall (`min-h-11`).

Copy changes from the voice ledger were approved and applied: see
`docs/design-handoff-2026-12/COPY_PROPOSALS.md`.
