/**
 * Git reads the lint CLI and hooks need: the files changed against a base, a
 * file's text at that base, and the lines an edit touched.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const git = (cwd, args) => spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

/** The repo root above `dir`, or null outside a repo */
function repoRoot(dir) {
  const result = git(dir, ['rev-parse', '--show-toplevel']);
  return result.status === 0 ? result.stdout.trim() : null;
}

/** The base to compare with: HEAD, or the empty tree in a repo with no commits yet, where every file is new */
function baseOf(root, base) {
  const hasCommits = git(root, ['rev-parse', '--verify', '--quiet', 'HEAD']).status === 0;
  return base === 'HEAD' && !hasCommits ? git(root, ['hash-object', '-t', 'tree', '/dev/null']).stdout.trim() : base;
}

/** Whether `base` names a commit or a tree (and is not an option in disguise) */
const isRevision = (root, base) => !base.startsWith('-') && git(root, ['rev-parse', '--verify', '--quiet', `${base}^{tree}`]).status === 0;

/** Absolute paths of tracked files changed against `base`, plus untracked files */
function changedFiles(root, base) {
  const tracked = git(root, ['diff', '--name-only', '--diff-filter=ACMR', base]).stdout || '';
  const untracked = git(root, ['ls-files', '--others', '--exclude-standard']).stdout || '';
  const names = `${tracked}\n${untracked}`.split('\n').filter(Boolean);
  return [...new Set(names)].map(name => path.join(root, name)).filter(file => fs.existsSync(file));
}

/** The text of `file` at `base`, or null when it did not exist there */
function textAt(root, base, file) {
  const result = git(root, ['show', `${base}:${path.relative(root, file).replace(/\\/g, '/')}`]);
  return result.status === 0 ? result.stdout : null;
}

/** 1-based line numbers of `after` that differ from `before` */
function changedLines(before, after) {
  if (before === null) return null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lint-diff-'));
  const [oldFile, newFile] = [path.join(dir, 'old'), path.join(dir, 'new')];
  fs.writeFileSync(oldFile, before);
  fs.writeFileSync(newFile, after);
  const diff = git(dir, ['diff', '--no-index', '--unified=0', oldFile, newFile]).stdout || '';
  fs.rmSync(dir, { recursive: true, force: true });
  const lines = new Set();
  for (const [, start, count] of diff.matchAll(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/gm)) {
    const length = count === undefined ? 1 : Number(count);
    for (let offset = 0; offset < length; offset += 1) lines.add(Number(start) + offset);
  }
  return lines;
}

module.exports = { repoRoot, baseOf, isRevision, changedFiles, textAt, changedLines };
