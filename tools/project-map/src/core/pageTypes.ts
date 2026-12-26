// The page a map is drawn on: the tabs the agent designed and the views in each. Part of the map spec (spec.ts).

/** The views a page is built from; each answers one kind of question (~/.claude/skills/map-project/references/views.md) */
export const VIEW_TYPES = ['answer', 'grid', 'stack', 'pipeline', 'matrix', 'steps', 'table', 'spread', 'crosstab', 'storyline', 'findings', 'flow', 'chain', 'stories', 'bars', 'coupling', 'catalog', 'flows', 'paths', 'map'] as const;
export type ViewType = (typeof VIEW_TYPES)[number];

/** One view on a page, with the options its type reads */
export interface PageView {
  type: ViewType;
  /** The takeaway, as a heading; each view has a computed one */
  title?: string;
  /** One line on how to read it */
  note?: string;
  /** Half the width: sits beside the next half view */
  half?: boolean;
  /** table, spread, crosstab: the layer whose items are counted or listed */
  layer?: string;
  /** spread, crosstab: the fact, by label, to group by or to split into columns */
  fact?: string;
  /** spread: group versions by their major number */
  bucket?: 'major';
  /** stack: the layers drawn as bands, top to bottom; all layers with items when left out */
  layers?: string[];
  /** table: the facts shown as columns, by label */
  columns?: string[];
  /** table: columns where a number above zero is a problem, drawn in red */
  risk?: string[];
  /** table: columns that say what has to change, drawn in bold ink */
  change?: string[];
  /** matrix: the layer down the side and the layer across the top */
  rows?: string;
  across?: string;
  /** flow: the flow to draw */
  flow?: string;
  /** storyline: one or two flows told as numbered steps, side by side (before and after) */
  flows?: string[];
  /** bars: what to rank */
  of?: 'hotspots' | 'size';
  /** grid: each cell shows only how many findings point at it, tinted by the worst; names open with the row */
  heat?: boolean;
  /** findings: show the worst few, with a link to the rest */
  limit?: number;
}

/** A tab and the views it stacks; a page with one tab shows no tab bar */
export interface PageTab {
  name: string;
  views: PageView[];
}
