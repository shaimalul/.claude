import { describe, expect, it } from 'vitest';
import { factsSummary } from '../scripts/factsSummary.ts';

describe('factsSummary', () => {
  it('counts what the scanner found by kind and by folder, three levels deep, biggest first', () => {
    const lines = factsSummary({
      root: '/repo',
      symbols: [
        { id: 'a', name: 'a', kind: 'function', file: 'src/api/a.ts', start: 1, end: 1 },
        { id: 'b', name: 'b', kind: 'function', file: 'src/api/b.ts', start: 1, end: 1 },
        { id: 'c', name: 'C', kind: 'class', file: 'src/models/c.ts', start: 1, end: 1 },
      ],
      links: [{ from: 'a', to: 'c', kind: 'calls' }],
    });
    expect(lines).toEqual(['3 symbols, 1 links', 'kinds: function 2, class 1', 'folders:', '  src/api 2', '  src/models 1']);
  });
});
