# Reading Pages

Extra rules for READ mode (docs, reports, long articles). Loaded by step 3 of [SKILL.md](../SKILL.md). The frame (header, navigation, code, tables, diagrams) carries the page's character; the text column stays calm.

## The column

- Measure: 60 to 75 characters per line. Butterick's range is 45 to 90; past 80 the eye loses the next line
- Body: 17 to 20px on screen. Butterick's web range is 15 to 25px
- Leading: 1.45 to 1.6 for body. A serif body gets the upper end. Headings: 1.1 to 1.25
- Paragraphs: space between them or a first-line indent, never both
- Lists: hang the markers outside the text edge, so the text aligns with the paragraphs above

## Hierarchy without decoration

- Headings differ by size, weight, and the space around them. Not by a colored bar, a box, or an icon
- H2 gets clearly more space above it than below, so it belongs to the text that follows
- A page title can be the one large moment: the bold move of a reading page

## Wide content

- Tables, diagrams, and code may run wider than the text column, up to the page width
- Tables: left-aligned text, right-aligned numbers with `tabular-nums`, one rule under the header, light rules or none between rows. A tinted header row is a tell
- Code: monospace at about 0.9em of body, on a faint ground, with the same radius as other small surfaces
- Diagrams: sit on the page ground, framed by space, not by a card. Match their font and colors to the page palette

## Navigation

- A long page needs an outline: a quiet list of its sections beside the column on wide screens, hidden on narrow ones. Mark the current section with ink weight or a small rule, not a filled pill
- A multi-page set needs page navigation that shows where the reader is and what comes next: previous and next links at the end of each page beat a row of buttons at the top

## Links

- Underlined, in the accent or in ink, with `text-underline-offset` around 0.2em and a thinner underline
- An external link may open a new tab; it needs no icon or arrow after it
