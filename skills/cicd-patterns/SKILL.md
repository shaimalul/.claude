---
name: cicd-patterns
description: GitHub Actions CI/CD judgment for pipeline shape, reusable workflows, build-once-promote, deploy gates, concurrency, and release versioning. Use when writing or reviewing GitHub Actions workflows.
user-invocable: false
---

# CI/CD Patterns (GitHub Actions)

Enforced by lint on every workflow edit, so this skill does not restate them: `ci/pinned-actions`, `ci/pinned-action-sha`, `ci/permissions`, `ci/no-write-all`, `ci/timeout-minutes`, `ci/no-npm-install`, `ci/node-version-file`, `ci/oidc`, `ci/no-run-injection`, `ci/pull-request-target`, `ci/no-inherit-external`. `ci/pinned-action-sha` and `ci/no-inherit-external` know the repo's own organisation from its `origin` remote.

What follows needs judgment.

## Pipeline shape

```text
push / PR       -> lint + type check + test (every commit, fast, parallel)
merge to main   -> build the image once -> push -> deploy staging
tag or approval -> promote the same image -> deploy prod
```

- Every PR runs the repo's deterministic checks. A convention the team agrees on lands here as a check, not only in docs
- Build the artifact once and promote the identical image. Rebuilding per environment means staging never tested what ships to prod
- Tag images with the commit SHA, not only `latest`: a moving tag makes rollbacks and incident forensics guesswork
- Keep pipeline logic in one reusable workflow repo and call it (`uses: org/ci-templates/.github/workflows/x.yml@<sha>`): SSOT for CI. When you extend one, add inputs and services; do not rewrite its `on:` or `if:`, which is how pipelines silently stop running

## Deploys

- Gate each environment with a GitHub Environment (`environment: production`) that holds its secrets and required reviewers, not with `if:` logic
- Give deploy jobs `concurrency` with `cancel-in-progress: false`: queue a second deploy, never cancel a half-finished one. For PR and test jobs, cancel superseded runs (`cancel-in-progress: true`)
- Grant `permissions:` per job at the narrowest scope that works; only the deploy job gets `id-token: write`
- A deploy pointed at a feature branch to test the pipeline is a test-only escape hatch: remove it before merge, or the real environment stops deploying

## Releases

- Drive the version bump from PR labels (`release:patch` default, `release:minor`, `release:major`) or Conventional Commits, never from a manual edit
- Before publishing, check that the committed `package.json` version matches the release tag, so the registry and the repo never disagree
