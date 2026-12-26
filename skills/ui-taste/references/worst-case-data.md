# Worst-Case Data

A UI built against kind demo data ("Jane Doe, jane@acme.com, 12 members") breaks on real data. This pass feeds a component the realistic worst case for every value it renders, behind a toggle, and finds what breaks. Loaded by step 5 of [SKILL.md](../SKILL.md) for any component that renders data, and when the user asks to stress-test a screen, find its edge cases, or "try the worst case".

Adapted from Emil Kowalski's `break-ui` skill (MIT, https://github.com/emilkowalski/skills, commit `cdc447a`).

## What to feed it

Realistic values by kind, each one a real user could produce. Use `example.com` or `.test` domains:

- Names: long hyphenated with diacritics (`Aleksandra Wiśniewska-Kowalczyk`), a suffix (`... Montgomery III`), one letter, stacked diacritics (`Đặng Thị Ngọc Hân`), CJK with no spaces, Arabic (RTL), lowercase particles (`de la Cruz y`), emoji first and ZWJ emoji, extra spaces, missing
- Emails, URLs, IDs: a long local part on a long domain, a URL with a long query string, a UUID or hash where a short slug was expected
- Labels and copy from data: one 120-character word-free title, a label translated 40% longer (German), markup and entities in text (`<b>`, `&amp;`, `**`)
- Numbers and money: zero, negative, 1,000,000+, many decimals, a currency with no decimals (JPY) and one with three (KWD), null
- Collections: empty, exactly one, the realistic maximum, 1,000+ rows unpaginated, one item far longer than the rest
- Time: just now, years ago, a future date, another time zone, a locale with a different date order
- Images and media: missing, broken URL, extreme aspect ratio, transparent
- States: loading longer than 10s, partial failure, permission denied, stale data
- Environment: 320px wide, 200% zoom, dark mode, RTL, a slow network

## Rules

- PLAUSIBLE or SCHEMA-BACKED: each value is something a real user could produce, or the actual limit from the validation schema, the database column, or the API type. No limit found is itself a finding: say so, and test something long but believable. A string of 5,000 `a`s proves nothing
- Change the DATA, never the component: the worst case enters where the demo data enters (fixture, mock, props, API stub)
- One dataset hits every kind above that applies, spread across the visible rows (row 1 the long name, row 2 the long email, row 3 the one-letter name), as real data is
- The toggle is dev-only and never ships
- On someone else's component, or in a review: report, then stop. Some breaks are design decisions (truncate or wrap?). Fix only what the user picks. On a component you are building, fix as you go

## Steps

1. MAP. List every value the component renders: field, source, type, limit, optional. Include the ones people forget: counts in headers, relative times, badge and status text, labels that come from data, tooltips, avatars, and the length of the list itself. Note where the frontend limit and the backend limit disagree. Done when every rendered value has a source and a limit or "no limit found"
2. BUILD the worst-case fixture beside the demo one, in the same shape, from the list above. Add the states one dataset can't hold: EMPTY (zero items, no results), ONE (one item, every count at exactly 1), HUGE (the realistic maximum list length; 1,000+ rows if unpaginated). Done when every applicable kind above is in a fixture
3. TOGGLE. A dev-only segmented control, "Demo / Worst case / Empty / One / 1,000 rows", fixed bottom-center, plain chrome, instant switch with no animation. In a project: a `?data=worst` URL parameter read where the fixture is chosen, so a reload keeps it. Standalone: one HTML file with both datasets inline. Done when every state renders and a reload keeps the selection
4. BREAK. View each state at the component's real container width, at 320px, and at its widest layout; at 200% browser zoom; in dark mode and RTL if the product supports them. Screenshot when a browser tool exists, and say which findings were seen and which inferred. Match what you see against the signatures below. Done when every applicable kind was tried at every width and environment, and each break has a cause and a fix
5. REPORT, worst first, with a severity word: BROKEN (unreadable, unreachable, wrong data), UGLY (readable but visibly wrong), FRAGILE (fine now, one realistic step from breaking). Then the decisions for the user, one line each with a recommendation, then what held up. Keep the worst-case fixture afterward: it is the regression test for the next change

## Failure signatures

| What you see | Cause | Fix |
| --- | --- | --- |
| Avatar or icon squished into an oval | Flex child shrinking | `flex-shrink: 0` on the fixed-size box |
| Text overflows instead of wrapping or truncating | Flex or grid child at `min-width: auto` | `min-width: 0`; `minmax(0, 1fr)` in grid |
| Email or URL runs past the edge | No break points in the string | `overflow-wrap: anywhere` |
| Trailing action pushed off or clipped | The middle took all the space | `min-width: 0` on the middle, `flex-shrink: 0` on the action |
| Badge wraps to two lines | Badge allowed to shrink | `white-space: nowrap; flex-shrink: 0`, and choose what yields instead |
| Avatar adrift beside a three-line name | `align-items: center` on rows of varying height | `align-items: flex-start` once text can wrap |
| Last row cut mid-glyph | Fixed height with no scroll cue | A visible scrollbar or a fade mask |
| A heading word breaks mid-word | `word-break: break-all` | `overflow-wrap: anywhere` |
| Wrong initials (`CI` for "... Montgomery III", `�` for an emoji-first name) | `split(' ')[0][0]` | Grapheme clusters with `Intl.Segmenter`, first and last word skipping suffixes, a fallback icon |
| Orphaned `—` where a field was missing | Placeholder for an empty optional field | Omit the line, or reserve its height on purpose |
| "1 members", "0 member" | Hard-coded plural | `Intl.PluralRules` |
| Numbers jitter or columns misalign | Proportional figures | `font-variant-numeric: tabular-nums` |
| `1284`, `1,284.000000001`, `NaN`, `undefined` | Raw number rendered | `Intl.NumberFormat` in the user's locale; guard null |
| A translated label overflows its button | Fixed-width button | Width from content with a `min-width` |
| Vietnamese or Thai marks clipped | Tight `line-height` with `overflow: hidden` | Looser `line-height`, no clipping on text |
| Broken-image icon | No `onError` fallback | Fall back to initials; `object-fit: cover` |
| Truncated text with no way to read it | Ellipsis only | A `title` or tooltip, and the full value in a detail view |
| 1,000 rows stutter | Every row rendered | Virtualize or paginate |
| Raw `<b>`, `&amp;`, or `**text**` shows | Wrong escaping layer | Escape once, at render |

## Truncate, wrap, or clamp

Choose per field:

- WRAP what identifies a thing (names, titles in a detail view); two lines is fine, four means the column is too narrow
- TRUNCATE AT THE END secondary text whose start carries the meaning (role, description, a message preview), always with a way to read the full value
- TRUNCATE IN THE MIDDLE values that differ at the end: file names, emails on one long domain, paths, hashes
- CLAMP multi-line previews in cards (`-webkit-line-clamp: 2`), so card heights stay even
- Give numbers, amounts, dates, and anything compared their full width, untruncated
