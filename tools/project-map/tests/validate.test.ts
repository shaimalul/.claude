import { describe, expect, it } from 'vitest';
import type { MapSpec } from '../src/core/spec.ts';
import { validateSpec } from '../src/core/validate.ts';

function base(): MapSpec {
  return {
    version: 1,
    meta: { title: 't', subject: 's', kind: 'repo', generated: '2026-12-10' },
    summary: { lead: 'lead', points: [] },
    layers: [{ id: 'a', name: 'A', what: 'a' }, { id: 'b', name: 'B', what: 'b' }],
    nodes: [{ id: 'n1', layer: 'a', label: 'n1' }, { id: 'n2', layer: 'b', label: 'n2' }],
    edges: [{ from: 'n1', to: 'n2' }],
  };
}

const errors = (spec: MapSpec, read?: (file: string) => string | null) => validateSpec(spec, read).filter(i => i.level === 'error').map(i => i.message);

describe('validateSpec', () => {
  it('accepts a consistent map', () => {
    expect(errors(base())).toEqual([]);
  });

  it('rejects a link to a box that does not exist', () => {
    const spec = { ...base(), edges: [{ from: 'n1', to: 'ghost' }] };
    expect(errors(spec)).toEqual(['link n1 → ghost: no box "ghost"']);
  });

  it('rejects a box in a layer the map does not define', () => {
    const spec = { ...base(), nodes: [...base().nodes, { id: 'n3', layer: 'zzz', label: 'n3' }] };
    expect(errors(spec)).toEqual(['box n3: no layer "zzz"']);
  });

  it('rejects a value outside its fixed set, which hand-written JSON can hold', () => {
    const spec = { ...base(), summary: { lead: 'l', points: [{ title: 't', text: 'x', tone: 'good' }] } };
    expect(errors(spec as MapSpec)).toEqual(['summary point t: tone "good" is not one of note, warn']);
  });

  it('rejects a code language the viewer cannot show', () => {
    const spec = { ...base(), nodes: [{ id: 'n1', layer: 'a', label: 'n1', code: { file: 'x.kt', start: 1, end: 1, lang: 'kotlin', text: '' } }, { id: 'n2', layer: 'b', label: 'n2' }] };
    expect(errors(spec)).toContain('box n1: language "kotlin" is not one of python, typescript, tsx, javascript, jsx, ruby, markdown, json, yaml, bash, css, text');
  });

  it('rejects a finding that points at no box', () => {
    const spec: MapSpec = { ...base(), findings: [{ id: 'f', title: 'f', what: 'w', so: 's', severity: 'risk', nodeIds: ['nope'] }] };
    expect(errors(spec)).toEqual(['finding f: no box "nope"']);
  });

  it('rejects code that does not match the file at its lines', () => {
    const spec: MapSpec = { ...base(), nodes: [{ id: 'n1', layer: 'a', label: 'n1', code: { file: 'x.py', start: 2, end: 3, lang: 'python', text: 'b\nWRONG' } }, base().nodes[1]] };
    expect(errors(spec, () => 'a\nb\nc\nd')).toEqual(['box n1: code differs from x.py lines 2-3']);
  });

  it('accepts code that matches the file at its lines', () => {
    const spec: MapSpec = { ...base(), nodes: [{ id: 'n1', layer: 'a', label: 'n1', code: { file: 'x.py', start: 2, end: 3, lang: 'python', text: 'b\nc' } }, base().nodes[1]] };
    expect(errors(spec, () => 'a\nb\nc\nd')).toEqual([]);
  });
});
