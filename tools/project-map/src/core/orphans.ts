import type { MapNode, MapSpec } from './spec.ts';

/** The boxes a reader can reach: roots (no caller, or only callers in hidden layers) and every kept box their links reach; a box whose callers the filter left out goes */
export function withoutOrphans(spec: MapSpec, kept: MapNode[], hiddenLayers: Set<string>): MapNode[] {
  const layerOf = new Map(spec.nodes.map(n => [n.id, n.layer]));
  const callers = new Map<string, string[]>();
  spec.edges.forEach(e => { if (!hiddenLayers.has(layerOf.get(e.from) ?? '')) callers.set(e.to, [...(callers.get(e.to) ?? []), e.from]); });
  const shown = new Set(kept.filter(n => !callers.has(n.id)).map(n => n.id));
  let frontier = [...shown];
  while (frontier.length) {
    const reached = new Set(frontier);
    frontier = kept.filter(n => !shown.has(n.id) && (callers.get(n.id) ?? []).some(id => reached.has(id))).map(n => n.id);
    frontier.forEach(id => shown.add(id));
  }
  return kept.filter(n => shown.has(n.id));
}
