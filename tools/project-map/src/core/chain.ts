import { pathOf } from './path.ts';
import type { MapSpec } from './spec.ts';

/** An item's place in the system, layer by layer: what reaches it and what it reaches, in the order a call travels */
export function chainOf(spec: MapSpec, id: string): { layer: string; ids: string[] }[] {
  const path = pathOf(spec.edges, id);
  return spec.layers
    .map(l => ({ layer: l.id, ids: spec.nodes.filter(n => n.layer === l.id && path.has(n.id)).map(n => n.id) }))
    .filter(s => s.ids.length);
}
