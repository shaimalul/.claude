import { BaseEdge, type EdgeProps } from '@xyflow/react';

const MAX_BULGE = 20;

/** A link between two boxes of one column: a short arc out on the column's left side, so it never crosses its own box */
export function ArcEdge({ sourceY, targetX, targetY, markerEnd }: EdgeProps) {
  const bulge = Math.min(MAX_BULGE, Math.abs(targetY - sourceY) / 4 + 8);
  const path = `M ${targetX} ${sourceY} C ${targetX - bulge} ${sourceY}, ${targetX - bulge} ${targetY}, ${targetX} ${targetY}`;
  return <BaseEdge path={path} {...(markerEnd ? { markerEnd } : {})} />;
}

export const EDGE_TYPES = { arc: ArcEdge };
