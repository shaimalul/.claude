import { describe, expect, it } from 'vitest';
import { pickOverview } from '../src/core/overviewBlocks.ts';
import type { MapNode, MapSpec } from '../src/core/spec.ts';

const base: MapSpec = {
  version: 1,
  meta: { title: 't', subject: 's', kind: 'repo', generated: '2026-12-10' },
  summary: { lead: 'l', points: [] },
  layers: [{ id: 'one', name: 'One', what: '' }, { id: 'two', name: 'Two', what: '' }],
  nodes: [],
  edges: [],
};
const node = (id: string, layer: string, group?: string): MapNode => ({ id, layer, label: id, ...(group ? { group } : {}) });
const steps = ['p1', 'p2', 'p3'].map((id, i) => ({ id, when: `Phase ${i + 1}`, title: id, text: '', status: i ? ('later' as const) : ('done' as const) }));

describe('pickOverview', () => {
  it('opens a plan on its phases and their progress', () => {
    expect(pickOverview({ ...base, meta: { ...base.meta, kind: 'plan' }, timeline: { title: 'p', items: steps } })).toEqual(['phases', 'progress']);
  });

  it('opens a decision on its needs against its options, then its trial steps', () => {
    const decision: MapSpec = {
      ...base, meta: { ...base.meta, kind: 'decision' }, timeline: { title: 'trial', items: steps },
      nodes: [node('n1', 'one'), node('n2', 'one'), node('o1', 'two'), node('o2', 'two')],
      edges: [{ from: 'n1', to: 'o1' }, { from: 'n2', to: 'o2' }],
    };
    expect(pickOverview(decision)).toEqual(['comparison', 'phases']);
  });

  it('opens a repo with domains on its architecture, with the shared code and the coupling it causes', () => {
    const repo: MapSpec = {
      ...base, groups: ['a', 'b', 'c'].map(id => ({ id, name: id })),
      nodes: [node('a1', 'one', 'a'), node('a2', 'one', 'a'), node('b1', 'one', 'b'), node('c1', 'one', 'c'), node('lib', 'two')],
      edges: [{ from: 'a1', to: 'lib' }, { from: 'b1', to: 'lib' }, { from: 'c1', to: 'lib' }],
    };
    expect(pickOverview(repo)).toEqual(['architecture', 'hotspots', 'coupling', 'size']);
  });

  it('opens a repo with no domains on its pipeline, and lists its findings', () => {
    const flat: MapSpec = { ...base, nodes: [node('t', 'one'), node('s', 'two')], edges: [{ from: 't', to: 's' }], findings: [{ id: 'f', title: 'f', what: '', so: '', severity: 'risk', nodeIds: ['t'] }] };
    expect(pickOverview(flat)).toEqual(['pipeline', 'findings']);
  });
});
