# Git Workflow

## Commit Format

`<type>: <description>`, short and in the imperative ([conventionalcommits.org](https://www.conventionalcommits.org)). `edit-content-guard.js` rejects any other `git commit -m` message and lists the types.

## Committing

The agent may run `git commit` when the user asks for a commit. `/commit-all` owns grouping, one commit per domain. No hook asks about or blocks a commit.

## Branch Safety

Protected branches: `main`, `master` (teams may add `develop`, `release/*`). On one, propose a feature branch name and offer `git checkout -b <name>` before any commit. Never commit to a protected branch without the user's explicit yes.

## Pushing

The agent may run `git push` when the user asks for it. No hook asks about or blocks a push. The GitHub MCP push tools stay denied (Shared-System Writes).

## Shared-System Writes

`git-guardrails.js` judges every shell command (wrappers like `timeout`, `xargs`, `sh -c` included), MCP tool call, and project script (`npm run x`, `make x`, `./x.sh arg`, by the commands inside them). Before a step on either list, tell the user. An ask is a checkpoint only where a prompt shows. A session that approves every prompt on its own (`bypassPermissions` or `dontAsk`) is the user's choice to work without prompts, so an ask-list step runs there with no prompt. The denied list holds in every session. In such a session the guards also deny a step they could not check against it: a command over 20,000 characters, a script too large to read, or a script that only might run a denied command. When that happens, stop and tell the user what you want to run and why; it runs once the session is back on Manual permissions and they approve it.

Asks the user first:

- Git history writes: merge, rebase, pull, cherry-pick, revert, am, filter-repo, filter-branch, replace
- GitHub and Atlassian writes: a `gh` write, a `gh api` call that is not a plain read, a `curl` or `wget` write to their APIs, and every GitHub or Atlassian MCP tool that is not a read. A read is a tool named for reading, in snake or camel case: get, list, search, read, fetch, or lookup (`get_file_contents`, `actions_list`, `getJiraIssue`)
- Publishing: a package publish or `npm version` bump, a release tool (semantic-release, release-it, changeset publish), a `docker push`, `docker compose push`, or `docker buildx build --push`
- Infra changes: any kubectl, terraform, tofu, terragrunt, helm, helmfile, eksctl, cdk, sam, pulumi, serverless, sst, amplify, argocd, vercel, wrangler, firebase, gcloud, az, or aws verb that is not a known read. `kubectl apply` or `create`, and `helm install` or `upgrade`, with `--dry-run` (client or server) are reads

Denied, so give the user the command instead:

- The GitHub MCP push, merge, and delete tools, and Atlassian `executeDestructive`
- `gh` deletes (repo, release, ruleset, secret, variable), `gh api -X DELETE`, and merges (`gh pr merge`, the merge endpoint)
- git: `reset --hard` or `--merge`, `clean -f`, `branch -D`, `checkout .`, `restore .`, `switch --discard-changes`, `reflog expire`, `gc --prune`, `stash drop` or `clear`, `update-ref -d`, `worktree remove --force`
- terraform, and the same through `tofu` or `terragrunt`: `apply`, `destroy`, `import`, `state rm`, `state mv`, `force-unlock`; `terragrunt run-all` apply or destroy
- `pulumi destroy`, `cdk destroy`, `eksctl delete`, `sam delete`
- helm: `install`, `upgrade`, `rollback`, `uninstall`
- kubectl: `apply`, `delete`, `patch`, `set`, `scale`, `drain`, `cordon`, `taint`, `rollout restart`, `rollout undo`, `replace --force`
- aws: any `delete`, `remove`, `deregister`, or `terminate` operation, `s3 rm`, `s3 rb`, `s3 mv`, `s3 sync --delete`
