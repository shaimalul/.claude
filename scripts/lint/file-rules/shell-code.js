/**
 * A bash script as code lines: comments and heredoc bodies removed, quoted
 * text blanked, so a rule never matches the words of a message, an embedded
 * awk or python program, or a usage string. Line numbers stay as they are.
 */

const HEREDOC = /(?<!<)<<-?\s*(['"]?)([A-Za-z_][\w-]*)\1/g;

/** Blank the quoted text of one line; `state.quote` carries a string across lines */
function blankLine(content, state, keepDouble) {
  let out = '';
  for (let index = 0; index < content.length; index += 1) {
    const char = content[index];
    if (state.quote) {
      if (char === '\\' && state.quote === '"') index += 1;
      else if (char === state.quote) {
        state.quote = null;
        out += char;
      } else if (keepDouble && state.quote === '"') out += char;
      continue;
    }
    if (char === '#' && (index === 0 || /[\s;&|(]/.test(content[index - 1]))) break;
    if (char === '\\') {
      out += content.slice(index, index + 2);
      index += 1;
    } else {
      if (char === "'" || char === '"') state.quote = char;
      out += char;
    }
  }
  return out;
}

/** Code lines as strings (index 0 is line 1); `keepDouble` keeps the text of "..." strings */
function codeLines(text, { keepDouble = false } = {}) {
  const state = { quote: null };
  const ends = [];
  return text.split('\n').map(content => {
    if (ends.length && !state.quote) {
      if (content.replace(/^\t+/, '') === ends[0]) ends.shift();
      return '';
    }
    const opensIn = state.quote;
    const code = blankLine(content, state, keepDouble);
    if (!opensIn) ends.push(...[...content.matchAll(HEREDOC)].map(([, , word]) => word));
    return code;
  });
}

module.exports = { codeLines };
