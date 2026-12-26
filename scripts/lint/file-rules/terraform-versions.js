/**
 * Terraform rules from terraform-patterns that pin and protect the setup: a
 * required_version for the module, a version for every provider, state
 * locking on the S3 backend, and EKS access entries instead of the aws-auth
 * ConfigMap.
 */

const fs = require('fs');
const path = require('path');
const { problem } = require('./common');
const { findUp } = require('../../lib/find-up');

const LOCKED = /\b(?:dynamodb_table\s*=|use_lockfile\s*=\s*true\b)/;
const AWS_AUTH = /\b(?:manage|create)_aws_auth_configmap\s*=\s*true\b|\/\/modules\/aws-auth\b|"aws-auth"/;

/** Whether the repo pins the CLI for every module: .terraform-version, or terraform in .tool-versions */
function repoPinsCli(dir) {
  const repoRoot = findUp(dir, ['.git'])?.dir;
  if (findUp(dir, ['.terraform-version'], repoRoot)) return true;
  const tools = findUp(dir, ['.tool-versions'], repoRoot);
  return Boolean(tools) && /^terraform\s/m.test(fs.readFileSync(path.join(tools.dir, tools.name), 'utf8'));
}

/** Whether any .tf file of the module (the file's folder) sets required_version, or the repo pins the CLI */
function moduleHasRequiredVersion(file, text) {
  if (/^\s*required_version\s*=/m.test(text)) return true;
  const dir = path.dirname(file);
  if (repoPinsCli(dir)) return true;
  const siblings = fs.existsSync(dir) ? fs.readdirSync(dir).filter(name => name.endsWith('.tf') && path.join(dir, name) !== file) : [];
  return siblings.some(name => /^\s*required_version\s*=/m.test(fs.readFileSync(path.join(dir, name), 'utf8')));
}

/** Providers under required_providers that name a source but no version */
function providerProblems(block) {
  const lines = block.body.split('\n');
  const problems = [];
  let entry = null;
  lines.forEach((content, index) => {
    const open = /^\s*([\w-]+)\s*=\s*\{\s*$/.exec(content);
    if (open) entry = { name: open[1], line: block.line + index, text: '' };
    else if (entry && /^\s*\}/.test(content)) {
      if (/\bsource\s*=/.test(entry.text) && !/\bversion\s*=/.test(entry.text)) {
        problems.push(problem('tf/provider-version', entry.line, `Provider "${entry.name}" has no version. Pin it (version = "~> 5.0") so an init cannot pull a breaking major.`));
      }
      entry = null;
    } else if (entry) entry.text += `${content}\n`;
  });
  return problems;
}

function versionProblems(file, list, text) {
  const terraformBlocks = list.filter(block => block.kind === 'terraform');
  const problems = terraformBlocks.flatMap(providerProblems);
  if (terraformBlocks.length && !moduleHasRequiredVersion(file, text)) {
    problems.push(problem('tf/required-version', terraformBlocks[0].line, 'Set required_version in the terraform block (required_version = ">= 1.6") so an older or newer CLI cannot apply this module.'));
  }
  const authBlock = list.find(block => AWS_AUTH.test(block.body));
  if (authBlock) problems.push(problem('tf/no-aws-auth', authBlock.line, 'The aws-auth ConfigMap is deprecated. Grant cluster access with EKS access entries (access_entries, aws_eks_access_entry).'));
  return problems;
}

const lockProblems = text => (/\bbucket\s*=/.test(text) && !LOCKED.test(text)
  ? [problem('tf/backend-lock', 1, 'The S3 state backend has no locking. Set dynamodb_table (or use_lockfile = true on Terraform >= 1.10) so two applies cannot corrupt the state.')]
  : []);

module.exports = { versionProblems, lockProblems };
