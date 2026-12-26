# Spec Agent Prompt

The prompt of the one agent that carries the SPEC axis. [build-agent-prompt.js](../scripts/build-agent-prompt.js) fills the slots: `{{DIFF}}` is `DIFF_FILE` in local mode or every per-file diff in GitHub mode, unscoped, so it sees the whole change; `{{COMMITS}}` is `COMMITS_FILE`; `{{SPEC}}` is `$ASSETS_DIR/spec.md`, which Phase 2 writes. With no `spec.md` the builder refuses, and the Spec agent is skipped.

## Template

```text
Diff (read it, by path; you see the whole change): {{DIFF}}

Commits:
{{COMMITS}}

THE SPEC:
{{SPEC}}

Judge the diff against the spec ONLY. Do not review code quality, style,
architecture, or security - other agents own that axis and merging the two
is exactly what this separation prevents.

Report three things, quoting the spec line for each finding:
(a) Requirements the spec asked for that are MISSING or PARTIAL
(b) Behaviour in the diff that the spec did NOT ask for (scope creep)
(c) Requirements that look implemented but where the implementation
    looks WRONG against what the spec describes

If the spec names domain terms, check the code uses those terms rather
than synonyms.

Do not invoke /review or spawn additional agents: perform this review directly.

Under 400 words.

{{OUTPUT_FORMAT}}

COMMENT STYLE:
{{COMMENT_STYLE}}
```
