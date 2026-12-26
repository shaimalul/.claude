import { describe, expect, it } from 'vitest';
import { CAPS, checkBrevity } from '../src/core/brevity.ts';
import type { MapSpec } from '../src/core/spec.ts';

const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(' ');
const base: MapSpec = {
  version: 1,
  meta: { title: 't', subject: 's', kind: 'decision', generated: '2026-12-15' },
  summary: { lead: words(20), points: [] },
  layers: [{ id: 'a', name: 'A', what: 'a' }],
  nodes: [],
  edges: [],
};
const messages = (spec: MapSpec) => checkBrevity(spec).map(i => i.message);

describe('checkBrevity', () => {
  it('accepts text inside every cap', () => {
    expect(messages(base)).toEqual([]);
  });

  it('rejects a lead longer than the cap, saying how long it is', () => {
    expect(messages({ ...base, summary: { lead: words(CAPS.lead + 5), points: [] } })).toEqual([`summary lead: ${CAPS.lead + 5} words, the cap is ${CAPS.lead}`]);
  });

  it('rejects more key points than a reader takes in at a glance', () => {
    const points = Array.from({ length: CAPS.points + 1 }, (_, i) => ({ title: `p${i}`, text: 'x' }));
    expect(messages({ ...base, summary: { lead: 'l', points } })).toEqual([`summary: ${CAPS.points + 1} points, the cap is ${CAPS.points}`]);
  });

  it('rejects a long finding title, step text, and view note', () => {
    const spec: MapSpec = {
      ...base,
      findings: [{ id: 'f', title: words(CAPS.findingTitle + 1), what: 'w', so: 's', severity: 'info', nodeIds: [] }],
      timeline: { title: 't', items: [{ id: 's1', when: 'now', title: 'Do it', text: words(CAPS.stepText + 1), status: 'now' }] },
      page: [{ name: 'Home', views: [{ type: 'answer', note: words(CAPS.viewNote + 1) }] }],
    };
    expect(messages(spec)).toEqual([
      `finding f title: ${CAPS.findingTitle + 1} words, the cap is ${CAPS.findingTitle}`,
      `step s1 text: ${CAPS.stepText + 1} words, the cap is ${CAPS.stepText}`,
      `tab Home answer note: ${CAPS.viewNote + 1} words, the cap is ${CAPS.viewNote}`,
    ]);
  });

  it('caps the title, so the header says the focus in a few words', () => {
    expect(messages({ ...base, meta: { ...base.meta, title: words(CAPS.title + 2) } })).toEqual([`meta title: ${CAPS.title + 2} words, the cap is ${CAPS.title}`]);
  });

  it('keeps URLs, file paths, and code out of the text a reader scans first', () => {
    const spec: MapSpec = {
      ...base,
      summary: { lead: 'It runs on http://adm.svc.local:8080/mcp', points: [{ title: 'How a tool is built', text: 'Five files: _tool.py and `__init__.py`.' }] },
      findings: [{ id: 'f', title: 'Read src/app/main.py first', what: 'w', so: 's', severity: 'info', nodeIds: [] }],
    };
    expect(messages(spec)).toEqual([
      'summary lead: plain words only, move the URL into an item\'s details',
      'point How a tool is built text: plain words only, move the file path into an item\'s details',
      'finding f title: plain words only, move the file path into an item\'s details',
    ]);
  });

  it('allows one highlight in the lead and none in the key points, so the one that matters stands out', () => {
    const spec: MapSpec = { ...base, summary: { lead: 'Put it in ==one list==, since ==16 of 18== fail.', points: [{ title: 'Fix', text: 'One ==grouped== PR.' }] } };
    expect(messages(spec)).toEqual(['summary lead: 2 highlights, the cap is 1', 'point Fix text: 1 highlights, the cap is 0']);
  });

  it('treats snake_case names, Class#method, and routes as code', () => {
    const spec: MapSpec = { ...base, timeline: { title: 't', items: [{ id: 's', when: 'now', title: 'Commit', text: 'Turn on enqueue_after_transaction_commit in SmartsController#update.', status: 'now' }] } };
    expect(messages(spec)).toEqual(["step s text: plain words only, move the code into an item's details"]);
  });

  it('holds a story told on the page as steps to plain words, since every step shows at once', () => {
    const spec: MapSpec = {
      ...base,
      flows: [{ id: 'f', title: 't', question: 'q', lanes: [{ id: 'a', name: 'A' }], steps: [{ from: 'a', to: 'a', kind: 'note', label: 'Warn', detail: 'report-policy.sh exits 0.' }] }],
      page: [{ name: 'Why', views: [{ type: 'storyline', flows: ['f'] }] }],
    };
    expect(messages(spec)).toEqual(["story f step 1: plain words only, move the file path into an item's details"]);
  });
});
