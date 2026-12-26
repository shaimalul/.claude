import { coupling, hotspots, sizeByGroup } from './insights.ts';
import { drawnLayers } from './shape.ts';
import type { MapSpec } from './spec.ts';

export const OVERVIEW_BLOCKS = ['architecture', 'pipeline', 'phases', 'comparison', 'progress', 'findings', 'hotspots', 'coupling', 'size', 'flows'] as const;
export type OverviewBlock = (typeof OVERVIEW_BLOCKS)[number];

const MANY_GROUPS = 3;

/** The first two columns, when the first links straight into the second: needs against options */
export function comparisonLayers(spec: MapSpec): [string, string] | null {
  const [rows, columns] = drawnLayers(spec);
  if (!rows || !columns) return null;
  const inLayer = (layer: string) => new Set(spec.nodes.filter(n => n.layer === layer).map(n => n.id));
  const [r, c] = [inLayer(rows.id), inLayer(columns.id)];
  const links = spec.edges.filter(e => r.has(e.from) && c.has(e.to)).length;
  return r.size > 1 && c.size > 1 && links > 1 ? [rows.id, columns.id] : null;
}

/** The layer whose items the groups own: the one to size the groups by */
export function groupedLayer(spec: MapSpec): string | undefined {
  return drawnLayers(spec).find(l => spec.nodes.some(n => n.layer === l.id && n.group))?.id;
}

function primary(spec: MapSpec): OverviewBlock | null {
  if (spec.meta.kind === 'plan' && (spec.timeline?.items.length ?? 0) > 1) return 'phases';
  if (spec.meta.kind === 'decision' && comparisonLayers(spec)) return 'comparison';
  if ((spec.groups?.length ?? 0) > 1) return 'architecture';
  return drawnLayers(spec).length > 1 ? 'pipeline' : null;
}

/** Whether each secondary block has something to say for this map */
function earns(spec: MapSpec, main: OverviewBlock | null): Record<OverviewBlock, boolean> {
  const groups = spec.groups?.length ?? 0;
  const layer = groupedLayer(spec);
  const sizes = layer ? new Set(sizeByGroup(spec, layer).map(s => s.count)) : new Set();
  return {
    architecture: false, pipeline: false, comparison: false,
    phases: main !== 'phases' && (spec.timeline?.items.length ?? 0) > 1,
    progress: main === 'phases' && (spec.timeline?.items.length ?? 0) > 2,
    findings: (spec.findings?.length ?? 0) > 0,
    hotspots: (hotspots(spec)[0]?.groups ?? 0) >= MANY_GROUPS,
    coupling: groups >= MANY_GROUPS && coupling(spec).some(p => p.shared > 0),
    size: groups >= MANY_GROUPS && sizes.size > 1,
    flows: (spec.flows?.length ?? 0) > 0,
  };
}

/** The overview's blocks, chosen by the question each answers: one main view for the kind of content, then each insight the data supports */
export function pickOverview(spec: MapSpec): OverviewBlock[] {
  const main = primary(spec);
  const ok = earns(spec, main);
  return [...(main ? [main] : []), ...OVERVIEW_BLOCKS.filter(b => ok[b])];
}
