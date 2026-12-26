# Local Mode Block

The diff block of a Standards prompt in local mode. Point each agent at the diff file; never paste the diff.

## Template

```text
Review ONLY the following diff. Do NOT review unchanged code.

Branch: {{BRANCH}}

Diff (review ONLY these changes): read {{DIFF_FILE}}
{{FILES}}

IMPORTANT: Only review the lines shown in the diff (+ and - lines).
Do NOT comment on existing code that wasn't changed in this branch.
```
