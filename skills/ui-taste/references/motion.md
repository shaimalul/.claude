# Motion

How to decide, build, review, and remove UI motion. Loaded by [SKILL.md](../SKILL.md) when the plan names any motion, when building or fixing an animation, a transition, a drag or swipe gesture, or janky motion, and when reviewing or cutting existing motion. The craft floor in SKILL.md stays the default; this file holds its named exceptions and everything the floor does not say.

Owners kept elsewhere:

- Reduced motion: `accessibility-patterns`. This file adds only the gesture exception below
- Report pages and their slow, play-once figure motion: `html-report`. That motion explains a sequence the reader steps through, so it is exempt from the UI durations here

The CSS lint enforces named transition properties, transform and opacity over layout properties, no ease-in, no `scale(0)`, and a reduced-motion override; this file holds the decisions behind them.

Adapted from Emil Kowalski's skills (MIT, https://github.com/emilkowalski/skills, commit `cdc447a`): `animate`, `choreograph`, `review-animations`, `remove-animations`, `gestures`, `animation-performance`.

## 1. The gate: should it move at all

Frequency decides first:

| How often the user triggers it | Motion |
| --- | --- |
| 100+ times a day, or from the keyboard (shortcuts, command palette, list navigation by key) | None |
| Tens of times a day (hover, list navigation) | None, or barely visible |
| Occasionally (modal, drawer, toast) | Standard |
| Rarely or once (onboarding, a success moment) | Room for delight |

Then purpose. Motion earns its place when it does one of these: gives FEEDBACK on an action, keeps SPATIAL sense (where a thing came from or went), shows a STATE change, EXPLAINS a sequence, or softens a change that would otherwise jar. Data the user is reading or acting on stays still. A spinner or shimmer for work that finishes under 300ms flashes like a glitch: show nothing until 300ms have passed.

Done when the motion has a frequency row that allows it and a named purpose.

## 2. Build order

Decide in this order, because each choice constrains the next:

1. Gate (section 1)
2. Tool: CSS transitions for predetermined motion, which keep running when the main thread is busy. WAAPI for JS control at CSS performance. A motion library only for springs, layout animation, exit animation, or gestures
3. Properties: `transform` and `opacity`. `clip-path` reveals and a measured-height accordion are the two exceptions
4. Curve and duration (section 3)
5. Interruption and exit (section 5)
6. Reduced motion, per `accessibility-patterns`
7. Check it at 2 to 5 times slower (DevTools animation panel), then at speed. A gesture is checked on a real phone

Done when every step has a written answer for this motion.

## 3. Timing

