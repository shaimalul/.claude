# Tells

Patterns that make a UI read as AI-generated. Loaded by step 4 of [SKILL.md](../SKILL.md), after the build, as a checklist. Each row names the tell, what to do instead, and the sources that flag it: A = Anthropic `frontend-design`, I = Impeccable, B = ibelick `baseline-ui`, V = Vercel guidelines, H = Nutlope `hallmark`, E = Emil Kowalski's skills, K = Jakub Krehel's skills, M = Meng To's skills, O = Owl-Listener's designer skills, S = Slopstrap, C = Leon Lin's `cook`. A tell the brief asked for is not a hit.

The CSS lint already fails gradient text, glows, heavy blurs, frosted glass, thick side stripes, and decoration that loops forever (the `css/no-*` tells in [SKILL.md](../SKILL.md)). The rows below are the ones a script cannot see.

## Type

| Tell | Instead | Sources |
| --- | --- | --- |
| Inter, Roboto, Arial, Open Sans, Lato, or a bare system stack as the voice | A face chosen for this brief, named in the plan | A, I, B |
| The "distinctive" set every generator now picks: Space Grotesk, Fraunces, Geist, Plus Jakarta Sans, Instrument Serif | A less common face that fits the brief | A, I, S |
| Large italic serif display, often with one word set in a different color, weight, or italic | One display style, the same for the whole heading | A, I, S |
| One word under a hand-drawn marker swoop, squiggle, or highlighter stroke | The sentence carries the stress; plain bold at most | S |
| A small tracked ALL-CAPS label (eyebrow, kicker, chip) above a heading, or an announcement pill ("✨ Introducing v2 →") | The heading alone, or a sentence-case label inside the content | A, I, B, H, S |
| 01 / 02 / 03 numbers on sections that are not a sequence | Numbers only for real steps | A, I |
| Flat hierarchy: heading sizes under 1.25x apart | A scale with at least 1.25x between steps | I |
| Crushed tracking on a huge H1, or wide tracking on body text | Default tracking on body; at most -0.04em on display | I, B |
| Monospace for labels and metadata to look "technical" | Monospace only for code, commands, and data | A, I, H |
| Line length past 80 characters, or leading under 1.3 | 45 to 75 characters, leading 1.4 to 1.6 | I, A |
| Hairline weights (100 to 300) on small text | Light weights only at 28px and up; 400 or more below 18px | K |

## Color and surface

| Tell | Instead | Sources |
| --- | --- | --- |
| Purple, violet, or blue-to-purple gradients; cyan on dark | A palette from the plan, one accent | A, I, B |
| Cream ground (around #F4F1EA) + serif display + terracotta accent (around #D97757) | A palette derived from the brief | A, I |
| Near-black (#0B0B0B, #111) ground with one acid-green or vermilion accent | A dark ground only when the reading scene calls for it, with a tested palette | A, I |
| Halos, radial spotlights that follow the cursor, colored shadows | Shadows with offset and blur, neutral color | I, B, S |
| Ambient color orbs or radial-gradient washes behind the content | A plain ground | S |
| A gradient-filled button, a shine that sweeps across it on hover, or a conic-gradient border | A solid fill from the palette; hover changes the color | S |
| Translucent surfaces that let the page show through | Opaque surfaces from the palette | S |
| A grid of identical rounded cards: one radius, one `rgba(0,0,0,.1)` shadow everywhere | Space and alignment for grouping; surfaces only where they mean something, varied by level | A, I |
| Cards inside cards | One surface level per region | I |
| A hairline border plus a wide shadow on every container | Border or shadow, chosen by purpose | I |
| A rounded square icon tile above every heading | No icon, or an inline icon at text size | I, S |
| Emoji or Unicode symbols as icons, or in headings, buttons, brand marks, and alert labels ("✨ AI Insight:") | A real icon set, or none | I, S |
| A fake window frame: macOS traffic-light dots on a code block, a browser bar around a screenshot | The code block or the image alone, with a copy button where it helps | S |
| A sparkle input ("✨ Ask AI anything…") | A labeled input that says what it does | S |
| Decorative grid or dot backgrounds, stripes, marquees, pulsing dots, blinking cursors | A plain ground; decoration only as the plan's bold move | I |
| Every table header row tinted with the accent | Bold or small-caps header text with a single rule under it | I |
| Every link, tab, and nav item as a rounded pill | Plain text links with an underline or a current-page mark | A, I |
| Status dots and pill badges as decoration on labels, facts, and list items; a "live" status no data drives ("All systems operational"); badges that sell instead of inform ("AI-powered", "Most popular", "10x faster") | The status as a plain word; a dot or a tag only where the reader acts on that state | H, I, S |
| Dark mode made by inverting the light palette: pure black ground, pure white text, the same saturated accent | A dark palette of its own: off-black ground, lighter surfaces for higher levels, a desaturated accent, contrast measured again | O, K |
| A frame system with mixed rule weights, bracket sizes that change, or corner marks that sit nowhere in particular | One rule color and weight, one bracket size, marks only where real edges meet | M |
| Long thin decorative lines: hairlines that frame nothing, connector lines that lead nowhere | A rule only where it separates two real groups | C |

## Layout and motion

| Tell | Instead | Sources |
| --- | --- | --- |
| The hero-metric block: one huge number, a small label, a row of stats, a gradient accent | The page's real lead content | A, I, H, S |
| Numbers that count up when they scroll into view | The number, static | S |
| Decorative particles, or rings and shockwaves that pop out of an element on click or load | The state change alone: a color or a label that changes | C |
| A bento grid: content cut into a mosaic of rounded tiles of mixed sizes | A layout the content asks for: a list, a table, a reading column | S |
| Every section fades and slides up on scroll; every card animates on hover | No ambient motion; motion only in answer to a user action | A, I, B |
| Bounce or elastic easing (`cubic-bezier` past 0 or 1) | Ease-out | I, V |
| Popovers grow from their own center | Grow from the trigger | E |
| Every list staggers in at one even delay, and the keyboard-opened palette animates | No motion on frequent or keyboard actions; stagger only where order means something, delays varied by importance | E |
| One spacing value everywhere, so every gap looks the same | A rhythm: tight inside groups, wide between them | I |
| Everything centered in one narrow column, including tables and diagrams | Text in a reading column; wide content allowed to break out wider | I |

## Copy on the page

Words are owned by `text-writer-base`; scan its AI Tells. These are the ones that show up in UI chrome:

| Tell | Instead | Sources |
| --- | --- | --- |
| "Label · label · label" middle-dot meta strings | One plain line, or separate fields | A, H |
| An arrow (→) after every link or button label | The label alone | A |
| "WORD — fragment" headings and "Not a feature. A platform." cadence | A plain sentence-case heading that says what the section holds | A, I |
| Vague buttons ("Submit", "Continue", "Learn more") | A verb that names the result ("Save changes") | A, V |
| Invented proof: testimonials, customer logo walls ("Trusted by teams at…"), user counts, uptime, or speed claims nobody supplied | Only real quotes, logos, and numbers with a source; leave the section out until they exist | S |
