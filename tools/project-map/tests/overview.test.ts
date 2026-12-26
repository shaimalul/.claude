import { describe, expect, it } from 'vitest';
import { cellFindings, hotRow, overviewGraph, rowFindings, rowPath, splitFindings } from '../src/core/overview.ts';
import type { MapSpec } from '../src/core/spec.ts';

const spec: MapSpec = {
  version: 1,
  meta: { title: 't', subject: 's', kind: 'repo', generated: '2026-12-10' },
  summary: { lead: 'l', points: [] },
  layers: [{ id: 'tools', name: 'Tools', what: '' }, { id: 'clients', name: 'Clients', what: '' }],
  groups: [{ id: 'orders', name: 'Orders' }, { id: 'users', name: 'Users' }],
  nodes: [
    { id: 't1', layer: 'tools', label: 't1', group: 'orders' },
    { id: 't2', layer: 'tools', label: 't2', group: 'orders' },
    { id: 'c1', layer: 'clients', label: 'c1', group: 'orders' },
    { id: 't3', layer: 'tools', label: 't3', group: 'users' },
  ],
  edges: [{ from: 't1', to: 'c1' }, { from: 't2', to: 'c1' }],
};

describe('overviewGraph', () => {
  it('rolls boxes up into one cell per group and layer, with their count', () => {
    expect(overviewGraph(spec).cells.map(c => [c.id, c.count])).toEqual([['orders|tools', 2], ['orders|clients', 1], ['users|tools', 1]]);
  });

  it('links two cells once when any of their boxes are linked', () => {
    expect(overviewGraph(spec).links).toEqual([{ from: 'orders|tools', to: 'orders|clients' }]);
  });
});

describe('cellFindings', () => {
  const withFindings: MapSpec = {
    ...spec,
    findings: [
      { id: 'f1', title: 'f1', what: '', so: '', severity: 'warn', nodeIds: ['t1', 'c1'] },
      { id: 'f2', title: 'f2', what: '', so: '', severity: 'risk', nodeIds: ['t2'] },
      { id: 'f3', title: 'f3', what: '', so: '', severity: 'info', nodeIds: ['c1'] },
    ],
  };

  it('counts the findings about each cell\'s items and keeps the worst severity', () => {
    const marks = cellFindings(withFindings.findings ?? [], overviewGraph(withFindings));
    expect(Object.fromEntries(marks)).toEqual({
      'orders|tools': { count: 2, worst: 'risk' },
      'orders|clients': { count: 2, worst: 'warn' },
    });
  });

  it('names the row that holds the most findings only when it holds two or more and leads alone', () => {
    const graph = overviewGraph(withFindings);
    const one = (withFindings.findings ?? []).slice(1, 2);
    expect([hotRow(withFindings.findings ?? [], graph), hotRow(one, graph)]).toEqual([['orders', 3], null]);
  });

  it('counts each finding once per row, however many of the row\'s cells it touches', () => {
    expect(Object.fromEntries(rowFindings(withFindings.findings ?? [], overviewGraph(withFindings)))).toEqual({ orders: 3 });
  });
});

describe('splitFindings', () => {
  const rows = ['a', 'b', 'c', 'd'];
  const wide: MapSpec = {
    ...spec,
    groups: rows.map(id => ({ id, name: id })),
    nodes: rows.map(id => ({ id, layer: 'tools', label: id, group: id })),
    findings: [
      { id: 'everywhere', title: 'e', what: '', so: '', severity: 'risk', nodeIds: ['a', 'b', 'c'] },
      { id: 'here', title: 'h', what: '', so: '', severity: 'warn', nodeIds: ['d'] },
    ],
  };

  it('sets apart a finding about most rows, which a mark on every row could not single out', () => {
    const { local, broad } = splitFindings(wide, overviewGraph(wide));
    expect([local.map(f => f.id), broad.map(f => f.id)]).toEqual([['here'], ['everywhere']]);
  });

  it('keeps every finding local while there are too few rows to call one broad', () => {
    const narrow: MapSpec = { ...wide, groups: wide.groups?.slice(0, 2), nodes: wide.nodes.slice(0, 2), findings: [{ id: 'both', title: 'b', what: '', so: '', severity: 'risk', nodeIds: ['a', 'b'] }] };
    expect(splitFindings(narrow, overviewGraph(narrow)).broad).toEqual([]);
  });
});

describe('overview rows', () => {
  const shared: MapSpec = {
    ...spec,
    nodes: [...spec.nodes, { id: 'lib', layer: 'clients', label: 'lib' }],
    edges: [...spec.edges, { from: 't3', to: 'lib' }],
  };

  it('lights a row and the cells its links reach in other rows', () => {
    expect([...rowPath(overviewGraph(shared), 'users')].sort()).toEqual(['__shared|clients', 'users|tools']);
  });
});
