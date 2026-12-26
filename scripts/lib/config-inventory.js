/**
 * Single source of truth for what this configuration actually contains.
 *
 * Every census - the integrity checks, and any documentation that claims a
 * count - should read from here rather than hand-maintaining a table that
 * silently drifts as files are added.
 */

const fs = require('fs');
const path = require('path');

const { readFrontmatterFields, readExtends } = require('./skill-frontmatter');

const CONFIG_DIR = path.resolve(__dirname, '..', '..');

/** Runner prefixes a hook command may carry before its script path */
const RUNNERS = ['node', 'bash', 'sh', 'python3', 'python'];

// Resolves node for hooks spawned without a login PATH, then runs the script after it
const NODE_WRAPPER = /scripts\/hooks\/run-node\.sh$/;

// Skills synced from claude.ai: Claude writes them, so no rule of this setup applies to them
const SYNCED_SKILLS = path.join(CONFIG_DIR, 'skills', 'synced');

const listDir = (dir, predicate) =>
  fs.existsSync(dir) ? fs.readdirSync(dir).filter(predicate).sort() : [];

/** Every skill directory with its frontmatter and Extends declaration */
function listSkills() {
  const skillsDir = path.join(CONFIG_DIR, 'skills');
  return listDir(skillsDir, entry =>
    fs.existsSync(path.join(skillsDir, entry, 'SKILL.md'))
  ).map(dirName => {
    const filePath = path.join(skillsDir, dirName, 'SKILL.md');
    return {
      dirName,
      path: filePath,
      frontmatter: readFrontmatterFields(filePath),
      extends: readExtends(filePath),
    };
  });
}

/** Every custom agent (`agents/<name>.md`) with its frontmatter */
function listAgents() {
  const agentsDir = path.join(CONFIG_DIR, 'agents');
  return listDir(agentsDir, entry => entry.endsWith('.md')).map(fileName => {
    const filePath = path.join(agentsDir, fileName);
    return {
      dirName: fileName.replace(/\.md$/, ''),
      path: filePath,
      frontmatter: readFrontmatterFields(filePath),
    };
  });
}

/** Every Markdown file of this setup that an agent reads, as absolute paths */
function listAgentMarkdown() {
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' || full === SYNCED_SKILLS ? [] : walk(full);
    return entry.name.endsWith('.md') ? [full] : [];
  });
  return ['agents', 'skills', 'rules'].flatMap(dir => walk(path.join(CONFIG_DIR, dir)));
}

const listNamed = (dirName, filter) => {
  const dir = path.join(CONFIG_DIR, dirName);
  return listDir(dir, filter).map(name => ({ name, path: path.join(dir, name) }));
};

const listRules = () => listNamed('rules', entry => entry.endsWith('.md'));
const listHookScripts = () =>
  listNamed('scripts/hooks', entry => !entry.startsWith('.') && (entry.endsWith('.js') || entry.endsWith('.sh')));

/**
 * Resolve a hook command to a script path, or null when it is an external
 * binary invocation (e.g. `afplay ...`) rather than a script.
 */
function resolveHookCommand(command) {
  const parts = command.trim().split(/\s+/);
  const skip = RUNNERS.includes(parts[0]) || NODE_WRAPPER.test(parts[0]) ? 1 : 0;
  const candidate = parts[skip];
  if (!candidate) return null;
  // The config root is this checkout, wherever it is cloned (CI clones it elsewhere): the template's
  // __HOME__ and the rendered config's absolute paths from the machine that rendered it both map here
  const home = path.dirname(CONFIG_DIR);
  const expanded = candidate
    .replace(/^(?:__HOME__|\/\S*?)\/\.claude(?=\/)/, CONFIG_DIR)
    .replace('__HOME__', home)
    .replace(/^~(?=\/)/, home);
  return expanded.includes('/') ? expanded : null;
}

/**
 * Every hook registered in a settings file, flattened across events. Accepts
 * flat entries and nested matcher groups alike.
 */
function listRegisteredHooks(settingsPath) {
  if (!fs.existsSync(settingsPath)) return [];
  const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));

  return Object.entries(settings.hooks || {}).flatMap(([event, groups]) =>
    (groups || []).flatMap(group =>
      (group.hooks || [group]).map(hook => ({
        event,
        matcher: group.matcher,
        command: hook.command,
        timeout: hook.timeout,
        scriptPath: resolveHookCommand(hook.command || ''),
      }))
    )
  );
}

module.exports = {
  listAgentMarkdown,
  CONFIG_DIR,
  listSkills,
  listAgents,
  listRules,
  listHookScripts,
  listRegisteredHooks,
  resolveHookCommand,
};
