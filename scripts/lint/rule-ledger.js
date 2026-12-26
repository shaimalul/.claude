#!/usr/bin/env node
/**
 * The rule ledger: every hard rule (a line with NEVER, MUST, or ALWAYS outside
 * a code fence) in the CLAUDE.md, rules, agents, and skill files, and what
 * enforces it. An entry names a check (a lint rule, a hook script, a validator
 * test ID, or a script path) or says `judgment` with the reason no script can.
 *
 *   node ~/.claude/scripts/lint/rule-ledger.js   prints the hard rules the ledger does not list yet
 */

const fs = require('fs');
const path = require('path');
const { CONFIG_DIR } = require('../lib/config-inventory');
const { spawnSync } = require('child_process');
const { buildConfig } = require('./config');
const { kindOf } = require('./file-kinds');

const LEDGER_FILE = path.join(__dirname, 'rule-ledger.json');
const HARD = /(?:^|[^A-Za-z])(?:NEVER|MUST|ALWAYS)(?:[^A-Za-z]|$)/;
const FENCE = /^ {0,3}(?:`{3,}|~{3,})/;

const normalize = line => line.trim().replace(/\s+/g, ' ');

/** Files the ledger covers, relative to the config repo: every agent-read Markdown file, vendored folders left out */
function ruleFiles(root = CONFIG_DIR) {
  const listed = spawnSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'CLAUDE.md', 'rules', 'agents', 'skills'], { cwd: root, encoding: 'utf8' }).stdout || '';
  return listed.split('\n').filter(file => file.endsWith('.md') && kindOf(path.join(root, file)) === 'markdown' && fs.existsSync(path.join(root, file)));
}

/** Every hard rule as { file, text } */
function hardRules(root = CONFIG_DIR) {
  return ruleFiles(root).flatMap(file => {
    let open = false;
    return fs.readFileSync(path.join(root, file), 'utf8').split('\n').flatMap(line => {
      if (FENCE.test(line)) open = !open;
      return !open && !FENCE.test(line) && HARD.test(line) ? [{ file, text: normalize(line) }] : [];
    });
  });
}

const readLedger = () => JSON.parse(fs.readFileSync(LEDGER_FILE, 'utf8'));
const keyOf = ({ file, text }) => `${file}\u0000${text}`;

/** Rule ids the lint config turns on */
const lintRuleIds = () => new Set(buildConfig().flatMap(block => Object.keys(block.rules || {})));

/** Whether `check` names something that exists */
function checkExists(check, root = CONFIG_DIR) {
  if (check === 'judgment') return true;
  if (lintRuleIds().has(check)) return true;
  if (fs.existsSync(path.join(root, check))) return true;
  if (fs.existsSync(path.join(root, 'scripts', 'hooks', check))) return true;
  const testsDir = path.join(root, 'scripts', 'tests');
  return /^[A-Z]{2,3}-\d{2}$/.test(check) && fs.readdirSync(testsDir).filter(name => name.endsWith('.js')).some(name => fs.readFileSync(path.join(testsDir, name), 'utf8').includes(`'${check} `));
}

if (require.main === module) {
  const listed = new Set(readLedger().map(keyOf));
  const missing = hardRules().filter(rule => !listed.has(keyOf(rule)));
  process.stdout.write(`${JSON.stringify(missing.map(rule => ({ ...rule, enforcedBy: '?', why: '?' })), null, 2)}\n`);
}

module.exports = { hardRules, readLedger, keyOf, checkExists };
