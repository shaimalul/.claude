/**
 * The part of a shell script given arguments run. A dispatcher (`case "$1" in
 * deploy) ...;; esac`, or a case on a variable set from `$2`) runs its top-level
 * code, the one branch its argument picks (else the `*)` branch), and the
 * functions those call; other branches are dropped. A case the guard cannot tie
 * to an argument (on another subject, or after a `shift`) cannot be narrowed: its
 * branches come back as `soft` text. Functions nothing calls are dropped, unless
 * the script calls a function by a variable name (`"$1"`), when they are soft too.
 */

const { pickBranches } = require('./case-branches');

const FUNCTION_HEAD = /^\s*(?:function\s+)?([A-Za-z_][\w-]*)\s*(?:\(\s*\))?\s*\{\s*$/;
// Calls are words outside quotes and comments: a name inside an echo string is not a call
const callView = text => text.replace(/'[^']*'|"(?:[^"\\]|\\.)*"/g, ' ').replace(/#.*$/gm, '');
const DYNAMIC_CALL = /(?:^|[;&|]|\bthen|\bdo)\s*"?\$(?:\{?1\}?|@|\{?\w+\}?)"?(?:\s|$)/m;

/** Split out function bodies: `{ functions: Map(name -> text), rest }` */
function splitFunctions(lines) {
  const functions = new Map();
  const rest = [];
  for (let i = 0; i < lines.length; i += 1) {
    const head = FUNCTION_HEAD.exec(lines[i]);
    if (!head) {
      rest.push(lines[i]);
      continue;
    }
    const body = [];
    for (i += 1; i < lines.length && !/^\s*\}\s*$/.test(lines[i]); i += 1) body.push(lines[i]);
    functions.set(head[1], body.join('\n'));
  }
  return { functions, rest };
}

/**
 * Follow calls into function bodies. A function called with `"$@"` sees the script's
 * arguments, so its own `case` narrows on them; any other call leaves its arguments
 * unknown, so its branches only might run. `mode: 'soft'` puts every reached body in soft.
 */
function reach(text, functions, taken, args, mode) {
  const out = { strict: mode === 'soft' ? '' : text, soft: mode === 'soft' ? text : '' };
  let calls = callView(text);
  let raw = text;
  let grew = true;
  while (grew) {
    grew = false;
    for (const [name, body] of functions) {
      if (taken.has(name) || !new RegExp(`(?:^|[^\\w-])${name}(?![\\w-])`).test(calls)) continue;
      taken.add(name);
      grew = true;
      if (mode === 'soft') {
        out.soft += `\n${body}`;
        calls += `\n${callView(body)}`;
        continue;
      }
      const passesArgs = new RegExp(`(?:^|[^\\w-])${name}\\s+"?\\$(?:@|\\{@\\})"?`).test(raw);
      const { kept, soft } = pickBranches(body.split('\n'), passesArgs ? args : null);
      out.strict += `\n${kept.join('\n')}`;
      out.soft += `\n${soft.join('\n')}`;
      calls += `\n${callView(kept.join('\n'))}`;
      raw += `\n${kept.join('\n')}`;
    }
  }
  return out;
}

/** `{ strict, soft }`: text that runs for these arguments, and text that might */
function dispatcherText(text, args = []) {
  const { functions, rest } = splitFunctions(text.split('\n'));
  const { kept, soft } = pickBranches(rest, args);
  const taken = new Set();
  const main = reach(kept.join('\n'), functions, taken, args, 'strict');
  const maybe = reach(`${soft.join('\n')}\n${main.soft}`, functions, taken, args, 'soft');
  let softText = maybe.soft;
  if (DYNAMIC_CALL.test(kept.join('\n'))) {
    softText += [...functions].filter(([name]) => !taken.has(name)).map(([, fnBody]) => `\n${fnBody}`).join('');
  }
  return { strict: main.strict, soft: softText.trim() };
}

module.exports = { dispatcherText };
