---
name: design-system-patterns
description: Design system usage patterns including component preference over native HTML, design tokens for colors and typography, RTL-safe styling, and component API conventions. Use when consuming or authoring design system components, applying tokens, or reviewing UI code for design system compliance.
user-invocable: false
---

# Design System Patterns

Enforced by the lint: `claude-rules/prefer-design-system-component` (a native `<button>`, `<input>`, `<select>`, or `<textarea>` in a project whose package.json depends on MUI, Chakra, Ant Design, Mantine, or Radix Themes; the message names the component), `claude-rules/css-modules-for-components` (a component importing a global stylesheet), and the `styling-rtl` CSS rules for tokens, spacing, and RTL. A project with no design system dependency uses native HTML with its own styling.

## Names Come From the Package

NEVER invent component names, prop names, or token names. Verify against the package before use: its `d.ts` exports, Context7 `query-docs`, or for an in-house system the component source. tsc catches a wrong component or prop and Sass a wrong `$token`, but a wrong `var(--token)` fails silently.

## Use the System Beyond Components

Before writing a layout wrapper, a guard, or a hook, check whether the system ships it: Flex/Stack/Grid with `gap`, page shells with header, tabs, and action slots, loading guards, error boundaries, debounce, element dimensions, media queries, popup positioning, download helpers. Importing it beats reimplementing it (SSOT).

```tsx
// Bad - hand-rolled screen shell
<div className={styles.page}>
  <div className={styles.pageHeader}><div className={styles.pageTitle}>Reports</div></div>
  <TabBar>...</TabBar>
</div>

// Good - the system's screen compound component
<Screen>
  <Screen.Header title="Reports">
    <Screen.Tabs><TabBar>...</TabBar></Screen.Tabs>
  </Screen.Header>
  <Screen.Content>...</Screen.Content>
</Screen>
```

Mantine: use the component made for the thing (`ThemeIcon`, `NavLink`, `Divider`, `Tooltip`, `Tabs`, `Spotlight`), configured through props and the theme, never restyled inside. Check each API against the project's Mantine version.

## Typography on System Components

Design system components carry their own typography. NEVER re-apply a typography mixin to an element the system already renders and styles - it is redundant and drifts from the system.

Standalone text uses the system's typography component (Mantine: `Title`, `Text`; MUI: `Typography`) before a raw element plus mixin.

## Authoring Components

- Match the system's existing prefix or namespace
- Variants are typed props, not style overrides
- The root element takes `className`; nested parts take a `customStyles` slot map, one documented escape hatch per slot:

```tsx
interface CardProps {
  className?: string;
  customStyles?: { header?: string; body?: string; footer?: string };
}

<div className={classNames(styles.card, className)}>
  <div className={customStyles?.header}>{header}</div>
  <div className={customStyles?.body}>{children}</div>
</div>
```
