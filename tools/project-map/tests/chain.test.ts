import { describe, expect, it } from 'vitest';
import { chainOf } from '../src/core/chain.ts';
import type { MapSpec } from '../src/core/spec.ts';

const spec: MapSpec = {
  version: 1,
  meta: { title: 't', subject: 's', kind: 'repo', generated: '2026-12-15' },
  summary: { lead: 'l', points: [] },
  layers: [{ id: 'tools', name: 'MCP tools', what: '' }, { id: 'clients', name: 'Client methods', what: '' }, { id: 'apis', name: 'admin-core services', what: '' }],
  nodes: [
    { id: 'get_goals', layer: 'tools', label: 'get_goals' }, { id: 'get_units', layer: 'tools', label: 'get_units' },
    { id: 'all_goals', layer: 'clients', label: 'get_all_goals' }, { id: 'goal', layer: 'clients', label: 'get_goal' }, { id: 'units', layer: 'clients', label: 'get_all_units' },
    { id: 'assets', layer: 'apis', label: 'assets-api' },
  ],
  edges: [
    { from: 'get_goals', to: 'all_goals' }, { from: 'get_goals', to: 'goal' }, { from: 'get_units', to: 'units' },
    { from: 'all_goals', to: 'assets' }, { from: 'goal', to: 'assets' }, { from: 'units', to: 'assets' },
  ],
};

describe('chainOf', () => {
  it('lists, layer by layer, what an item is reached from and what it reaches, the item itself in its own layer', () => {
    expect(chainOf(spec, 'get_goals').map(s => [s.layer, s.ids])).toEqual([['tools', ['get_goals']], ['clients', ['all_goals', 'goal']], ['apis', ['assets']]]);
  });

  it('shows a shared item with everything that reaches it, so assets-api lists both tools', () => {
    expect(chainOf(spec, 'assets').map(s => [s.layer, s.ids.length])).toEqual([['tools', 2], ['clients', 3], ['apis', 1]]);
  });
});
