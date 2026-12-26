---
name: styling-rtl
description: CSS/SCSS conventions with RTL support, logical properties, and design tokens. Use when writing CSS/SCSS styles, implementing RTL support with logical properties, applying design tokens, or fixing mobile web behavior (viewport height, input zoom, tap flash or delay, safe areas, pull-to-refresh).
user-invocable: false
---

# Styling & RTL Conventions

Enforced by the lint on every .css/.scss file and every styled-components or emotion template (`claude-rules/styled-css`): `css/logical-properties` (physical longhands, and shorthands whose left and right differ), `css/no-raw-color`, `css/no-px-spacing`, `css/no-raw-font-size`, `css/no-100vh`; on JS style objects, `claude-rules/logical-style-properties`. Their messages name the fix. This skill holds what they cannot decide.

## Tokens

ALWAYS verify the exact token name exists in the design system source before using it. Do not guess based on naming patterns.

```scss
// Bad - plausible names the palette does not have
background: colors.$white;  // the palette exposes $gray-0
color: colors.$black;       // the palette exposes $gray-100
```

- Spacing and typography come from the project's own scale: find its naming (`--space-md`, `spacing.$md`, `t-heading-3`) before writing a value
- A value the scale lacks gets a named variable next to its use (`$tooltip-offset: 12px;`), never a raw literal

## RTL Beyond Properties

- Name props, variables, and classes by `start`/`end`, not `left`/`right` (`paddingEnd`, `.align-start`), so the API means the same in both directions
- Things that show direction mirror under `:dir(rtl)`: arrows, chevrons, progress, `translateX` motion, a `linear-gradient(to right, ...)` that means "forward". Logos, media controls, code, and charts with a time axis do not
- Inside a `[dir]` or `:dir()` override, physical properties are the point; the lint skips them there

## Mobile Web

Adapted from Emil Kowalski's `mobile-native` skill (MIT, https://github.com/emilkowalski/skills, commit `cdc447a`). Hover gating and press feedback live in `ui-taste` Craft Floor; tap targets in `accessibility-patterns`.

| Symptom | Fix |
| --- | --- |
| Full-height layout clipped by the URL bar | `100dvh` for app shells, modals, drawers; `100svh` for heroes that must not jump while scrolling |
| Gray or blue flash on tap | `-webkit-tap-highlight-color: transparent`, and give the control its own `:active` state |
| The page zooms into a focused input | Input font size at least 16px. Keep pinch-zoom: never `user-scalable=no` or `maximum-scale=1` |
| A tap feels late | `touch-action: manipulation` on buttons and links; feedback on pointer-down |
| Pull-to-refresh hijacks an app view | `overscroll-behavior: none` on `html, body` for app views; `contain` on inner scrollers. Keep it where refresh is welcome |
| Content hides under the notch or home bar | `viewport-fit=cover` in the viewport meta, then `padding-block-end: env(safe-area-inset-bottom, 0px)` on fixed bars |
| A long press selects button text | `user-select: none` on controls only, never on `body` |
| A horizontal carousel blocks vertical scroll | `touch-action: pan-y` on the swipe surface; prefer `scroll-snap-type: x mandatory` |
| Touch detected by user-agent sniffing | `(hover)` and `(pointer)` media queries |

Check touch, keyboard, and safe areas on a real phone (the dev server by IP, Safari remote devtools). Device emulation does not reproduce them.

## Selectors

- One class per element, locally scoped in a `.module.scss`. Style the element through its own class, not through a parent's element selector (`.container span`), so a markup change does not restyle it
