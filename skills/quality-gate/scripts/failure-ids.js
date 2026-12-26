/**
 * Failure IDs, as Post-Implementation Verification in CLAUDE.md defines them: a
 * test's name, or for type-check, lint, and build messages the file plus rule plus message,
 * never the line number (edits shift lines; a shifted failure is the same failure).
 */

const TIME = String.raw`(?:\s+\([\d.]+\s*m?s\))?`;
const PATTERNS = [
  // jest, vitest, node --test (spec), mocha-style marks
  [new RegExp(String.raw`^\s*(?:✕|×|✗|✖)\s+(.+?)${TIME}\s*$`), match => (/^failing tests:?$/.test(match[1]) ? null : match[1])],
  [/^\s*●\s+(.+?)\s*$/, match => (/^Console$/.test(match[1]) ? null : match[1])],
  [/^\s*FAIL\s+(\S.* > .+?)\s*$/, match => match[1]],
  [/^not ok \d+ - (.+?)\s*$/, match => match[1]],
  // tsc, plain and pretty
  [/^(.+?)\(\d+,\d+\): error (TS\d+): (.+?)\s*$/, match => `${match[1]} ${match[2]} ${match[3]}`],
  [/^(.+?):\d+:\d+ - error (TS\d+): (.+?)\s*$/, match => `${match[1]} ${match[2]} ${match[3]}`],
  // the lint CLI of this config: `path:line rule message`
  [/^(\S+):\d+ ([\w@/-]+\/[\w-]+|[\w-]+) (.+?)\s*$/, match => `${match[1]} ${match[2]} ${match[3]}`],
];
// eslint stylish: a file header, then `  line:col  error  message  rule`
const ESLINT_FILE = /^(\/|[A-Za-z]:\\|\.{0,2}\/?[\w@.-]+\/)\S*\.\w+$/;
const ESLINT_ROW = /^\s+\d+:\d+\s+error\s+(.+?)\s{2,}(\S+)\s*$/;

/** The failure IDs in one check's output, in order, without repeats */
function failureIds(check, output) {
  const ids = [];
  let file = '';
  for (const line of String(output).split('\n')) {
    if (ESLINT_FILE.test(line.trim()) && !line.startsWith(' ')) file = line.trim();
    const row = ESLINT_ROW.exec(line);
    if (row && file) {
      ids.push(`${file} ${row[2]} ${row[1]}`);
      continue;
    }
    for (const [pattern, toId] of PATTERNS) {
      const match = pattern.exec(line);
      const id = match && toId(match);
      if (id) {
        ids.push(id);
        break;
      }
    }
  }
  return [...new Set(ids)];
}

module.exports = { failureIds };
