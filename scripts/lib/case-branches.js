/**
 * Which `case` branches of shell code run for given arguments. A case on a
 * positional argument (`"$1"`, `${1:-x}`, or a variable set from `$2`) read before
 * any `shift` keeps only the branch the argument picks, else `*)`. Any other case,
 * and any `if` that tests a positional argument, only might run: its lines are soft.
 */

const BRANCH_HEAD = /^\s*\(?([^()#]+)\)/;

/** Which positional argument a case subject reads (`"$2"`, or `$ACTION` set from `$2`), or 0 */
function argumentIndex(subject, before) {
  const bare = subject.replace(/["']/g, '');
  const direct = /^\$\{?(\d)(?::-[^}]*)?\}?$/.exec(bare);
  if (direct) return Number(direct[1]);
  const variable = /^\$\{?(\w+)\}?$/.exec(bare);
  if (!variable) return 0;
  const assignment = new RegExp(`^\\s*(?:local\\s+|export\\s+|readonly\\s+)?${variable[1]}=["']?\\$\\{?(\\d)(?::-[^}]*)?\\}?["']?\\s*$`);
  const line = [...before].reverse().find(text => assignment.test(text));
  return line ? Number(assignment.exec(line)[1]) : 0;
}

/** Line numbers inside an `if ... fi` whose condition reads a positional argument */
function positionalIfLines(lines) {
  const inside = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (!/^\s*if\b[^;]*\$\{?\d/.test(lines[i])) continue;
    let depth = 0;
    let j = i;
    for (; j < lines.length; j += 1) {
      depth += (lines[j].match(/(?:^|[;\s])if\b/g) || []).length - (lines[j].match(/(?:^|[;\s])fi\b/g) || []).length;
      inside.push(j);
      if (depth <= 0) break;
    }
    i = j;
  }
  return inside;
}

/** The argument the case opened on line `i` reads, or 0 when it cannot be narrowed */
function caseArgument(lines, i, subject, args) {
  const before = lines.slice(0, i);
  const moved = before.some(line => /\b(?:shift|getopts)\b/.test(line));
  return !args || moved ? 0 : argumentIndex(subject, before);
}

/** The last line of the branch that starts on line `start` */
function branchEnd(lines, start) {
  let last = start;
  while (last < lines.length - 1 && !lines[last].includes(';;') && !/^\s*esac\b/.test(lines[last + 1])) last += 1;
  return last;
}

/** Every branch of every case, as `{ start, end, options, owner }` with its case as the owner */
function readBranches(lines, args) {
  const open = [];
  const branches = [];
  for (let i = 0; i < lines.length; i += 1) {
    const opening = /^\s*case\s+(\S+)\s+in\s*$/.exec(lines[i]);
    if (opening) {
      open.push({ index: caseArgument(lines, i, opening[1], args), branches: [] });
    } else if (/^\s*esac\b/.test(lines[i])) {
      open.pop();
    } else if (open.length > 0 && BRANCH_HEAD.test(lines[i])) {
      const owner = open[open.length - 1];
      const options = BRANCH_HEAD.exec(lines[i])[1].split('|').map(option => option.trim().replace(/^["']|["']$/g, ''));
      const branch = { start: i, end: branchEnd(lines, i), options, owner };
      owner.branches.push(branch);
      branches.push(branch);
      i = branch.end;
    }
  }
  return branches;
}

/** 'soft' when the case cannot be narrowed, else 'kept' for the branch the argument picks and 'dropped' for the rest */
function roleOf(branch, args) {
  const { index, branches } = branch.owner;
  if (!index) return 'soft';
  const arg = args[index - 1];
  const picked = branches.find(other => arg !== undefined && other.options.includes(arg)) || branches.find(other => other.options.includes('*'));
  return branch === picked ? 'kept' : 'dropped';
}

/**
 * `{ kept, soft }` lines: a case whose subject is a positional argument read before any
 * `shift` keeps only the branch that argument picks (else `*)`). Any other case cannot be
 * narrowed, so its branches only might run: they go to `soft`.
 */
function pickBranches(lines, args) {
  const lineRole = new Map();
  readBranches(lines, args).forEach(branch => {
    for (let i = branch.start; i <= branch.end; i += 1) lineRole.set(i, roleOf(branch, args));
  });
  // An `if` that tests a positional argument may or may not run its blocks
  positionalIfLines(lines).forEach(i => lineRole.get(i) !== 'dropped' && lineRole.set(i, 'soft'));
  return {
    kept: lines.filter((line, i) => !lineRole.has(i) || lineRole.get(i) === 'kept'),
    soft: lines.filter((line, i) => lineRole.get(i) === 'soft'),
  };
}

module.exports = { pickBranches };
