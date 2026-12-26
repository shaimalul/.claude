// The shape of what the map would draw, so the page can pick the view that reads it best: a React Flow map only
// where a reader must trace branching paths, a table where paths run straight, and no map where it would be a tangle.
import { downstreamOf, pathOf } from './path.ts';
import type { Layer, MapEdge, MapNode, MapSpec } from './spec.ts';

/** The layers the map draws as columns: shown on the map and holding items */
export const drawnLayers = (spec: MapSpec): Layer[] => spec.layers.filter(l => !l.hideOnMap && spec.nodes.some(n => n.layer === l.id));

export interface DrawnGraph {
  layers: string[];
  nodes: MapNode[];
  edges: MapEdge[];
}

/** The items in drawn columns, without unused code (hidden until the reader asks), and the links between them */
export function drawnGraph(spec: MapSpec): DrawnGraph {
  const layers = drawnLayers(spec).map(l => l.id);
  const nodes = spec.nodes.filter(n => layers.includes(n.layer) && !n.unused);
  const ids = new Set(nodes.map(n => n.id));
  return { layers, nodes, edges: spec.edges.filter(e => ids.has(e.from) && ids.has(e.to)) };
}

// A path runs straight when it meets at most this many items in each middle column
const MAX_STEP = 3;
const STRAIGHT_SHARE = 0.8;
const MIN_ROWS = 3;
const MIN_COLUMNS = 3;

/** Most items of the first column start a straight line (tool, service, client, endpoint): a table row each reads them faster than a map */
export function runsStraight(spec: MapSpec): boolean {
  const graph = drawnGraph(spec);
  if (graph.layers.length < MIN_COLUMNS) return false;
  const middle = graph.layers.slice(1, -1);
  const layerOf = new Map(graph.nodes.map(n => [n.id, n.layer]));
  const starts = graph.nodes.filter(n => n.layer === graph.layers[0] && graph.edges.some(e => e.from === n.id));
  if (starts.length < MIN_ROWS) return false;
  const straight = starts.filter(n => {
    const reached = [...downstreamOf(graph.edges, n.id)].map(id => layerOf.get(id));
    return middle.every(layer => reached.filter(l => l === layer).length <= MAX_STEP);
  });
  return straight.length / starts.length >= STRAIGHT_SHARE;
}

// From this many items, a map reads only while a hovered path is a thin thread. Both values sit mid-gap in the
// example maps: hand-drawn summaries light 20% or more of 30+ items, code maps 10% or less
const DENSE_ITEMS = 30;
const THIN_PATH = 0.15;

/** A map of 30 or more items where a typical hovered path lights 15% of it or more: lines everywhere, and hovering singles nothing out */
export function tangled(spec: MapSpec): boolean {
  const graph = drawnGraph(spec);
  if (graph.nodes.length < DENSE_ITEMS) return false;
  const shares = graph.nodes.map(n => pathOf(graph.edges, n.id).size / graph.nodes.length).sort((a, b) => a - b);
  return (shares[Math.floor(shares.length / 2)] ?? 0) >= THIN_PATH;
}
