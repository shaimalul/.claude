import { describe, expect, it } from 'vitest';
import { pathRows } from '../src/core/paths.ts';
import type { MapNode, MapSpec } from '../src/core/spec.ts';

const node = (id: string, layer: string, group?: string): MapNode => ({ id, layer, label: id, ...(group ? { group } : {}) });

const spec: MapSpec = {
  version: 1,
  meta: { title: 't', subject: 's', kind: 'repo', generated: '2026-12-10' },
  summary: { lead: 'l', points: [] },
  layers: [{ id: 'entry', name: 'Entry', what: '', hideOnMap: true }, { id: 'tools', name: 'Tools', what: '' }, { id: 'clients', name: 'Clients', what: '' }, { id: 'apis', name: 'APIs', what: '' }],
  groups: [{ id: 'users', name: 'Users' }, { id: 'orders', name: 'Orders' }],
  nodes: [
    node('mcp', 'entry'),
    node('get_order', 'tools', 'orders'), node('get_user', 'tools', 'users'),
    node('orders.get', 'clients', 'orders'), node('orders.items', 'clients', 'orders'), node('users.get', 'clients', 'users'),
    node('orders-api', 'apis', 'orders'), node('users-api', 'apis', 'users'),
  ],
  edges: [
    { from: 'mcp', to: 'get_order' }, { from: 'mcp', to: 'get_user' },
    { from: 'get_order', to: 'orders.get' }, { from: 'get_order', to: 'orders.items' }, { from: 'get_user', to: 'users.get' },
    { from: 'orders.get', to: 'orders-api' }, { from: 'orders.items', to: 'orders-api' }, { from: 'users.get', to: 'users-api' },
  ],
};

describe('pathRows', () => {
  it('gives each item of the first drawn column one row, in group order, with what its path reaches in every later column', () => {
    expect(pathRows(spec)).toEqual([
      { id: 'get_user', group: 'users', cells: { tools: ['get_user'], clients: ['users.get'], apis: ['users-api'] } },
      { id: 'get_order', group: 'orders', cells: { tools: ['get_order'], clients: ['orders.get', 'orders.items'], apis: ['orders-api'] } },
    ]);
  });

  it('leaves out an item marked unused', () => {
    const withUnused: MapSpec = { ...spec, nodes: [...spec.nodes, { ...node('old_tool', 'tools', 'users'), unused: true }] };
    expect(pathRows(withUnused).map(r => r.id)).toEqual(['get_user', 'get_order']);
  });
});