Curves, as tokens; the built-in CSS keywords are too weak:

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);     /* enter, exit, feedback: the default */
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1); /* an element already on screen moving or morphing */
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);  /* an edge-attached sheet or drawer */
```

Hover and color changes use `ease`; constant motion (a progress bar, a marquee) uses `linear`.

Durations by element. These sit inside the craft floor, except the last two rows, which are its named exceptions:

| Element | Duration |
| --- | --- |
| Press feedback | 100 to 160ms |
| Tooltip, small popover | 125 to 200ms |
| Dropdown, select | 150 to 250ms |
| Toast | up to 400ms |
| Modal, drawer, sheet | 200 to 500ms |

Match the component's personality: a dashboard stays crisp and short, a playful consumer moment may run longer and softer.

## 4. Physical details

- Enter from `scale(0.9)` to `scale(0.97)` with `opacity: 0`
- A popover, menu, or tooltip grows from its trigger: `transform-origin` at the trigger's side (`var(--transform-origin)` in Base UI and Radix). A modal grows from the center of the viewport
- Press feedback on anything pressable: `:active { transform: scale(0.97) }` with `transition: transform 160ms var(--ease-out)`, in the 0.95 to 0.98 range. Feedback starts on pointer-down, not on click
- Hover motion only where a real hover exists: `@media (hover: hover) and (pointer: fine)`. On touch, a tap fires a hover that then sticks
- Tooltips: the first one waits for its delay; while one is open, its neighbours open at once with no delay and no animation, so moving along a toolbar feels instant
- `translateY(100%)` moves an element by its own height, whatever its size: prefer it to a hard-coded pixel value
- When a crossfade still shows two overlapping states, a `filter: blur(2px)` during the swap blends them into one change. Keep any animated blur under 20px

## 5. Interruption and exits

- Anything the user can trigger again mid-motion (toggles, toasts being added) uses a transition, which retargets from where it is. A keyframe animation restarts from zero and jumps
- An entrance needs no JS: `@starting-style { opacity: 0; transform: translateY(8px); }` inside the element's rule
- An exit leaves the way it came in, and is shorter and simpler than the entrance
- Time follows intent: slow where the user decides, fast where the system answers. A hold-to-confirm fills `linear` while held (about 2s) and releases in 200ms `ease-out`
- An exiting item leaves the layout at once (absolute position, or the library's pop-layout mode), so its neighbours close the gap while it fades

## 6. Choreography: several elements at once

1. Give each element a ROLE: one LEAD carries the motion; SUPPORT follows with smaller, shorter motion; DECORATION only fades; STATIC does not move
2. Pick the relationship: TOGETHER (the default); OVERLAP, where the next starts before the last ends; SEQUENCE, only when order carries meaning and showing all at once looks wrong; CARRY, where children ride the parent's motion because they cannot be timed alone
3. One entrance per container: animate the parent, or stagger the children, never both
4. Stagger in product UI: 30 to 80ms between items, the whole group done in about 300ms, delays varied by importance rather than uniform. Marketing or first-run: 100 to 150ms steps on 0.5 to 0.6s entrances. Cap the delay on long lists. No stagger on frequent or keyboard-triggered surfaces, and every item stays clickable while the stagger plays
5. Parts of one component share one timing family. Exits run together, shorter, never reverse-staggered
6. Direction follows the user's model: forward enters from the inline end, back from the inline start (mirrored in RTL), and the exit uses the current direction
7. A size change can scale its duration with distance: `clamp(0.15s, Δheight / 500, 0.27s)`
8. Reduced motion for a group: drop the delays and the movement, show the group together. If the order itself explains something, cut between its frames

Done when every element has a role and the group has one relationship.

## 7. Gestures: drag, swipe, sheets

- Two phases. TRACK: the element follows the pointer 1:1, with no easing, duration, or spring. RELEASE: a spring seeded with the release velocity, or a transition, takes it to rest
- Write the transform straight onto the dragged element, never through React state or a CSS variable on its parent on each pointer move: both re-render or restyle more than the one element
- Dismiss on distance (about 40 to 50% of the travel) OR on velocity, so a quick flick is enough. Velocity = distance / elapsed ms; about 0.11 is a starting threshold, tuned on a real device
- Past a boundary, rubber-band: resistance that rises with distance (an elastic factor around 0.2), then snap back. An invisible wall feels broken
- Capture the pointer once dragging starts, and ignore extra touch points during a drag
- Springs: `{ duration: 0.5, bounce: 0.2 }` reads easiest. Bounce 0.1 to 0.3, only on drag release and playful moments; a dismiss by button has none
- An edge-attached sheet settles in about 500ms on `--ease-drawer`, a small floating one in about 200ms; no transition while the finger is down
- Reduced motion keeps 1:1 tracking, because it is the user's own input, not autonomous motion. Momentum, bounce, and travel on release shrink to a short settle
- Prefer an existing drawer or sheet primitive (Vaul, Base UI) to a hand-built one

## 8. Performance: when motion drops frames

Budget: 16.7ms a frame at 60Hz, 8.3ms at 120Hz. Find the cause in this order, and stop at the first hit:

1. A layout property is animated (`width`, `height`, `top`, `left`, `margin`, `padding`): switch to `transform`
2. The main thread is busy and the motion runs in JS: move it to CSS or WAAPI
3. React state changes on every frame: write the style directly
4. A parent CSS variable drives child transforms, or the animated content grows: set the transform on the element itself
5. Heavy blur, or a motion library version that runs `x`/`y`/`scale` on the main thread (Motion before 14.2; layout animations always do): reduce the blur, use a full `transform` string, or upgrade
6. Only now, and only on the element that measurably shifts or stutters: `will-change: transform`

Done when the frame drop is gone on the device where it was seen.

## 9. Reviewing motion

Check each animation against these, and report each miss with the value from this file:

- [ ] It passes the gate: frequency allows it, and it has a purpose
- [ ] Curve and duration match section 3
- [ ] Popovers grow from their trigger
- [ ] Rapid re-triggers retarget smoothly; exits mirror entrances and are shorter
- [ ] Groups follow section 6; nothing blocks input while it plays
- [ ] Hover motion is gated to real hover devices
- [ ] No dropped frames at speed

## 10. Removing motion

Remove, or cut down, motion that fails the gate: keyboard and high-frequency actions, motion on data being read, repeated scroll reveals, decorative hover effects, loops on persistent UI, and spinners for sub-300ms work. Removal is subtract-only: retune surviving motion as a separate change. Clean up what the animation leaves behind:

- Hidden start states (`opacity: 0` waiting for a class that no longer comes)
- Code that waits for `animationend` or `transitionend`
- Delays before unmount that existed only for an exit animation
- Tests and snapshots that assert the motion

Done when the motion is gone, the element still appears and works in every state, and nothing waits on an event that no longer fires.
