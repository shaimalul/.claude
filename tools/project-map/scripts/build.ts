import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { MapSpec } from '../src/core/spec.ts';

const DIST = join(dirname(fileURLToPath(import.meta.url)), '../dist');
const safe = (text: string) => text.replace(/<\/script/gi, '<\\/script');

/** One offline HTML page: the built viewer's script and styles inlined, and the map baked in */
export function buildPage(spec: MapSpec): string {
  const assets = readdirSync(join(DIST, 'assets'));
  const js = assets.find(f => f.endsWith('.js'));
  const css = assets.find(f => f.endsWith('.css'));
  if (!js || !css) throw new Error('No built viewer in dist/: run npm run viewer first');
  const html = readFileSync(join(DIST, 'index.html'), 'utf8')
    .replace(/<script type="module" crossorigin src="[^"]+"><\/script>/, '')
    .replace(/<link rel="stylesheet" crossorigin href="[^"]+">/, () => `<style>\n${readFileSync(join(DIST, 'assets', css), 'utf8')}\n</style>`)
    .replace('<title>Project map</title>', () => `<title>${spec.meta.title.replace(/</g, '&lt;')}</title>`)
    .replace('<script id="map-data" type="application/json"></script>', () => `<script id="map-data" type="application/json">${JSON.stringify(spec).replace(/</g, '\\u003c')}</script>`);
  return html.replace('</body>', () => `<script type="module">\n${safe(readFileSync(join(DIST, 'assets', js), 'utf8'))}\n</script>\n</body>`);
}
