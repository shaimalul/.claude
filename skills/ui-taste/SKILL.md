---
name: ui-taste
description: Visual design and motion rules so a UI looks and moves as if a designer made it. Use when building, styling, or restyling any page or component (docs site, dashboard, landing page, React screen, CSS theme, a report template), when a UI looks generic, templated, or "AI-made", when reviewing a UI's visual design, when adding, fixing, reviewing, or removing an animation, transition, drag or swipe gesture, or janky motion, or when stress-testing a component with worst-case data.
user-invocable: false
---

# UI Taste

Enforced by the CSS lint (also inside styled-components templates): `css/no-transition-all`, `css/animate-transform-opacity`, `css/no-ease-in`, `css/no-scale-zero`, `css/reduced-motion`, `css/no-root-motion-reset`, `css/no-z-index-literal`, `css/no-raw-font-size`, `css/focus-outline`, and the AI-look tells `css/no-gradient-text`, `css/no-glow`, `css/no-blur-blob`, `css/no-glass`, `css/no-accent-stripe`, `css/no-looping-animation` (loaders named spinner, loading, or skeleton may loop). Everything below needs judgment.

Generated UI looks generic because a model samples the middle of everything it has seen: the same fonts, the same cards, the same accents. TASTE here means a PLAN written for this BRIEF before any CSS, one BOLD MOVE spent in one place, RESTRAINT everywhere else, and a TELLS pass after the build. The brief's own words always win: when the user names a font, a color, or a layout, use it.

This skill owns the look: type, color, space, surfaces, motion. Other owners:

- Logical properties, tokens, RTL: `styling-rtl`
- Design-system components and props: `design-system-patterns`
- Focus, contrast, keyboard, ARIA: `accessibility-patterns`
- Loading, empty, error states, modals, forms: `interaction-design`
- Words on the page: `text-writer-base` (its AI Tells cover copy)
- Report pages and diagrams (a review report, a research answer, a recap, a plan overview, a diagram): `html-report`, which keeps one fixed look and composes each page freely

## Steps

### 1. Name the brief and the mode

Write down who reads the page, where, and for how long, then pick one MODE:

- READ: docs, reports, articles. Ambition means a calm column and precise type
- OPERATE: dashboards, tools, forms. Ambition means density, alignment, and fast feedback
- PERSUADE: landing and marketing pages. Ambition means one strong idea, shown big
- EXPERIENCE: demos, decks, playful pieces. Ambition means motion and surprise

Choose light or dark from where and when the page is read, not from the product category.

Done when the brief, the mode, and the light or dark choice are written in one short paragraph.

### 2. Write the plan

Before any CSS, write a plan with these parts:

- PALETTE: 4 to 6 named colors with hex values: ground, ink, muted ink, one accent, one rule or border color, and a status color only when the page shows status
- DIRECTION: a name and one line on why it fits this brief ("Ledger: an archival record, because the reader audits evidence"). Every other part of the plan serves it
- TYPE: one family, or two that differ clearly (a serif and a sans, not two sans), three at most counting mono. Name the roles: body, headings, code, small labels. Pick faces for this brief; the overused ones are in [tells.md](references/tells.md), read it now only for the font list
- SCALE: body size, the ratio between steps (at least 1.25), line height for body and for headings, and the measure
- SPACE: a 4px-based scale, with the steps you will use
- LAYOUT: an ASCII sketch of the main view, with what aligns to what
- BOLD MOVE: the single place this page spends its boldness (a large display heading, an unusual grid, one strong color field, a striking diagram frame). Everything else stays quiet
- MOTION: none by default. Name any motion, the user action that triggers it, and its purpose; it must pass the gate in [motion.md](references/motion.md)

Then read the plan back and ask: would I write this same plan for any page of this kind? Replace every part that answers yes.

Done when every part is written with concrete values and no part survives the "any page of this kind" test.

### 3. Build to the plan

Build with the plan's values as CSS custom properties, and use no value outside them. The craft floor below applies to every page. In READ mode, also apply [reading.md](references/reading.md). When the plan names motion, or the task is any animation, transition, or gesture work (build, fix, review, remove, or jank), load [motion.md](references/motion.md) and follow its build order.

Done when every color, size, space, and duration in the code comes from the plan's tokens.

### 4. Run the tells pass

Load [tells.md](references/tells.md) and check the built page against every row. Rewrite every hit unless the brief asked for it. Load it only now: reading the list before building puts those patterns in front of you while you design.

Done when a full pass over every row of tells.md finds no hit the brief did not ask for.

### 5. Look at it

Open the page in a browser and screenshot it at desktop width and at 390px wide. The screenshots are judged by fresh-context critics, per `visual-loop` step 4: at least two subagents that see only the screenshots and the UI With No Reference prompt, scored by median, with your own view logged and never deciding. Their lenses, one at a time: hierarchy (one entry point, a clear second and third level), density, composition and alignment, type, color, and the bold move. Each finding names where it is on the page, rates itself pass, minor, or major, and gives the fix; group symptoms that share a cause and fix the cause. Prefer the smallest removal before any redesign. Fix, then screenshot again.

