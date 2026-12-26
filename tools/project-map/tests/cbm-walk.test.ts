import { describe, expect, it } from 'vitest';
import { aliasTarget, walkCalls, type Call } from '../scripts/scanners/cbmWalk.ts';

const graph: Call[] = [
  { from: 'action', to: 'schema', toFile: 'app/schema.rb' },
  { from: 'action', to: 'spec.key', toFile: 'spec/x_spec.rb' },
  { from: 'schema', to: 'model', toFile: 'app/model.rb' },
  { from: 'model', to: 'deep', toFile: 'app/deep.rb' },
  { from: 'model', to: 'action', toFile: 'app/action.rb' },
];
const callsOf = (ids: string[]) => graph.filter(c => ids.includes(c.from));

describe('walkCalls', () => {
  it('follows calls from the start a fixed number of steps, skipping files that match skip', () => {
    const walked = walkCalls(['action'], callsOf, { depth: 2, skip: /^spec\// });
    expect([...walked.ids].sort()).toEqual(['action', 'model', 'schema']);
    expect(walked.links).toEqual([{ from: 'action', to: 'schema', kind: 'calls' }, { from: 'schema', to: 'model', kind: 'calls' }]);
  });

  it('drops a call CBM only guessed by name, below the minimum confidence', () => {
    const guessed: Call[] = [{ from: 'action', to: 'schema', toFile: 'app/schema.rb', confidence: 0.95 }, { from: 'action', to: 'other.resolve', toFile: 'app/other.rb', confidence: 0.55 }];
    const walked = walkCalls(['action'], ids => guessed.filter(c => ids.includes(c.from)), { depth: 1, minConfidence: 0.6 });
    expect([...walked.ids].sort()).toEqual(['action', 'schema']);
  });

  it('visits a box once even when a call loops back to it', () => {
    const walked = walkCalls(['action'], callsOf, { depth: 5 });
    expect(walked.links.filter(l => l.to === 'action')).toEqual([{ from: 'model', to: 'action', kind: 'calls' }]);
    expect(walked.ids.size).toBe(5);
  });
});

describe('aliasTarget', () => {
  const known = new Map([['lib.hook-io.readStdinJson', 'lib/hook-io.js'], ['lib.files.readFile', 'lib/files.js']]);

  it('follows a name bound by require to the function the imported module defines', () => {
    expect(aliasTarget('hooks.guard.readStdinJson', ['lib.files', 'lib.hook-io'], known)).toEqual({ id: 'lib.hook-io.readStdinJson', file: 'lib/hook-io.js' });
  });

  it('finds nothing when no imported module defines the name', () => {
    expect(aliasTarget('hooks.guard.main', ['lib.files'], known)).toBeUndefined();
  });
});
