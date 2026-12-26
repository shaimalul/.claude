import { describe, expect, it } from 'vitest';
import { containLinks } from '../scripts/scanners/cbm.ts';

describe('containLinks', () => {
  it('links a closure to the tightest function around it, in the same file only', () => {
    const symbols = [
      { id: 'outer', name: 'useGoals', kind: 'function', file: 'a.ts', start: 1, end: 20 },
      { id: 'inner', name: 'useQuery', kind: 'function', file: 'a.ts', start: 2, end: 10 },
      { id: 'fn', name: 'queryFn', kind: 'function', file: 'a.ts', start: 3, end: 4 },
      { id: 'other', name: 'x', kind: 'function', file: 'b.ts', start: 3, end: 4 },
    ];
    expect(containLinks(symbols)).toEqual([{ from: 'outer', to: 'inner', kind: 'contains' }, { from: 'inner', to: 'fn', kind: 'contains' }]);
  });
});
