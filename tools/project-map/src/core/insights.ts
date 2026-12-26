import type { MapSpec } from './spec.ts';

export interface Hotspot { id: string; groups: number }
export interface Pair { a: string; b: string; shared: number }

/** For each item with no group of its own, the groups whose items reach it through links */
function reachedBy(spec: MapSpec): Map<string, Set<string>> {
  const out = new Map<string, string[]>();
  spec.edges.forEach(e => out.set(e.from, [...(out.get(e.from) ?? []), e.to]));
  const reach = new Map<string, Set<string>>();
  spec.nodes.filter(n => n.group).forEach(start => {
    const seen = new Set([start.id]);
    let frontier = [start.id];
    while (frontier.length) frontier = frontier.flatMap(id => out.get(id) ?? []).filter(id => !seen.has(id) && Boolean(seen.add(id)));
    seen.forEach(id => { if (!spec.nodes.find(n => n.id === id)?.group) reach.set(id, (reach.get(id) ?? new Set()).add(start.group ?? '')); });
  });
  return reach;
}

/** Shared code ranked by how many groups depend on it: what a change would reach furthest */
export function hotspots(spec: MapSpec): Hotspot[] {
  return [...reachedBy(spec)].map(([id, groups]) => ({ id, groups: groups.size })).filter(h => h.groups > 1).sort((x, y) => y.groups - x.groups);
}

/** Each pair of groups and how many shared items both depend on: coupling between parts that look separate */
export function coupling(spec: MapSpec): Pair[] {
  const ids = (spec.groups ?? []).map(g => g.id);
  const reach = [...reachedBy(spec).values()];
  return ids.flatMap((a, i) => ids.slice(i + 1).map(b => ({ a, b, shared: reach.filter(set => set.has(a) && set.has(b)).length })));
}

/** How many items each group has in one layer, biggest first */
export function sizeByGroup(spec: MapSpec, layer: string): { group: string; count: number }[] {
  return (spec.groups ?? []).map(g => ({ group: g.id, count: spec.nodes.filter(n => n.layer === layer && n.group === g.id).length }))
    .filter(s => s.count > 0).sort((x, y) => y.count - x.count);
}
