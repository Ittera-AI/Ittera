# Landing page design system

Semi-brutalist: one fixed column grid, 1px rules, square corners, big condensed
display type against small text, large empty space. Motion is scroll-scrubbed
(GSAP ScrollTrigger + Lenis), never time-looped. Reference for feel: white-desert.com
(logic borrowed, not identity).

## Type ladder — big or small, nothing in between

| Class | Use | Face | Size | Tracking |
|---|---|---|---|---|
| `t-xl` | Hero, single statements, big figures | Archivo, wdth 62, wght 800, uppercase | clamp(56px, 12vw, 212px) | -0.028em |
| `t-l` | Section headings, names, stats | same | clamp(40px, 6.4vw, 116px) | -0.022em |
| `t-s` | All reading text (`t-s-strong` for titles) | Geist | 14px / 1.55 | -0.012em |
| `t-xs` | Labels, indices, buttons, meta | Geist Mono, uppercase | 11px | 0 |

No other text sizes. No tracked-out caps. No gradient text.

## Tokens (`.landing`, light / dark)

`--l-bg` bone #F3F1EC / #0C0B09 · `--l-ink` #141311 / #F2EDE8 · `--l-soft`, `--l-faint`
for secondary text · `--l-line` grid hairlines · `--l-rule` hard 1px rules ·
`--l-rule-soft` dividers · `--l-accent` bronze (text) and `--l-accent-fill` (fills),
rationed to indices, the typed hero line and the CTA hover.

## Layout

- `l-shell` = page width + gutter; `l-grid` = 12 columns that line up with the
  6 fixed hairlines (`GridLines`). Start text on a hairline.
- Sections have no backgrounds or borders of their own (`l-section` = vertical space
  only), so the page reads as one surface.
- Every section opens with `SectionLabel` (`[0n] — Name`).

## Motion rules

- All scenes go through `useLandingScene` (reduced-motion and breakpoint aware,
  auto-reverted). Helpers live in `src/lib/landing-motion.ts`:
  `scrubLines` (masked line reveal), `scrubRise`, `scrubExit` (content dissolves
  upward as it leaves, which is what blends one section into the next).
- Scrub everything to scroll; the only time-based animation is the hero intro.
- Pinned sequences (Features track, How it works) must keep a static fallback for
  `prefers-reduced-motion: reduce` (see `.l-steps`, `.l-hwrap` in `globals.css`).
- The only cursor-reactive effect is the light inside the hero dashboard window.
