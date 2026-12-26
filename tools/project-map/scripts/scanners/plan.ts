import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { Facts, Link, Symbol } from '../../src/core/facts.ts';
import type { Status, TimelineItem } from '../../src/core/spec.ts';
import { bulletPaths, firstParagraph, sections, table } from './markdown.ts';

interface Phase { n: string; file: string; blockedBy: string[]; delivers: string; doneWhen: string; status: string }

function phasesOf(readme: string): Phase[] {
  const index = [...sections(readme).entries()].find(([h]) => /phase index/i.test(h))?.[1];
  return table(index).filter(r => /^\d+$/.test(r[0])).map(r => ({
    n: r[0], file: r[1], blockedBy: (r[2].match(/\d+/g) ?? []), delivers: r[3] ?? '', doneWhen: r[4] ?? '', status: r[5] ?? '',
  }));
}

function statusOf(phases: Phase[]): (p: Phase) => Status {
  const firstOpen = phases.findIndex(p => !/^done/i.test(p.status));
  return p => {
    const i = phases.indexOf(p);
    if (/^done/i.test(p.status)) return 'done';
    if (i === firstOpen) return 'now';
    return i === firstOpen + 1 ? 'next' : 'later';
  };
}

function phaseFacts(root: string, p: Phase, status: Status): { symbols: Symbol[]; links: Link[] } {
  const text = readFileSync(join(root, p.file), 'utf8');
  const parts = sections(text);
  const title = /^#\s+Phase\s+\d+:\s*(.+)$/m.exec(text)?.[1] ?? p.file;
  const id = `phase:${p.n}`;
  const lines = text.split('\n').length;
  const phase: Symbol = { id, name: `${p.n}. ${title}`, kind: 'phase', file: p.file, start: 1, end: lines, doc: firstParagraph(parts.get('Goal')),
    meta: { Status: status, Delivers: p.delivers, 'Done when': p.doneWhen } };
  const seams = table(parts.get('Seams Under Test')).map((r, i): Symbol => ({ id: `seam:${p.n}:${i}`, name: r[0], kind: 'seam', file: p.file, start: 1, end: 1, doc: r[2] ?? '' }));
  const files = [...bulletPaths(parts.get('Files to Add')).map(f => [f, 'adds']), ...bulletPaths(parts.get('Files to Edit')).map(f => [f, 'edits'])];
  return {
    symbols: [phase, ...seams],
    links: [...p.blockedBy.map(b => ({ from: `phase:${b}`, to: id, kind: 'blocks' })), ...seams.map(s => ({ from: id, to: s.id, kind: 'tests' })),
      ...files.map(([f, kind]) => ({ from: id, to: `file:${f}`, kind }))],
  };
}

/** A plan folder (README.md with a Phase Index, NN-*.md phases) as facts, with its phases as a timeline */
export function scanPlan(root: string): Facts {
  const readme = readFileSync(join(root, 'README.md'), 'utf8');
  const phases = phasesOf(readme);
  const status = statusOf(phases);
  const parts = phases.map(p => phaseFacts(root, p, status(p)));
  const links = parts.flatMap(x => x.links);
  const fileIds = [...new Set(links.filter(l => l.to.startsWith('file:')).map(l => l.to))];
  const decisions = table([...sections(readme).entries()].find(([h]) => /decisions/i.test(h))?.[1]).map((r, i): Symbol => ({
    id: `decision:${i}`, name: r[0], kind: 'decision', file: 'README.md', start: 1, end: 1, doc: r[1] ?? '' }));
  const files = fileIds.map((id): Symbol => ({ id, name: id.slice(5), kind: 'file', file: id.slice(5), start: 1, end: 1 }));
  const items: TimelineItem[] = parts.map((x, i) => ({ id: x.symbols[0].id, when: `Phase ${phases[i].n}`, title: x.symbols[0].name.replace(/^\d+\.\s*/, ''), text: x.symbols[0].doc ?? '', status: status(phases[i]), nodeIds: [x.symbols[0].id] }));
  return { root, symbols: [...parts.flatMap(x => x.symbols), ...files, ...decisions], links, timeline: { title: `${basename(root)}: phases`, items } };
}
