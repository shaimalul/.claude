/**
 * Throwaway $HOME for hook tests.
 *
 * os.homedir() honours $HOME on POSIX, so overriding HOME in a spawned hook's
 * environment redirects every getConfigDir()/getSessionsDir() call into the
 * sandbox. Real ~/.claude state is never touched.
 *
 * Directories a hook only READS (templates, skills) are symlinked to the real
 * ones so tests exercise genuine content; anything a hook WRITES stays inside
 * the sandbox.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { randomUUID } = require('crypto');

const REAL_CONFIG_DIR = path.join(__dirname, '..', '..');
const DEFAULT_LINKS = ['templates'];

/** Symlink a real config directory into the sandbox for read-only use */
function linkDir(configDir, name) {
  const source = path.join(REAL_CONFIG_DIR, name);
  if (!fs.existsSync(source)) return;
  fs.symlinkSync(source, path.join(configDir, name), 'dir');
}

/** Copy a real config directory so a test can overwrite files inside it */
function copyDir(configDir, name) {
  const source = path.join(REAL_CONFIG_DIR, name);
  if (!fs.existsSync(source)) return;
  const target = path.join(configDir, name);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.cpSync(source, target, { recursive: true });
}

/**
 * Create an isolated sandbox home.
 * @param {{link?: string[], copy?: string[], sessionId?: string}} options
 */
function createSandbox(options = {}) {
  const { link = DEFAULT_LINKS, copy = [], sessionId = randomUUID() } = options;

  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-hook-test-'));
  const configDir = path.join(home, '.claude');
  fs.mkdirSync(configDir, { recursive: true });

  link.forEach(name => linkDir(configDir, name));
  copy.forEach(name => copyDir(configDir, name));

  return {
    home,
    configDir,
    sessionId,
    // An inherited AGENT_CONFIG_DIR or CLAUDE_CONFIG_DIR would point the hook back at real config
    env: { ...process.env, HOME: home, USERPROFILE: home, AGENT_CONFIG_DIR: configDir, CLAUDE_CONFIG_DIR: configDir },
    path: (...parts) => path.join(configDir, ...parts),
    write(relativePath, contents) {
      const target = path.join(configDir, relativePath);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, contents);
      return target;
    },
    read(relativePath) {
      const target = path.join(configDir, relativePath);
      return fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null;
    },
    exists(relativePath) {
      return fs.existsSync(path.join(configDir, relativePath));
    },
    cleanup() {
      fs.rmSync(home, { recursive: true, force: true });
    },
  };
}

module.exports = { createSandbox, REAL_CONFIG_DIR };
