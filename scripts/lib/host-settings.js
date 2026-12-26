/**
 * Claude Code's user settings: `~/.claude/settings.json` and
 * `settings.local.json`. They turn hooks and auto-approval on or off, so
 * config-edit-guard asks before an agent writes one, from an edit tool or a
 * shell command in any spelling.
 */

const os = require('os');
const path = require('path');
const { getClaudeDir } = require('./paths');

const HOST_SETTINGS = ['settings.json', 'settings.local.json'].map(name => path.resolve(getClaudeDir(), name));

// Every way a shell command spells the settings folder: raw, `~`, `$HOME`, `${HOME}`, spaces escaped
const HOST_SETTINGS_DIRS = (() => {
  const dir = path.dirname(HOST_SETTINGS[0]);
  const forms = [dir, dir.replace(os.homedir(), '~'), dir.replace(os.homedir(), '$HOME'), dir.replace(os.homedir(), '${HOME}')];
  return [...forms, ...forms.map(form => form.replace(/ /g, '\\ '))];
})();

const SETTINGS_NAME = /settings(?:\.local)?\.json/;
// A write command, or a redirect into a settings file itself (not `2>/dev/null`, not `> /tmp/out.json`)
const WRITES_SOMETHING = /\bsed\s+(?:-\S*\s+)*-[a-zA-Z]*i|>\s*["']?[^\s;&|]*settings(?:\.local)?\.json|\btee\b|\b(?:mv|cp|rm|ln|install|truncate)\s/;

/** A shell command that names a user settings file, whatever the parser made of its quoting */
const namesHostSettings = command => SETTINGS_NAME.test(command) && HOST_SETTINGS_DIRS.some(dir => command.includes(dir));

module.exports = { HOST_SETTINGS, namesHostSettings, WRITES_SOMETHING };
