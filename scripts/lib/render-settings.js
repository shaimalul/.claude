/**
 * Render settings.template.json into settings.json: the one implementation
 * used by setup, the merge CLI, and auto-update.
 */

const path = require('path');
const { readFile, writeFile } = require('./files');
const { mergeSettings } = require('./settings-merge');

const TEMPLATE_FILE = 'settings.template.json';
const OUTPUT_FILE = 'settings.json';

const serialize = settings => JSON.stringify(settings, null, 2) + '\n';

// Top-level template keys already offered to this install, so a key the user deletes is not re-added
const OFFERED_KEYS_FILE = '.settings-template-keys.json';

function parse(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** The settings template with `__HOME__` resolved, or null when it is missing or not JSON */
const readTemplate = (configDir, homeDir) => parse((readFile(path.join(configDir, TEMPLATE_FILE)) || '').replace(/__HOME__/g, homeDir));

/**
 * Generate or smart-merge `<configDir>/settings.json` from the template.
 * @returns {{ status: 'generated'|'merged'|'regenerated'|'error', message: string }}
 */
function renderSettings(configDir, homeDir) {
  const outputPath = path.join(configDir, OUTPUT_FILE);
  const recordPath = path.join(configDir, OFFERED_KEYS_FILE);
  const template = readTemplate(configDir, homeDir);

  if (!template) {
    return { status: 'error', message: `${TEMPLATE_FILE} is missing or not valid JSON; ${OUTPUT_FILE} left untouched` };
  }

  const existingRaw = readFile(outputPath);
  const existing = existingRaw === null ? null : parse(existingRaw);
  if (!existing) {
    writeFile(outputPath, serialize(template));
    writeFile(recordPath, serialize(Object.keys(template)));
    return existingRaw === null
      ? { status: 'generated', message: `${OUTPUT_FILE} generated from the template` }
      : { status: 'regenerated', message: `${OUTPUT_FILE} was corrupt and was regenerated from the template` };
  }

  const recorded = parse(readFile(recordPath) || '');
  // An install from before the record existed has already seen every current key
  const offeredKeys = Array.isArray(recorded) ? recorded : Object.keys(template);
  writeFile(outputPath, serialize(mergeSettings(template, existing, homeDir, { offeredKeys })));
  writeFile(recordPath, serialize([...new Set([...offeredKeys, ...Object.keys(template)])]));
  return { status: 'merged', message: `${OUTPUT_FILE} smart-merged with the template; your own hooks were preserved` };
}

module.exports = { renderSettings, readTemplate, TEMPLATE_FILE, OUTPUT_FILE };
