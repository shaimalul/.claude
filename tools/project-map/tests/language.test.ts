import { describe, expect, it } from 'vitest';
import { languageOf, LANGUAGE_NAMES } from '../src/core/language.ts';

describe('languageOf', () => {
  it('names the language from the file extension, module variants included', () => {
    expect(['a/tool.py', 'b/x.mts', 'c/App.tsx', 'd/run.mjs', 'e/routes.rb'].map(languageOf)).toEqual(['python', 'typescript', 'tsx', 'javascript', 'ruby']);
  });

  it('falls back to plain text for a file it does not know, and has a display name for each', () => {
    expect(languageOf('Dockerfile')).toBe('text');
    expect(LANGUAGE_NAMES[languageOf('x.ts')]).toBe('TypeScript');
  });
});
