import { describe, expect, it } from 'vitest';
import { crosstabOf, patternsOf, spreadOf } from '../src/core/factViews.ts';
import type { MapNode } from '../src/core/spec.ts';

const repo = (id: string, vitest: string, critical: string): MapNode => ({ id, layer: 'repos', label: id, facts: [['vitest', vitest], ['Critical packages', critical]] });
const repos = [repo('a', '2.1.9', 'vitest, tinypool'), repo('b', '2.1.9', 'vitest, tinypool, tar'), repo('c', '5.1.2', 'none'), repo('d', '4.1.11', 'vitest, tar')];

describe('spreadOf', () => {
  it('groups items by a fact, biggest group first', () => {
    expect(spreadOf(repos, 'vitest').map(s => [s.value, s.ids.length])).toEqual([['2.1.9', 2], ['5.1.2', 1], ['4.1.11', 1]]);
  });

  it('groups by major version when asked, so 2.1.9 and 2.0.5 count as one', () => {
    const more = [...repos, repo('e', '2.0.5', 'none')];
    expect(spreadOf(more, 'vitest', 'major').map(s => [s.value, s.ids.length])).toEqual([['2', 3], ['5', 1], ['4', 1]]);
  });
});

describe('crosstabOf', () => {
  it('splits a list fact into columns, most common first, and leaves out the word for none', () => {
    const table = crosstabOf(repos, 'Critical packages');
    expect(table.columns).toEqual(['vitest', 'tar', 'tinypool']);
    expect(table.rows.map(r => [r.id, r.has])).toEqual([['a', ['vitest', 'tinypool']], ['b', ['vitest', 'tar', 'tinypool']], ['c', []], ['d', ['vitest', 'tar']]]);
  });
});

describe('patternsOf', () => {
  it('merges items that hold the same entries into one row, biggest first', () => {
    const same = [...repos, repo('e', '2.1.9', 'tinypool, vitest')];
    expect(patternsOf(crosstabOf(same, 'Critical packages')).map(p => [p.has, p.ids])).toEqual([
      [['vitest', 'tinypool'], ['a', 'e']], [['vitest', 'tinypool', 'tar'], ['b']], [[], ['c']], [['vitest', 'tar'], ['d']],
    ]);
  });
});