A page with a reference (a Figma frame, a screenshot, the legacy screen) runs `visual-loop` whole instead: the reference is the bar.

A browser that keeps its own width (an editor's side panel) may ignore a resize. Check `innerWidth` before trusting a 390px screenshot, or load the page in a 390px-wide `<iframe>` and screenshot the frame.

A component that renders data (names, emails, counts, lists, dates) also gets the worst-case pass in [worst-case-data.md](references/worst-case-data.md), which feeds it the realistic worst case behind a dev-only toggle. The same file runs alone when the user asks to stress-test a screen.

Done when both screenshots were taken after the last fix, the critics' findings hold nothing above minor, and a data-rendering component held up in every worst-case state.

## Craft Floor

Every page, every mode:

- Text: body at least 16px. Contrast at least 4.5:1 for body text and 3:1 for large text and for graphics a reader must see (edges, icons, chart marks). On a colored surface, tint secondary text from that surface's hue, not gray
- Weight and tracking: weights 100 to 300 only at 28px and up; 400 or more below 18px. Headings of 24px and up tracked -0.01 to -0.02em, small uppercase labels +0.05em, body at 0
- Dark mode: designed, not inverted. Ground off pure black, text off pure white, higher surfaces lighter, bright accents desaturated, and every contrast measured again in the dark palette
- Hierarchy: steps of at least 1.25x between levels. More space above a heading than below it. `text-wrap: balance` on headings, `pretty` on body
- Space: group by proximity first. Add a border or a surface only when space alone can't show the group
- Surfaces: radius and elevation vary with hierarchy. A nested surface's radius is the outer radius minus its padding. A shadow has an offset and a soft blur; borders show structure, shadows show elevation
- Numbers: `font-variant-numeric: tabular-nums` in tables and data
- Motion: answers a user action. Feedback in 100 to 200ms, state changes in 150 to 300ms. The named exceptions (modals, drawers, toasts) and the rest of the craft are in [motion.md](references/motion.md)
- Touch: hover effects only under `@media (hover: hover) and (pointer: fine)`; press feedback on `:active`. Mobile-web fixes are in `styling-rtl` Mobile Web
- Finish: style `::selection`, the caret, the focus ring (`:focus-visible`), link underlines (`text-underline-offset`), and scrollbars to the palette. This is the cheapest sign that a page was designed, not assembled
- Responsive: the layout holds at 390px wide with no horizontal scroll except inside tables and code

## Sources

Built from current industry rule sets, read on 2026-11-18. Go back to them when a rule here needs its reason:

- Anthropic `frontend-design` skill: https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md
- Impeccable (design skills and a tells detector): https://github.com/pbakaus/impeccable
- ibelick `ui-skills` (`baseline-ui`): https://github.com/ibelick/ui-skills
- Vercel Web Interface Guidelines: https://github.com/vercel-labs/web-interface-guidelines
- Butterick's Practical Typography: https://practicaltypography.com/line-length.html
- Nutlope `hallmark` (a hard floor and a ban list, read on 2026-11-27): https://github.com/Nutlope/hallmark
- Six design-skill repos, all MIT, read on 2026-12-02. Jakub Krehel `skills` (`672ae44`, the `better-*` skills): the weight and tracking rules, the per-mode contrast rule. Owl-Listener `designer-skills` (`42241ae`, `ui-design` and `visual-critique`): the critique lenses with pass, minor, major, and the dark-mode rules. Meng To `Skills` (`5521c16`, `ui/no-ai-design-slop`, `audit-ai-design-slop`, and the framed-grid, container-line, ledger, and wireframe recipes): the evidence-first audit and the frame tells. ConardLi `garden-skills` (`f2d7ade`, `beautiful-article`, `web-design-engineer`): the named DIRECTION, and the Tufte, Swiss, Knuth, and Shannon theme profiles. codeswithroh `tastemaker` (`792a28a`) and elayadesign `ai-design-skills` (`456d9e0`): the anti-slop gates, already covered. Left out: 3D, WebGL, video, research, design-ops, landing-page conversion rules, and the one-typeface and no-italics bans, which fit landing pages, not reports
- Slopstrap (a parody CSS framework that collects the generated look, read on 2026-12-10): https://slopstrap.mikelacher.com. Its components became the S rows in [tells.md](references/tells.md) and the AI-look CSS checks
- Emil Kowalski's skills (MIT, commit `cdc447a`, read on 2026-12-02): https://github.com/emilkowalski/skills. Its motion skills became [motion.md](references/motion.md) and `break-ui` became [worst-case-data.md](references/worst-case-data.md). `mobile-native` went to `styling-rtl`, `prototype` to its own skill, and `learn-taste`'s evidence rule to `extract-learning`. Left out: `animation-vocabulary` (term names any model knows), the React Native, Swift, Sonner, and library-list skills, the Apple materials and type, and the persona router
