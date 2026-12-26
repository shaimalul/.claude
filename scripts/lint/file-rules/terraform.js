/**
 * Terraform rules from terraform-patterns: typed and described variables,
 * outputs that expose identifiers rather than whole objects, modules pinned to
 * an exact version, tags merged from global_tags, and an encrypted S3 backend.
 * Version pins, state locking, and EKS access live in terraform-versions.js;
 * EKS cluster hardening and log retention in terraform-eks.js.
 */

const path = require('path');
const { problem } = require('./common');
const { versionProblems, lockProblems } = require('./terraform-versions');
const { eksProblems } = require('./terraform-eks');

const EXACT_VERSION = /^\s*version\s*=\s*"=?\s*v?\d+\.\d+\.\d+"/m;
const EXACT_REF = /[?&]ref=v?\d+\.\d+\.\d+(?:$|[&"])/;
const WHOLE_OBJECT = /^(?:module\.[\w-]+|data\.\w+\.[\w-]+|(?!var\.|local\.|each\.|count\.|path\.|terraform\.)[a-z][a-z0-9_]*\.[\w-]+)$/;

/** The line without its comment: # or // outside a string */
function withoutComment(content) {
  let quoted = false;
  for (let index = 0; index < content.length; index += 1) {
    const char = content[index];
    if (char === '"' && content[index - 1] !== '\\') quoted = !quoted;
    if (!quoted && (char === '#' || (char === '/' && content[index + 1] === '/'))) return content.slice(0, index);
  }
  return content;
}

/** Top-level blocks as { kind, labels, line, body } */
function blocks(text) {
  const found = [];
  let current = null;
  let depth = 0;
  text.split('\n').forEach((content, index) => {
    const code = withoutComment(content);
    const header = depth === 0 && /^\s*(\w+)((?:\s+"[^"]*")*)\s*\{/.exec(code);
    if (header) current = { kind: header[1], labels: [...header[2].matchAll(/"([^"]*)"/g)].map(([, label]) => label), line: index + 1, body: '' };
    if (current) current.body += `${code}\n`;
    depth += (code.match(/\{/g) || []).length - (code.match(/\}/g) || []).length;
    if (depth === 0 && current) {
      found.push(current);
      current = null;
    }
  });
  return found;
}

function moduleProblem(block) {
  const source = /^\s*source\s*=\s*"([^"]+)"/m.exec(block.body)?.[1] || '';
  if (!source || /^\.{1,2}\//.test(source)) return null;
  const isRemote = /::|^(?:https?|git|github\.com|bitbucket\.org)/.test(source);
  const pinned = isRemote ? EXACT_REF.test(source) : EXACT_VERSION.test(block.body);
  return pinned ? null : problem('tf/pinned-module', block.line, `Module "${block.labels[0]}" floats. Pin it to an exact version (?ref=v1.2.3, or version = "1.2.3").`);
}

function blockProblem(block) {
  const [name] = block.labels;
  if (block.kind === 'variable' && !(/^\s*type\s*=/m.test(block.body) && /^\s*description\s*=/m.test(block.body))) {
    return problem('tf/variable-type-description', block.line, `Variable "${name}" needs a type and a description (and validation {} where values are limited).`);
  }
  const value = /^\s*value\s*=\s*(\S+)\s*$/m.exec(block.body)?.[1];
  if (block.kind === 'output' && value && WHOLE_OBJECT.test(value)) return problem('tf/output-identifiers', block.line, `Output "${name}" exposes all of ${value}. Output only the identifiers callers need (id, arn, endpoint).`);
  if (block.kind === 'module') return moduleProblem(block);
  if (block.kind === 'resource' && /^\s*tags\s*=/m.test(block.body) && !/global_tags/.test(block.body)) {
    return problem('tf/global-tags', block.line, 'Tags must start from the shared set: tags = merge(local.global_tags, { Name = ... }).');
  }
  return null;
}

const backendProblem = text => [
  ...(/\bbucket\s*=/.test(text) && !/\bencrypt\s*=\s*true\b/.test(text) ? [problem('tf/backend-encrypt', 1, 'The S3 state backend must set encrypt = true.')] : []),
  ...lockProblems(text),
];

function lintTerraform(file, text) {
  if (/(?:^|[\\/])backend-config[\\/]/.test(file) || path.extname(file) !== '.tf') return backendProblem(text);
  const list = blocks(text);
  const backends = list.filter(block => block.kind === 'terraform' && /backend\s+"s3"/.test(block.body)).flatMap(block => backendProblem(block.body));
  return [...list.map(blockProblem).filter(Boolean), ...backends, ...versionProblems(file, list, text), ...eksProblems(list)].sort((a, b) => a.line - b.line);
}

module.exports = { lintTerraform };
