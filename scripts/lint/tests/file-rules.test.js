const { describe, test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { lintText } = require('../engine');

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'lint-files-'));
fs.writeFileSync(path.join(ROOT, 'package.json'), '{}');
after(() => fs.rmSync(ROOT, { recursive: true, force: true }));

const file = name => path.join(ROOT, name);
const rulesOf = problems => problems.map(problem => problem.ruleId);
const lint = (name, lines) => lintText(file(name), lines.join('\n'));

describe('CSS and SCSS', () => {
  test('flags physical properties, raw colors, px spacing, and 100vh', async () => {
    const problems = await lint('src/a.module.scss', [
      '.card {',
      '  margin-left: 8px;',
      '  text-align: right;',
      '  color: #3c87cd;',
      '  padding: 17px;',
      '  height: 100vh;',
      '}',
    ]);
    assert.deepEqual(rulesOf(problems), ['css/logical-properties', 'css/no-px-spacing', 'css/logical-properties', 'css/no-raw-color', 'css/no-px-spacing', 'css/no-100vh']);
  });

  test('allows tokens, logical properties, variable definitions, and a vh fallback line', async () => {
    const problems = await lint('src/b.scss', [
      '$tooltip-offset: 12px;',
      '$brand: #3c87cd;',
      ':root { --gap: 16px; }',
      '.card:hover {',
      '  margin-inline-start: $tooltip-offset;',
      '  border: 1px solid colors.$gray-20;',
      '  text-align: start;',
      '  height: 100vh;',
      '  height: 100dvh;',
      '}',
      '@media (max-width: 768px) { .card { padding: 0; } }',
    ]);
    assert.deepEqual(problems, []);
  });
});

describe('Dockerfile', () => {
  test('flags an unpinned or full base, root user, single-stage build, and secrets in ENV', async () => {
    fs.writeFileSync(file('.dockerignore'), 'node_modules\n.env*\n');
    const problems = await lint('Dockerfile', ['FROM node:22-bullseye', 'ENV NPM_TOKEN=abc', 'COPY . .', 'RUN npm ci && npm run build', 'CMD ["node", "dist/main.js"]']);
    assert.deepEqual(rulesOf(problems).sort(), ['docker/layer-order', 'docker/multi-stage', 'docker/no-secret-env', 'docker/non-root-user', 'docker/slim-base']);
    const latest = await lint('Dockerfile', ['FROM node', 'USER node']);
    assert.deepEqual(rulesOf(latest), ['docker/pinned-base']);
  });

  test('accepts the two-stage pattern', async () => {
    const problems = await lint('Dockerfile', [
      'FROM node:22-alpine AS builder', 'COPY package*.json ./', 'RUN npm ci', 'COPY . .', 'RUN npm run build',
      'FROM node:22-alpine', 'USER node', 'COPY --from=builder /app/dist ./dist', 'CMD ["node", "dist/main.js"]',
    ]);
    assert.deepEqual(problems, []);
  });

  test('flags a missing .dockerignore entry for .env', async () => {
    fs.mkdirSync(file('svc'), { recursive: true });
    fs.writeFileSync(file('svc/.dockerignore'), 'node_modules\n');
    const problems = await lint('svc/Dockerfile', ['FROM node:22-alpine', 'USER node']);
    assert.deepEqual(rulesOf(problems), ['docker/dockerignore']);
  });
});

describe('GitHub workflows', () => {
  test('flags unpinned actions, npm install, a hardcoded node version, injection, static keys, and missing permissions', async () => {
    const problems = await lint('.github/workflows/ci.yml', [
      'on: pull_request',
      'jobs:',
      '  test:',
      '    runs-on: ubuntu-latest',
      '    steps:',
      '      - uses: actions/checkout@main',
      '      - uses: actions/setup-node@v4',
      '        with:',
      '          node-version: 22',
      '      - run: npm install',
      '      - run: |',
      '          echo "Building ${{ github.event.pull_request.title }}"',
      '      - uses: aws-actions/configure-aws-credentials@v4',
      '        with:',
      '          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}',
    ]);
    assert.deepEqual(rulesOf(problems).sort(), [
      'ci/no-npm-install', 'ci/no-run-injection', 'ci/node-version-file', 'ci/oidc', 'ci/permissions', 'ci/pinned-actions', 'ci/timeout-minutes',
    ]);
  });

  test('accepts a pinned, scoped workflow that passes untrusted input through env', async () => {
    const problems = await lint('.github/workflows/ok.yml', [
      'on: pull_request',
      'permissions:',
      '  contents: read',
      'jobs:',
      '  test:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 15',
      '    steps:',
      '      - uses: actions/checkout@v4',
      '      - uses: ./.github/actions/setup',
      '      - uses: actions/setup-node@v4',
      '        with:',
      '          node-version-file: .nvmrc',
      '      - run: npm ci && npm install -g pnpm',
      '      - run: echo "$TITLE"',
      '        env:',
      '          TITLE: ${{ github.event.pull_request.title }}',
    ]);
    assert.deepEqual(problems, []);
  });
});

