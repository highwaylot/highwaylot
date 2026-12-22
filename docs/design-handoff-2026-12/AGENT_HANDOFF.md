# HIGHWAYLOT distribution agent — design and editorial handoff

**Priority: adopt one system across LOT products, not a new site build.** Read original-brief.md and this handoff before editing. Current repository is not included in this package. The attached design brief is authoritative. All new prose and layout decisions are proposals for owner review.

## 0. What to open
- preview.html: offline reference with two directions × three pages × two themes × two viewport caps (24 selectable combinations). Open directly in a browser. This is a visual/code specimen, not a live site; mock values are missing, not fabricated. The standalone uses the local Geist family if installed, otherwise a system fallback; production uses the existing self-hosted Geist Variable. The desktop cap reaches 1280 only on sufficiently wide displays; phone cap is 390. No actual 24 static screenshots or hydration tests are included.
- tokens-index.reference.css: verbatim supplied tokens, **reference only**, do not overwrite src/index.css.
- tokens.json: selected existing tokens and reusable design decisions.
- highwaylot.css: optional Tailwind v4 identity classes for existing React components, scoped; verify against project build before use.
- current-components.reference.md: supplied component inventory.
- HIGHWAYLOT_VOICE_LEDGER.md: character, phrase rules, evidence states, copy recipes, source ledger, agent prompt and QA.
- RESEARCH_AND_ATTENTION.md and attention.js: research-backed design hypotheses and optional privacy-minimizing study adapter; not enabled or connected to analytics.
- CONTRAST_REPORT.md and contrast_check.py: reproducible calculation, one pre-existing pair needs avoidance.

## 1. Pick a direction

**A: Reference desk (recommend).** Left-aligned hierarchy; neutral open first screen, large but restrained Geist semibold heading; three product cards in reading order. Only valueLOT CTA is filled on home (existing emphasis and a reversible hypothesis). The others have visible outlines. After selecting partsLOT, the primary action depends on state; not every section or card gets a yellow button. Product identity comes from context and task, not a different color. Thin section lines, concise ledes, larger number figures and evidence beside values.

**B: Field index.** Same tokens and scale; more compact cards, muted framed header, technical context and slightly stronger lines. A more technical reference treatment, likely worth testing on partsLOT and mechanic flows. No new palette or font. Pick one hierarchy per surface after comprehension testing; avoid mixing because it looks different.

We intentionally propose no secondary brand palette or image style. Retain existing shield and labeled illustration. No need for stock photography; photos are useful only with proper licensing and accurate representation. Do not change Nova values, logo, or palette without approval.

## 2. Map the proposed identity onto real components (do not rebuild)
- Read src/index.css, actual Nova component styles, src/lot/ui.jsx and route components first. Identify actual components and current props; no assumed exports or signature changes.
- Add scoped styles/classes in a reviewable PR or fold into existing components using Tailwind utilities. Keep current semantic DOM, H1 and route content. Use existing Kicker, SectionRule, Panel, StatusPill, BarChart, Matrix, FilterChips, Figure, Meter.
- src/App.jsx: home, shell, valueLOT /value, wikiLOT /wikilot, Garage /garage. src/PartsLot.jsx: /parts routes. Preserve all deep routes, breadcrumbs, site nav, canonical URLs, metadata, data, source notes, prerendered markup and internal links.
- Garage components live in src/lot/garage.js and src/lot/Garage.jsx. Reuse useGarage, useActiveCar, CarPicker, GarageSwitcher, GarageButton, LotCarStrip. No parallel vehicle state. Preserve empty SSR snapshot and localStorage synchronization. Do not promise account sync.
- Home should make value, wiki and parts findable with a single actionable label each; Garage is helpful context, not a forced registration. Show active vehicle where relevant and change it explicitly. If shared vehicle chooser proposed on home, integrate existing picker after owner approval; never place a mandatory filter in front of free browsing.
- Product routes: vehicle identity first; configuration, value/part/symptom result next; uncertainty and source adjacent; details lower. Keep model and vehicle pages fully readable as prerendered SEO references.
- Copy in the prototype is specimen copy. Do not adopt new headings, reorder existing SEO content or replace existing source/data with placeholders. Implement no invented product functionality. For new voice copy, use ledger and return diff for approval.

## 3. Universal component contracts

