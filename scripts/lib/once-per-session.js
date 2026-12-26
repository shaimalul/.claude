/**
 * Remember which sessions already got a one-time reminder, so a Stop hook that
 * fires after every turn says it once. Keeps the last few sessions per reminder.
 */

const path = require('path');
const { readFile, writeFile } = require('./files');
const { getSessionsDir } = require('./paths');

const KEEP = 50;

/** Sessions already reminded under `name`, newest last */
function remindedSessions(file) {
  try {
    const list = JSON.parse(readFile(file) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** True the first time `sessionId` claims reminder `name`; later claims return false */
function claimOnce(name, sessionId) {
  if (!sessionId) return true;
  const file = path.join(getSessionsDir(), `${name}.json`);
  const reminded = remindedSessions(file);
  if (reminded.includes(sessionId)) return false;
  writeFile(file, JSON.stringify([...reminded, sessionId].slice(-KEEP)));
  return true;
}

module.exports = { claimOnce };
