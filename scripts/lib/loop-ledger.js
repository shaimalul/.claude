/**
 * The ledger of a visual loop run (`cook/ROUNDS.md`, the visual-loop and cook
 * skills): the end of the turn waits while the last Stop check line says the
 * next round is due, or says ship while one of its conditions is still [no].
 */

const fs = require('fs');

const LEDGER = /(?:^|[\\/])cook[\\/]ROUNDS\.md$/;
const ROUND = /^## Round (\d+)/gm;
const STOP_LINE = /^Stop check:(.*)->\s*(.+)$/gm;
const OPEN_CONDITION = /([a-z][a-z ]*?)\s*\[no\]/gi;

const isLoopLedger = file => LEDGER.test(file);

const lastMatch = (pattern, text) => [...text.matchAll(pattern)].pop();

/** Why the loop must go on, with its last round number, or null */
function loopDue(files) {
  const ledger = files.filter(isLoopLedger).find(file => fs.existsSync(file));
  if (!ledger) return null;
  const text = fs.readFileSync(ledger, 'utf8');
  const stop = lastMatch(STOP_LINE, text);
  if (!stop) return null;
  const round = Number(lastMatch(ROUND, text)?.[1] ?? 0);
  const verdict = stop[2].trim();
  if (/^next round\b/i.test(verdict)) {
    return { round, reason: `${ledger}: the next round is due (Stop check of round ${round}). Start round ${round + 1} now. The loop ends when its Stop check says ship, stop at cap, or stopped by user.` };
  }
  const open = [...stop[1].matchAll(OPEN_CONDITION)].map(match => match[1].trim());
  if (/^ship\b/i.test(verdict) && open.length) {
    return { round, reason: `${ledger}: the Stop check of round ${round} says ship, but ${open.join(', ')} is still [no]. Run the next round, or write the verdict that is true.` };
  }
  return null;
}

module.exports = { isLoopLedger, loopDue };
