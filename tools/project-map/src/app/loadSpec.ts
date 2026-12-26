import type { MapSpec } from '../core/spec.ts';

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;

/** A map spec, checked for the parts the viewer reads first; the build validated the rest */
function isMapSpec(x: unknown): x is MapSpec {
  return isRecord(x) && x.version === 1 && isRecord(x.meta) && Array.isArray(x.layers) && Array.isArray(x.nodes) && Array.isArray(x.edges);
}

/** The map baked into a built page, or in development the one named by ?map=<example> */
export async function loadSpec(): Promise<MapSpec> {
  const baked = document.getElementById('map-data')?.textContent?.trim();
  const data: unknown = baked ? JSON.parse(baked) : await fetch(`/examples/${new URLSearchParams(location.search).get('map') ?? 'queue-decision'}/map.json`).then(r => r.json());
  if (!isMapSpec(data)) throw new Error('The map data is not a project-map spec (version 1)');
  return data;
}
