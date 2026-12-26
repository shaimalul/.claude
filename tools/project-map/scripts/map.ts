// Builds one map from its recipe: scan, compose, validate (code included), then write map.json and one offline page.
// Usage: node scripts/map.ts <name>/recipe.json [--no-page] [--facts]
// --facts prints what the scanner found (kinds, folders) and stops: read it before writing layer rules.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { compose } from '../src/core/compose.ts';
import type { Recipe } from '../src/core/recipe.ts';
import { validateSpec } from '../src/core/validate.ts';
import { pageOf } from '../src/core/page.ts';
import { buildPage } from './build.ts';
import { factsSummary } from './factsSummary.ts';
import { expand, reader, scan } from './scan.ts';

const [recipePath, ...flags] = process.argv.slice(2);
if (!recipePath) throw new Error('Usage: node scripts/map.ts <recipe.json> [--no-page] [--facts]');
const recipe: Recipe = JSON.parse(readFileSync(recipePath, 'utf8'));
const name = basename(dirname(recipePath));
const root = expand(recipe.scan.root);
const facts = (() => {
  try {
    return scan(recipe);
  } catch (error) {
    process.stderr.write(`scan failed: ${error instanceof Error ? error.message : String(error)}\n`);
    return process.exit(1);
  }
})();
if (flags.includes('--facts')) {
  process.stdout.write(`${factsSummary(facts).join('\n')}\n`);
  process.exit(0);
}
const spec = compose(recipe, facts, reader(root));
const issues = validateSpec(spec, reader(root));
issues.forEach(i => process.stdout.write(`${i.level === 'error' ? 'ERROR' : 'warn '} ${i.message}\n`));
if (issues.some(i => i.level === 'error')) process.exit(1);
writeFileSync(join(dirname(recipePath), 'map.json'), JSON.stringify(spec, null, 1));
const page = pageOf(spec).map(t => `  ${t.name}: ${t.views.map(v => v.type).join(', ')}`).join('\n');
process.stdout.write(`${name}: ${spec.nodes.length} items, ${spec.edges.length} links, ${spec.page ? 'its own page' : 'the automatic page'}\n${page}\n`);
if (!flags.includes('--no-page')) {
  mkdirSync('maps', { recursive: true });
  writeFileSync(join('maps', `${name}.html`), buildPage(spec));
  process.stdout.write(`page: maps/${name}.html\n`);
}
