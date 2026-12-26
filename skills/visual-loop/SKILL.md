---
name: visual-loop
description: The render, compare, critique, fix loop that drives visual work to a numeric bar - fixed shots, reference-and-render pairs, measured checks, fresh-context critics scored by median, calibration from the user's estimate, rollback to the best round. Use when a screen, page, component, 3D scene, or video must match a reference (a Figma frame, a screenshot, the legacy screen, a design comp), when judging screenshots of a UI you built, or when another skill needs fresh-context critics.
user-invocable: false
---

# Visual Loop

The loop primitive for visual work. `ui-taste`, `frontend-agent`, and `cook` use it, and none restates it.

A builder judging its own render sees what it meant to build. The loop moves judgment out of the builder: REFERENCES set the bar, a command MEASURES what it can, FRESH CRITICS judge the rest, and the user's estimate CALIBRATES the critics. Adapted from Leon Lin's cook skill, copied unchanged in [vendor/cook/](vendor/cook/README.md) with its MIT license; the steps below win over it.

Enforced by `stop-gate.js`: a score in the final message names its source, measured or eyeballed (EVIDENCE BEFORE CLAIMS in `CLAUDE.md`), and a `cook/ROUNDS.md` the session wrote holds the turn while its last Stop check says another round is due.

## 1. Set the bar

- Each reference is the MINIMUM bar, not inspiration. Look at every reference at full size before building
- One SHOT per reference, with a preset in code so every round renders the identical frame. For UI: viewport width and height, device scale, theme, locale and direction, data state, scroll position. For 3D: camera position, target, field of view, time of day
- A number per DIMENSION per shot. One overall number lets the weakest dimension hide. UI dimensions: layout and spacing, typography, color, components and states, edges (empty, long text, RTL). 3D and video: composition, light, color, materials, detail near and far, motion
- Set the bar above what looks reachable: 95 per dimension for a UI against its design, a point above the references' own score for a video. A stretch bar tells you the work is not done when it first works
- No reference image yet (a written spec): the first render the user approves becomes the reference

Done when every shot has a preset, a reference file, and a bar per dimension.

## 2. Render and pair

Render every shot from its preset at the reference's aspect ratio. Pair each reference with its render, reference left, with [side-by-side.mjs](scripts/side-by-side.mjs):

```bash
node ~/.claude/skills/visual-loop/scripts/side-by-side.mjs --out compare/r01.html refs/R01.png stills/r01/R01.png refs/R02.png stills/r01/R02.png
```

Open the page with the browser tool and screenshot it: that image is what critics see.

## 3. Measure

MEASURED means a command produced the number this round. Measure before any critic sees the pairs:

- Pixel match where reference and render share a viewport (pixelmatch, or the project's own visual-regression harness)
- Color per region: the color check in [target-and-bar.md](vendor/cook/references/target-and-bar.md), run in a project virtualenv per `rules/python.md`. A negative saturation delta means the render is greyer than the reference
- Frame time and layout shift for a live page; `ffprobe` facts for a video file

Write "not measured" for every dimension no command covers.

## 4. Critique with fresh eyes

- At least two CRITICS per round: subagents with no history. Each gets only the side-by-side screenshots, the rubric, and the bar, through the prompts in [critics.md](critics.md). Leave out the code, the brief, who built it, how long it took, and your own score
- Take the MEDIAN per dimension. Two critics more than 10 points apart (1.0 on a 10 scale) get a third
- Critics run on the harness default model; another model only when the user names one
- Your own score goes in the log and never decides
- A harness with no subagents: a fresh session given only the images and the rubric. With neither, score it yourself and label it self-scored

Done when each dimension of each shot has a critic median, and every number is labeled measured or eyeballed.

## 5. Calibrate

Models rate visual work too high, and critics share some of that bias. The user's estimate is the truth: when they say 60 to 70 after the critics said 90, the gap of about 25 is the CALIBRATION OFFSET. Subtract it from every later critic median until the user gives a new estimate, and report calibrated numbers with the raw ones beside them.

User feedback beats critic priorities. Log the user's exact words, turn each into a checklist item, and close an item only with a render that shows the fix.

## 6. Fix and repeat

- FOCUS: open user feedback first, then the weakest dimension in the weakest shot. Depth over breadth: make one shot hold up before moving to the next
- Fix, then rerun steps 2 to 5 on the same presets
- Keep the BEST ROUND. Before each round, save its starting point as a patch (`git diff > cook/snapshots/r07.patch`); commits stay with the user's `/commit-all`. A round that lowers a score is fixed, or rolled back to the best round, with the reason logged
- Log each round: focus, change, measured numbers, critic medians raw and calibrated, next focus

Done when every dimension of every shot meets the bar by calibrated critic median and every measured check passes, or the user stops the loop. Meeting the bar in the first round means the bar was read too low: look again at full size, at the edges, and at color per region.

## Runs Longer Than A Turn

A loop that spans turns or a context compaction keeps its state in `cook/` at the project root: `BRIEF.md` (target, bar, rules, time), `SHOTS.md` (one row per shot), and `ROUNDS.md`, copied from [templates/ROUNDS.md](vendor/cook/templates/ROUNDS.md). Each round entry ends on one line that `stop-gate.js` reads:

```text
Stop check: bar [no] | floor [yes] | stills approved [no] | final checked [no] -> next round
```

The verdict after `->` is `next round`, `ship` (every condition `[yes]`), `stop at cap`, or `stopped by user`. After a compaction, read `BRIEF.md`, `SHOTS.md`, and the last two rounds before the next action.

## Consumers

| Skill or agent   | Uses the loop for                                                                   |
| ---------------- | ----------------------------------------------------------------------------------- |
| `ui-taste`       | Step 5: fresh critics judge its screenshots with its design lenses                  |
| `frontend-agent` | A screen that must match a Figma frame, a screenshot, or the legacy screen          |
| `cook`           | Long runs: one intake, a time floor or cap, a note each round, an approval gate     |
