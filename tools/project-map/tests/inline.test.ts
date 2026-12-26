import { describe, expect, it } from 'vitest';
import { inlineParts } from '../src/core/inline.ts';

describe('inlineParts', () => {
  it('turns backticks into code spans and drops bold markers, so markdown from a plan reads as text', () => {
    expect(inlineParts('Run **GH-search only** with `fetch-repo` and `org-search`.')).toEqual([
      { text: 'Run GH-search only with ', code: false },
      { text: 'fetch-repo', code: true },
      { text: ' and ', code: false },
      { text: 'org-search', code: true },
      { text: '.', code: false },
    ]);
  });

  it('marks ==a key fact== and ++a change++ so the page can light them in their own colors', () => {
    expect(inlineParts('vitest 2 causes ==16 of 18== criticals: ++add a TOOLCHAIN list++.')).toEqual([
      { text: 'vitest 2 causes ', code: false },
      { text: '16 of 18', code: false, mark: 'key' },
      { text: ' criticals: ', code: false },
      { text: 'add a TOOLCHAIN list', code: false, mark: 'change' },
      { text: '.', code: false },
    ]);
  });
});
