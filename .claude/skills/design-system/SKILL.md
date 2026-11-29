---
name: design-system
description: The house design system engine — design tokens (spacing, fluid Hebrew type scale, radius, elevation, motion durations, easings and springs, z-index, breakpoints), four ready themes matched to David's art directions, a generator that writes tokens.css (light/dark, reduced motion, optional Tailwind v4 @theme), a WCAG contrast gate, a visual specimen, and the rules for hierarchy, responsive layout, micro-interactions and accessibility. Use when starting the UI of any app, site or landing page, when adding or changing colours, type or spacing, or when a screen looks generic or inconsistent. Pick the direction first with `art-direction`.
---

# Design system

**The foundation is fixed; the direction changes per project.** `tokens/base.json` (space, type, motion, radius, elevation, layout) is shared. A theme in `tokens/themes/` sets only colour roles and the two typefaces. Never hard-code a colour, size, duration or easing in components: use the variables.

## 1. Start a project (2 minutes)
1. Choose the direction with `art-direction` (one line: "Direction: X, because Y. Not Z.").
2. Pick or create a theme:
   | Theme | Direction | Default |
   |---|---|---|
   | `editorial-noir` | David's barber brand (`david-brand`): cream, black, warm brown | light + dark |
   | `emerald-journey` | MY JOURNEY app palette (DECISIONS 28.11.2026) | dark |
   | `architectural-luxury` | charcoal, smoked glass, champagne gold | dark |
   | `apple-clean` | utility, booking, learning, forms | light + dark |
   New direction → copy the closest theme, keep **every role name**, change values, set `direction` to one honest sentence.
3. Generate:
   `node .claude/skills/design-system/scripts/build.mjs --theme <name|path> --out <project>/src/styles/tokens.css [--tailwind]`
   The build **refuses** to write a theme that fails WCAG AA (`scripts/contrast.mjs` lists every pair).
4. Look at it: copy `reference/specimen.html` next to the generated `tokens.css`, screenshot at 390×844 and 1440×900 with Playwright, and actually look at both images before building screens.

## 2. Colour roles (same names in every theme)
`bg` page · `surface` cards and grouped lists · `surface-2` wells, inputs, secondary buttons · `border` hairlines · `border-strong` input outlines (≥3:1) · `text` · `text-muted` (≥4.5:1, never lighter) · `accent` primary fill · `accent-hover` · `on-accent` label on accent · `accent-ink` accent-coloured text, links, icons (≥4.5:1) · `focus` focus ring (≥3:1) · `success` `warning` `danger`.
One accent per product. Status colours are for status only, never decoration.

## 3. Type
- Fluid scale from 360px to 1440px viewports (`--text-caption` … `--text-hero`), each with `--leading-*`, `--weight-*`, `--tracking-*`. Body is 16-17px, never smaller on phones.
- Two typefaces maximum: `--font-display` (editorial serif or the UI face) for display and titles, `--font-text` for everything else. Hebrew pairs: Frank Ruhl Libre / Assistant, Frank Ruhl Libre / Heebo, David Libre / Assistant. Self-host with `@fontsource` (no Google Fonts request at runtime) and `font-display: swap`.
- Hierarchy by size and weight contrast (display ≥ 3× body); colour is the last tool, not the first. Hebrew needs no negative tracking below title-2; keep `tracking-*` for Latin-heavy displays.
- Line length 45-75 characters (`--prose`). Numbers in tables: `font-variant-numeric: tabular-nums`.

## 4. Space, layout, responsive
- 4px grid: only `--space-*`. Related items 8-12px apart, groups 24-32px, sections 48-96px.
- Mobile first; breakpoints in `base.json` (480 / 768 / 1024 / 1440). Phone gutter 16px, desktop 32px, content max `--container`.
- RTL: `dir="rtl"`, logical properties only (`margin-inline-start`, `inset-inline-end`, `padding-block`), mirror directional icons (arrows, chevrons), never mirror logos, media controls or numbers.
- Grouped lists with `--hairline` separators, not a card per row. Touch targets ≥ `--touch-target` (44px). Respect `env(safe-area-inset-*)` in PWAs.

## 5. Motion and micro-interactions
- Durations: `--dur-micro` (press, toggle) · `--dur-fast` (hover, small reveal) · `--dur-base` (sheet, panel) · `--dur-slow`/`--dur-scene` (route, hero). Exits ~20% faster than entrances.
- Easing: `--ease-out` for entrances, `--ease-in` for exits, `--ease-spring-snappy`/`--ease-spring-gentle` (CSS `linear()` springs) for playful settles; JS springs (motion/react) for gestures and interruptible drags.
- Animate `transform` and `opacity` only. Press feedback `scale(0.97)` in `--dur-micro`. Stagger lists by `--stagger` (40ms), max ~6 items then fade the rest together.
- Reduced motion is automatic: the generated CSS collapses every `--dur-*` to 1ms. Do not add motion that bypasses the variables.
- For orchestration and polish use `choreograph`, `apple-design`, `emil-design-eng`, `vercel-react-view-transitions`.

## 6. Accessibility (non-negotiable)
Contrast is gated by the build. Also: visible `:focus-visible` ring with `--c-focus` and 2-3px offset; every control reachable and operable by keyboard; labels on every input; `aria-live` for async results; images have Hebrew `alt` (decorative: `alt=""`); no information by colour alone; `lang="he"` on the root. Full audit: `accessibility` skill.

## 7. Premium check before showing David (any "no" = fix first)
- One focal point per screen, one primary action, everything else visibly secondary?
- Real photography or a convincing render on every main screen (`premium-app`)?
- Every value comes from a token (search the diff for `#`, `px` and `ms` literals)?
- Empty, loading and error states designed, not default?
- Looks intentional at 390px and 1440px, in light and dark if both exist?
- Passes `impeccable` critique without "AI slop" flags (purple gradients, glow for nothing, emoji icons, centred everything, card per row)?
