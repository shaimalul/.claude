#!/usr/bin/env node
/**
 * CLI for rendering settings.template.json into settings.json.
 * Called by setup.sh.
 *
 * Usage:
 *   node scripts/merge-settings.js              generate, or smart-merge into an existing file
 *   node scripts/merge-settings.js --overwrite  discard settings.json and regenerate from the template
 */

const fs = require('fs');
const path = require('path');
const { getHomeDir, getConfigDir } = require('./lib/paths');
const { log } = require('./lib/hook-io');
const { renderSettings, OUTPUT_FILE } = require('./lib/render-settings');

const configDir = getConfigDir();

if (process.argv.includes('--overwrite')) {
  fs.rmSync(path.join(configDir, OUTPUT_FILE), { force: true });
}

const { status, message } = renderSettings(configDir, getHomeDir());
log(message);
process.exit(status === 'error' ? 1 : 0);
