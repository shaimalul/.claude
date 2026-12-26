/**
 * Which folder a git command rewrites: the work tree for a checkout, restore,
 * apply, stash, or hard reset, and the target of a clone.
 */

const GIT_TREE_WRITES = new Set(['checkout', 'restore', 'apply', 'am', 'stash', 'reset', 'clean', 'mv', 'rm', 'pull', 'merge', 'switch', 'rebase', 'cherry-pick', 'revert']);

/** The folder a git command rewrites, or null when it only reads */
function gitTreeWritten(words, resolve, base) {
  let tree = base;
  for (let index = 1; index < words.length; index += 1) {
    const word = words[index];
    if (word === '-C' && words[index + 1]) {
      tree = resolve(words[index + 1]);
      index += 1;
    } else if (!word.startsWith('-')) {
      const rest = words.slice(index + 1).filter(next => !next.startsWith('-'));
      if (word === 'clone') return rest[1] ? resolve(rest[1]) : null;
      if (word === 'stash' && ['list', 'show'].includes(rest[0])) return null;
      if (!GIT_TREE_WRITES.has(word)) return null;
      // Commands that move only HEAD or the index, or only inspect a patch, leave the files alone
      const flags = words.slice(index + 1).filter(next => next.startsWith('-'));
      if (['checkout', 'switch'].includes(word) && flags.some(flag => /^-[bBcC]$|^--(?:create|force-create|orphan)$/.test(flag))) return null;
      if (word === 'reset' && !flags.some(flag => /^--(?:hard|merge|keep)$/.test(flag))) return null;
      if (word === 'apply' && flags.some(flag => /^--(?:check|stat|numstat|summary)$/.test(flag))) return null;
      return tree;
    }
  }
  return null;
}

module.exports = { gitTreeWritten };
