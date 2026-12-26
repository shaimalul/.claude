/**
 * Per-session record of the files an agent edits: each file's text before its
 * first edit in the session (the baseline a check compares against), and the
 * files still waiting for the end-of-turn check. Every entry is its own file,
 * created atomically, so hooks running in parallel never lose each other's
 * writes. Folders are private to the user; old sessions are pruned.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { getSessionsDir } = require('./paths');
const { writeFileAtomic } = require('./files');

const KEEP_SESSIONS = 20;
const MAX_SNAPSHOT_BYTES = 2 * 1024 * 1024;
const PRIVATE_FILE = 0o600;

const hash = value => crypto.createHash('sha1').update(String(value)).digest('hex');
const rootDir = () => path.join(getSessionsDir(), 'edit-state');
const stateDir = sessionId => path.join(rootDir(), hash(sessionId || 'default').slice(0, 20));
const entry = (sessionId, file, kind) => path.join(stateDir(sessionId), `${hash(path.resolve(file))}.${kind}`);

function prune() {
  fs.readdirSync(rootDir())
    .map(name => ({ name, time: fs.statSync(path.join(rootDir(), name)).mtimeMs }))
    .sort((a, b) => b.time - a.time)
    .slice(KEEP_SESSIONS)
    .forEach(({ name }) => fs.rmSync(path.join(rootDir(), name), { recursive: true, force: true }));
}

function ensureSessionDir(sessionId) {
  const dir = stateDir(sessionId);
  if (fs.existsSync(dir)) return;
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  prune();
}

/** Create `target` from `source` unless it exists; the first writer wins */
function createOnce(target, write) {
  const temp = `${target}.${process.pid}.${Date.now()}.tmp`;
  write(temp);
  try {
    fs.linkSync(temp, target);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  } finally {
    fs.rmSync(temp, { force: true });
  }
}

/** Keep `file` as it is now, unless the session already kept an earlier version. A file over the size cap is not kept */
function rememberBaseline(sessionId, file) {
  const [base, created] = [entry(sessionId, file, 'base'), entry(sessionId, file, 'new')];
  if (fs.existsSync(base) || fs.existsSync(created)) return;
  ensureSessionDir(sessionId);
  const stat = fs.statSync(file, { throwIfNoEntry: false });
  if (!stat) return createOnce(created, temp => fs.writeFileSync(temp, '', { mode: PRIVATE_FILE }));
  if (stat.isFile() && stat.size <= MAX_SNAPSHOT_BYTES) createOnce(base, temp => {
    fs.copyFileSync(file, temp);
    fs.chmodSync(temp, PRIVATE_FILE);
  });
}

/** The text of `file` before the session first edited it: null for a file it created, undefined when never recorded */
function baselineOf(sessionId, file) {
  if (fs.existsSync(entry(sessionId, file, 'new'))) return null;
  const base = entry(sessionId, file, 'base');
  return fs.existsSync(base) ? fs.readFileSync(base, 'utf8') : undefined;
}

/** Mark files for this turn's end-of-turn check, and as touched for the rest of the session */
function markPending(sessionId, files) {
  ensureSessionDir(sessionId);
  files.forEach(file => {
    writeFileAtomic(entry(sessionId, file, 'pending'), path.resolve(file), PRIVATE_FILE);
    writeFileAtomic(entry(sessionId, file, 'touched'), path.resolve(file), PRIVATE_FILE);
  });
}

/** Mark files as touched for the session only: files the end-of-turn checks read but never lint */
function markTouched(sessionId, files) {
  ensureSessionDir(sessionId);
  files.forEach(file => writeFileAtomic(entry(sessionId, file, 'touched'), path.resolve(file), PRIVATE_FILE));
}

/** The highest loop round the end-of-turn check has seen, and a way to raise it */
const loopRoundFile = sessionId => path.join(stateDir(sessionId), 'loop-round');
const loopRoundSeen = sessionId => Number(fs.existsSync(loopRoundFile(sessionId)) ? fs.readFileSync(loopRoundFile(sessionId), 'utf8') : 0);
function rememberLoopRound(sessionId, round) {
  ensureSessionDir(sessionId);
  writeFileAtomic(loopRoundFile(sessionId), String(round), PRIVATE_FILE);
}

const entriesOfKind = (sessionId, kind) =>
  fs.existsSync(stateDir(sessionId)) ? fs.readdirSync(stateDir(sessionId)).filter(name => name.endsWith(`.${kind}`)).map(name => path.join(stateDir(sessionId), name)) : [];

const pendingFiles = sessionId => entriesOfKind(sessionId, 'pending').map(file => fs.readFileSync(file, 'utf8'));

/** Every file the session marked, across all its turns */
const touchedFiles = sessionId => entriesOfKind(sessionId, 'touched').map(file => fs.readFileSync(file, 'utf8'));

/** Record how this turn's end-of-turn check went: a pass clears the pending files. Returns the blocks in a row */
function recordCheck(sessionId, { passed }) {
  const counter = path.join(stateDir(sessionId), 'blocks');
  if (passed) {
    entriesOfKind(sessionId, 'pending').forEach(file => fs.rmSync(file, { force: true }));
    fs.rmSync(counter, { force: true });
    return 0;
  }
  ensureSessionDir(sessionId);
  const blocks = Number(fs.existsSync(counter) ? fs.readFileSync(counter, 'utf8') : 0) + 1;
  writeFileAtomic(counter, String(blocks), PRIVATE_FILE);
  return blocks;
}

module.exports = { rememberBaseline, baselineOf, markPending, markTouched, pendingFiles, touchedFiles, recordCheck, loopRoundSeen, rememberLoopRound };
