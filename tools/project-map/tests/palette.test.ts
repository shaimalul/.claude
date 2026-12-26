import { describe, expect, it } from 'vitest';
import { COLORS, SERIES, contrast, hue } from '../src/core/palette.ts';

const hueGap = (a: string, b: string) => { const d = Math.abs(hue(a) - hue(b)); return Math.min(d, 360 - d); };
const grounds = [COLORS.ground, COLORS.surface, COLORS.raised];

describe('palette', () => {
  it('keeps body and secondary text readable on every surface (4.5:1 or more)', () => {
    const weak = [COLORS.ink, COLORS.muted, COLORS.link, COLORS.risk].flatMap(text => grounds.filter(g => contrast(text, g) < 4.5).map(g => `${text} on ${g}`));
    expect(weak).toEqual([]);
  });

  it('keeps text readable on every tint a lit row or a picked option sits on', () => {
    const pairs = [[COLORS.ink, COLORS.accentTint]] as const;
    expect(pairs.filter(([text, tint]) => contrast(text, tint) < 4.5).map(([text, tint]) => `${text} on ${tint}`)).toEqual([]);
  });

  it('keeps links between items and quiet marks visible (3:1 or more)', () => {
    expect(grounds.filter(g => contrast(COLORS.soft, g) < 3)).toEqual([]);
  });

  it('keeps the text on a filled accent button readable', () => {
    expect(contrast(COLORS.onAccent, COLORS.accent)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps every syntax color readable on the code background', () => {
    const code = [COLORS.codeKeyword, COLORS.codeString, COLORS.codeNumber, COLORS.codeFunction, COLORS.codeType, COLORS.codeComment];
    expect(code.filter(c => contrast(c, COLORS.codeGround) < 4.5)).toEqual([]);
  });

  it('keeps chart categories apart from each other and from the accent', () => {
    const close = SERIES.flatMap((a, i) => SERIES.slice(i + 1).filter(b => hueGap(a, b) < 25).map(b => `${a}~${b}`));
    expect([...close, ...SERIES.filter(c => hueGap(c, COLORS.accent) < 20)]).toEqual([]);
  });
});
