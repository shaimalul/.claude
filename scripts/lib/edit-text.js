/**
 * The text an edit tool is about to write. Hosts name the arguments
 * differently (`new_str`, `new_string`, `newString`, `file_text`, `content`)
 * and batch them (`edits`, `replacements`, a patch), so every reader goes
 * through here.
 */

const path = require('path');
const { argsOf, PATH_KEYS } = require('./tool-target');

// The keys of tool-target's MUTATION_KEYS that carry new text: whole files, replacement pairs, inserts
const FULL_KEYS = ['content', 'contents', 'file_text'];
const PAIRS = [['old_str', 'new_str'], ['old_string', 'new_string'], ['oldString', 'newString']];
const OTHER_NEW = ['insert_text', 'new_source', 'newCode'];

const pathOf = source => PATH_KEYS.map(key => source?.[key]).find(value => typeof value === 'string');
const strings = values => values.filter(value => typeof value === 'string');

/** Added lines of a patch (apply_patch), without the leading "+" */
const patchAdditions = text =>
  typeof text === 'string' ? text.split('\n').filter(line => line.startsWith('+') && !line.startsWith('+++')).map(line => line.slice(1)).join('\n') : '';

/** [old, new] replacements in one argument object */
function pairsIn(source) {
  const found = PAIRS.filter(([oldKey, newKey]) => typeof source?.[oldKey] === 'string' && typeof source?.[newKey] === 'string')
    .map(([oldKey, newKey]) => ({ old: source[oldKey], new: source[newKey], all: Boolean(source.replace_all) }));
  const edits = Array.isArray(source?.edits) ? source.edits.flatMap(pairsIn) : [];
  return [...found, ...edits];
}

/** Every piece of new text the call writes */
function newTextsOf(payload) {
  const args = argsOf(payload);
  if (typeof args === 'string') return [patchAdditions(args)];
  const batched = Array.isArray(args.replacements) ? args.replacements : [];
  return strings([
    ...FULL_KEYS.map(key => args[key]),
    ...OTHER_NEW.map(key => args[key]),
    ...[args, ...batched].flatMap(pairsIn).map(pair => pair.new),
    patchAdditions(args.input),
    patchAdditions(args.patch),
  ]).filter(Boolean);
}

/** The full text of `file` after the call, or null when the call's effect cannot be worked out */
function contentAfter(payload, file, before) {
  const args = argsOf(payload);
  if (typeof args !== 'object') return null;
  const target = path.resolve(file);
  const sources = [args, ...(Array.isArray(args.replacements) ? args.replacements : [])]
    .filter(source => pathOf(source) && path.resolve(payload?.cwd || '.', pathOf(source)) === target);
  const full = sources.flatMap(source => FULL_KEYS.map(key => source[key])).find(value => typeof value === 'string');
  if (full !== undefined) return full;
  const pairs = sources.flatMap(pairsIn);
  if (!pairs.length || before === null) return null;
  let text = before;
  for (const pair of pairs) {
    if (!text.includes(pair.old)) return null;
    text = pair.all ? text.split(pair.old).join(pair.new) : text.replace(pair.old, () => pair.new);
  }
  return text;
}

module.exports = { newTextsOf, contentAfter };
