/**
 * Rules for shell commands an agent runs, checked in order by
 * edit-content-guard.js: no credential in a shell variable, Conventional
 * Commits messages (git-workflow), no publish whose types name an undeclared
 * module (npm-package-patterns), the registry token on npm commands that reach
 * the private scope, and Python only inside a virtualenv (rules/python).
 * Each rule returns the reason it fails, or null.
 */

const os = require('os');
const path = require('path');
const { findUp } = require('./find-up');
const { statementsOf, wordsOf } = require('./shell-statements');
const { credentialCapture } = require('./credential-capture');
const { undeclaredTypeImports } = require('./dts-deps');
const { npmNeedsToken, npmTokenReason, NPM_CLIENTS } = require('./npm-registry');

/** Every pipeline part of the command, in order, as its words */
const partsOf = command => statementsOf(command).flat().map(wordsOf).map(words => words.filter(word => !/^\w+=/.test(word) || words.indexOf(word) > 0));

const PYTHON_PROJECT = ['pyproject.toml', 'requirements.txt', 'setup.py', 'Pipfile', '.venv'];
const PYTHON = /^python(?:3(?:\.\d+)?)?$/;
const CONFIG_SCRIPT = new RegExp(`^["']?(?:~|\\$HOME|\\$\\{HOME\\}|${os.homedir().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})/\\.claude/`);
// Python runs that need no project environment: inline code, stdin, version, creating the venv, and ~/.claude helpers
const NO_ENV_NEEDED = args => !args[0] || /^(?:-c|-|-V|--version)$/.test(args[0]) || (args[0] === '-m' && /^(?:venv|json\.tool)$/.test(args[1])) || CONFIG_SCRIPT.test(args[0]);

function pythonViolation(command, cwd) {
  if (process.env.VIRTUAL_ENV) return null;
  let activated = false;
  let isProject = null;
  for (const [program, ...args] of partsOf(command)) {
    if ((program === 'source' || program === '.') && /\/bin\/activate$/.test(args[0] || '')) activated = true;
    const installs = (/^pip3?$/.test(program) && args[0] === 'install') || (PYTHON.test(program) && args[0] === '-m' && args[1] === 'pip' && args[2] === 'install');
    if (!activated && installs) return 'pip install outside a virtualenv. Use the project tool (poetry add, uv add), or create and activate one first: python3 -m venv .venv && source .venv/bin/activate && pip install ...';
    if (activated || !PYTHON.test(program || '') || NO_ENV_NEEDED(args)) continue;
    isProject ??= Boolean(findUp(cwd, PYTHON_PROJECT, findUp(cwd, ['.git'])?.dir));
    if (isProject) return 'Bare python in a Python project. Run it through the project environment: poetry run python, uv run python, .venv/bin/python, or source .venv/bin/activate && python.';
  }
  return null;
}

const COMMIT_TYPES = ['feat', 'fix', 'refactor', 'docs', 'test', 'chore', 'perf', 'ci', 'style', 'build', 'revert'];
const FORMAT = new RegExp(`^(?:${COMMIT_TYPES.join('|')})(?:\\([\\w./-]+\\))?!?: \\S`);
const PAST_TENSE = /^[a-z]+(?:\([^)]*\))?!?: (?:added|fixed|updated|removed|changed|created|implemented|refactored|improved|moved|renamed|deleted|made)\b/;
const MAX_SUBJECT = 60;
const COMMIT = /\bgit\s+(?:-[cC]\s+\S+\s+)*commit\b([^;&|\n]*)/g;
const MESSAGE = /(?:^|\s)(?:--message[=\s]|-[a-zA-Z]*m\s*)("(?:[^"\\]|\\.)*"|'[^']*')/g;

/** Why one commit's arguments break the message format, or null */
function oneCommitViolation(args) {
  const messages = [...args.matchAll(MESSAGE)].map(([, quoted]) => quoted);
  // A message built from a variable or a substitution is only known when the shell runs it
  if (!messages.length || messages.some(quoted => quoted.startsWith('"') && quoted.includes('$'))) return null;
  const texts = messages.map(quoted => quoted.slice(1, -1));
  const subject = texts[0].split('\n')[0];
  if (!FORMAT.test(subject)) return `Commit message "${subject}" is not <type>: <description> with a lowercase type: ${COMMIT_TYPES.join(', ')}.`;
  if (PAST_TENSE.test(subject)) return `Write the commit description in the imperative mood ("add", not "added"): "${subject}".`;
  if (subject.length > MAX_SUBJECT) return `The commit message is ${subject.length} characters; keep it to ${MAX_SUBJECT} or fewer.`;
  return texts.some(text => /co-authored-by:/i.test(text)) ? 'No AI signature or Co-authored-by trailer in commit messages.' : null;
}

/** The first commit in the command, a chain included, whose message breaks the format */
const commitMessageViolation = command => [...command.matchAll(COMMIT)].map(([, args]) => oneCommitViolation(args)).find(Boolean) || null;

function publishViolation(command, cwd) {
  const publishes = partsOf(command).some(([program, verb]) => NPM_CLIENTS.has(program) && verb === 'publish');
  const manifest = publishes && findUp(cwd, ['package.json']);
  if (!manifest) return null;
  let missing = [];
  try {
    missing = undeclaredTypeImports(manifest.dir);
  } catch {
    return null;
  }
  if (!missing.length) return null;
  const list = missing.map(({ module, file }) => `${module} (in ${path.relative(manifest.dir, file)})`).join(', ');
  return `The published types name modules package.json does not declare: ${list}. Add each to peerDependencies (a host-owned tool or framework) or dependencies, then publish.`;
}

const npmTokenViolation = (command, cwd) => (npmNeedsToken(command, cwd) ? npmTokenReason : null);

const HOME_PREFIX = /^(?:~|\$HOME|\$\{HOME\})(?=\/|$)/;
// Every agent shell starts in the session folder, so a command reaches its project with cd
const runFolderOf = (command, cwd) => partsOf(command).reduce((dir, [program, target]) =>
  ((program === 'cd' || program === 'pushd') && target && target !== '-' ? path.resolve(dir, target.replace(HOME_PREFIX, os.homedir())) : dir), cwd);

const COMMAND_RULES = [credentialCapture, commitMessageViolation, publishViolation, npmTokenViolation, pythonViolation];

/** The first command rule the command breaks, or null */
function commandRuleViolation(command, cwd) {
  const folder = runFolderOf(command, cwd);
  return COMMAND_RULES.map(rule => rule(command, folder)).find(Boolean) || null;
}

module.exports = { commandRuleViolation, runFolderOf };
