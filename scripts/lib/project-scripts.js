/**
 * What a project script really runs. `npm run release`, `pnpm --filter api deploy`,
 * `make deploy`, or `./run.sh deploy` hides its commands in package.json, a
 * Makefile, or a script file; the guard judges that text too. Each entry is
 * `{ label, text, cwd, soft }`. A script file is cut to what its argument runs
 * (dispatcher-script.js); `soft` marks text that only might run: a deny there becomes an ask.
 */

const path = require('path');
const { simpleCommands } = require('./command-words');
const { makeRecipes } = require('./make-recipes');
const { readSmall, readPackage, workspacePackages, isTooLarge } = require('./workspace-packages');
const { dispatcherText } = require('./dispatcher-script');

const MANAGERS = new Set(['npm', 'pnpm', 'yarn', 'bun']);
const NPM_RUN = new Set(['run', 'run-script', 'rum', 'urn']);
const NPM_LIFECYCLE = { test: 'test', t: 'test', tst: 'test', start: 'start', stop: 'stop', restart: 'restart' };
const DIR_FLAGS = new Set(['--prefix', '-C', '--dir', '--cwd']);
const WORKSPACE_FLAGS = new Set(['-w', '--workspace', '--filter', '-F']);
const RECURSIVE_FLAGS = new Set(['-r', '--recursive', '--workspaces', '-ws']);

/** Positional words and the folder and workspace flags of a package-manager call */
function parseManager(tokens) {
  const call = { positional: [], passthrough: [], dir: null, workspace: null, recursive: false };
  const end = tokens.indexOf('--');
  if (end > 0) call.passthrough = tokens.slice(end + 1);
  for (let i = 1; i < tokens.length && tokens[i] !== '--'; i += 1) {
    const [flag, inline] = tokens[i].startsWith('--') ? tokens[i].split('=') : [tokens[i], undefined];
    const value = () => inline ?? tokens[(i += 1)];
    if (DIR_FLAGS.has(flag)) call.dir = value();
    else if (WORKSPACE_FLAGS.has(flag)) call.workspace = value();
    else if (RECURSIVE_FLAGS.has(flag)) call.recursive = true;
    else if (!flag.startsWith('-')) call.positional.push(flag);
  }
  // `yarn workspace api deploy` names its workspace in words, not in a flag
  const [first, workspace, ...words] = call.positional;
  return tokens[0] === 'yarn' && first === 'workspace' ? { ...call, workspace, positional: words } : call;
}

/** `{ name, args }`: the script a package-manager call runs and the arguments passed to it, or null */
function scriptCall(manager, call) {
  const words = call.positional;
  const named = manager === 'npm' ? NPM_RUN.has(words[0]) || null : words[0] === 'run';
  const index = named ? 1 : 0;
  const name = manager === 'npm' && !named ? NPM_LIFECYCLE[words[0]] : words[index];
  return name ? { name, args: [...words.slice(index + 1), ...call.passthrough] } : null;
}

/** The packages a call targets: its folder, a named workspace, or every workspace */
function targetPackages(call, cwd) {
  const base = path.resolve(cwd, call.dir || '.');
  if (!call.workspace && !call.recursive) return [readPackage(base)].filter(Boolean);
  const byPath = call.workspace ? readPackage(path.resolve(base, call.workspace)) : null;
  if (byPath) return [byPath];
  const all = workspacePackages(base);
  const named = all.filter(pkg => pkg.name === call.workspace || pkg.name.endsWith(`/${call.workspace}`));
  return named.length > 0 ? named : all;
}

/** Text of each package script a manager call runs, with its pre and post scripts */
function packageScripts(tokens, cwd) {
  if (!MANAGERS.has(tokens[0])) return [];
  const call = parseManager(tokens);
  const script = scriptCall(tokens[0], call);
  if (!script) return [];
  const { name, args } = script;
  const manifest = path.join(path.resolve(cwd, call.dir || '.'), 'package.json');
  if (!call.workspace && !call.recursive && isTooLarge(manifest)) return [{ label: `${tokens[0]} script '${name}'`, text: '', cwd, tooLarge: true }];
  // The arguments run with the script: `npm run cdk deploy` runs `cdk deploy`
  const body = (pkg, key) => (key === name ? [pkg.scripts[key], ...args].join(' ') : pkg.scripts[key]);
  return targetPackages(call, cwd)
    .filter(pkg => Object.hasOwn(pkg.scripts, name))
    .map(pkg => ({
      label: `${tokens[0]} script '${name}'${pkg.dir === cwd ? '' : ` in ${path.relative(cwd, pkg.dir) || '.'}`}`,
      text: [`pre${name}`, name, `post${name}`].filter(key => Object.hasOwn(pkg.scripts, key)).map(key => body(pkg, key)).join(' ; '),
      cwd: pkg.dir,
      soft: false,
    }));
}

/** Text of a shell script run by path: `bash x.sh`, `sh ./x.sh`, `./x.sh deploy` */
function shellScript(tokens, cwd) {
  const viaShell = ['bash', 'sh', 'zsh'].includes(tokens[0]);
  // `bash -n x.sh` (noexec) only parses the script
  if (viaShell && tokens.slice(1).some(token => /^-[a-zA-Z]*n[a-zA-Z]*$/.test(token))) return [];
  const rest = viaShell ? tokens.slice(1).filter(token => !token.startsWith('-')) : tokens;
  const [file, ...args] = rest;
  if (!file || !(file.endsWith('.sh') || file.startsWith('./'))) return [];
  const text = readSmall(path.resolve(cwd, file));
  if (!text && isTooLarge(path.resolve(cwd, file))) return [{ label: `script ${file}`, text: '', cwd, tooLarge: true }];
  if (!text || !(file.endsWith('.sh') || text.startsWith('#!'))) return [];
  const label = `script ${[file, ...args].join(' ')}`;
  const { strict, soft } = dispatcherText(text, args);
  return [{ label, text: strict, cwd, soft: false }, ...(soft ? [{ label, text: soft, cwd, soft: true }] : [])];
}

/** Every project script the shell text runs */
function projectScripts(executable, cwd) {
  return simpleCommands(executable, cwd).flatMap(({ tokens, cwd: dir }) => [
    ...packageScripts(tokens, dir),
    ...makeRecipes(tokens, dir).map(entry => ({ ...entry, soft: false })),
    ...shellScript(tokens, dir),
  ]);
}

module.exports = { projectScripts };
