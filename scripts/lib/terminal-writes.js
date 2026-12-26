/**
 * Paths a shell command writes to: redirect targets, `tee` arguments, the
 * operands of in-place editors and file-moving commands (also behind xargs,
 * find -exec, time, timeout, nice, nohup), find -delete roots, patch, curl -o,
 * tar -C and unzip -d targets, package.json for npm commands that rewrite it,
 * the work tree of a git command that rewrites it, and the paths named inside
 * code an interpreter runs. A heuristic, not a shell parser - it exists so a
 * guard can see through `sed -i`, `>>`, `(cd dir && ...)`, and `git -C dir checkout`.
 */

const os = require('os');
const path = require('path');
const { codeWrittenPaths, startsCode } = require('./code-writes');
const { gitTreeWritten } = require('./git-tree-writes');

const WRITE_COMMANDS = new Set(['mv', 'cp', 'rm', 'touch', 'truncate', 'tee', 'ln', 'install', 'rsync', 'dd', 'chmod', 'chown', 'chflags']);
const IN_PLACE_FLAG = { sed: /^(?:-[a-zA-Z]*i|--in-place)/, perl: /^-[a-zA-Z]*i/ };
// Words that run the command after them; their own flags and numeric arguments are skipped
const PREFIX_WORDS = new Set(['sudo', 'command', 'env', 'builtin', 'time', 'timeout', 'nice', 'nohup', 'xargs']);
const CHANGE_DIR = new Set(['cd', 'pushd']);
const NPM_MANIFEST_WRITES = /^(?:pkg|install|i|uninstall|un|rm|remove|update|up|add)$/;
const REDIRECT = />{1,2}\|?\s*("[^"]*"|'[^']*'|[^\s;&|<>()]+)/g;

const unquote = word => word.replace(/^(["'])(.*)\1$/, '$2');

function expandHome(word) {
  return unquote(word).replace(/^~(?=\/|$)/, os.homedir()).replace(/^\$\{?HOME\}?(?=\/|$)/, os.homedir());
}

/** The words of one simple command, without env assignments, wrapper words, and the wrappers' own arguments */
function commandWords(segment) {
  const words = segment.replace(REDIRECT, ' ').trim().split(/\s+/).filter(Boolean);
  let start = 0;
  while (start < words.length) {
    const word = words[start];
    const afterWrapper = start > 0 && PREFIX_WORDS.has(words[start - 1]);
    const wrapperArgument = afterWrapper && (word.startsWith('-') || /^\d+[smhd]?$/.test(word));
    if (!/^\w+=/.test(word) && !PREFIX_WORDS.has(word) && !wrapperArgument) break;
    start += 1;
  }
  return words.slice(start);
}

const operands = words => words.slice(1).filter(word => !word.startsWith('-') && unquote(word));
// A copy or link writes only its destination: the last operand, or the folder after -t
const COPIES = new Set(['cp', 'ln', 'install', 'rsync']);
function targetOperands(words) {
  if (!COPIES.has(path.basename(words[0] || ''))) return operands(words);
  const folder = flagValue(words, ['-t', '--target-directory']);
  return folder ? [folder] : operands(words).slice(-1);
}

function isWriteCommand(words) {
  const name = path.basename(words[0] || '');
  if (WRITE_COMMANDS.has(name)) return true;
  return Boolean(IN_PLACE_FLAG[name]) && words.slice(1).some(word => IN_PLACE_FLAG[name].test(word));
}

/** The value after a flag (`-C dir`, `-o file`, or `-sSo file` with the flag bundled last), or null */
function flagValue(words, flags) {
  const shortFlags = flags.filter(flag => /^-[a-zA-Z]$/.test(flag)).map(flag => flag[1]);
  const index = words.findIndex(
    word => flags.includes(word) || (shortFlags.length && /^-[a-zA-Z]+$/.test(word) && shortFlags.includes(word.slice(-1)))
  );
  return index > 0 && words[index + 1] ? words[index + 1] : null;
}

/** Targets of commands that write somewhere other than their operands */
function specialTargets(words, resolve, base) {
  const name = path.basename(words[0] || '');
  if (name === 'git') return [gitTreeWritten(words, resolve, base)].filter(Boolean);
  if (name === 'patch') return [resolve(flagValue(words, ['-d', '--directory']) || '.')];
  if (name === 'curl' || name === 'wget') {
    const output = flagValue(words, ['-o', '--output', '-O']);
    return output && output !== '-' ? [resolve(output)] : [];
  }
  if (name === 'tar' && words.some(word => /^-?[a-zA-Z]*x/.test(word))) return [resolve(flagValue(words, ['-C', '--directory']) || '.')];
  if (name === 'unzip') return [resolve(flagValue(words, ['-d']) || '.')];
  if (name === 'dd') return words.filter(word => word.startsWith('of=')).map(word => resolve(word.slice(3)));
  if (['npm', 'pnpm', 'yarn'].includes(name) && NPM_MANIFEST_WRITES.test(words[1] || '')) return [resolve('package.json')];
  if (name === 'find') {
    const roots = words.slice(1, words.findIndex((word, index) => index > 0 && word.startsWith('-')) >>> 0).map(resolve);
    const execAt = words.findIndex(word => word === '-exec' || word === '-execdir');
    const execWrites = execAt > 0 && isWriteCommand(words.slice(execAt + 1));
    return words.includes('-delete') || execWrites ? roots : [];
  }
  return null;
}

/** Join line continuations and turn `>|` into `>`, so splitting never cuts a command in two */
const normalized = command => (command || '').replace(/\\\r?\n/g, ' ').replace(/>\|/g, '>');

/**
 * Absolute paths the command may write, resolved against `cwd` and any `cd` or `pushd` it runs first.
 * @param {string} command
 * @param {string} [cwd]
 * @returns {string[]}
 */
function writtenPaths(command, cwd = process.cwd()) {
  const written = [];
  const codeFolders = new Set();
  let base = cwd;
  const text = normalized(command);
  const segments = text.split(/&&|\|\||[;|\n]/);
  segments.forEach((rawSegment, index) => {
    const segment = rawSegment.trim().replace(/^[({]\s*/, '').replace(/\s*[)}]$/, '');
    const resolve = word => path.resolve(base, expandHome(word));
    for (const [, target] of segment.matchAll(REDIRECT)) written.push(resolve(target));

    if (startsCode(segment)) codeFolders.add(base);

    const words = commandWords(segment);
    const special = specialTargets(words, resolve, base);
    if (CHANGE_DIR.has(words[0])) {
      base = resolve(words[1] || '~');
    } else if (special) {
      written.push(...special);
    } else if (isWriteCommand(words)) {
      written.push(...targetOperands(words).map(resolve));
      // `producer | xargs sed -i`: the files come from the producer's arguments
      if (/^\s*xargs\b/.test(segment) && index > 0) written.push(...operands(commandWords(segments[index - 1])).map(resolve));
    }
  });
  if (!codeFolders.size) codeFolders.add(base);
  for (const folder of codeFolders) written.push(...codeWrittenPaths(text, folder, expandHome));
  return written;
}

module.exports = { writtenPaths };