| Component | Default | Hover / active / selected | Focus / disabled / empty |
|---|---|---|---|
| Header | H1 text-3xl mobile / text-4xl desktop, semibold, short lede, breadcrumb, optional existing active-car card | Navigation selected: font-semibold, text-primary-text and yellow underline, aria-current | Native links; visible 2px focus; skip link |
| Primary button | Nova primary, yellow fill dark text, min-h-11 proposed; one per decision area | Keep contrast; use existing Nova state or visible inset/border, never add new color | 2px var(--focus), disabled native, explanatory text outside, loading prevents duplicates |
| Secondary button | Nova outline, neutral background, var(--field-border) if control boundary required | Muted hover with foreground text | Same visible focus and disabled |
| Tertiary link | text-primary-text, underline | underline emphasis | real anchor for navigation, focus visible |
| Panel/card | bg-card, border-border, rounded-lg, p-4/p-6, default Nova shadow only | If whole panel is actionable, one real link/button, no nested click targets | Cards not made interactive by styling alone; empty state inside |
| Status pill | Existing tones good/warn/bad/neutral/outline/accent | Not interactive unless it is a separate actual control | Literal status words + date/source; use foreground on muted surfaces, no color-only meaning |
| Filter chip | Outline with readable label and count where valid | Selected visibly distinct outline/weight, aria-pressed; allow clear | Native button and focus ring; disabled when genuinely unavailable |
| Chart | Existing BarChart and Matrix, tabular labels and source | Selected with primary fill and text/selection state | Keyboard if interactive; values available as text/table; null/unknown separate visual, never zero |
| Figure | 30/36px, semibold, tracking-tight, tabular-nums, primary-text for emphasis | Not an interactive graphic | Value scope, units, source and limits next to figure |
| Form | Real visible labels and semantic required fields; control border var(--field-border) | Selected controls visibly labeled | Error text associated via aria-describedby; preserve entered values; avoid hidden placeholders as labels |
| Theme | Existing html.dark and system preference | User can change remembered preference | Pre-first-paint initialization; no localStorage reads during render |

Use 12px only for nonessential technical/source labels where legibility remains; 14px labels and 16px body, essential notes never microscopic. No new type scale. Use existing spacing/radii. Design for 44px comfortable targets, keep actual WCAG 2.2 AA minimum and exceptions in view. Avoid yellow on white text. On muted light bands use foreground, not muted-foreground for small text (calculated 4.34:1). See contrast report.

## 4. Implementation order and data guardrails (ranked)

1. **Protect existing functionality and source integrity** — route/prerender regression tests, shared vehicle identity, null values, evidence states and provenance. No change to datasets without owner review.
2. **Universal design layer** — tokens unchanged, correct Geist weights, page/header hierarchy, buttons, card styles, dark and light, focus and mobile.
3. **Homepage action flow** — valueLOT/wikiLOT/partsLOT and Garage; no obstacles before core task.
4. **Trust and editorial voice** — normalize status meanings, evidence notes and source dates; review fact-bearing copy against ledger. No marketplace checkout implied; it is a reference linking to retailers.
5. **Durable Garage context** — active vehicle and service log shared by LOT products, explicitly local until account sync is built; export/delete/privacy features reviewed before shipping.
6. **Fitment and source architecture** — stable internal vehicle and part IDs, authorized ACES/PIES mapping when licensed, source-level fitment restrictions, independent link/price/availability checks. Keep private VIN separate from public model ID and SEO paths.
7. **Mechanic workflow** — configuration, part number and compatibility evidence; summarized export, no invented diagnosis. Validate actual shop workflow with interviews.
8. **Search quality** — unique useful model/part pages, no doorway pages, no scaled thin copy, accurate canonicals, sitemaps, truthful structured data, declared source coverage.
9. **48–72-hour data sweep** — authorized feeds/APIs and rate limits; queue stale/conflicting records, review critical claims manually. This package does not schedule jobs.
10. **Attention research and iteration** — opt-in testing, task completion/comprehension over click maximization, no hidden gaze or user identity capture.

## 5. Acceptance and deployment gate

- Baseline screenshot before edits and screenshot comparisons of home, wiki model, parts vehicle at 1280/390 and both themes; test 320 and other widths as extra coverage. Verify every state, visual overflow, browser font requests local only, no external tracking.
- Confirm headings/content/routes and prerender data match before/after; robots/canonical/links unchanged, no route churn. Verify no React hydration mismatches and theme first paint correct. Preserve the original shadcn and Garage hooks.
- Check tab order, screen reader labels, focus, accessible name, keyboard chip/links, 200% zoom, reduced motion, AA contrast and no chart-only meaning. Audit actual muted-on-muted pair and correct via existing foreground token.
- Real source claims/citations and retailer status are correct; missing data is not invented; no sample copy or data in production; no image mislabeling.
- Require owner approval for altered SEO copy or new typography/radii/shadows/palette. No automatic live deployment from this package. Return a component-by-component diff, verified screenshots, actual test results, remaining risks and rollback details.

## 6. Copy-paste implementation prompt

Implement HIGHWAYLOT's reusable identity layer on the existing React 18/Vite, Tailwind v4 and shadcn Nova neutral codebase. Read original-brief.md, current-components.reference.md, tokens.json, highwaylot.css, preview.html, CONTRAST_REPORT.md and HIGHWAYLOT_VOICE_LEDGER.md. Recommend Reference desk (A), compare B during review, and preserve the current source, routes, headings, data, self-hosted Geist Variable, yellow brand tokens, theme logic and Garage state. Map style changes onto existing components, not a separate replacement app. Add clear partsLOT entry to home, keep three unmistakable actions, yellow primary at the primary decision only. Preserve valid sourcing, date, fitment uncertainty, null data, accessible labels, 2px focus, 390px layout, both themes and prerender hydration. Do not add colors, fonts, fictional listings, unsupported copy, automatic tracking, or new radius/shadow tokens. Use voice ledger as editorial rules; return copy changes separately for approval. Keep the preview's sample data out of production. Run build and accessibility checks and manually verify screenshots; do not claim verification until observed. Report all assumptions, remaining tests and any change to approved constraints; stop and request before relaxing them.
