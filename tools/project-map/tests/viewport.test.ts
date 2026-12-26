import { describe, expect, it } from 'vitest';
import { startView } from '../src/core/viewport.ts';

const canvas = { width: 1000, height: 700 };

describe('startView', () => {
  it('shrinks a wide map so it fits with a margin on both sides, its top-left corner at the margin', () => {
    const view = startView(canvas, { x: 0, y: 0, width: 1176, height: 300 });
    expect(view).toEqual({ x: 24, y: 24, zoom: 0.8 });
  });

  it('never zooms a small map past 1, and never a big one below the readable 0.6', () => {
    expect(startView(canvas, { x: 100, y: 50, width: 200, height: 100 }).zoom).toBe(1);
    expect(startView(canvas, { x: 0, y: 0, width: 5000, height: 4000 })).toEqual({ x: 24, y: 24, zoom: 0.6 });
  });

  it('fits the columns only: a tall map that is narrow enough keeps full size and scrolls down', () => {
    expect(startView(canvas, { x: 0, y: 0, width: 900, height: 3000 }).zoom).toBe(1);
  });

  it('moves a map that does not start at zero to the margin', () => {
    expect(startView(canvas, { x: 100, y: 50, width: 200, height: 100 })).toEqual({ x: -76, y: -26, zoom: 1 });
  });
});
