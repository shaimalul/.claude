/**
 * Start the project's tsc in the background after the session's first TypeScript
 * edit, once per project and session, with the exact command the end-of-turn
 * check runs. Its incremental file is then warm when the turn ends: on a large
 * repo a cold run takes about a minute and a warm one a few seconds.
 */

const crypto = require('crypto');
const { spawn } = require('child_process');
const { LINTERS } = require('./project-linters');
const { findBinary, runDirOf, scrubbedEnv } = require('./project-tools');
const { claimOnce } = require('../lib/once-per-session');

const TSC = LINTERS.find(linter => linter.name === 'tsc');

/** The tsc run each edited TypeScript file's project needs, one per project folder */
const projectsOf = files => [...new Set(files.filter(file => TSC.files.test(file)).map(file => runDirOf(TSC, file)).filter(Boolean))];

function warmUpTypes(sessionId, files) {
  for (const dir of projectsOf(files)) {
    const binary = findBinary(dir, TSC);
    if (!binary || !claimOnce(`tsc-warm-up-${crypto.createHash('sha1').update(dir).digest('hex').slice(0, 12)}`, sessionId)) continue;
    const child = spawn(binary, TSC.args([], dir), { cwd: dir, env: scrubbedEnv(), detached: true, stdio: 'ignore' });
    child.on('error', () => {});
    child.unref();
  }
}

module.exports = { warmUpTypes };
