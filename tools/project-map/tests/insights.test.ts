import { describe, expect, it } from 'vitest';
import { coupling, hotspots, sizeByGroup } from '../src/core/insights.ts';
import type { MapSpec } from '../src/core/spec.ts';

const spec: MapSpec = {
  version: 1,
  meta: { title: 't', subject: 's', kind: 'repo', generated: '2026-12-10' },
  summary: { lead: 'l', points: [] },
  layers: [{ id: 'hooks', name: 'Hooks', what: '' }, { id: 'lib', name: 'Lib', what: '' }],
  groups: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }],
  nodes: [
    { id: 'a1', layer: 'hooks', label: 'a1', group: 'a' },
    { id: 'a2', layer: 'hooks', label: 'a2', group: 'a' },
    { id: 'b1', layer: 'hooks', label: 'b1', group: 'b' },
    { id: 'c1', layer: 'hooks', label: 'c1', group: 'c' },
    { id: 'io', layer: 'lib', label: 'readStdin' },
    { id: 'paths', layer: 'lib', label: 'configDir' },
  ],
  edges: [{ from: 'a1', to: 'io' }, { from: 'b1', to: 'io' }, { from: 'c1', to: 'io' }, { from: 'a2', to: 'paths' }, { from: 'b1', to: 'paths' }],
};

describe('insights', () => {
  it('ranks shared code by how many groups reach it, most first', () => {
    expect(hotspots(spec).map(h => [h.id, h.groups])).toEqual([['io', 3], ['paths', 2]]);
  });

  it('counts the code each pair of groups shares', () => {
    expect(coupling(spec).find(p => p.a === 'a' && p.b === 'b')?.shared).toBe(2);
    expect(coupling(spec).find(p => p.a === 'b' && p.b === 'c')?.shared).toBe(1);
  });

  it('counts the items each group has in a layer, biggest first', () => {
    expect(sizeByGroup(spec, 'hooks')).toEqual([{ group: 'a', count: 2 }, { group: 'b', count: 1 }, { group: 'c', count: 1 }]);
  });
});
