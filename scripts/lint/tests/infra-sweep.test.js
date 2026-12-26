const { describe, test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { lintText } = require('../engine');

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'lint-infra-'));
fs.writeFileSync(path.join(ROOT, 'package.json'), '{}');
fs.writeFileSync(path.join(ROOT, '.dockerignore'), 'node_modules\n.env*\n');
after(() => fs.rmSync(ROOT, { recursive: true, force: true }));

const rulesOf = problems => problems.map(problem => problem.ruleId);
const lint = (name, lines) => lintText(path.join(ROOT, name), lines.join('\n'));
const RUNTIME = ['FROM node:22-alpine', 'USER node'];

describe('Dockerfile steps', () => {
  test('flags apt and apk installs that keep their package cache', async () => {
    const problems = await lint('Dockerfile', ['FROM debian:12-slim', 'RUN apt-get update && apt-get install -y curl', 'RUN apk add git', 'USER app']);
    assert.deepEqual(rulesOf(problems), ['docker/apt-cleanup', 'docker/apk-no-cache']);
  });

  test('accepts a cleaned apt install, a cache mount, and apk --no-cache', async () => {
    const problems = await lint('Dockerfile', [
      'FROM debian:12-slim',
      'RUN apt-get update \\',
      '  && apt-get install -y --no-install-recommends curl \\',
      '  && rm -rf /var/lib/apt/lists/*',
      'RUN --mount=type=cache,target=/var/cache/apt apt-get install -y git',
      'RUN apk add --no-cache git',
      'USER app',
    ]);
    assert.deepEqual(problems, []);
  });

  test('checks the package cache only in stages that ship', async () => {
    const problems = await lint('Dockerfile', [
      'FROM debian:12-slim AS tools', 'RUN apt-get update && apt-get install -y gcc',
      'FROM debian:12-slim AS base', 'RUN apt-get update && apt-get install -y curl',
      'FROM base', 'COPY --from=tools /usr/bin/gcc /usr/bin/gcc', 'USER app',
    ]);
    assert.deepEqual(problems.map(({ ruleId, line }) => `${line} ${ruleId}`), ['4 docker/apt-cleanup']);
  });

  test('flags a dependency install after the whole context is copied', async () => {
    const problems = await lint('Dockerfile', ['FROM node:22-alpine AS builder', 'WORKDIR /app', 'COPY . .', 'RUN npm ci', ...RUNTIME]);
    assert.deepEqual(rulesOf(problems), ['docker/layer-order']);
    const python = await lint('Dockerfile', ['FROM python:3.12-slim AS builder', 'COPY . /app', 'RUN pip install -r /app/requirements.txt', 'FROM python:3.12-slim', 'USER app']);
    assert.deepEqual(rulesOf(python), ['docker/layer-order']);
  });

  test('accepts manifests copied before the install, and a copy in another stage', async () => {
    const problems = await lint('Dockerfile', [
      'FROM node:22-alpine AS builder', 'COPY package.json package-lock.json ./', 'RUN npm ci', 'COPY . .', 'RUN npm run build',
      'FROM node:22-alpine AS deps', 'COPY package*.json ./', 'RUN npm ci --omit=dev',
      ...RUNTIME, 'COPY --from=builder /app/dist ./dist',
    ]);
    assert.deepEqual(problems, []);
  });

  test('flags a runtime stage that copies node_modules with dev dependencies', async () => {
    const builder = ['FROM node:22-alpine AS builder', 'COPY package*.json ./', 'RUN npm install --global npm@11 && npm ci', 'COPY . .', 'RUN npm run build'];
    const problems = await lint('Dockerfile', [...builder, ...RUNTIME, 'COPY --from=builder /app/node_modules ./node_modules']);
    assert.deepEqual(rulesOf(problems), ['docker/prod-deps-only']);
    const pruned = await lint('Dockerfile', [...builder, 'RUN npm prune --omit=dev', ...RUNTIME, 'COPY --from=builder /app/node_modules ./node_modules']);
    assert.deepEqual(pruned, []);
    const testTarget = await lint('Dockerfile', [...builder, ...RUNTIME, 'COPY --from=builder /app/dist ./dist', 'FROM node:22-alpine AS test', 'COPY --from=builder /app/node_modules ./node_modules']);
    assert.deepEqual(testTarget, []);
  });

  test('leaves a Dockerfile with no FROM alone', async () => {
    assert.deepEqual(await lint('Dockerfile', ['# base image comes from the build tool', 'RUN apt-get update']), []);
  });

  test('flags a download URL with a hardcoded CPU architecture', async () => {
    const problems = await lint('Dockerfile', ['FROM alpine:3.20', 'RUN curl -fsSL https://example.com/tool_linux_amd64.tar.gz | tar xz', 'USER nobody']);
    assert.deepEqual(rulesOf(problems), ['docker/arch-neutral']);
  });

  test('accepts a download that picks the architecture at build time', async () => {
    const problems = await lint('Dockerfile', [
      'FROM alpine:3.20', 'ARG TARGETARCH',
      'RUN curl -fsSL "https://example.com/tool_linux_${TARGETARCH}.tar.gz" | tar xz',
      'RUN ARCH="$(uname -m)" && curl -fsSL "https://example.com/aws-${ARCH}.zip" -o aws.zip && echo x86_64',
      'USER nobody',
    ]);
    assert.deepEqual(problems, []);
  });
});

