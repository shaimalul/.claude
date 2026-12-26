/**
 * The deny list of git-guardrails: commands that destroy work or change shared
 * infrastructure, which the agent never runs. Each regex runs on the shell text
 * from `shell-text.js`, and must stay linear: a slow guard times out, and a
 * timed-out hook lets the tool run.
 */

// Stops at a separator, so a later command's words never count
const ARGS = String.raw`[^;&|]*`;
// A flag value never starts with a dash, so `--a --a --a` parses one way only
const VALUE = String.raw`(?!-)\S+`;
// A tool word followed by its global flags (with or without a value) before the verb.
// The flag name must start with a letter or digit, so `--a` parses one way only.
const withFlags = name => String.raw`\b${name}(?:\s+-{1,2}[A-Za-z0-9][\w-]*(?:=\S+|\s+${VALUE})?)*\s+`;
// `git` plus global options (-C dir, -c key=value, -P, --work-tree dir, --no-pager)
const GIT = String.raw`\bgit(?:\s+(?:-[Cc]\s+${VALUE}|-[a-zA-Z]\b|--(?:git-dir|work-tree|namespace)\s+${VALUE}|--[\w-]+(?:=\S+)?))*\s+`;
// The whole work tree: `.`, `./`, or the repo root `:/`, ending the command
const WHOLE_TREE = String.raw`\s+(?:\.\/?|:\/)(?=\s*(?:$|[;&|]))`;
// A flag that may carry a value, never swallowing the whole-tree pathspec
const FLAG_WITH_VALUE = String.raw`\s+-[\w-]+(?:=\S+|\s+(?!-)(?!(?:\.\/?|:\/)(?:\s|$))\S+)?`;
const git = source => new RegExp(GIT + source);
const tool = (name, verbs) => new RegExp(withFlags(name) + String.raw`(?:${verbs})\b`);
// OpenTofu and Terragrunt run Terraform, so its denies apply to them
const TERRAFORM = '(?:terraform|tofu|terragrunt)';
const AWS_FLAG = String.raw`--?[A-Za-z0-9][\w-]*(?:=\S+|\s+${VALUE})?`;
// An AWS operation word (`delete-table`, `terminate-instances`) after `aws [flags] <service>`
const awsVerb = verb => new RegExp(String.raw`\baws(?:\s+${AWS_FLAG})*\s+[\w-]+\s+${verb}(?:-[\w-]+)?(?=\s|$)`);
// `aws [flags] s3 [flags] <verb>`
const awsS3 = verb => new RegExp(String.raw`\baws(?:\s+${AWS_FLAG})*\s+s3\s+(?:${AWS_FLAG}\s+)*${verb}\b`);
// A dry run (client or server side) renders or validates and changes nothing; `--dry-run=none` really applies
const dryRunExempt = (name, verb) => new RegExp(withFlags(name) + String.raw`${verb}\b(?!${ARGS}--dry-run(?:=(?:client|server))?(?![\w=-]))`);
const BRANCH_FORCE_DELETE = String.raw`branch\b${ARGS}(?:\s-[a-zA-Z]*D|\s-[a-zA-Z]*d[a-zA-Z]*f|\s-[a-zA-Z]*f[a-zA-Z]*d|\s-d\b${ARGS}\s(?:-f|--force)\b|\s-f\b${ARGS}\s(?:-d|--delete)\b|--delete\s+--force|--force\s+--delete)`;

