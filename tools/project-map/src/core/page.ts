// The page a map is drawn on. A recipe designs its own (tabs, and the views in each); without one, the page is laid
// out the automatic way from the content's shape (views.ts, overviewBlocks.ts).
import { pickOverview, type OverviewBlock } from './overviewBlocks.ts';
import { VIEW_TYPES, type PageTab, type PageView, type ViewType } from './pageTypes.ts';
import type { MapSpec } from './spec.ts';
import type { Issue } from './validate.ts';
import { VIEW_NAMES, pickViews } from './views.ts';

const MAIN: Partial<Record<OverviewBlock, PageView>> = {
  architecture: { type: 'grid' }, pipeline: { type: 'pipeline' }, phases: { type: 'steps' }, comparison: { type: 'matrix' },
};
const INSIGHTS: Partial<Record<OverviewBlock, PageView>> = {
  phases: { type: 'steps' },
  findings: { type: 'findings', limit: 3, half: true },
  hotspots: { type: 'bars', of: 'hotspots', half: true },
  coupling: { type: 'coupling', half: true },
  size: { type: 'bars', of: 'size', half: true },
  flows: { type: 'stories', half: true },
};

/** The automatic page: an overview (the answer, one main view, the insights the data supports), then one tab per view the data fills */
export function defaultPage(spec: MapSpec): PageTab[] {
  const overview = pickOverview(spec).flatMap((block, i) => {
    const view = (i === 0 ? MAIN[block] : undefined) ?? INSIGHTS[block];
    return view ? [view] : [];
  });
  const catalogName = spec.layers.find(l => l.id === spec.catalog?.layer)?.name ?? VIEW_NAMES.catalog;
  const rest = pickViews(spec).filter(v => v !== 'overview').map((v): PageTab => ({ name: v === 'catalog' ? catalogName : VIEW_NAMES[v], views: [{ type: v }] }));
  return [{ name: VIEW_NAMES.overview, views: [{ type: 'answer' }, ...overview] }, ...rest];
}

/** The page to draw: the recipe's own, else the automatic one */
export const pageOf = (spec: MapSpec): PageTab[] => spec.page ?? defaultPage(spec);

/** The first tab holding a view of this type */
export const tabWith = (page: PageTab[], type: ViewType): string | null => page.find(t => t.views.some(v => v.type === type))?.name ?? null;

export type ExplorerKind = Extract<ViewType, 'map' | 'paths' | 'grid'>;
const EXPLORERS: ExplorerKind[] = ['map', 'paths', 'grid'];

/** Where "show it" opens items: the tab with the map, else the paths, else the architecture grid */
export function explorerOf(page: PageTab[]): { tab: string; kind: ExplorerKind } | null {
  for (const kind of EXPLORERS) {
    const tab = tabWith(page, kind);
    if (tab) return { tab, kind };
  }
  return null;
}

/** The words on every "show it" button, naming the view the items open in */
export const SHOW_LABELS: Record<ExplorerKind, string> = { map: 'Show on the map', paths: 'Show in the paths', grid: 'Show on the grid' };

/** Views that fill a whole tab with their own layout and panel */
export const SCREENS: ViewType[] = ['catalog', 'flows', 'paths', 'map'];

function viewIssues(spec: MapSpec, tab: PageTab, view: PageView): string[] {
  const layers = new Set(spec.layers.map(l => l.id));
  const flows = new Set((spec.flows ?? []).map(f => f.id));
  if (!VIEW_TYPES.includes(view.type)) return [`view type "${view.type}" is not a view the page can draw`];
  const refs = [view.layer, view.rows, view.across, ...(view.layers ?? [])].filter((l): l is string => l !== undefined && !layers.has(l));
  return [
    ...refs.map(l => `${view.type} names no layer "${l}"`),
    ...(view.flow && !flows.has(view.flow) ? [`flow names no flow "${view.flow}"`] : []),
    ...(view.flows ?? []).filter(f => !flows.has(f)).map(f => `${view.type} names no flow "${f}"`),
    ...(SCREENS.includes(view.type) && tab.views.length > 1 ? [`${view.type} fills a whole tab, so it must be the only view in it`] : []),
  ];
}

/** Every view of the recipe's page points at something real, and each tab can be found by its name */
export function validatePage(spec: MapSpec): Issue[] {
  const page = spec.page ?? [];
  const twice = page.filter((t, i) => page.findIndex(x => x.name === t.name) !== i).map(t => `tab ${t.name}: name used twice`);
  const views = page.flatMap(tab => tab.views.flatMap(v => viewIssues(spec, tab, v)).map(m => `tab ${tab.name}: ${m}`));
  return [...twice, ...views].map(message => ({ level: 'error', message }));
}

/** A tab's rows: two half views in a row sit side by side; every other view gets a row of its own */
export function layoutRows(views: PageView[]): PageView[][] {
  return views.reduce<PageView[][]>((rows, view) => {
    const last = rows[rows.length - 1];
    if (view.half && last && last.length === 1 && last[0]?.half) return [...rows.slice(0, -1), [...last, view]];
    return [...rows, [view]];
  }, []);
}