describe('Bash scripts', () => {
  const script = lines => ['#!/usr/bin/env bash', 'set -euo pipefail', ...lines];

  test('flags single-bracket tests, stdout errors, leaked temp files, and function globals', async () => {
    const problems = await lint('scripts/deploy.sh', script([
      'tmp_dir=$(mktemp -d)',
      'deploy() {',
      '  target="$1"',
      '  if [ -z "$target" ]; then',
      '    echo "Error: target is required"',
      '    exit 1',
      '  fi',
      '}',
      'deploy "$@"',
    ]));
    assert.deepEqual(problems.map(({ ruleId, line }) => `${line} ${ruleId}`), ['3 sh/mktemp-cleanup', '5 sh/local-vars', '6 sh/double-brackets', '7 sh/errors-to-stderr']);
  });

  test('flags an emptiness test on a variable set -u has never seen', async () => {
    const problems = await lint('scripts/notify.sh', script(['if [[ -n "$SLACK_WEBHOOK" ]]; then', '  curl -fsS -X POST "${SLACK_WEBHOOK}"', 'fi']));
    assert.deepEqual(rulesOf(problems), ['sh/unset-test']);
  });

  test('accepts the same script done right', async () => {
    const problems = await lint('scripts/deploy.sh', script([
      'tmp_dir=$(mktemp -d)',
      "trap 'rm -rf \"$tmp_dir\"' EXIT",
      'RESULT=""',
      'deploy() {',
      '  local target="$1" attempt',
      '  attempt=0',
      '  RESULT="ok"',
      '  status="done"',
      '  if [[ -z "$target" || -n "${SLACK_WEBHOOK:-}" ]]; then',
      '    echo "Error: target is required" >&2',
      '    exit 1',
      '  fi',
      "  awk '{ line=$0; if (line ~ /[ x ]/) print }' \"$tmp_dir/log\"",
      '  python3 -c "',
      'value=1',
      'print([ value ])',
      '"',
      '  cat <<EOF',
      'Warning: [ this is text ]',
      'EOF',
      '}',
      'deploy "$@"',
      'echo "Warning count: 0 [ ok ] $status"',
    ]));
    assert.deepEqual(problems, []);
  });

  test('leaves runner temp files and moved temp files alone', async () => {
    const problems = await lint('scripts/report.sh', script([
      'out=$(mktemp "${RUNNER_TEMP}/report.XXXXXX")',
      'next=$(mktemp)',
      'sort "$out" > "$next"',
      'mv "$next" "$out"',
    ]));
    assert.deepEqual(problems, []);
  });
});

describe('Bash libraries and keywords', () => {
  test('leaves a library of functions alone: its caller reads the globals', async () => {
    const problems = await lint('scripts/deploy-functions.sh', ['#!/usr/bin/env bash', 'set -euo pipefail', 'DEFAULT_ENV=dev', 'collect() {', '  changed_args=("--env" "$DEFAULT_ENV")', '}']);
    assert.deepEqual(problems, []);
  });

  test('does not read a variable named like done as a do keyword', async () => {
    const problems = await lint('scripts/wait.sh', ['#!/usr/bin/env bash', 'set -euo pipefail', 'wait_all() {', '  local done=false', '  while [[ $done == false ]]; do done=true; done', '}', 'wait_all']);
    assert.deepEqual(problems, []);
  });
});

