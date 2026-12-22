# Contrast review — static token calculations
Ratios are approximations using OKLCH to linear sRGB with clipping and WCAG relative luminance; production browser rendering and gamut mapping still need QA. Existing tokens are unchanged. No new shadow, radius, palette or font.

| Pair | Minimum | Light | Dark |
|---|---:|---:|---:|
| foreground / background | 4.5 | 19.79 PASS | 18.96 PASS |
| foreground / muted | 4.5 | 18.15 PASS | 14.48 PASS |
| card-foreground / card | 4.5 | 19.79 PASS | 17.16 PASS |
| muted-foreground / background | 4.5 | 4.73 PASS | 7.63 PASS |
| muted-foreground / card | 4.5 | 4.73 PASS | 6.91 PASS |
| muted-foreground / muted | 4.5 | 4.34 FAIL | 5.83 PASS |
| primary-text / background | 4.5 | 4.99 PASS | 10.43 PASS |
| primary-text / card | 4.5 | 4.99 PASS | 9.44 PASS |
| primary-text / muted | 4.5 | 4.57 PASS | 7.97 PASS |
| primary-foreground / primary | 4.5 | 10.74 PASS | 10.74 PASS |
| good-foreground / good | 4.5 | 5.41 PASS | 8.22 PASS |
| warn-foreground / warn | 4.5 | 5.79 PASS | 8.30 PASS |
| bad-foreground / bad | 4.5 | 5.83 PASS | 7.19 PASS |
| field-border / background | 3 | 3.36 PASS | 4.36 PASS |
| field-border / card | 3 | 3.36 PASS | 3.94 PASS |
| field-border / muted | 3 | 3.08 PASS | 3.33 PASS |
| focus / background | 3 | 15.63 PASS | 10.99 PASS |
| focus / card | 3 | 15.63 PASS | 9.94 PASS |
| focus / muted | 3 | 14.33 PASS | 8.39 PASS |
| placeholder / card | 4.5 | 5.05 PASS | 7.10 PASS |

**One found issue:** existing muted-foreground on muted in light mode is 4.34:1. Do not use that pair for small/body text. This preview and identity-layer CSS use foreground on muted bands/status instead. Existing production surfaces using the pair need a targeted audit; no token change proposed.

Yellow on white is not a text color. Use primary-text for links and figures and primary-foreground on yellow fill. Keep a dark boundary on primary controls where needed, semantic text and aria-pressed/current for selected state, text on all statuses. Border token is decorative only; field-border for necessary control boundaries. Disabled controls are exempt from the WCAG contrast requirement, but give a readable explanation. Test hover, focus, active, disabled, chart marks, dark overlay and screen reader in the rendered application.
