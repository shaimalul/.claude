/**
 * Run a program without blocking, so the end-of-turn checks can run side by side.
 * Resolves (never rejects) with what spawnSync would return: status, stdout,
 * stderr, and error, where error.code is 'ETIMEDOUT' when the time ran out.
 */

const { spawn } = require('child_process');

const MAX_OUTPUT = 64 * 1024 * 1024;

/** Collect a stream's text, keeping at most MAX_OUTPUT bytes */
function collect(stream) {
  const chunks = [];
  let size = 0;
  stream.on('data', chunk => {
    size += chunk.length;
    if (size <= MAX_OUTPUT) chunks.push(chunk);
  });
  return () => Buffer.concat(chunks).toString('utf8');
}

function watch(child, timeout, resolve) {
  let error = null;
  const timer = timeout ? setTimeout(() => {
    error = Object.assign(new Error('timed out'), { code: 'ETIMEDOUT' });
    child.kill('SIGKILL');
  }, Math.max(timeout, 1)) : null;
  const [stdout, stderr] = [collect(child.stdout), collect(child.stderr)];
  child.on('error', spawnError => {
    error = spawnError;
  });
  child.on('close', status => {
    if (timer) clearTimeout(timer);
    resolve({ status, stdout: stdout(), stderr: stderr(), error });
  });
}

function runProcess(command, args, { cwd, env, input, timeout } = {}) {
  return new Promise(resolve => {
    let child;
    try {
      child = spawn(command, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (spawnError) {
      resolve({ status: null, stdout: '', stderr: '', error: spawnError });
      return;
    }
    watch(child, timeout, resolve);
    child.stdin.on('error', () => {});
    child.stdin.end(input ?? '');
  });
}

module.exports = { runProcess };