describe('GitHub workflow jobs', () => {
  const { spawnSync } = require('child_process');
  const repo = path.join(ROOT, 'svc-repo');
  fs.mkdirSync(path.join(repo, '.github/workflows'), { recursive: true });
  spawnSync('git', ['init', '-q', repo]);
  spawnSync('git', ['-C', repo, 'remote', 'add', 'origin', 'git@github.com:acme/svc-repo.git']);
  const workflow = (name, lines) => lintText(path.join(repo, '.github/workflows', name), lines.join('\n'));
  const HEADER = ['on: [pull_request]', 'permissions:', '  contents: read', 'jobs:'];

  test('flags a job with no timeout, write-all permissions, and a third-party action pinned by tag', async () => {
    const problems = await workflow('ci.yml', [
      ...HEADER,
      '  test:',
      '    runs-on: ubuntu-latest',
      '    permissions: write-all',
      '    steps:',
      '      - uses: actions/checkout@v4',
      '      - uses: acme/shared-actions/setup@v2',
      '      - uses: docker/build-push-action@v6',
    ]);
    assert.deepEqual(problems.map(({ ruleId, line }) => `${line} ${ruleId}`), ['5 ci/timeout-minutes', '7 ci/no-write-all', '11 ci/pinned-action-sha']);
  });

  test('accepts a timeout on every runner job, a reusable workflow call, and SHA pins', async () => {
    const problems = await workflow('ok.yml', [
      ...HEADER,
      '  test:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 15',
      '    steps:',
      '      - uses: docker/build-push-action@263435318d21b8e681c14492fe198d362a7d2c83 # v6',
      '  release:',
      '    uses: acme/ci-templates/.github/workflows/release.yml@v1',
      '    secrets: inherit',
      '  e2e:',
      '    uses: ./.github/workflows/e2e.yml',
      '    secrets: inherit',
    ]);
    assert.deepEqual(problems, []);
  });

  test('flags secrets: inherit to another organisation', async () => {
    const problems = await workflow('release.yml', [
      ...HEADER,
      '  release:',
      '    uses: vendor/ci-templates/.github/workflows/release.yml@4f1c2b3a4f1c2b3a4f1c2b3a4f1c2b3a4f1c2b3a',
      '    secrets: inherit # all of them',
    ]);
    assert.deepEqual(rulesOf(problems), ['ci/no-inherit-external']);
  });
});

describe('Terraform versions, locking, and cluster access', () => {
  test('flags a terraform block with no required_version and a provider with no version', async () => {
    const problems = await lint('infra/svc/versions.tf', [
      'terraform {',
      '  required_providers {',
      '    aws = {',
      '      source = "hashicorp/aws"',
      '    }',
      '    random = {',
      '      source  = "hashicorp/random"',
      '      version = "~> 3.6"',
      '    }',
      '  }',
      '}',
    ]);
    assert.deepEqual(problems.map(({ ruleId, line }) => `${line} ${ruleId}`), ['1 tf/required-version', '3 tf/provider-version']);
  });

  test('accepts required_version in a sibling file of the same module', async () => {
    fs.mkdirSync(path.join(ROOT, 'infra/split'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'infra/split/versions.tf'), 'terraform {\n  required_version = ">= 1.6"\n}\n');
    const problems = await lint('infra/split/backend.tf', ['terraform {', '  backend "s3" {}', '}']);
    assert.deepEqual(problems, []);
  });

  test('accepts a repo that pins the Terraform CLI in .terraform-version', async () => {
    fs.mkdirSync(path.join(ROOT, 'pinned/modules/s3'), { recursive: true });
    fs.mkdirSync(path.join(ROOT, 'pinned/.git'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'pinned/.terraform-version'), '1.10.1\n');
    const problems = await lint('pinned/modules/s3/versions.tf', ['terraform {', '  required_providers {', '    aws = {', '      source  = "hashicorp/aws"', '      version = "~> 5.0"', '    }', '  }', '}']);
    assert.deepEqual(problems, []);
  });

  test('flags a state backend without locking', async () => {
    const problems = await lint('infra/backend-config/prod.conf', ['bucket  = "acme-tfstate"', 'key     = "terraform.tfstate"', 'encrypt = true']);
    assert.deepEqual(rulesOf(problems), ['tf/backend-lock']);
    const locked = await lint('infra/backend-config/stg.conf', ['bucket = "acme-tfstate"', 'encrypt = true', 'use_lockfile = true']);
    assert.deepEqual(locked, []);
  });

  test('flags the aws-auth ConfigMap instead of EKS access entries', async () => {
    const problems = await lint('infra/eks/main.tf', [
      'module "eks_auth" {',
      '  source  = "terraform-aws-modules/eks/aws//modules/aws-auth"',
      '  version = "20.8.5"',
      '  manage_aws_auth_configmap = true',
      '}',
      '# access entries replace aws-auth',
    ]);
    assert.deepEqual(problems.map(({ ruleId, line }) => `${line} ${ruleId}`), ['1 tf/no-aws-auth']);
  });
});

