import { describe, expect, it } from 'vitest';
import { withoutOrphans } from '../src/core/orphans.ts';
import type { MapSpec } from '../src/core/spec.ts';

const spec: MapSpec = {
  version: 1,
  meta: { title: 't', subject: 's', kind: 'repo', generated: '2026-12-10' },
  summary: { lead: 'l', points: [] },
  layers: [{ id: 'entry', name: 'Entry', what: '', hideOnMap: true }, { id: 'hooks', name: 'Hooks', what: '' }],
  nodes: [
    { id: 'event', layer: 'entry', label: 'event' },
    { id: 'helper', layer: 'hooks', label: 'helper' },
    { id: 'main', layer: 'hooks', label: 'main' },
    { id: 'dead', layer: 'hooks', label: 'dead' },
  ],
  edges: [{ from: 'main', to: 'helper' }, { from: 'event', to: 'dead' }],
};

describe('withoutOrphans', () => {
  it('keeps a box whose caller in the same column comes later in the list', () => {
    const kept = withoutOrphans(spec, spec.nodes.filter(n => n.layer === 'hooks'), new Set(['entry']));
    expect(kept.map(n => n.id)).toContain('helper');
  });

  it('drops a box whose only caller the filter left out, and keeps one a hidden layer calls', () => {
    const kept = withoutOrphans(spec, spec.nodes.filter(n => n.id === 'helper' || n.id === 'dead'), new Set(['entry']));
    expect(kept.map(n => n.id)).toEqual(['dead']);
  });
});
