# Landing page design system

Semi-brutalist: one fixed column grid, 1px rules, square corners, big condensed
display type against small text, large empty space. Motion is scroll-scrubbed
(GSAP ScrollTrigger + Lenis), never time-looped. Reference for feel: white-desert.com
(logic borrowed, not identity).

## Type ladder - big or small, nothing in between

| Class | Use | Face | Size | Tracking |
|---|---|---|---|---|
| `t-xl` | Hero, single statements, big figures | Archivo, wdth 62, wght 800, uppercase | clamp(56px, 12vw, 212px) | -0.028em |
| `t-l` | Section headings, names, stats | same | clamp(40px, 6.4vw, 116px) | -0.022em |
| `t-s` | All reading text (`t-s-strong` for titles) | Geist | 14px / 1.55 | -0.012em |
| `t-xs` | Labels, indices, buttons, meta | Geist Mono, uppercase | 11px | 0 |

No other text sizes. No tracked-out caps. No gradient text.

## Colour

Constants (`--c-*`) are set per theme; components only ever use the derived
`--l-*` tokens, never hex values.

| Role | Light | Dark | Contrast (WCAG 2) |
|---|---|---|---|
| Surface `--c-bg` | #F4F6F8 cool paper | #0C0E12 | |
| Ink `--c-ink` | #111419 | #EEF0F3 | 17.0 / 16.9 |
| Accent text `--c-acc` | #BA4300 | #FFAA6E | 5.0 / 10.3 |
| Accent text on an ink block `--c-acc-alt` | #FEA668 | #BA4300 | 9.6 / 4.7 |
| Signal fill `--c-fill` | #FB7111 | #FFAA6E | dark text on it 6.6 / 10.3 |

- Raised panels `--c-raised` #EAEDF1 / #15171C (ink on them 15.7:1) and the
  `--l-hatch` texture give depth inside a theme.
- Neutrals are slightly cool so the warm accent carries by temperature contrast;
  the same orange hue is used in both themes, lighter in dark mode.
- The page background never changes while scrolling. Light stays light, dark
  stays dark; variety comes from raised panels, hatching, contained ink or
  orange blocks (demo panel, calendar events, seat map) and motion.
- `--l-soft` (70% ink) and `--l-faint` (60% ink) are the only secondary text
  colours; both pass 4.5:1 on the base surface. Nothing lighter for text.
- Ratio of colour on the page, roughly 60 / 30 / 10: paper, ink (type, blocks,
  the demo panel), orange (indices, fills, the one thing that matters in a view).
- Run the numbers again (any WCAG calculator, APCA as a second opinion) if a
  constant changes.

## Layout

- `l-shell` = page width + gutter; `l-grid` = 12 columns that line up with the
  6 fixed hairlines (`GridLines`). Start text on a hairline.
- Sections have no backgrounds or borders of their own (`l-section` = vertical space
  only), so the page reads as one surface.
- Every section opens with `SectionLabel` (`[0n] - Name`).

## Motion rules

- All scenes go through `useLandingScene` (reduced-motion and breakpoint aware,
  auto-reverted). Helpers live in `src/lib/landing-motion.ts`:
  `scrubLines` (masked line reveal), `scrubRise`, `scrubExit` (content dissolves
  upward as it leaves, which is what blends one section into the next).
- Scrub everything to scroll; the only time-based animation is the hero intro.
  Hover feedback (`.l-row` ink flood, buttons) is the exception and stays under
  half a second.
- One change of pace per screen or two, so a long page does not settle into one
  rhythm: the cost calendar, the How it works product window, the module band (`ModuleMarquee`, position scrubbed,
  leans with scroll speed), sketches that build as each feature panel arrives,
  counting figures, the seat map and rotating stamp by the waitlist, the FAQ's
  rolling numeral, outlined display type in the finale. Each one carries content; none loops on its own.
- Pinned sequences (Lost week ledger, Features track, How it works) pin at their
  centre where they fit the viewport, and must keep a static fallback for
  `prefers-reduced-motion: reduce` (see `.l-steps`, `.l-hwrap` in `globals.css`).
- The only cursor-reactive effect is the light inside the hero dashboard window.

## Demo page (`/demo`)

Same tokens and type ladder as the landing page, inside `.landing`. The page is
the product: a slim bar, one line of intro, then `DemoWorkspace`, six steps
(Sync, Score, Plan, Repurpose, Publish, Learn), each with one action and a
one-line caption. Steps are a keyboard-navigable tab list; finished steps get
an orange check. Sample data lives in `src/components/demo/demo-data.ts`.

## Sign-in, waitlist and onboarding pages

Same tokens and type ladder, each page wrapped in `.landing`.

- `AuthPanel` is the one sign-in / create-account form, used by `AuthModal`
  (public pages) and `/login`. Keep both in sync by editing the panel only.
- `ApprovedAccessGate` wraps every page that needs an approved account (the
  `(product)` group and onboarding). It renders nothing until the session and
  waitlist approval are confirmed; signed-out visitors go home, unapproved
  accounts go to `/waitlist-status`. The real protection is on the API
  (`require_product_access`); the gate only decides what the browser shows.
- Unknown addresses render `app/not-found.tsx`.
- `AuthModal` locks the page with `lib/scroll-lock.ts` (stops Lenis and the
  page's own scroll) and marks itself `data-lenis-prevent`, so the wheel and
  touch scroll the dialog, never the page behind. The dialog fits the viewport
  (`.l-auth`, 100dvh minus a margin), tightens below 760px tall, becomes a bottom
  sheet under 640px wide, traps Tab and returns focus to the opener on close.
  The panel heading uses `t-l l-auth-title` (t-l held near its smallest size).
- `/auth/callback` finishes every return from Supabase: OAuth, email
  confirmation, password reset (shows a "Set a new password" form) and link
  errors. Tokens or errors that land on any other page are forwarded there.

## Legal pages (`/terms`, `/privacy-policy`)

Server-rendered, built on `components/legal/LegalPage.tsx`: key facts row,
an "In short" panel, numbered sections, and a contents list (sticky on wide
screens, a fold-out below `lg`). Long-form text uses `.l-legal` (68ch measure,
orange square bullets). `/privacy` is the signed-in privacy dashboard, which is
why the public policy lives at `/privacy-policy`. Keep the policy in step with
the code: a new kind of data or a new provider means updating it first.
