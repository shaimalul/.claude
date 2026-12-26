import { useReactFlow, type Edge, type NodeMouseHandler } from '@xyflow/react';
import { useMemo } from 'react';
import { bandLayout, type BandLayout } from '../../core/layout.ts';
import { withoutOrphans } from '../../core/orphans.ts';
import { pathOf } from '../../core/path.ts';
import type { MapEdge, MapNode, MapSpec } from '../../core/spec.ts';
import type { Focus } from '../MapState.tsx';
import { boxState, type BoxNodeType } from '../parts/BoxNode.tsx';
import { BOX } from '../parts/sizes.ts';
import { edgeClass } from '../parts/edgeClass.ts';
import { useHoverIntent } from '../parts/useHoverIntent.ts';
import { useMap } from '../useMap.ts';

const glide = () => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300);

/** Boxes a filter keeps: one group's boxes (or all), unused code only when asked, and every box a finding names */
function visible(spec: MapSpec, group: string | null, showUnused: boolean, focus: Focus) {
  const asked = new Set(focus?.type === 'set' ? focus.ids : []);
  const hidden = new Set(spec.layers.filter(l => l.hideOnMap).map(l => l.id));
  const kept = spec.nodes.filter(n => asked.has(n.id) || (!hidden.has(n.layer) && (!group || n.group === group) && (showUnused || !n.unused)));
  return withoutOrphans(spec, kept, hidden);
}

function litOf(spec: MapSpec, focus: Focus): Set<string> | null {
  if (!focus) return null;
  return focus.type === 'node' ? pathOf(spec.edges, focus.id) : new Set(focus.ids);
}

function toNodes(shown: MapNode[], layout: BandLayout, lit: Set<string> | null, selected: string | null): BoxNodeType[] {
  return shown.map(n => ({
    id: n.id, type: 'box', ...BOX, position: layout.positions.get(n.id) ?? { x: 0, y: 0 },
    data: { label: n.label, subtitle: n.subtitle, state: boxState(n.id, lit, selected), code: Boolean(n.code), dashed: n.dashed || n.unused },
  }));
}

/** Links drawn as curves left to right; a link inside one column (a phase blocked by a phase) arcs on its left side */
function toEdges(edges: MapEdge[], lit: Set<string> | null, layerOf: Map<string, string>): Edge[] {
  return edges.map(e => {
    const on = Boolean(lit?.has(e.from) && lit.has(e.to));
    const type = layerOf.get(e.from) === layerOf.get(e.to) ? 'arc' : 'default';
    return { id: `${e.from}>${e.to}`, source: e.from, target: e.to, type, className: edgeClass(on, lit), zIndex: on ? 1 : 0 };
  });
}

export function useMapCanvas(group: string | null, showUnused: boolean) {
  const { spec, focus, toggle, setFocus } = useMap();
  const { setCenter, getZoom } = useReactFlow<BoxNodeType>();
  const hover = useHoverIntent();
  const shown = useMemo(() => visible(spec, group, showUnused, focus), [spec, group, showUnused, focus]);
  const shownIds = useMemo(() => new Set(shown.map(n => n.id)), [shown]);
  const edgesShown = useMemo(() => spec.edges.filter(e => shownIds.has(e.from) && shownIds.has(e.to)), [spec.edges, shownIds]);
  const layout = useMemo(() => bandLayout(shown, edgesShown, spec.layers.map(l => l.id), (spec.groups ?? []).map(g => g.id)), [shown, edgesShown, spec.layers, spec.groups]);
  const lit = useMemo(() => (hover.hovered ? pathOf(spec.edges, hover.hovered) : litOf(spec, focus)), [spec, hover.hovered, focus]);
  const selected = focus?.type === 'node' ? focus.id : null;
  const nodes = useMemo(() => toNodes(shown, layout, lit, selected), [shown, layout, lit, selected]);
  const layerOf = useMemo(() => new Map(spec.nodes.map(n => [n.id, n.layer])), [spec.nodes]);
  const edges = useMemo(() => toEdges(edgesShown, lit, layerOf), [edgesShown, lit, layerOf]);
  /** From search or the path list: select a box and pan to it, keeping the reader's zoom */
  const jumpTo = (id: string) => {
    setFocus({ type: 'node', id });
    const at = layout.positions.get(id);
    if (at) void setCenter(at.x + BOX.width / 2, at.y + BOX.height / 2, { zoom: getZoom(), duration: glide() });
  };
  const onNodeClick: NodeMouseHandler<BoxNodeType> = (_e, node) => { hover.cancel(); toggle(node.id); };
  const onNodeMouseEnter: NodeMouseHandler<BoxNodeType> = (_e, node) => hover.enter(node.id);
  const onNodeMouseLeave = () => hover.leave();
  const startIds = useMemo(() => [...(litOf(spec, focus) ?? [])].filter(id => shownIds.has(id)), [spec, focus, shownIds]);
  return { nodes, edges, layout, jumpTo, onNodeClick, onNodeMouseEnter, onNodeMouseLeave, startIds };
}
