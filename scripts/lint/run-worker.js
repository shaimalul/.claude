/**
 * Start the lint worker for a session's files and read its answer.
 */

const path = require('path');
const { spawnSync } = require('child_process');
const { runProcess } = require('./run-process');

const WORKER = path.join(__dirname, 'worker.js');
const INSTALL = 'npm --prefix ~/.claude ci --omit=dev';

/**
 * @returns {{ problems: object[] } | { failure: string }} the problems, or why the lint could not run
 */
function answerOf(run) {
  if (run.status === 0) return JSON.parse(run.stdout);
  if (/Cannot find module '(?:eslint|typescript-eslint|typescript)'/.test(run.stderr || '')) {
    return { failure: `The rule lint did not run: its dependencies are not installed. Run: ${INSTALL}` };
  }
  return { failure: `The rule lint did not run (${run.error?.code || `exit ${run.status}`}): ${(run.stderr || '').split('\n')[0]}` };
}

function lintSessionFiles(sessionId, files, timeoutMs) {
  if (!files.length) return { problems: [] };
  return answerOf(spawnSync(process.execPath, [WORKER], { input: JSON.stringify({ sessionId, files }), encoding: 'utf8', timeout: timeoutMs, maxBuffer: 32 * 1024 * 1024 }));
}

/** The same, without blocking, so other checks run beside it */
async function lintSessionFilesAsync(sessionId, files, timeoutMs) {
  if (!files.length) return { problems: [] };
  return answerOf(await runProcess(process.execPath, [WORKER], { input: JSON.stringify({ sessionId, files }), timeout: timeoutMs }));
}

module.exports = { lintSessionFiles, lintSessionFilesAsync };
