/**
 * The recipes a `make` call runs: the named targets (or the default goal, the
 * first target not starting with a dot) and their prerequisites. Special
 * targets like `.PHONY` are never run. A dry run (`-n`, `-q`, `-p`) runs nothing.
 */

const path = require('path');
const { readSmall, isTooLarge } = require('./workspace-packages');

const DRY_RUN = new Set(['-n', '--dry-run', '--just-print', '--recon', '-q', '--question', '-p', '--print-data-base']);
const VALUE_FLAGS = new Set(['-C', '--directory', '-f', '--file', '--makefile', '-I', '--include-dir', '-j', '--jobs', '-o', '-W']);
const MAX_TARGETS = 20;

/** Rules of a Makefile: target name to `{ prerequisites, recipe }`, in file order */
function parseRules(makefile) {
  const rules = new Map();
  let current = null;
  for (const line of makefile.split('\n')) {
    const rule = /^([\w./%-]+(?:[ \t]+[\w./%-]+)*)[ \t]*:(?!=)(.*)$/.exec(line);
    if (rule) {
      current = { prerequisites: rule[2].trim().split(/\s+/).filter(Boolean), recipe: [] };
      rule[1].split(/\s+/).forEach(target => rules.set(target, current));
    } else if (current && line.startsWith('\t')) {
      current.recipe.push(line.trim().replace(/^[@+-]+/, ''));
    }
  }
  return rules;
}

/** The folder, Makefile, and targets a make call names, or null for a dry run */
function parseMakeCall(tokens, cwd) {
  let dir = cwd;
  let file = null;
  const targets = [];
  for (let i = 1; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (DRY_RUN.has(token)) return null;
    const [flag, inline] = token.startsWith('--') ? token.split('=') : [token.slice(0, 2), token.slice(2)];
    if (VALUE_FLAGS.has(flag)) {
      const value = inline || tokens[(i += inline ? 0 : 1)];
      if (flag === '-C' || flag === '--directory') dir = path.resolve(dir, value || '.');
      if (flag === '-f' || flag === '--file' || flag === '--makefile') file = value;
    } else if (!token.startsWith('-') && !token.includes('=')) {
      targets.push(token);
    }
  }
  return { dir, file, targets };
}

/** Targets a recipe line runs through `$(MAKE) other`, in the same Makefile */
function subMakeTargets(line) {
  const sub = /^\$[({]MAKE[)}]\s+(.*)$/.exec(line);
  return sub ? sub[1].split(/\s+/).filter(word => word && !word.startsWith('-') && !word.includes('=')) : [];
}

/** Recipe lines of the targets (or the default goal) and of everything they depend on */
function recipeLines(rules, targets) {
  const queue = targets.length > 0 ? [...targets] : [...rules.keys()].filter(target => !target.startsWith('.')).slice(0, 1);
  const seen = new Set();
  const lines = [];
  while (queue.length > 0 && seen.size < MAX_TARGETS) {
    const target = queue.shift();
    if (seen.has(target) || target.startsWith('.') || !rules.has(target)) continue;
    seen.add(target);
    const { recipe, prerequisites } = rules.get(target);
    lines.push(...recipe);
    queue.push(...prerequisites, ...recipe.flatMap(subMakeTargets));
  }
  return lines;
}

/** `{ label, text, cwd }` for a make call, or [] */
function makeRecipes(tokens, cwd) {
  const call = ['make', 'gmake'].includes(tokens[0]) ? parseMakeCall(tokens, cwd) : null;
  if (!call) return [];
  const { dir, file, targets } = call;
  const label = `make ${targets.join(' ') || 'default goal'}`;
  const files = (file ? [file] : ['GNUmakefile', 'makefile', 'Makefile']).map(name => path.resolve(dir, name));
  const makefile = files.map(readSmall).find(Boolean);
  if (!makefile) return files.some(isTooLarge) ? [{ label, text: '', cwd: dir, tooLarge: true }] : [];
  const lines = recipeLines(parseRules(makefile), targets);
  return lines.length > 0 ? [{ label, text: lines.join(' ; '), cwd: dir }] : [];
}

module.exports = { makeRecipes };
