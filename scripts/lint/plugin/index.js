/**
 * The ESLint plugin that enforces the coding and testing rules of this
 * configuration. Every file in rules/ is a rule named after the file; its
 * `meta.scope` ('code' or 'test') turns it on in config.js. Each rule's message
 * tells the agent what to do instead.
 */

const fs = require('fs');
const path = require('path');

const RULES_DIR = path.join(__dirname, 'rules');

const rules = Object.fromEntries(fs.readdirSync(RULES_DIR).filter(name => name.endsWith('.js')).sort()
  .map(name => [path.basename(name, '.js'), require(path.join(RULES_DIR, name))]));

module.exports = { meta: { name: 'claude-rules' }, rules };
