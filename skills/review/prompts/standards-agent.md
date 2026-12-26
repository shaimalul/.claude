# Standards Agent Prompt

The prompt every Standards-axis agent gets, the test auditor included. [build-agent-prompt.js](../scripts/build-agent-prompt.js) fills the `{{...}}` slots and writes one file per agent; change the wording here, never in a run.

- `{{MODE_BLOCK}}`: [mode-local.md](mode-local.md) or [mode-github.md](mode-github.md)
- `{{FOCUS}}`: the agent's Focus section from `review-base` [AGENT-BRIEF.md](../../review-base/AGENT-BRIEF.md); for the test auditor, the line below
- `{{TWO_PILLARS}}`: Two Pillars from `review-base` SKILL.md, so an untested behavioural change and an SSOT violation are `[Blocker]` for every agent
- `{{SMELL_BASELINE}}`, `{{OUTPUT_FORMAT}}`: from AGENT-BRIEF.md, in full, both binding rules of the baseline included
- `{{COMMENT_STYLE}}`: Comment Style Guidelines from `review-base` SKILL.md
- `{{STANDARDS_SOURCES}}`: `$ASSETS_DIR/standards_sources.txt` from Phase 2, one path per line

## Template

```text
{{MODE_BLOCK}}

{{FOCUS}}

STANDARDS SOURCES (read them; they outrank the baseline):
{{STANDARDS_SOURCES}}

Do not invoke /review or spawn additional agents: perform this review directly.

TWO PILLARS:
{{TWO_PILLARS}}
{{ADDITIONS}}
SMELL BASELINE:
{{SMELL_BASELINE}}

{{OUTPUT_FORMAT}}

COMMENT STYLE:
{{COMMENT_STYLE}}
```

## Test Auditor Focus

```text
Load `review-test` and follow its Inside `/review` section for these changed test files.
```

## Additions by Agent

Beyond the base focus lists, each line goes only to the agent it names:

- architect-agent: also flag missing test coverage on critical paths (error handling, edge cases)
