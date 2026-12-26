import { downstreamOf } from './path.ts';
import { drawnGraph } from './shape.ts';
import type { MapSpec } from './spec.ts';

export interface PathRow {
  id: string;
  group?: string;
  /** Per drawn layer, the items this row's path reaches there */
  cells: Record<string, string[]>;
}

/** The Paths table: one row per item of the first drawn column, in group order, with what its path reaches in every column */
export function pathRows(spec: MapSpec): PathRow[] {
  const graph = drawnGraph(spec);
  const order = (spec.groups ?? []).map(g => g.id);
  const rank = (group?: string) => (group && order.includes(group) ? order.indexOf(group) : order.length);
  const starts = graph.nodes.filter(n => n.layer === graph.layers[0]);
  const sorted = [...starts].sort((a, b) => rank(a.group) - rank(b.group));
  return sorted.map(start => {
    const reached = downstreamOf(graph.edges, start.id);
    const cells = Object.fromEntries(graph.layers.map(layer => [layer, graph.nodes.filter(n => n.layer === layer && reached.has(n.id)).map(n => n.id)]));
    return { id: start.id, ...(start.group ? { group: start.group } : {}), cells };
  });
}
