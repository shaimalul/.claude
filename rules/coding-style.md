---
paths:
  - "**/*.ts"
  - "**/*.tsx"
  - "**/*.js"
  - "**/*.jsx"
  - "**/*.css"
  - "**/*.scss"
  - "**/*.html"
---

# Coding Style

## Single Source of Truth (SSOT) - CRITICAL

Owned by Single Source of Truth in `CLAUDE.md`. For TS/JS, derive types with `Pick`, `Omit`, `Type["property"]`, and enum value types with `(typeof ENUM)[keyof typeof ENUM]`.

## Architecture

Three-layer pattern — never skip layers:

- Frontend: UI Components → Hooks → Services
- Backend: Controller → Service → Repository (`layer-boundaries` and `no-data-access-in-controller` block a route or controller that reaches the database)
- Server state: React Query. App state: Context. Local state: useState/useReducer.

## Code Style

Naming: `isLoading`, `hasError` (booleans) | `handleClick` (handlers) | `useDataItems` (hooks) | `UPPER_SNAKE_CASE` (constants) | `PascalCase` (types, no `I` prefix)

The coding bans, the size and nesting limits, mutation of inputs, empty catches, and comments that narrate a change are checked by the lint hooks (`scripts/lint/`) on every edit; their messages say what to write instead. What no script can judge:

- Narrow `unknown` with a type guard before use
- Never mutate shared state; return new objects and arrays
- Organize files by feature or domain, not by type
- Validate user input at the boundary with a schema (zod). `validate-request-body` checks request bodies; query strings, params, and queue messages are yours

## Styling (CSS/SCSS)

Load `styling-rtl` before writing CSS or SCSS: it owns spacing variables, color and typography tokens, and logical properties for RTL. Which component to use and its props: `design-system-patterns`. How a page or component should look (type, color, space, surfaces, motion) so it does not read as AI-generated: load `ui-taste` before styling, and run its tells pass after.
