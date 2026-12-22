# HIGHWAYLOT design brief

Brief for an outside designer. It covers what HIGHWAYLOT is, the design
rules we've settled on and why, what's fixed and what's open, and what we
need back. The current site is clean and readable, but bland. The job is to
give it character without breaking the rules below.

Screens of the current site are in `screens/`: each page on desktop in light
mode and on a phone in dark mode. A static partsLOT prototype is in
`../partslot/redesign-prototype/`. It's what pushed partsLOT's layout. Use it
for ideas, not for its colors.

---

## 1. What HIGHWAYLOT is

Free, honest car knowledge for people who don't know cars. There's no dealer
jargon, no sales pitch, and we don't sell cars or parts.

It's made of "LOT" products under one brand:

| Product | URL | What it does |
|---|---|---|
| **valueLOT** | `/value` | Gives a value range for your car from a short form or a VIN |
| **wikiLOT** | `/wikilot` | Used-car price guide: 25 makes and 90 models, value by year, NHTSA complaints and recalls |
| **partsLOT** | `/parts` | Takes you from a symptom ("clunk when turning") to its likely causes, the part, how to check it, and stores. Every fact is sourced |
| **Garage** | `/garage` | Your saved cars, active car, service log and saved parts, shared by every LOT product |

More LOT products will come, so the design must work as a system, not as
one-off pages.

**The feeling we want:** the authority people check *before* they buy, like
a good reference book or a consumer-testing magazine, not a store. Calm,
confident and evidence-first.

**Audience:** ordinary car owners and buyers, often not car people, mostly
on phones and often stressed (a strange noise, or a purchase decision).

## 2. Voice

- Plain words, short sentences. Say what it is, not what it's "powered by."
- Honest about uncertainty. "Fit not verified." "No data for this year."
  We never claim a precision we don't have.
- No hype, no urgency tricks, no fake scarcity, no "best deal" language.
- Taglines in use: "Free, honest car knowledge, no dealer jargon, no sales
  pitch." partsLOT: "Find the part through the problem."

## 3. Design rules we've settled on, and why

**What we tried before.** Earlier rounds invented the visuals from scratch:
an all-yellow landing page, three rounds of hero concepts, a dark "The
Highway" ink theme with a dashed yellow lane line, and diagonal splits. They
all missed, and the common factor was designing from nothing with no
reference to check against. So we rebuilt on a real design system:
**shadcn/ui (Nova preset, neutral base) on Tailwind v4**, with the brand
yellow as the *one* accent.

The rules that came out of that:

1. **Use the system, don't invent.** Use Nova's spacing scale, radius, type
   scale, shadows and components. Custom one-off values are what made the old
   rounds feel off.
2. **One accent: the brand yellow.** Yellow `#F5B700` (`--primary`) is for
   fills: buttons, the selected chart bar, meters, matrix cells, active-nav
   underline. Yellow text on white is unreadable (about 1.8:1), so accent text
   uses `--primary-text`, a darker amber (about 5:1 on white). Everything else
   is neutral gray.
3. **Tokens only, so light and dark both work.** Every color is a CSS
   variable in `src/index.css`. Dark mode follows the system setting, can be
   toggled and is remembered. Nothing hard-codes a color except the logo
   yellow.
4. **Geist for everything** (self-hosted, no third-party fonts). Small mono
   type for technical labels only: kickers, years, counts and codes.
5. **Honesty is visual.** Fit status, link-check status, data gaps and
   sources are shown as status pills and notes next to the figure they
   qualify. Missing data is drawn as missing, never as zero.
6. **Data shown as data.** Bar charts, a system × year matrix and big
   figures, rather than numbers buried in sentences.
7. **Images must be honest.** No AI-generated or stock photo may pass as a
   specific car or part. Representative photos must be labeled
   representative, and real photos need a license and a credit (rules in
   `../partslot/handoff-v0.1/spec/05_MODEL_AND_IMAGE_GUIDE.md`). The one
   illustration on partsLOT is captioned "Illustration · not a specific part."
8. **Accessibility is the baseline, not a nice-to-have.** WCAG AA contrast,
   a visible 2px focus ring, real labels, one H1 per page, landmarks and a
   skip link. It must work at 390px wide with no sideways scrolling.

The building blocks and page patterns are documented in
`../design-system.md` (Kicker, SectionRule, Panel, StatusPill, BarChart,
Matrix, FilterChips, Figure, Meter, and the garage pieces).

