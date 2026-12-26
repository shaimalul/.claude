import type { MapEdge, MapNode } from './spec.ts';

export const COL_W = 280;
const ROW_H = 72;
/** Room above a band for its name, when there is more than one band */
export const BAND_LABEL = 44;
const BAND_GAP = 56;
export const SHARED = '__shared';
export const SHARED_ENTRY = '__shared_entry';
export const SHARED_NAMES: Record<string, string> = { [SHARED_ENTRY]: 'Shared entry points', [SHARED]: 'Shared' };

/** The band a box sits in: its group; else, without one, shared entry points on top when it is in the first column, or the shared band at the bottom. A map with no groups is one band */
export function bandOf(node: MapNode, firstLayer: string | undefined, groupIds: string[]): string {
  if (node.group && groupIds.includes(node.group)) return node.group;
  return groupIds.length && node.layer === firstLayer ? SHARED_ENTRY : SHARED;
}

export interface Band {
  group: string;
  top: number;
  height: number;
}

export interface BandLayout {
  positions: Map<string, { x: number; y: number }>;
  bands: Band[];
  columns: { layer: string; x: number }[];
}

function ordered(column: MapNode[], parents: Map<string, string[]>, placed: Map<string, { y: number }>): MapNode[] {
  const want = (n: MapNode) => {
    const ys = (parents.get(n.id) ?? []).map(p => placed.get(p)?.y).filter((y): y is number => y !== undefined);
    return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : Number.MAX_SAFE_INTEGER;
  };
  return column.map(n => ({ n, y: want(n) })).sort((a, b) => a.y - b.y).map(s => s.n);
}

/**
 * One column per layer and one horizontal band per group, so a path stays inside its band and reads left to right.
 * The result depends only on the boxes shown, never on what is selected, so nothing moves on a click.
 */
export function bandLayout(nodes: MapNode[], edges: MapEdge[], layerOrder: string[], groupOrder: string[]): BandLayout {
  const parents = edges.reduce((m, e) => m.set(e.to, [...(m.get(e.to) ?? []), e.from]), new Map<string, string[]>());
  const layers = layerOrder.filter(l => nodes.some(n => n.layer === l));
  const groupOf = (n: MapNode) => bandOf(n, layers[0], groupOrder);
  const groups = [SHARED_ENTRY, ...groupOrder, SHARED].filter(g => nodes.some(n => groupOf(n) === g));
  const positions = new Map<string, { x: number; y: number }>();
  const bands: Band[] = [];
  let top = groups.length > 1 ? BAND_LABEL : 0;
  groups.forEach(group => {
    const rows = layers.map((layer, col) => {
      const column = ordered(nodes.filter(n => n.layer === layer && groupOf(n) === group), parents, positions);
      column.forEach((n, row) => positions.set(n.id, { x: col * COL_W, y: top + row * ROW_H }));
      return column.length;
    });
    const height = Math.max(...rows) * ROW_H;
    bands.push({ group, top, height });
    top += height + BAND_GAP;
  });
  return { positions, bands, columns: layers.map((layer, col) => ({ layer, x: col * COL_W })) };
}
