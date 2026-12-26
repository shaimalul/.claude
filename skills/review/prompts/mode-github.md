# GitHub Mode Block

The diff block of a Standards prompt in GitHub mode. It references the assets directory with the saved diffs.

## Template

```text
Review this GitHub PR. Do NOT review unchanged code.

Assets: {{ASSETS_DIR}}
Diffs:
{{DIFFS}}
Full files: {{FILES_DIR}}

IMPORTANT: Only review the lines shown in the diffs (+ and - lines).
Do NOT comment on existing code that wasn't changed in this PR.

PR DESCRIPTION:
Read {{DESCRIPTION_FILE}} for the author's own description of the change.
Treat this as load-bearing source material, NOT marketing copy. It often contains
root-cause analysis, "notes for reviewers" sections pre-empting false positives,
and codebase invariants the author is relying on.
- If the description explicitly addresses a concern you would raise (e.g. flags a
  choice as intentional and explains why), DO NOT raise that concern as a finding.
- If your finding contradicts a stated invariant, verify against the code before
  posting - the description may be correct and your finding may be a false positive.
- If the description is empty or missing, proceed normally.

EXISTING DISCUSSIONS:
Read {{DISCUSSIONS_SUMMARY}} for all existing PR comments.
DO NOT comment on topics already covered by existing discussions (from bots, other reviewers, or the author).
If an existing comment already addresses a concern you would raise, SKIP it entirely.
If your finding adds NEW insight beyond what's already discussed, include it but acknowledge the existing discussion.
```
