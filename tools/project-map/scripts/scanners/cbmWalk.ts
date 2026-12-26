import type { Link } from '../../src/core/facts.ts';

/** A call link; confidence is CBM's (0 to 1): about 0.55 when it only matched the name */
export interface Call { from: string; to: string; toFile: string; confidence?: number }
export interface WalkOptions { depth: number; skip?: RegExp; minConfidence?: number }

/** The symbols reachable from `starts` by calls, `depth` steps out, with the call links walked; a big repo is read one domain at a time */
export function walkCalls(starts: string[], callsOf: (ids: string[]) => Call[], { depth, skip, minConfidence = 0 }: WalkOptions): { ids: Set<string>; links: Link[] } {
  const ids = new Set(starts);
  const links: Link[] = [];
  let frontier = starts;
  for (let step = 0; step < depth && frontier.length; step += 1) {
    const calls = callsOf(frontier).filter(c => c.from !== c.to && !skip?.test(c.toFile) && (c.confidence ?? 1) >= minConfidence);
    links.push(...calls.map(c => ({ from: c.from, to: c.to, kind: 'calls' })));
    frontier = [...new Set(calls.map(c => c.to))].filter(id => !ids.has(id));
    frontier.forEach(id => ids.add(id));
  }
  return { ids, links };
}

/** The function a require- or import-bound name stands for: the first imported module that defines that name */
export function aliasTarget(aliasId: string, imports: string[], known: Map<string, string>): { id: string; file: string } | undefined {
  const name = aliasId.split('.').pop() ?? aliasId;
  const id = imports.map(module => `${module}.${name}`).find(candidate => known.has(candidate));
  return id ? { id, file: known.get(id) ?? '' } : undefined;
}
