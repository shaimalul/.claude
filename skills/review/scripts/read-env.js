/**
 * Reads a review run's env file (review-base start-review.sh writes it with %q quoting).
 * bash sources it, so every value round-trips exactly.
 */

const { spawnSync } = require('child_process');

/** Every variable the env file sets, as an object */
function readEnv(file) {
  const result = spawnSync('bash', ['-c', 'set -a; . "$1"; env -0', '_', file], { encoding: 'utf8', env: { PATH: process.env.PATH } });
  if (result.status !== 0) throw new Error(`cannot read ${file}: ${result.stderr}`);
  return Object.fromEntries(result.stdout.split('\0').filter(Boolean).map(pair => {
    const at = pair.indexOf('=');
    return [pair.slice(0, at), pair.slice(at + 1)];
  }));
}

module.exports = { readEnv };
