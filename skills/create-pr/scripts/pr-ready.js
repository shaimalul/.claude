#!/usr/bin/env node
/**
 * Check a branch is ready for create-pr and print the create call's values:
 * the branch is on origin at HEAD's sha, and the title is a Conventional Commits
 * subject (the commit rules edit-content-guard.js applies) of at most 72 characters.
 *
 *   node pr-ready.js "<title>"   prints owner=, repo=, head=; exit 1 and `FAIL pr/<id> <fix>` lines
 */

const path = require('path');
const { spawnSync } = require('child_process');
const { commandRuleViolation } = require(path.join(__dirname, '..', '..', '..', 'scripts', 'lib', 'command-rules'));

const MAX_TITLE = 72;
const GITHUB_REMOTE = /github\.com[:/]([^/]+)\/(.+?)(?:\.git)?\/?$/;

const git = (...args) => spawnSync('git', args, { encoding: 'utf8' });

function titleProblems(title) {
  if (title.length > MAX_TITLE) return [`pr/title-length the title is ${title.length} characters; keep it to ${MAX_TITLE} or fewer`];
  const reason = commandRuleViolation(`git commit -m '${title.replace(/'/g, '')}'`, process.cwd());
  // The commit subject limit is shorter than a PR title's; only the format and mood apply here
  return reason && !/characters; keep it to/.test(reason) ? [`pr/title ${reason}`] : [];
}

function remoteProblems(branch) {
  const remote = git('ls-remote', '--exit-code', '--heads', 'origin', branch);
  const push = `run by the user: git push --set-upstream origin ${branch}`;
  if (remote.status !== 0) return [`pr/not-pushed ${branch} is not on origin. Stop and ask the user to push it (${push})`];
  const head = git('rev-parse', 'HEAD').stdout.trim();
  const remoteSha = remote.stdout.slice(0, 7);
  return remote.stdout.startsWith(head) ? [] : [`pr/stale-remote origin/${branch} is at ${remoteSha}, HEAD at ${head.slice(0, 7)}, so the PR would not show this branch. Stop and ask the user to push (${push}) or pull until they match`];
}

function main([title]) {
  if (!title) throw new Error('usage: pr-ready.js "<title>"');
  const branch = git('branch', '--show-current').stdout.trim();
  const remote = GITHUB_REMOTE.exec(git('config', '--get', 'remote.origin.url').stdout.trim());
  const problems = [
    ...(branch ? remoteProblems(branch) : ['pr/detached HEAD is detached; check out the branch to open a PR for']),
    ...(remote ? [] : ['pr/remote origin is not a GitHub remote, so there is no owner and repo to pass']),
    ...titleProblems(title),
  ];
  problems.forEach(problem => console.log(`FAIL ${problem}`));
  if (problems.length > 0) return 1;
  console.log(`owner=${remote[1]}\nrepo=${remote[2]}\nhead=${branch}`);
  return 0;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
