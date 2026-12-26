import { describe, expect, it } from 'vitest';
import type { MapSpec } from '../src/core/spec.ts';
import { pickViews } from '../src/core/views.ts';

function specWith(parts: Partial<MapSpec>): MapSpec {
  return {
    version: 1,
    meta: { title: 't', subject: 's', kind: 'repo', generated: '2026-12-10' },
    summary: { lead: 'lead', points: [] },
    layers: [{ id: 'a', name: 'A', what: 'a' }, { id: 'b', name: 'B', what: 'b' }],
    nodes: [],
    edges: [],
    ...parts,
  };
}

const nodes = (n: number, layer = 'a') => Array.from({ length: n }, (_, i) => ({ id: `${layer}${i}`, layer, label: `${layer}${i}` }));

describe('pickViews', () => {
  it('shows only the overview for a map with nothing else to show', () => {
    expect(pickViews(specWith({}))).toEqual(['overview']);
  });

  it('leaves out the map when the overview already shows every box', () => {
    const small = specWith({ nodes: nodes(4), edges: [{ from: 'a0', to: 'a1' }] });
    expect(pickViews(small)).toEqual(['overview']);
  });

  it('adds the catalog, flows, map, and findings a repo has data for, in reading order', () => {
    const repo = specWith({
      nodes: [...nodes(6, 'a'), ...nodes(6, 'b')],
      edges: [{ from: 'a0', to: 'b0' }],
      catalog: { title: 'Tools', layer: 'a' },
      flows: [{ id: 'f', title: 'f', question: 'q', lanes: [], steps: [] }],
      findings: [{ id: 'x', title: 'x', what: 'w', so: 's', severity: 'warn', nodeIds: [] }],
    });
    expect(pickViews(repo)).toEqual(['overview', 'catalog', 'flows', 'map', 'findings']);
  });

  it('leaves out the map when the boxes it can draw sit in one column', () => {
    const plan = specWith({
      layers: [{ id: 'a', name: 'A', what: 'a' }, { id: 'b', name: 'B', what: 'b', hideOnMap: true }],
      nodes: [...nodes(4), ...nodes(10, 'b')],
      edges: [{ from: 'a0', to: 'a1' }],
    });
    expect(pickViews(plan)).not.toContain('map');
  });

  it('drops a catalog whose layer has fewer than three items', () => {
    const thin = specWith({ nodes: nodes(2, 'a'), catalog: { title: 'Tools', layer: 'a' } });
    expect(pickViews(thin)).toEqual(['overview']);
  });

  it('shows a plan\'s phases in its overview, never in a tab of their own', () => {
    const plan = specWith({
      meta: { title: 't', subject: 's', kind: 'plan', generated: '2026-12-10' },
      nodes: [...nodes(5, 'a'), ...nodes(5, 'b')],
      edges: [{ from: 'a0', to: 'b0' }],
      timeline: { title: 'Phases', items: [
        { id: 'p1', when: 'Phase 1', title: 'One', text: 't', status: 'done' },
        { id: 'p2', when: 'Phase 2', title: 'Two', text: 't', status: 'now' },
      ] },
    });
    expect(pickViews(plan)).toEqual(['overview', 'map']);
  });
});

const threeLayers = [{ id: 'a', name: 'A', what: 'a' }, { id: 'b', name: 'B', what: 'b' }, { id: 'c', name: 'C', what: 'c' }];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

describe('pickViews by the shape of the links', () => {
  it('gives a repo whose paths run straight a Paths table beside the map, for a scan and for a deep dive', () => {
    const chains = specWith({
      layers: threeLayers,
      nodes: [...nodes(4, 'a'), ...nodes(4, 'b'), ...nodes(4, 'c')],
      edges: range(4).flatMap(i => [{ from: `a${i}`, to: `b${i}` }, { from: `b${i}`, to: `c${i}` }]),
    });
    expect(pickViews(chains)).toEqual(['overview', 'paths', 'map']);
  });

  it('keeps the map when each path branches out', () => {
    const branching = specWith({
      layers: threeLayers,
      nodes: [...nodes(4, 'a'), ...nodes(4, 'b'), ...nodes(4, 'c')],
      edges: range(4).flatMap(i => range(4).map(j => ({ from: `a${i}`, to: `b${j}` }))).concat(range(4).map(j => ({ from: `b${j}`, to: `c${j}` }))),
    });
    expect(pickViews(branching)).toEqual(['overview', 'map']);
  });

  it('drops the map when it has 30 or more items and a typical path lights 15% of them or more', () => {
    const tangled = specWith({
      layers: threeLayers,
      nodes: [...nodes(15, 'a'), ...nodes(15, 'b'), ...nodes(15, 'c')],
      edges: range(15).flatMap(i => range(15).filter(j => (i + j) % 3 === 0).flatMap(j => [{ from: `a${i}`, to: `b${j}` }, { from: `b${i}`, to: `c${j}` }])),
    });
    expect(pickViews(tangled)).toEqual(['overview']);
  });

  it('keeps the map for a big map whose paths are thin threads', () => {
    const thin = specWith({
      layers: threeLayers,
      nodes: [...nodes(5, 'a'), ...nodes(20, 'b'), ...nodes(20, 'c')],
      edges: range(20).flatMap(j => [{ from: `a${Math.floor(j / 4)}`, to: `b${j}` }, { from: `b${j}`, to: `c${j}` }]),
    });
    expect(pickViews(thin)).toEqual(['overview', 'map']);
  });
});
