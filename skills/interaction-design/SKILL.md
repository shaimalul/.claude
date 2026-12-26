---
name: interaction-design
description: UI interaction judgment for modals, confirmation dialogs, drawers, detail panels, menus, forms, loading states, error and empty states, and toast notifications. Use when implementing or reviewing modals, a detail or side panel, forms, loading states, error handling UX, or notification patterns in React components.
user-invocable: false
---

# Interaction Design

Enforced by lint on every edit: `claude-rules/` `form-submit-prevents-default`, `no-raw-error-message` (an error's `.message` as JSX text), `dialog-has-name`, `icon-button-needs-name` (close and dismiss buttons), `button-has-type`, `invalid-field-links-error`, and the jsx-a11y set. Focus, keyboard, and live-region rules: `accessibility-patterns`.

What follows needs judgment.

## Modals and drawers

- Use the design system's modal or drawer. A hand-built one also closes on Escape and on a backdrop click, locks body scroll, and renders through a portal into `document.body`
- A modal holding unsaved input asks before a backdrop click throws the input away
- A drawer follows every modal rule; it is a modal that slides from the side

## Detail panels

A panel that opens beside a list or a map when an item is picked, in explorer tools and dashboards:

- It opens beside the content, never over what the reader picked, in 240 to 320ms. Closing it returns to the same selection and scroll position
- Top to bottom: what the item is (a type icon and its name), one line on what it does, three to six key facts, one primary action, then the rest in tabs or collapsed sections. A wall of text above the fold is a panel with no order
- What opens something looks like it: a row with a hover state and a trailing chevron or icon. Plain text is never clickable, and a clickable row is never plain text
- Items are named in the domain's words ("tool", "phase", "endpoint"), never the widget's ("box", "node", "item")
- With nothing picked, the panel says what picking shows, or the content takes its width
- Code in a panel is a read-only editor view with the language named, the file and lines, line numbers as in the file, and a copy button

## Pages that explain a system

Maps, reports, and dashboards that teach a reader how something works:

- Clickable shows two signifiers: a pointer cursor and a visible hover change, plus a chevron, link color, underline, or a button shape. One link look and one card look for the whole page; the same look always does the same thing. Nothing that is not clickable wears them ([NN/g clickable elements](https://www.nngroup.com/articles/clickable-elements/), [flat UI](https://www.nngroup.com/articles/flat-ui-less-attention-cause-uncertainty/))
- Each section has one visible edge: a panel, or a rule with space. Its heading sits closer to its own content than to the section above ([common region](https://www.nngroup.com/articles/common-region/), [proximity](https://www.nngroup.com/articles/gestalt-proximity/))
- The first view is the summary. Code, file paths, and URLs sit behind a control that names what it opens ("Show the code"), never in a heading, a lead, or a key point ([progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/))
- Content sits in a centered column with a max width; a closed side panel takes no width, and an open one pushes the content on wide screens ([M3 side sheets](https://m3.material.io/components/side-sheets/guidelines))
- One side panel at a time: a new pick replaces the open panel
- A heading states the point in plain words, the conclusion first ([how users read](https://www.nngroup.com/articles/how-users-read-on-the-web/), [inverted pyramid](https://www.nngroup.com/articles/inverted-pyramid/))

## Confirmation dialogs

- Use `role="alertdialog"` for a confirmation
- The title names the action and the object ("Delete Q4 shoppers?"). The description states the consequence. The confirm button repeats the verb ("Delete segment"), not "OK"
- For a destructive action, focus Cancel on open and style the confirm button as destructive
- A reversible action needs no confirmation: do it, then offer Undo in a toast

## Menus

- Trigger: `aria-haspopup="menu"` and `aria-expanded`. Keys: Enter and Space open and select, arrows move, Home and End jump, Escape closes, a typed letter jumps to the matching item

## Forms

- Validation timing: no errors on first render; on blur, check required and format; while typing, re-check only a field that already shows an error, so it clears as the user fixes it; on submit, check every field and focus the first invalid one
- Submit button: disable it while invalid, validating, or submitting. While submitting, show a spinner, set `aria-busy`, and change the label ("Saving...")
- Multi-step form: show progress in a stepper (`aria-current="step"`), allow going back, keep a draft between steps, validate each step before the next

## Loading states

- Skeleton when the layout of the content is known; spinner when it is not; progress bar when progress is measurable; inline spinner for a small part of the page
- Show a loader only after about 300ms. A shorter wait flashes the loader on and off, which reads as a glitch
- Set `aria-busy="true"` on the loading container, and announce the result in a `role="status"` region when it arrives
- Optimistic update: change the UI at once, keep the previous data, roll back on failure, and tell the user that the change did not save

## Errors and empty states

- Field error: inline under the field, `role="alert"`. Submission error: a banner above the form. Page error: a full-page message with a way out. Empty state: `role="status"`
- Show the user a translated message from the app's error handler, or a fixed i18n key. Keep `error.message` for logs, including in toasts and props, which the lint does not follow
- Every error offers a next step: "Try again" for a failed load or save, a link or contact for what the user cannot fix
- An empty state says why it is empty and what to do next, with the action as a button ("Clear filters", "Create segment")
- Retry reads automatically with backoff (React Query `retry`); retry writes only when the user clicks "Try again"

## Toasts

- Success and info close after about 5s, warnings after about 8s. Errors stay until dismissed
- Error toasts use `role="alert"`; the rest use `role="status"`. Every toast has a dismiss button
- The timer pauses while the pointer is over the stack and while the tab is hidden (`document.visibilityState`). The gap between stacked toasts stays hoverable, so moving between toasts does not restart the timer
- An undoable action shows Undo with the time left
- Toast motion values: `ui-taste` [motion.md](../ui-taste/references/motion.md)
