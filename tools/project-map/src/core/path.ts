import type { MapEdge } from './spec.ts';

function walk(start: string, next: Map<string, string[]>): Set<string> {
  const seen = new Set([start]);
  let frontier = [start];
  while (frontier.length) frontier = frontier.flatMap(id => next.get(id) ?? []).filter(id => !seen.has(id) && Boolean(seen.add(id)));
  return seen;
}

const adjacency = (edges: MapEdge[], key: 'from' | 'to') =>
  edges.reduce((map, e) => map.set(e[key], [...(map.get(e[key]) ?? []), key === 'from' ? e.to : e.from]), new Map<string, string[]>());

/** Everything an item reaches by following its links forward */
export const downstreamOf = (edges: MapEdge[], id: string): Set<string> => walk(id, adjacency(edges, 'from'));

/** A box's end-to-end path: everything it is reached from and everything it reaches, never sideways */
export function pathOf(edges: MapEdge[], id: string): Set<string> {
  return new Set([...walk(id, adjacency(edges, 'to')), ...downstreamOf(edges, id)]);
}
