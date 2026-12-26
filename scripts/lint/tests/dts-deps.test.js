const { describe, test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { undeclaredTypeImports } = require('../../lib/dts-deps');

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'dts-deps-'));
after(() => fs.rmSync(ROOT, { recursive: true, force: true }));

function makePackage(name, manifest, declarations) {
  const dir = path.join(ROOT, name);
  fs.mkdirSync(path.join(dir, 'dist', 'sub'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name, ...manifest }));
  Object.entries(declarations).forEach(([file, text]) => fs.writeFileSync(path.join(dir, 'dist', file), text));
  return dir;
}

describe('undeclaredTypeImports', () => {
  test('lists bare modules the emitted types name that package.json does not declare', () => {
    const dir = makePackage('lib-a', { peerDependencies: { react: '^18' } }, {
      'index.d.ts': "import type { FC } from 'react';\nexport declare const plugin: () => import('vite').Plugin[];\n",
      'sub/util.d.ts': "export * from '@scope/tools/sub';\nimport './local';\nimport { readFile } from 'node:fs';\nimport { join } from 'path';\n",
    });
    assert.deepEqual(undeclaredTypeImports(dir), [
      { module: '@scope/tools', file: path.join(dir, 'dist', 'sub', 'util.d.ts') },
      { module: 'vite', file: path.join(dir, 'dist', 'index.d.ts') },
    ]);
  });

  test('accepts types whose modules are all declared', () => {
    const dir = makePackage('lib-b', { dependencies: { zod: '^3' }, peerDependencies: { vite: '^5' } }, {
      'index.d.ts': "import { z } from 'zod';\nexport declare const p: () => import('vite').Plugin;\n",
    });
    assert.deepEqual(undeclaredTypeImports(dir), []);
  });
});
