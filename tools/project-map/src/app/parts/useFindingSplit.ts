import { useMemo } from 'react';
import { overviewGraph, splitFindings } from '../../core/overview.ts';
import { useMap } from '../useMap.ts';

/** The map's findings, split once: local ones get marks where they point, broad ones a line of their own */
export function useFindingSplit() {
  const { spec } = useMap();
  return useMemo(() => splitFindings(spec, overviewGraph(spec)), [spec]);
}
