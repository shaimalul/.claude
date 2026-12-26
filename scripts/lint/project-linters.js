/**
 * The project's own linters the end-of-turn check runs: for each, which files
 * it takes, the config that turns it on, how to call it, and how to read its
 * output into problems.
 */

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { CODE_FILE, TYPESCRIPT_FILE, PYTHON_FILE, SHELL_FILE } = require('./file-kinds');

const ESLINT_CONFIGS = ['eslint.config.js', 'eslint.config.mjs', 'eslint.config.cjs', 'eslint.config.ts', 'eslint.config.mts', '.eslintrc.js', '.eslintrc.cjs', '.eslintrc.json', '.eslintrc.yml', '.eslintrc.yaml', '.eslintrc'];
const TS_ERROR = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/;

function parseJson(stdout, fallback = []) {
  try {
    return JSON.parse(stdout || 'null') ?? fallback;
  } catch {
    return fallback;
  }
}

const buildInfo = dir => path.join(os.tmpdir(), `claude-tsc-${crypto.createHash('sha1').update(dir).digest('hex').slice(0, 16)}.tsbuildinfo`);
const hasRuffConfig = dir => fs.existsSync(path.join(dir, 'pyproject.toml')) && fs.readFileSync(path.join(dir, 'pyproject.toml'), 'utf8').includes('[tool.ruff');

const LINTERS = [
  {
    name: 'ESLint', binary: 'eslint', source: 'project', files: CODE_FILE, configs: ESLINT_CONFIGS,
    args: files => ['--format', 'json', '--no-warn-ignored', ...files],
    parse: stdout => parseJson(stdout).flatMap(result => result.messages.filter(message => message.severity === 2)
      .map(message => ({ file: result.filePath, line: message.line ?? 1, ruleId: message.ruleId || 'eslint', message: `${message.message} (project ESLint)` }))),
  },
  {
    name: 'tsc', binary: 'tsc', source: 'project', files: TYPESCRIPT_FILE, configs: ['tsconfig.json'],
    args: (files, dir) => ['--noEmit', '--incremental', '--tsBuildInfoFile', buildInfo(dir), '-p', 'tsconfig.json', '--pretty', 'false'],
    parse: (stdout, dir) => stdout.split('\n').map(line => TS_ERROR.exec(line)).filter(Boolean)
      .map(([, file, line, , code, message]) => ({ file: path.resolve(dir, file), line: Number(line), ruleId: code, message: `${message} (tsc)` })),
  },
  {
    name: 'ruff', binary: 'ruff', source: 'project-or-system', files: PYTHON_FILE, configs: ['ruff.toml', '.ruff.toml', 'pyproject.toml'], accepts: (dir, name) => name !== 'pyproject.toml' || hasRuffConfig(dir),
    args: files => ['check', '--output-format', 'json', '--exit-zero', ...files],
    parse: stdout => parseJson(stdout).map(item => ({ file: path.resolve(item.filename), line: item.location?.row ?? 1, ruleId: item.code || 'ruff', message: `${item.message} (ruff)` })),
  },
  {
    name: 'shellcheck', binary: 'shellcheck', source: 'system', files: SHELL_FILE, configs: null,
    args: files => ['-f', 'json', ...files],
    parse: stdout => parseJson(stdout).map(item => ({ file: path.resolve(item.file), line: item.line ?? 1, ruleId: `SC${item.code}`, message: `${item.message} (shellcheck)` })),
  },
];

module.exports = { LINTERS };
