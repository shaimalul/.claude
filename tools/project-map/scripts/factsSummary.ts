import type { Facts } from '../src/core/facts.ts';

const DEPTH = 3;
const TOP = 25;

const counted = (values: string[]) => [...values.reduce((m, v) => m.set(v, (m.get(v) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);

/** What a scan found, for writing layer rules: symbols by kind and by folder, biggest first */
export function factsSummary(facts: Facts): string[] {
  const kinds = counted(facts.symbols.map(s => s.kind)).map(([kind, n]) => `${kind} ${n}`).join(', ');
  const folders = counted(facts.symbols.map(s => s.file.split('/').slice(0, -1).slice(0, DEPTH).join('/') || '.')).slice(0, TOP);
  return [`${facts.symbols.length} symbols, ${facts.links.length} links`, `kinds: ${kinds}`, 'folders:', ...folders.map(([folder, n]) => `  ${folder} ${n}`)];
}
