/**
 * The words of each simple command in shell text from `shell-text.js`, with the
 * folder it runs in. Shell syntax around the command (`do`, `then`, `{`, `(`),
 * env assignments, and wrappers (`sudo`, `timeout 60`, `xargs -n1`) are skipped,
 * so the first word is the program. `cd` moves the folder for later commands,
 * and a subshell's `cd` ends with the subshell. Linear: no regex backtracking.
 */

const os = require('os');
const path = require('path');

const SYNTAX = new Set(['do', 'then', 'else', 'elif', 'if', 'while', 'until', '!', '{', '(', 'time', 'exec', 'command', 'builtin', 'nohup', 'watch']);
// Wrapper flags that take the next word as their value
const VALUE_FLAGS = {
  sudo: new Set(['-u', '--user', '-g', '--group', '-C', '-D', '--chdir', '-h', '--host']),
  timeout: new Set(['-s', '--signal', '-k', '--kill-after']),
  nice: new Set(['-n', '--adjustment']),
  xargs: new Set(['-n', '-I', '-P', '-L', '-d', '-E', '-s', '-a', '--max-args', '--max-procs', '--delimiter', '--arg-file']),
  env: new Set(['-u', '--unset', '-C', '--chdir']),
  npx: new Set(['-p', '--package']),
  bunx: new Set(['-p', '--package']),
};
// Wrappers whose first plain word is an argument, not the program
const LEADING_ARG = new Set(['timeout']);
// Two-word runners that run the next word as a program
const RUNNERS = {
  npm: new Set(['exec', 'x']),
  pnpm: new Set(['exec', 'dlx']),
  yarn: new Set(['exec', 'dlx']),
  bun: new Set(['x']),
  uv: new Set(['run']),
  poetry: new Set(['run']),
  pipenv: new Set(['run']),
};

const words = text => text.trim().split(/\s+/).filter(Boolean);

/** Index of the program word after syntax, assignments, and wrappers */
function programIndex(tokens) {
  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i];
    if (/^\w+=/.test(token) || SYNTAX.has(token)) {
      i += 1;
    } else if (VALUE_FLAGS[token]) {
      const flags = VALUE_FLAGS[token];
      i += 1;
      while (i < tokens.length && tokens[i].startsWith('-')) i += flags.has(tokens[i]) ? 2 : 1;
      if (LEADING_ARG.has(token)) i += 1;
    } else if (RUNNERS[token]?.has(tokens[i + 1])) {
      // `pnpm exec cdk deploy`, `uv run cdk deploy`: the program is the word after the runner
      i += 2;
      while (i < tokens.length && tokens[i].startsWith('-')) i += 1;
    } else {
      return i;
    }
  }
  return i;
}

/** Each simple command as `{ tokens, cwd }`, `tokens` starting at the program word */
function simpleCommands(executable, cwd) {
  const stack = [];
  let dir = cwd;
  const commands = [];
  for (const segment of executable.split(' ; ')) {
    let tokens = words(segment);
    let opens = 0;
    while (tokens[0] && /^[({]/.test(tokens[0]) && tokens[0] !== '{') {
      opens += tokens[0].startsWith('(') ? 1 : 0;
      tokens[0] = tokens[0].slice(1);
      if (!tokens[0]) tokens = tokens.slice(1);
    }
    for (let k = 0; k < opens; k += 1) stack.push(dir);
    const last = tokens.length - 1;
    const closes = last >= 0 ? (tokens[last].match(/\)+$/) || [''])[0].length : 0;
    if (closes) tokens[last] = tokens[last].slice(0, -closes);
    tokens = tokens.slice(programIndex(tokens)).filter(Boolean);
    if (tokens[0] === 'cd' || tokens[0] === 'pushd') {
      const target = tokens[1] && !tokens[1].startsWith('-') ? tokens[1] : os.homedir();
      dir = path.resolve(dir, target.replace(/^~(?=\/|$)/, os.homedir()));
    } else if (tokens.length > 0) {
      commands.push({ tokens, cwd: dir });
    }
    for (let k = 0; k < closes && stack.length > 0; k += 1) dir = stack.pop();
  }
  return commands;
}

module.exports = { simpleCommands, programIndex };