describe('Terraform', () => {
  test('flags untyped variables, whole-object outputs, floating modules, tags without global_tags, and an unencrypted backend', async () => {
    const problems = await lint('infra/main.tf', [
      'variable "env" {',
      '  default = "dev"',
      '}',
      'output "cluster" {',
      '  value = module.eks',
      '}',
      'module "eks" {',
      '  source  = "terraform-aws-modules/eks/aws"',
      '  version = "~> 20.0"',
      '}',
      'resource "aws_s3_bucket" "logs" {',
      '  tags = { Name = "logs" }',
      '}',
    ]);
    assert.deepEqual(rulesOf(problems).sort(), ['tf/global-tags', 'tf/output-identifiers', 'tf/pinned-module', 'tf/variable-type-description']);
    const backend = await lint('infra/backend-config/prod.conf', ['bucket = "acme-tfstate"', 'key = "terraform.tfstate"']);
    assert.deepEqual(rulesOf(backend), ['tf/backend-encrypt', 'tf/backend-lock']);
  });

  test('accepts the documented patterns', async () => {
    const problems = await lint('infra/ok.tf', [
      'variable "env" {',
      '  type        = string',
      '  description = "Environment name"',
      '}',
      'output "cluster_id" {',
      '  value = module.eks.cluster_id',
      '}',
      'module "eks" {',
      '  source = "git::https://github.com/acme/tf-modules.git//eks?ref=v1.4.2"',
      '}',
      'resource "aws_s3_bucket" "logs" {',
      '  tags = merge(local.global_tags, { Name = "logs" })',
      '}',
    ]);
    assert.deepEqual(problems, []);
  });
});

describe('Shell scripts', () => {
  test('flags a fixed bash path, missing strict mode, and trap RETURN', async () => {
    const problems = await lint('scripts/run.sh', ['#!/bin/bash', 'cleanup() { rm -f "$tmp"; }', 'trap cleanup RETURN', 'echo hi']);
    assert.deepEqual(rulesOf(problems).sort(), ['sh/env-bash', 'sh/no-trap-return', 'sh/strict-mode']);
  });

  test('accepts the script template, and leaves POSIX sh scripts alone', async () => {
    assert.deepEqual(await lint('scripts/ok.sh', ['#!/usr/bin/env bash', 'set -euo pipefail', 'main() { echo hi; }', 'main "$@"']), []);
    assert.deepEqual(await lint('scripts/posix.sh', ['#!/bin/sh', 'echo hi']), []);
  });
});

describe('Python', () => {
  test('flags missing type hints, a generic raise, and anonymous tuple returns', async () => {
    const problems = await lint('app/service.py', [
      'def load(user_id):',
      '    if not user_id:',
      '        raise Exception("missing id")',
      '    return user_id, "ok"',
      '',
      'def pair(a: int, b: int) -> tuple[int, int]:',
      '    return (a, b)',
    ]);
    assert.deepEqual(rulesOf(problems), ['py/type-hints', 'py/custom-exception', 'py/no-tuple-return', 'py/no-tuple-return', 'py/no-tuple-return']);
  });

  test('accepts typed functions, methods, and custom exceptions', async () => {
    const problems = await lint('app/ok.py', [
      'class UserNotFound(Exception):',
      '    pass',
      '',
      'class Repo:',
      '    def get(self, user_id: str,',
      '            strict: bool = False) -> "User":',
      '        raise UserNotFound(user_id)',
      '',
      '    @classmethod',
      '    def create(cls, *args: str, **kwargs: int) -> "Repo":',
      '        return cls()',
    ]);
    assert.deepEqual(problems, []);
  });
});

describe('file rules in the shapes real repos use', () => {
  test('checks a git module source despite the // in its URL', async () => {
    const problems = await lint('infra/git.tf', ['module "eks" {', '  source = "git::https://github.com/acme/tf.git//eks?ref=main"', '}']);
    assert.deepEqual(rulesOf(problems), ['tf/pinned-module']);
  });

  test('accepts the long form of strict mode', async () => {
    assert.deepEqual(await lint('scripts/long.sh', ['#!/usr/bin/env bash', 'set -o errexit -o nounset -o pipefail', 'echo hi']), []);
  });

  test('leaves Dockerfile docs and templates alone, and a full builder image', async () => {
    assert.deepEqual(await lint('docs/Dockerfile.md', ['FROM node', 'RUN npm ci']), []);
    const problems = await lint('Dockerfile', ['FROM golang:1.22 AS builder', 'RUN go build -o /app .', 'FROM gcr.io/distroless/static:nonroot', 'COPY --from=builder /app /app']);
    assert.deepEqual(problems, []);
  });

  test('finds a .dockerignore at the build context root of a monorepo', async () => {
    fs.mkdirSync(file('.git'), { recursive: true });
    fs.mkdirSync(file('apps/api'), { recursive: true });
    const problems = await lint('apps/api/Dockerfile', ['FROM node:22-alpine', 'USER node']);
    assert.deepEqual(problems, []);
  });

  test('allows a matrix expression as the Node version', async () => {
    const problems = await lint('.github/workflows/matrix.yml', ['permissions:', '  contents: read', 'jobs:', '  t:', '    steps:', '      - uses: actions/setup-node@v4', '        with:', '          node-version: ${{ matrix.node }}']);
    assert.deepEqual(problems, []);
  });
});
