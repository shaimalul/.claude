import { describe, expect, it } from 'vitest';
import { bandLayout } from '../src/core/layout.ts';
import { pathOf } from '../src/core/path.ts';
import type { MapNode } from '../src/core/spec.ts';

const edges = [{ from: 't1', to: 's1' }, { from: 's1', to: 'c1' }, { from: 't2', to: 's2' }, { from: 's2', to: 'c1' }];

describe('pathOf', () => {
  it('lights everything upstream and downstream of a box, never its siblings', () => {
    expect([...pathOf(edges, 's1')].sort()).toEqual(['c1', 's1', 't1']);
  });
});

describe('bandLayout', () => {
  const nodes: MapNode[] = [
    { id: 't1', layer: 'tools', label: 'b-tool', group: 'beta' },
    { id: 't2', layer: 'tools', label: 'a-tool', group: 'alpha' },
    { id: 's1', layer: 'services', label: 's1', group: 'beta' },
    { id: 's2', layer: 'services', label: 's2', group: 'alpha' },
  ];
  const layers = ['tools', 'services'];
  const groups = ['alpha', 'beta'];

  it('puts each layer in its own column, left to right', () => {
    const at = bandLayout(nodes, edges, layers, groups).positions;
    expect([at.get('t1')?.x, at.get('s1')?.x]).toEqual([0, 280]);
  });

  it('keeps every group in its own band, in the given group order', () => {
    const at = bandLayout(nodes, edges, layers, groups).positions;
    expect((at.get('t2')?.y ?? 0) < (at.get('t1')?.y ?? 0)).toBe(true);
  });

  it('puts shared boxes of the first column on top and the rest of the shared boxes at the bottom', () => {
    const withShared: MapNode[] = [...nodes, { id: 'entry', layer: 'tools', label: 'entry' }, { id: 'lib', layer: 'services', label: 'lib' }];
    const at = bandLayout(withShared, edges, layers, groups).positions;
    const y = (id: string) => at.get(id)?.y ?? 0;
    expect(y('entry') < y('t2') && y('t1') < y('lib')).toBe(true);
  });

  it('keeps a map with no groups in one band, so its columns start level', () => {
    const flat: MapNode[] = [{ id: 'need', layer: 'tools', label: 'need' }, { id: 'option', layer: 'services', label: 'option' }];
    const layout = bandLayout(flat, [], layers, []);
    expect([layout.bands.length, layout.positions.get('need')?.y, layout.positions.get('option')?.y]).toEqual([1, 0, 0]);
  });

  it('keeps the written order of boxes no link places, so a hand-written list reads as written', () => {
    const written: MapNode[] = [{ id: 'z', layer: 'tools', label: 'Zebra' }, { id: 'a', layer: 'tools', label: 'Apple' }];
    const at = bandLayout(written, [], layers, []).positions;
    expect((at.get('z')?.y ?? 0) < (at.get('a')?.y ?? 0)).toBe(true);
  });
});
