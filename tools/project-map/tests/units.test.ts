import { describe, expect, it } from 'vitest';
import { countOf, groupsOf } from '../src/core/units.ts';

describe('countOf', () => {
  it("counts in the layer's own noun, one or many", () => {
    const tools = { id: 'tools', name: 'MCP tools', what: '', unit: ['tool', 'tools'] as [string, string] };
    expect([countOf(tools, 1), countOf(tools, 6)]).toEqual(['1 tool', '6 tools']);
  });

  it('falls back to "item" for a layer with no noun', () => {
    expect(countOf({ id: 'x', name: 'X', what: '' }, 2)).toBe('2 items');
  });
});

describe('groupsOf', () => {
  it("counts groups in the map's own noun, or as areas", () => {
    expect(groupsOf({ groupUnit: ['phase', 'phases'] }, 9)).toBe('9 phases');
    expect(groupsOf({}, 1)).toBe('1 area');
  });
});
