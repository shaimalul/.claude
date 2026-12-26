import type { Layer, MapSpec } from './spec.ts';

const FALLBACK: [string, string] = ['item', 'items'];

/** A count in the layer's own noun: '1 tool', '6 tools', never '6 boxes' */
export function countOf(layer: Layer | undefined, count: number): string {
  const [one, many] = layer?.unit ?? FALLBACK;
  return `${count} ${count === 1 ? one : many}`;
}

const AREAS: [string, string] = ['area', 'areas'];

/** A count of groups in the map's own noun: '9 phases', '10 hooks'; areas when the recipe names none */
export function groupsOf(spec: Pick<MapSpec, 'groupUnit'>, count: number): string {
  const [one, many] = spec.groupUnit ?? AREAS;
  return `${count} ${count === 1 ? one : many}`;
}

/** The plural noun of the map's groups, for sentences: 'phases', 'areas' */
export const groupNoun = (spec: Pick<MapSpec, 'groupUnit'>) => (spec.groupUnit ?? AREAS)[1];
