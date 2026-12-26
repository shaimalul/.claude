---
name: accessibility-patterns
description: WCAG 2.1 AA accessibility judgment for semantic HTML, ARIA, keyboard navigation, focus management, live regions, contrast, and motion. Use when implementing accessible UI components, adding ARIA attributes, keyboard navigation, or focus handling, or reviewing for WCAG 2.1 AA compliance.
user-invocable: false
---

# Accessibility Patterns

Enforced by lint on every edit, so this skill does not restate them: the jsx-a11y recommended set (`alt-text`, `anchor-is-valid`, `click-events-have-key-events`, `no-static-element-interactions`, `label-has-associated-control`, `no-redundant-roles`, `role-has-required-aria-props`, `role-supports-aria-props`, `tabindex-no-positive`, `no-autofocus`, and the rest), `jsx-a11y/no-aria-hidden-on-focusable`, `jsx-a11y/anchor-ambiguous-text`, and `claude-rules/` `label-in-name`, `icon-button-needs-name`, `dialog-has-name`, `button-has-type`, `invalid-field-links-error`, `no-onclick-navigation`. The checks see DOM elements; a design-system component is checked through its own source.

What follows needs judgment.

## Semantics

- Use the native element before a role: `<button>`, `<a href>`, `<dialog>`, `<nav>`, `<main>`, `<ul>`. A role is for a widget HTML has no element for (tabs, tree, combobox)
- One `<main>` and one `<h1>` per page. Headings go down one level at a time; pick the level from the outline, not the font size
- A `<nav>` or `<section>` that repeats on the page gets an `aria-label` that tells it apart ("Main", "Breadcrumbs")

## Accessible names

- A component that can render icon-only takes an `aria-label` prop and requires it when there is no visible label. The lint sees `<button><CloseIcon /></button>`, not a component whose label prop is empty at runtime
- An `aria-label` replaces all content of the element. On a link or button that wraps several facts (status, count, date), drop `aria-label` and let the content speak, or compose the label from every fact. A label built from variables starts with the visible text (WCAG 2.5.3)
- `aria-disabled="true"` keeps a control focusable so a tooltip can say why it is off; `disabled` removes it from the tab order. Use `aria-disabled` when the reason matters, and block the action in the handler

## Keyboard and focus

- A custom widget follows the WAI-ARIA Authoring Practices keys: arrows move inside tabs, menus, listboxes, and grids; Enter and Space activate; Escape closes a dialog or menu
- A composite widget is one tab stop: roving `tabIndex` (0 on the active item, -1 on the rest), arrows move it
- A modal dialog traps focus, sets `aria-modal="true"`, moves focus inside on open (the first field, or the title with `tabIndex={-1}`), and returns focus to the trigger on close. Prefer the design system's modal or a focus-trap library over a hand-written trap
- A non-modal dialog (a popover with fields) does not trap focus and has no `aria-modal`
- Focus stays visible: removing the outline needs a replacement of at least 3:1 contrast, shown on `:focus-visible`
- The app shell has a skip link to `<main>` as the first focusable element
- After a route change or after deleting the focused row, move focus to a sensible place (the new page heading, the next row); never leave it on `<body>`

## Live regions

- `role="status"` (polite) for results, saves, and empty states that appear after an action; `role="alert"` (assertive) only for errors that block the user
- The region exists in the DOM before its text changes. A region mounted together with its message is often not announced: render the empty container, then fill it
- An empty state inside an accordion, tab panel, or filtered list goes in `role="status"`, so "No items" is announced when it appears

## Images and color

- Alt text says what the image means in context ("Sales up 25% in Q4"), not what it shows ("chart"). Decorative images get `alt=""`; an icon next to text gets `aria-hidden="true"`
- Contrast: 4.5:1 for normal text, 3:1 for large text (24px, or 18.66px bold) and for UI parts (borders of inputs, icons that carry meaning). Lint cannot compute it; check tokens in pairs, or run axe in a component test
- Color never carries meaning alone: add an icon, text, or pattern to a red or green state

## Motion

- `prefers-reduced-motion: reduce` stops movement (translate, scale, parallax, autoplay), not feedback. Keep color, border, and opacity transitions, so hover, focus, and selection still show. Override per component; do not zero the global duration tokens in `:root`

```css
/* Bad - every hover and focus transition dies with the tokens */
@media (prefers-reduced-motion: reduce) {
  :root { --motion-duration-fast: 0ms; }
}

/* Good - only the components that move stop moving */
@media (prefers-reduced-motion: reduce) {
  .drawer, .toast { transition: none; animation: none; }
}
```

- Direct manipulation is the exception: a dragged sheet or slider still follows the pointer 1:1, since that movement is the user's input. Shorten only what happens after release. Gestures: `ui-taste` [motion.md](../ui-taste/references/motion.md)
- Nothing flashes more than 3 times per second

## Touch targets

- Every pointer target is at least 24×24 CSS px, or has 24px of clear space around it (WCAG 2.2 SC 2.5.8)
- Primary touch controls, drag handles, and swipe surfaces aim for 44×44 px. Grow the hit area with padding or a pseudo-element; the icon keeps its size
