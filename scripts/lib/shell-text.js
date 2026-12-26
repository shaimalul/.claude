/**
 * Shell text a guard should judge: the commands the shell will actually run.
 *
 * Heredoc bodies fed to cat or tee are data; a body any other reader takes is
 * commands. Each simple command is judged on its own: quoted arguments are
 * data unless that command evaluates its argument (sh -c, eval, ssh, an
 * interpreter's -c or -e), comments are dropped, and echo or printf keep only
 * their command substitutions.
 */

const path = require('path');
const { programIndex } = require('./command-words');

const PREFIX_WORDS = new Set(['sudo', 'command', 'env', 'builtin', 'exec', 'nohup', 'time']);
const DATA_READERS = new Set(['cat', 'tee']);
const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh']);
const INTERPRETERS = new Set(['python', 'python3', 'node', 'perl', 'ruby', 'php']);
const PRINTERS = new Set(['echo', 'printf']);
// Interpreter code that starts another program: a shell call, exec, spawn, or backticks
const SPAWNS = /\b(?:system|exec\w*|spawn\w*|popen|Popen|subprocess|child_process|check_output|check_call)\b|`/;
const STDIN_FILE = /(?:\s-F|--file|--body-file)[\s=]+-(?:\s|$)/;

const HEREDOC = /<<-?[ \t]*(['"]?)([A-Za-z_]\w*)\1([^\n]*)\n([\s\S]*?)^[ \t]*\2[ \t]*$/gm;
const SINGLE_QUOTED = /'[^']*'/g;
const DOUBLE_QUOTED = /"(?:[^"\\]|\\.)*"/g;
const SUBSTITUTION = /\$\(|`/;
const SUBSTITUTIONS = /\$\(([^()]*)\)|`([^`]*)`/g;

/** The words of a simple command, past assignments and prefixes like sudo or env */
function commandWords(segment) {
  const words = segment.trim().split(/\s+/).filter(Boolean);
  let start = 0;
  while (start < words.length) {
    const word = words[start];
    const isPrefixFlag = word.startsWith('-') && start > 0 && PREFIX_WORDS.has(words[start - 1]);
    if (!/^\w+=/.test(word) && !PREFIX_WORDS.has(word) && !isPrefixFlag) break;
    start += 1;
  }
  return words.slice(start);
}

const programOf = segment => path.basename(commandWords(segment)[0] || '');

/** The commands in a heredoc body: all of it for a shell; for an interpreter, only what its code starts */
function bodyCommands(reader, body) {
  if (!INTERPRETERS.has(reader)) return body;
  // An interpreter runs the body as code: its string literals can hold commands
  return SPAWNS.test(body) ? asCodeWords(body) : '';
}

/** Replace data heredoc bodies with nothing and turn command bodies into plain lines */
function unfoldHeredocs(command) {
  return command.replace(HEREDOC, (match, quote, tag, rest, body, offset) => {
    const line = command.slice(command.lastIndexOf('\n', offset) + 1, offset);
    const reader = programOf(line.split(/[;&|(]/).pop());
    const isData =
      !rest.includes('|') && (DATA_READERS.has(reader) || (['git', 'gh'].includes(reader) && STDIN_FILE.test(line)));
    if (isData) return `<<${rest}\n`;
    return `<<${rest}\n${bodyCommands(reader, body)}\n`;
  });
}

/** Split on ; & | and newlines outside quotes */
function simpleCommands(text) {
  const segments = [];
  let current = '';
  let quote = null;
  for (const char of text) {
    if (quote) {
      if (char === quote) quote = null;
      current += char;
    } else if (char === "'" || char === '"' || char === '`') {
      quote = char;
      current += char;
    } else if (';&|\n'.includes(char)) {
      segments.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  segments.push(current);
  return segments.map(segment => segment.trim()).filter(Boolean);
}

function evaluatesArgument(segment) {
  const all = segment.trim().split(/\s+/).filter(Boolean);
  const start = programIndex(all);
  // `watch 'kubectl delete ...'` runs its quoted argument
  if (all.slice(0, start).includes('watch')) return true;
  const words = commandWords(all.slice(start).join(' '));
  const program = path.basename(words[0] || '');
  const flags = words.slice(1).filter(word => word.startsWith('-'));
  if (SHELLS.has(program)) return flags.some(flag => /^-\w*c/.test(flag));
  if (INTERPRETERS.has(program)) return flags.some(flag => /^-\w*[ceE]/.test(flag));
  if (program === 'su') return flags.includes('-c');
  if (program === 'eval' || program === 'ssh') return true;
  // A shell started deeper in the command: `find -exec sh -c`, `xargs ... bash -c`
  return all.some((word, index) => SHELLS.has(path.basename(word)) && all.slice(index + 1, index + 5).some(flag => /^-\w*c$/.test(flag)));
}

function dropData(segment) {
  // A quoted piece with no space in it is part of a word the shell runs (`git "push"`, `g"it"`):
  // unquote it. A quoted piece with a space is an argument (a message, a pattern): blank it.
  const judgeQuoted = (quoted, inner) => {
    if (SUBSTITUTION.test(quoted)) return quoted;
    return /\s/.test(inner) || !inner ? '""' : inner;
  };
  return segment
    // Single quotes never substitute, so their text is data whatever it holds
    .replace(SINGLE_QUOTED, quoted => (/\s/.test(quoted) || quoted === "''" ? '""' : quoted.slice(1, -1)))
    // An escaped backtick inside double quotes is a literal character, not a substitution
    .replace(DOUBLE_QUOTED, quoted => judgeQuoted(quoted.replace(/\\`/g, ''), quoted.slice(1, -1).replace(/\\`/g, '')))
    .replace(/(^|\s)#.*$/, '$1');
}

// Interpreter code passes command words as string literals in lists and calls
const asCodeWords = code => code.replace(/["'`[\](),]/g, ' ');

function judgedText(segment) {
  // Interpreter code runs a command only when it starts a program; its other string literals are data
  if (evaluatesArgument(segment) && (!INTERPRETERS.has(programOf(segment)) || SPAWNS.test(segment))) return asCodeWords(segment);
  if (PRINTERS.has(programOf(segment))) {
    return [...segment.matchAll(SUBSTITUTIONS)].map(([, a, b]) => a ?? b).join(' ; ');
  }
  return dropData(segment);
}

/** The commands the shell will run, one per segment, joined by ` ; ` */
function executableText(command) {
  const joined = command.replace(/\\\r?\n/g, ' ');
  return simpleCommands(unfoldHeredocs(joined))
    .map(judgedText)
    .filter(Boolean)
    .join(' ; ');
}

module.exports = { executableText };
