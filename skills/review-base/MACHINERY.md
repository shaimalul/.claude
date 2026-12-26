# Review Shared Machinery

Canonical implementation of mode detection, change fetching, and GitHub posting, as scripts in [scripts/](scripts/). This is the ONLY copy - review skills run these steps by name instead of inlining them. Run each script as written: never retype its steps, edit it for a run, or rebuild its output by hand.

## Step A and Step B: Start the Review

One call detects the mode, makes this run's assets folder and env file, and gets the changes. Pass the arguments the user typed after the command as one single-quoted string, or nothing:

```bash
bash ~/.claude/skills/review-base/scripts/start-review.sh '<the arguments, written literally>'
```

[scripts/start-review.sh](scripts/start-review.sh) prints `REVIEW_ENV=<path>` first. Every script writes that env file through [scripts/review-env.sh](scripts/review-env.sh), quoting each value so it survives sourcing. Every later shell call starts with `. "<REVIEW_ENV>"`, that path written out literally: a fresh shell (each Bash call starts one) has none of these variables, and the file sits in this run's own folder, so two reviews running at once never mix.

- Step A, mode: a first argument matching `https://github.com/<owner>/<repo>/pull/<number>` is GitHub mode, and the rest of the arguments are `CONTEXT`. Anything else is local mode, and all of it is `CONTEXT`. A `fixed-point=<sha>` token in the context sets the fixed point
- Exit 0: ready. Exit 1: a STOP from the Fixed Point (it does not resolve, or there are no changes); report it and end the review. Exit 3: `gh` could not read the PR; follow the fallback below
- A `WARNING: another review of <repo>#<n>` line means another assets folder for this PR is less than 2 hours old: another session may be reviewing it. Tell the user before spawning agents; two sessions race on the PR's one pending review

Every mode writes `MODE`, `CONTEXT`, `ASSETS_DIR`, `FINDINGS_FILE`, `CHANGED_FILES_FILE` (one changed path per line), and `COMMITS_FILE` (`<short sha> <subject>` per commit) to the env file.

### IF MODE=local

[scripts/local-changes.sh](scripts/local-changes.sh) resolves the fixed point (the passed sha, else the merge-base with `origin/<default branch>` or the local base branch, so base-branch changes never show as the author's), diffs it against the working tree as it is now ([worktree-tree.sh](../quality-gate/scripts/worktree-tree.sh): committed, uncommitted, and untracked work together, so a snapshot fixed point from `/implement-phase` keeps out the work it already held), and writes that whole diff to `DIFF_FILE`, the one file the agents read by path. It also saves `FIXED_POINT`, `BASE_BRANCH`, and `DIFF_RANGE`. GitHub mode has no fixed point: the PR's base and head own the range.

### IF MODE=github

[scripts/fetch-pr.sh](scripts/fetch-pr.sh) fetches the PR into files in `ASSETS_DIR` with `gh`, so later steps read it from disk: bulk reads go through `gh ... > file`, per the bulk-read rule in the GitHub routing of `CLAUDE.md`, so the bytes land exactly and no output is retyped. It writes:

- B2, raw: `pr_get.json`, `pr_files.json`, `pr.diff`, `issue_comments.json`, `review_threads.json` (every review thread, from one paginated GraphQL query), `pr_commits.txt`
- B3, by [scripts/prepare-pr.sh](scripts/prepare-pr.sh): `pr_data.json` (metadata plus `files[].path`), one diff per changed path in `DIFFS_DIR`, `pr_description.txt`, `HEAD_SHA` and `BASE_SHA`
- B4: every changed file at the PR head in `FILES_DIR`, as `<path with / as _>.content`; a path GitHub cannot return is skipped
- B5, by `prepare-pr.sh`: `existing_discussions_summary.txt` for agent prompts (`DISCUSSIONS_SUMMARY`) and `existing_comments_index.json` for deduplication in Step C (`EXISTING_COMMENTS_INDEX`)

### Fallback: gh Cannot Read the PR

`fetch-pr.sh` exited 3 and printed `REVIEW_ENV`: `gh` is not logged in, or the repo answers `HTTP 404` for a missing `repo` scope. Stop and ask the user to run `gh auth login` (or `gh auth refresh -s repo`), then run Step A again. Never rebuild the files by retyping output.

## Step C: Resolve Lines, Deduplicate, Post Pending Review

Skip entirely if `MODE=local`.

Run the script, once, with the env file Step B wrote: [scripts/prepare-pending-review.sh](scripts/prepare-pending-review.sh). It is the ONLY way the payload is built: never retype its steps, edit it for a run, or write `review_payload.json` by hand. A payload it did not build is never posted.

```bash
bash ~/.claude/skills/review-base/scripts/prepare-pending-review.sh "<REVIEW_ENV>"
```

It reads the merged `$FINDINGS_FILE`, places each inline finding on a `+` line from its `code_pattern` (a pattern it cannot place moves to the file's first changed line with a note), merges same-line findings, drops what existing PR discussions already cover, adds each inline finding's `link` for the report, and writes `$ASSETS_DIR/review_payload.json` with no `event` and every severity prefix stripped.

Done when it prints `Review payload ready: <path> (N inline comment(s))` or `No postable findings.`

### Post the Pending Review

Run only after the report is written and the user has agreed to post (the consumer skill says when). Skip when the script printed `No postable findings.`, or when the user asked not to post: everything above still runs, so each finding keeps its `link` for the report. Right before the post, list your reviews on the PR again (`gh api repos/<owner>/<repo>/pulls/<number>/reviews`): a `PENDING` one of yours that appeared since the run started means another session got there first, so report "Pending review already exists" and post nothing. Otherwise post `$ASSETS_DIR/review_payload.json` as ONE pending review with one call, with the owner, repo, and PR number written out literally, so the approval prompt names the PR it writes to. `git-guardrails.js` asks the user before every GitHub write, so one call means one approval:

```bash
. "<REVIEW_ENV>"
gh api --method POST "repos/<owner>/<repo>/pulls/<number>/reviews" \
  --input "$ASSETS_DIR/review_payload.json" > "$ASSETS_DIR/review_response.json"
```

The payload carries no `event`, so the review stays pending. Never submit it: tell the user how many inline comments landed and to click "Submit review" in GitHub to publish it.

Read the outcome before reporting:

- Denied (no one could approve it, or the user said no): post nothing, and write in the report: "Pending review not posted. The payload is at `$ASSETS_DIR/review_payload.json`."
- HTTP 422 because you already have a pending review on this PR (an earlier `/review` never submitted): say so in the report and point to that pending review in GitHub; do not post a second one
- HTTP 5xx (a 502 or 504 can come back after GitHub already created the review): never retry before checking. List the PR's reviews (`gh api repos/<owner>/<repo>/pulls/<number>/reviews`); a `PENDING` review of yours whose comment count matches the payload is "Pending review created". Only when there is none, report the failure, or post once more
- Any other error: report "Pending review failed:" with the error, and the payload path

A report that claims a posted review after a denial or a failure is wrong.

When `gh` is unavailable, post nothing: report "Pending review not posted", the payload path, and that the user runs `gh auth login` and then the review again.
