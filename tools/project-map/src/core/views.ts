import { drawnLayers, runsStraight, tangled } from './shape.ts';
import type { MapSpec } from './spec.ts';

// A timeline has no tab of its own: the overview shows the phases (overviewBlocks.ts)
export const VIEW_IDS = ['overview', 'catalog', 'flows', 'paths', 'map', 'findings'] as const;
export type ViewId = (typeof VIEW_IDS)[number];

export const VIEW_NAMES: Record<ViewId, string> = {
  overview: 'Overview', catalog: 'Catalog', flows: 'Flows', paths: 'Paths', map: 'Map', findings: 'Findings',
};

const MIN_CATALOG = 3;
const MIN_MAP_NODES = 8;

/**
 * Whether the data can fill each view; a view the overview already covers (a small map) does not qualify.
 * Straight paths also get the Paths table, for a scan beside the map's deep dive; a tangle gets no map (shape.ts)
 */
function qualifies(spec: MapSpec): Record<ViewId, boolean> {
  const drawn = drawnLayers(spec).map(l => l.id);
  const mapNodes = spec.nodes.filter(n => drawn.includes(n.layer)).length;
  const catalogItems = spec.catalog ? spec.nodes.filter(n => n.layer === spec.catalog?.layer).length : 0;
  const drawable = mapNodes >= MIN_MAP_NODES && spec.edges.length > 0 && drawn.length > 1;
  const straight = drawable && runsStraight(spec);
  return {
    overview: true,
    catalog: catalogItems >= MIN_CATALOG,
    flows: (spec.flows?.length ?? 0) > 0,
    paths: straight,
    map: drawable && !tangled(spec),
    findings: (spec.findings?.length ?? 0) > 0,
  };
}

const ORDER: Record<MapSpec['meta']['kind'], ViewId[]> = {
  repo: ['overview', 'catalog', 'flows', 'paths', 'map', 'findings'],
  system: ['overview', 'catalog', 'flows', 'paths', 'map', 'findings'],
  plan: ['overview', 'map', 'paths', 'flows', 'catalog', 'findings'],
  decision: ['overview', 'flows', 'findings', 'map', 'paths', 'catalog'],
};

/** The tabs a map gets: only views its data fills, in the order its kind reads best */
export function pickViews(spec: MapSpec): ViewId[] {
  const ok = qualifies(spec);
  return ORDER[spec.meta.kind].filter(view => ok[view]);
}