describe('Kubernetes manifests', () => {
  const deployment = container => [
    'apiVersion: apps/v1',
    'kind: Deployment',
    'metadata:',
    '  name: orders-api',
    'spec:',
    '  template:',
    '    spec:',
    '      containers:',
    ...container,
  ];

  test('flags a latest image, missing resources and probe, root user, and static AWS keys', async () => {
    const problems = await lint('deploy/orders-api.yaml', deployment([
      '        - name: api',
      '          image: acme/orders-api:latest',
      '          env:',
      '            - name: AWS_ACCESS_KEY_ID',
      '              valueFrom:',
      '                secretKeyRef: { name: aws, key: id }',
    ]));
    assert.deepEqual(problems.map(({ ruleId, line }) => `${line} ${ruleId}`), [
      '2 k8s/run-as-non-root', '9 k8s/resources', '9 k8s/readiness-probe', '10 k8s/image-tag', '12 k8s/no-aws-keys',
    ]);
  });

  test('accepts a hardened deployment, and leaves non-Kubernetes YAML alone', async () => {
    const problems = await lint('deploy/orders-api.yaml', [
      '# orders API',
      '---',
      ...deployment([
        '      - name: api',
        '        image: "123456789012.dkr.ecr.us-east-1.amazonaws.com/orders-api:1.4.2"',
        '        resources:',
        '          requests: { cpu: 100m, memory: 256Mi }',
        '          limits:',
        '            memory: 256Mi',
        '        readinessProbe:',
        '          httpGet: { path: /health, port: 8080 }',
        '        securityContext:',
        '          runAsNonRoot: true',
      ]),
      '---',
      'apiVersion: v1',
      'kind: ServiceAccount',
      'metadata:',
      '  name: orders-api',
      '  annotations:',
      '    eks.amazonaws.com/role-arn: arn:aws:iam::123456789012:role/orders-api',
    ]);
    assert.deepEqual(problems, []);
    assert.deepEqual(await lint('docker-compose.yml', ['services:', '  api:', '    image: acme/api:latest']), []);
  });

  test('flags the deprecated ingress class annotation', async () => {
    const problems = await lint('deploy/ingress.yaml', [
      'apiVersion: networking.k8s.io/v1',
      'kind: Ingress',
      'metadata:',
      '  name: orders',
      '  annotations:',
      '    kubernetes.io/ingress.class: alb',
      'spec:',
      '  rules: []',
    ]);
    assert.deepEqual(problems.map(({ ruleId, line }) => `${line} ${ruleId}`), ['6 k8s/ingress-class-name']);
  });

  test('leaves a kustomize patch alone', async () => {
    const problems = await lint('overlays/prod/replicas.yaml', deployment(['        - name: api', '          env:', '            - name: LOG_LEVEL', '              value: warn']));
    assert.deepEqual(problems, []);
  });

  test('leaves Helm templates alone', async () => {
    const problems = await lint('chart/templates/deployment.yaml', deployment(['        - name: api', '          image: "{{ .Values.image.repository }}:{{ .Values.image.tag }}"']));
    assert.deepEqual(problems, []);
  });
});

describe('Terraform EKS clusters and log groups', () => {
  const VERSIONS = ['terraform {', '  required_version = ">= 1.6"', '}'];

  test('flags a cluster without secrets encryption or audit logs, and a log group kept forever', async () => {
    const problems = await lint('infra/eks/cluster.tf', [
      ...VERSIONS,
      'resource "aws_eks_cluster" "main" {',
      '  name     = var.cluster_name',
      '  role_arn = aws_iam_role.cluster.arn',
      '  enabled_cluster_log_types = ["api"]',
      '}',
      'resource "aws_cloudwatch_log_group" "eks" {',
      '  name = "/aws/eks/${var.cluster_name}/cluster"',
      '}',
    ]);
    assert.deepEqual(problems.map(({ ruleId, line }) => `${line} ${ruleId}`), ['4 tf/eks-hardening', '9 tf/log-retention']);
  });

  test('accepts an encrypted cluster with control-plane audit logs and a log retention', async () => {
    const problems = await lint('infra/eks/cluster.tf', [
      ...VERSIONS,
      'resource "aws_eks_cluster" "main" {',
      '  name                      = var.cluster_name',
      '  role_arn                  = aws_iam_role.cluster.arn',
      '  enabled_cluster_log_types = ["api", "audit", "authenticator", "controllerManager", "scheduler"]',
      '  encryption_config {',
      '    provider { key_arn = aws_kms_key.eks.arn }',
      '    resources = ["secrets"]',
      '  }',
      '}',
      'resource "aws_cloudwatch_log_group" "eks" {',
      '  name              = "/aws/eks/${var.cluster_name}/cluster"',
      '  retention_in_days = 30',
      '}',
    ]);
    assert.deepEqual(problems, []);
  });
});