## 4. Current tokens (`src/index.css`)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--background` | `oklch(1 0 0)` white | `oklch(0.145 0 0)` | page |
| `--card` | white | `oklch(0.205 0 0)` | surfaces |
| `--muted` | `oklch(0.97 0 0)` | `oklch(0.269 0 0)` | header bands, tracks |
| `--foreground` | `oklch(0.145 0 0)` | `oklch(0.985 0 0)` | text |
| `--muted-foreground` | `oklch(0.556 0 0)` | `oklch(0.708 0 0)` | secondary text |
| `--primary` | `oklch(0.81 0.17 78)` ≈ `#F5B700` | same | accent fills |
| `--primary-text` | `oklch(0.55 0.15 70)` | `oklch(0.8 0.14 78)` | accent text |
| `--good` / `--good-foreground` | `#E7F0EA` / `#2F6B4F` | tinted green | verified, OK |
| `--warn` / `--warn-foreground` | `#FFF3D6` / `#7A5A00` | tinted amber | caution, not verified |
| `--bad` / `--bad-foreground` | `#FBE4E3` / `#A32D2D` | tinted red | failed, problem |
| `--radius` | `0.625rem` | same | |

**Logo:** a yellow shield with a navy outline and a dashed "lane line"
(`public/favicon.svg`), next to the wordmark HIGHWAYLOT in Geist semibold.

## 5. Why it reads as bland (our honest read)

- It's almost all gray on white (or gray on black) with one yellow. The
  accent is so restrained that it doesn't carry an identity.
- Every page uses the same flat header band (gray strip, H1, gray lede). No
  product has its own look.
- There's no imagery or illustration language. The brand shield is the only
  graphic.
- The type is correct but quiet: one family, modest sizes, little contrast
  between display and body.
- Nova defaults are correct, but they're also everyone's defaults.

## 6. What's open, and what's fixed

**Open: make it better here**
- An identity layer on top of Nova: display type sizes and weights, how
  headlines are set, rules and linework, texture, and how headers are built.
- A secondary palette for the LOT products (a sub-accent or tint each, say)
  that still reads as one brand. Propose values for both themes.
- An illustration or diagram language for car systems and parts (line
  drawings, exploded views) that can't be mistaken for photos of specific
  parts.
- The landing page and each product's page header.
- How data looks: charts, the matrix, figures and status pills.
- Motion: small and purposeful, and it must respect reduced-motion settings.
- Logo refinement (same shield idea) if you can make a strong case.

**Fixed: don't change**
- Honesty rules: fit and verification states, sources next to claims,
  missing data shown as missing, image labeling.
- Accessibility: AA contrast in both themes, focus ring, 390px with no
  overflow.
- Light and dark mode through tokens.
- No racing look, carbon fiber, heavy gradients, flashing deals or
  store-style clutter.
- Content, data and page structure. The site is prerendered for SEO, so
  headings, URLs and what each page says stay the same; style how it looks.
- Self-hosted fonts only (no Google Fonts CDN).
- Yellow stays the brand color.

**Ask us first.** These rules came from earlier attempts that missed.
- Relaxing "Nova defaults only," for example a second typeface for display
  headlines, custom spacing, or new radius or shadow values. We're open to
  it if it's the thing that fixes the blandness, but propose it, with
  reasons and mockups, rather than doing it silently.

## 7. What we need back

1. **Two or three directions** as mockups, each showing the landing page, a
   wikiLOT model page and the partsLOT car page, in light and dark, on desktop
   and phone.
2. For the chosen direction, a **token sheet**: colors as oklch values for
   both themes, the type scale, and any new radius, shadow or spacing values,
   ready to paste into `src/index.css`.
3. **Component specs** for the changed pieces: page header, cards, status
   pills, charts, buttons and chips, with all states (hover, focus, selected,
   disabled).
4. **Contrast check** results for every text/background pair you
   introduce.
5. If you propose an illustration style, **3–4 sample drawings** of real
   systems (front suspension, brake, CV axle), labeled as illustrations.

## 8. Technical notes for whoever builds it

- React 18, Vite, Tailwind v4, shadcn/ui (Nova), lucide icons, prerendered to
  static HTML (React hydration must match: no reading localStorage during
  render).
- Theme: `class="dark"` on `<html>`, set before first paint.
- Tokens: `src/index.css`. Building blocks: `src/lot/ui.jsx`. Pages:
  `src/App.jsx` (valueLOT, wikiLOT, shell) and `src/PartsLot.jsx`.
- Before shipping, every change is checked in both themes, at 390px and
  1280px, and for hydration errors.
