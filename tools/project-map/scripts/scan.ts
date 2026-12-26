import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Facts } from '../src/core/facts.ts';
import type { Recipe } from '../src/core/recipe.ts';
import { scanCbm } from './scanners/cbm.ts';
import { scanPlan } from './scanners/plan.ts';

const HERE = dirname(fileURLToPath(import.meta.url));

/** A recipe path with ~ and $TMPDIR expanded */
export function expand(path: string): string {
  return resolve(path.replace(/^~(?=\/)/, homedir()).replace('$TMPDIR', tmpdir()));
}

/** The facts the recipe's scanner reads from its root */
export function scan(recipe: Recipe): Facts {
  const root = expand(recipe.scan.root);
  const args = recipe.scan.args ?? [];
  if (recipe.scan.adapter === 'python') {
    const out = execFileSync('python3', ['-E', '-s', join(HERE, 'scanners/python_scan.py'), root, ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
    const facts: Facts = JSON.parse(out);
    return facts;
  }
  if (recipe.scan.adapter === 'cbm') return scanCbm(root, args);
  if (recipe.scan.adapter === 'plan') return scanPlan(root);
  return { root, symbols: [], links: [] };
}

/** File contents by path relative to the root, or null when unreadable */
export const reader = (root: string) => (file: string): string | null => {
  try {
    return readFileSync(join(root, file), 'utf8');
  } catch {
    return null;
  }
};
