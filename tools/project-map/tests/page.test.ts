import { describe, expect, it } from 'vitest';
import { defaultPage, explorerOf, layoutRows, tabWith, validatePage } from '../src/core/page.ts';
import type { PageTab } from '../src/core/pageTypes.ts';
import type { MapSpec } from '../src/core/spec.ts';

function specWith(parts: Partial<MapSpec>): MapSpec {
  return {
    version: 1,
    meta: { title: 't', subject: 's', kind: 'repo', generated: '2026-12-15' },
    summary: { lead: 'lead', points: [] },
    layers: [{ id: 'a', name: 'Tools', what: 'a' }, { id: 'b', name: 'B', what: 'b' }, { id: 'c', name: 'C', what: 'c' }],
    nodes: [],
    edges: [],
    ...parts,
  };
}

const nodes = (n: number, layer: string) => Array.from({ length: n }, (_, i) => ({ id: `${layer}${i}`, layer, label: `${layer}${i}` }));
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const chains = specWith({
  nodes: [...nodes(4, 'a'), ...nodes(4, 'b'), ...nodes(4, 'c')],
  edges: range(4).flatMap(i => [{ from: `a${i}`, to: `b${i}` }, { from: `b${i}`, to: `c${i}` }]),
  catalog: { title: 'Tools', layer: 'a' },
  findings: [{ id: 'f', title: 'f', what: 'w', so: 's', severity: 'warn', nodeIds: ['a0'] }],
});

describe('defaultPage', () => {
  it('lays out a recipe with no page of its own the automatic way: an overview, then one tab per view the data fills', () => {
    const page = defaultPage(chains);
    expect(page.map(t => t.name)).toEqual(['Overview', 'Tools', 'Paths', 'Map', 'Findings']);
    expect(page[0]?.views.map(v => v.type)).toEqual(['answer', 'pipeline', 'findings']);
  });
});

describe('explorerOf', () => {
  it('opens items in the tab with the map, else the paths, else the grid', () => {
    const page: PageTab[] = [{ name: 'Home', views: [{ type: 'answer' }, { type: 'grid' }] }, { name: 'Calls', views: [{ type: 'paths' }] }];
    expect(explorerOf(page)).toEqual({ tab: 'Calls', kind: 'paths' });
    expect(explorerOf(page.slice(0, 1))).toEqual({ tab: 'Home', kind: 'grid' });
  });

  it('has nowhere to open items when no view draws them', () => {
    expect(explorerOf([{ name: 'Home', views: [{ type: 'answer' }] }])).toBeNull();
  });
});

describe('tabWith', () => {
  it('names the first tab that holds a view of the type asked for', () => {
    expect(tabWith([{ name: 'A', views: [{ type: 'answer' }] }, { name: 'B', views: [{ type: 'findings' }] }], 'findings')).toBe('B');
  });
});

describe('validatePage', () => {
  const errors = (page: PageTab[], spec: MapSpec = chains) => validatePage({ ...spec, page }).map(i => i.message);

  it('accepts a page whose views point at real layers and flows', () => {
    expect(errors([{ name: 'Repos', views: [{ type: 'answer' }, { type: 'table', layer: 'a', columns: ['vite'] }] }])).toEqual([]);
  });

  it('rejects a view type the viewer does not know', () => {
    expect(errors([{ name: 'X', views: [{ type: 'pie' } as never] }])).toEqual(['tab X: view type "pie" is not a view the page can draw']);
  });

  it('rejects a table or matrix that names a layer the map does not have', () => {
    expect(errors([{ name: 'X', views: [{ type: 'table', layer: 'ghost' }] }])).toEqual(['tab X: table names no layer "ghost"']);
    expect(errors([{ name: 'X', views: [{ type: 'stack', layers: ['a', 'gone'] }] }])).toEqual(['tab X: stack names no layer "gone"']);
  });

  it('rejects a flow view whose flow does not exist', () => {
    expect(errors([{ name: 'X', views: [{ type: 'flow', flow: 'nope' }] }])).toEqual(['tab X: flow names no flow "nope"']);
    expect(errors([{ name: 'X', views: [{ type: 'storyline', flows: ['gone'] }] }])).toEqual(['tab X: storyline names no flow "gone"']);
  });

  it('keeps a full-screen view alone in its tab', () => {
    expect(errors([{ name: 'X', views: [{ type: 'answer' }, { type: 'map' }] }])).toEqual(['tab X: map fills a whole tab, so it must be the only view in it']);
  });

  it('rejects two tabs with one name, since a tab is found by its name', () => {
    expect(errors([{ name: 'X', views: [{ type: 'answer' }] }, { name: 'X', views: [{ type: 'findings' }] }])).toEqual(['tab X: name used twice']);
  });
});

describe('layoutRows', () => {
  it('pairs two half views side by side and gives every other view a row of its own', () => {
    const rows = layoutRows([{ type: 'answer' }, { type: 'findings', half: true }, { type: 'bars', half: true }, { type: 'steps', half: true }, { type: 'table' }]);
    expect(rows.map(r => r.map(v => v.type))).toEqual([['answer'], ['findings', 'bars'], ['steps'], ['table']]);
  });
});