const DANGEROUS_PATTERNS = [
  { pattern: git(String.raw`reset\b${ARGS}--(?:hard|merge)\b`), description: 'git reset --hard' },
  { pattern: git(String.raw`clean\b${ARGS}(?:\s-[a-zA-Z]*f|\s--force\b)`), description: 'git clean -f' },
  { pattern: git(BRANCH_FORCE_DELETE), description: 'git branch -D' },
  { pattern: git(String.raw`checkout\b(?:${ARGS}\s(?:-f|--force)\b|(?:\s+\S+)?(?:\s+--)?${WHOLE_TREE})`), description: 'git checkout .' },
  // `git restore --staged .` only unstages, so it stays allowed
  { pattern: git(String.raw`restore(?!(?:\s+(?:--staged|-S|--))+${WHOLE_TREE})(?:${FLAG_WITH_VALUE})*${WHOLE_TREE}`), description: 'git restore .' },
  { pattern: git(String.raw`switch\b${ARGS}\s(?:--discard-changes|-f|--force)\b`), description: 'git switch --discard-changes' },
  { pattern: git(String.raw`reflog\s+expire\b`), description: 'git reflog expire' },
  { pattern: git(String.raw`gc\b${ARGS}--prune\b`), description: 'git gc --prune' },
  { pattern: git(String.raw`stash\s+(?:drop|clear)\b`), description: 'git stash drop' },
  { pattern: git(String.raw`update-ref\b${ARGS}\s-d\b`), description: 'git update-ref -d' },
  { pattern: git(String.raw`worktree\s+remove\b${ARGS}\s(?:-f|--force)\b`), description: 'git worktree remove --force' },
  { pattern: tool(TERRAFORM, String.raw`state\s+rm`), description: 'terraform state rm' },
  { pattern: tool(TERRAFORM, String.raw`state\s+mv`), description: 'terraform state mv' },
  { pattern: tool(TERRAFORM, 'apply'), description: 'terraform apply' },
  { pattern: tool(TERRAFORM, 'destroy'), description: 'terraform destroy' },
  { pattern: tool(TERRAFORM, 'force-unlock'), description: 'terraform force-unlock' },
  { pattern: tool(TERRAFORM, 'import'), description: 'terraform import' },
  { pattern: tool('terragrunt', String.raw`run-all\s+(?:apply|destroy)`), description: 'terragrunt run-all' },
  { pattern: tool('pulumi', 'destroy'), description: 'pulumi destroy' },
  { pattern: tool('cdk', 'destroy'), description: 'cdk destroy' },
  { pattern: tool('eksctl', 'delete'), description: 'eksctl delete' },
  { pattern: tool('sam', 'delete'), description: 'sam delete' },
  { pattern: dryRunExempt('helm', 'upgrade'), description: 'helm upgrade' },
  { pattern: tool('helm', 'rollback'), description: 'helm rollback' },
  { pattern: tool('helm', 'uninstall|delete'), description: 'helm uninstall' },
  { pattern: dryRunExempt('helm', 'install'), description: 'helm install' },
  { pattern: dryRunExempt('kubectl', 'apply'), description: 'kubectl apply' },
  { pattern: tool('kubectl', 'delete'), description: 'kubectl delete' },
  { pattern: tool('kubectl', String.raw`rollout\s+restart`), description: 'kubectl rollout restart' },
  { pattern: tool('kubectl', String.raw`rollout\s+undo`), description: 'kubectl rollout undo' },
  ...['drain', 'scale', 'cordon', 'taint', 'patch', 'set'].map(verb => ({ pattern: tool('kubectl', verb), description: `kubectl ${verb}` })),
  { pattern: new RegExp(withFlags('kubectl') + String.raw`replace\b${ARGS}--force\b`), description: 'kubectl replace --force' },
  { pattern: awsVerb('delete'), description: 'aws * delete' },
  { pattern: awsVerb('remove'), description: 'aws * remove' },
  { pattern: awsVerb('deregister'), description: 'aws * deregister' },
  { pattern: awsVerb('terminate'), description: 'aws * terminate' },
  ...['rm', 'rb', 'mv'].map(verb => ({ pattern: awsS3(verb), description: `aws s3 ${verb}` })),
  { pattern: new RegExp(awsS3('sync').source + String.raw`${ARGS}--delete\b`), description: 'aws s3 sync --delete' },
];

module.exports = { DANGEROUS_PATTERNS, git, ARGS };
