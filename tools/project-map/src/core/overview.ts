import { SHARED, SHARED_ENTRY, bandOf } from './layout.ts';
import { pathOf } from './path.ts';
import { SEVERITIES, type Finding, type MapEdge, type MapSpec, type Severity } from './spec.ts';

export interface Cell {
  id: string;
  group: string;
  layer: string;
  count: number;
  ids: string[];
}

export interface OverviewGraph {
  cells: Cell[];
  links: MapEdge[];
}

/** The big picture: boxes rolled up into one cell per group and layer, linked wherever their boxes are */
export function overviewGraph(spec: MapSpec): OverviewGraph {
  const named = (spec.groups ?? []).map(g => g.id);
  const first = spec.layers.find(l => spec.nodes.some(n => n.layer === l.id))?.id;
  const cells = [SHARED_ENTRY, ...named, SHARED].flatMap(group => spec.layers.map(layer => {
    const ids = spec.nodes.filter(n => bandOf(n, first, named) === group && n.layer === layer.id).map(n => n.id);
    return { id: `${group}|${layer.id}`, group, layer: layer.id, count: ids.length, ids };
  })).filter(c => c.count > 0);
  const cellOf = new Map(cells.flatMap(c => c.ids.map(id => [id, c.id])));
  const seen = new Set<string>();
  const links = spec.edges.flatMap(e => {
    const [from, to] = [cellOf.get(e.from), cellOf.get(e.to)];
    if (!from || !to || from === to || seen.has(`${from}>${to}`)) return [];
    seen.add(`${from}>${to}`);
    return [{ from, to }];
  });
  return { cells, links };
}

/** A row's cells and every cell their links reach, up and down, in other rows: what a group uses and what uses it */
export function rowPath(graph: OverviewGraph, group: string): Set<string> {
  const start = graph.cells.filter(c => c.group === group).map(c => c.id);
  return new Set(start.flatMap(id => [...pathOf(graph.links, id)]));
}

export interface FindingMark {
  count: number;
  worst: Severity;
}

/** How many of these findings are about any of these items, and the worst of them; null when none is */
export function findingMark(findings: Finding[], ids: string[]): FindingMark | null {
  const about = findings.filter(f => f.nodeIds.some(id => ids.includes(id)));
  if (!about.length) return null;
  const worst = about.reduce<Severity>((w, f) => (SEVERITIES.indexOf(f.severity) > SEVERITIES.indexOf(w) ? f.severity : w), 'info');
  return { count: about.length, worst };
}

/** Per cell, how many findings are about its items and the worst of them: where it hurts, at a glance */
export function cellFindings(findings: Finding[], graph: OverviewGraph): Map<string, FindingMark> {
  return new Map(graph.cells.flatMap(cell => {
    const mark = findingMark(findings, cell.ids);
    return mark ? [[cell.id, mark] as const] : [];
  }));
}

const rowsOf = (graph: OverviewGraph) => [...new Set(graph.cells.map(c => c.group))];
const idsOfRow = (graph: OverviewGraph, row: string) => new Set(graph.cells.filter(c => c.group === row).flatMap(c => c.ids));

/** Per row, how many findings are about any of its items, each counted once */
export function rowFindings(findings: Finding[], graph: OverviewGraph): Map<string, number> {
  return new Map(rowsOf(graph).flatMap(row => {
    const ids = idsOfRow(graph, row);
    const count = findings.filter(f => f.nodeIds.some(id => ids.has(id))).length;
    return count ? [[row, count] as const] : [];
  }));
}

const MIN_HOT = 2;

/** The row worth a headline: it holds two or more findings and more than any other row; null on a tie or a thin lead */
export function hotRow(findings: Finding[], graph: OverviewGraph): [row: string, count: number] | null {
  const [top, next] = [...rowFindings(findings, graph)].sort((a, b) => b[1] - a[1]);
  if (!top || top[1] < MIN_HOT || (next && next[1] === top[1])) return null;
  return top;
}

// A finding about more than half the rows is everywhere: a mark on each row could not single it out
const BROAD_SHARE = 0.5;
const MIN_ROWS_FOR_BROAD = 4;

/** Local findings get a mark where they point; broad ones are said once, above the grid */
export function splitFindings(spec: MapSpec, graph: OverviewGraph): { local: Finding[]; broad: Finding[] } {
  const rows = rowsOf(graph);
  const spread = (f: Finding) => rows.filter(row => { const ids = idsOfRow(graph, row); return f.nodeIds.some(id => ids.has(id)); }).length;
  const isBroad = (f: Finding) => rows.length >= MIN_ROWS_FOR_BROAD && spread(f) > rows.length * BROAD_SHARE;
  const findings = spec.findings ?? [];
  return { local: findings.filter(f => !isBroad(f)), broad: findings.filter(isBroad) };
}

/** The cells holding any of these items: what a lit item, path, or finding covers on the grid */
export const cellsWith = (graph: OverviewGraph, ids: Set<string>): Set<string> =>
  new Set(graph.cells.filter(c => c.ids.some(id => ids.has(id))).map(c => c.id));
