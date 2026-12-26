import { useMemo } from 'react';
import { cellsWith, rowPath, type OverviewGraph } from '../../core/overview.ts';
import { pathOf } from '../../core/path.ts';
import { useHoverIntent } from '../parts/useHoverIntent.ts';
import { useMap } from '../useMap.ts';

/**
 * What the architecture grid lights: the row under the pointer or the picked row, with the cells it uses in other rows;
 * else, when this grid is where items open, the focused item's path or the focused finding's items
 */
export function useArchLight(graph: OverviewGraph, picked: string | null) {
  const { spec, focus, explorer, tab } = useMap();
  const hover = useHoverIntent();
  const focusIds = useMemo(() => {
    if (explorer?.kind !== 'grid' || explorer.tab !== tab || !focus) return null;
    return focus.type === 'set' ? new Set(focus.ids) : pathOf(spec.edges, focus.id);
  }, [spec, focus, explorer, tab]);
  const row = hover.hovered ?? picked;
  const focused = focusIds ? cellsWith(graph, focusIds) : null;
  const lit = row ? rowPath(graph, row) : focused;
  return { lit, litItems: row ? null : focusIds, hover };
}
