import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHoverIntent } from '../src/core/hoverIntent.ts';

describe('createHoverIntent', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('previews nothing while the pointer sweeps across boxes', () => {
    const shown: (string | null)[] = [];
    const intent = createHoverIntent(id => shown.push(id));
    ['a', 'b', 'c'].forEach(id => { intent.enter(id); vi.advanceTimersByTime(30); intent.leave(); });
    vi.advanceTimersByTime(500);
    expect(shown).toEqual([]);
  });

  it('previews a box once the pointer rests on it, and clears after it leaves', () => {
    const shown: (string | null)[] = [];
    const intent = createHoverIntent(id => shown.push(id));
    intent.enter('a');
    vi.advanceTimersByTime(200);
    intent.leave();
    vi.advanceTimersByTime(200);
    expect(shown).toEqual(['a', null]);
  });

  it('moves straight to the next box when the pointer slides from a previewed box to a neighbour', () => {
    const shown: (string | null)[] = [];
    const intent = createHoverIntent(id => shown.push(id));
    intent.enter('a');
    vi.advanceTimersByTime(200);
    intent.leave();
    intent.enter('b');
    vi.advanceTimersByTime(200);
    expect(shown).toEqual(['a', 'b']);
  });
});
