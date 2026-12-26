import { describe, expect, it } from 'vitest';
import { bulletPaths } from '../scripts/scanners/markdown.ts';

describe('bulletPaths', () => {
  it('reads the path a bullet names first, with or without backticks', () => {
    const list = '- `src/a.ts` - new\n- src/orders/b.test.ts - tests for `cancel`\n- None\n- Update the docs\n';
    expect(bulletPaths(list)).toEqual(['src/a.ts', 'src/orders/b.test.ts']);
  });
});
