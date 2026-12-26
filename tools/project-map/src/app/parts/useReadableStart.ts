import { useReactFlow, useReactFlowStoreApi } from '@xyflow/react';
import { useCallback } from 'react';
import { startView } from '../../core/viewport.ts';

/** The first view of a canvas: the given boxes (or the whole map from its origin, band names included) fitted by width, top-left under the pinned headers (startView) */
export function useReadableStart(nodeIds?: string[]) {
  const { setViewport, getNodesBounds, getNodes } = useReactFlow();
  const { viewportStore } = useReactFlowStoreApi();
  return useCallback(() => {
    const nodes = getNodes().filter(n => !nodeIds?.length || nodeIds.includes(n.id));
    if (!nodes.length) return;
    const b = getNodesBounds(nodes);
    const whole = nodeIds?.length ? b : { x: 0, y: 0, width: b.x + b.width, height: b.y + b.height };
    void setViewport(startView({ width: viewportStore.getState().width }, whole));
  }, [setViewport, getNodesBounds, getNodes, viewportStore, nodeIds]);
}
