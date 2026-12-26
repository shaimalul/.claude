import { checkBrevity } from './brevity.ts';
import { LANGUAGES } from './language.ts';
import { validatePage } from './page.ts';
import { MAP_KINDS, SEVERITIES, STATUSES, STEP_KINDS, TONES, type MapSpec } from './spec.ts';

export interface Issue {
  level: 'error' | 'warn';
  message: string;
}

type Check = (spec: MapSpec, ids: Set<string>) => Issue[];
const error = (message: string): Issue => ({ level: 'error', message });
const missing = (what: string, ids: string[], known: Set<string>) => ids.filter(id => !known.has(id)).map(id => error(`${what}: no box "${id}"`));

const checkBoxes: Check = spec => {
  const layers = new Set(spec.layers.map(l => l.id));
  const groups = new Set((spec.groups ?? []).map(g => g.id));
  const seen = new Set<string>();
  return spec.nodes.flatMap(n => {
    const issues = [];
    if (seen.has(n.id)) issues.push(error(`box ${n.id}: id used twice`));
    seen.add(n.id);
    if (!layers.has(n.layer)) issues.push(error(`box ${n.id}: no layer "${n.layer}"`));
    if (n.group && spec.groups && !groups.has(n.group)) issues.push(error(`box ${n.id}: no group "${n.group}"`));
    return issues;
  });
};

const checkLinks: Check = (spec, ids) => spec.edges.flatMap(e => [e.from, e.to].filter(id => !ids.has(id)).map(id => error(`link ${e.from} → ${e.to}: no box "${id}"`)));

const checkRefs: Check = (spec, ids) => [
  ...(spec.findings ?? []).flatMap(f => missing(`finding ${f.id}`, f.nodeIds, ids)),
  ...(spec.timeline?.items ?? []).flatMap(t => missing(`timeline ${t.id}`, t.nodeIds ?? [], ids)),
  ...(spec.flows ?? []).flatMap(f => missing(`flow ${f.id}`, f.nodeIds ?? [], ids)),
  ...(spec.catalog && !spec.layers.some(l => l.id === spec.catalog?.layer) ? [error(`catalog: no layer "${spec.catalog.layer}"`)] : []),
];

const checkLanes: Check = spec => (spec.flows ?? []).flatMap(f => {
  const lanes = new Set(f.lanes.map(l => l.id));
  return f.steps.flatMap(s => [s.from, s.to].filter(l => !lanes.has(l)).map(l => error(`flow ${f.id}: no lane "${l}"`)));
});

function checkCode(spec: MapSpec, read: (file: string) => string | null): Issue[] {
  return spec.nodes.flatMap(n => {
    if (!n.code) return [];
    const { file, start, end, text } = n.code;
    const lines = read(file)?.split('\n');
    if (!lines) return [error(`box ${n.id}: cannot read ${file}`)];
    return lines.slice(start - 1, end).join('\n') === text ? [] : [error(`box ${n.id}: code differs from ${file} lines ${start}-${end}`)];
  });
}

const outside = (what: string, key: string, value: string | undefined, allowed: readonly string[]): Issue[] =>
  (value === undefined || allowed.includes(value) ? [] : [error(`${what}: ${key} "${value}" is not one of ${allowed.join(', ')}`)]);

/** Values from a fixed set: recipes are hand-written JSON, so the types alone do not hold them */
const checkSets: Check = spec => [
  ...outside('meta', 'kind', spec.meta.kind, MAP_KINDS),
  ...spec.nodes.flatMap(n => (n.code ? outside(`box ${n.id}`, 'language', n.code.lang, LANGUAGES) : [])),
  ...spec.summary.points.flatMap(p => outside(`summary point ${p.title}`, 'tone', p.tone, TONES)),
  ...(spec.findings ?? []).flatMap(f => outside(`finding ${f.id}`, 'severity', f.severity, SEVERITIES)),
  ...(spec.timeline?.items ?? []).flatMap(t => outside(`timeline ${t.id}`, 'status', t.status, STATUSES)),
  ...(spec.flows ?? []).flatMap(f => f.steps.flatMap(s => outside(`flow ${f.id}`, 'step kind', s.kind, STEP_KINDS))),
];

const emptyLayers = (spec: MapSpec): Issue[] => [
  ...spec.layers.filter(l => !spec.nodes.some(n => n.layer === l.id)).map((l): Issue => ({ level: 'warn', message: `layer ${l.id} has no boxes` })),
  ...spec.layers.filter(l => !l.unit).map((l): Issue => ({ level: 'warn', message: `layer ${l.id} has no unit: counts will read "items"` })),
];

/** Every problem that would make the map lie, break, or read heavy; `read` (path relative to the source root) turns on the code check */
export function validateSpec(spec: MapSpec, read?: (file: string) => string | null): Issue[] {
  const ids = new Set(spec.nodes.map(n => n.id));
  const checks: Check[] = [checkBoxes, checkLinks, checkRefs, checkLanes, checkSets];
  return [...checks.flatMap(check => check(spec, ids)), ...validatePage(spec), ...checkBrevity(spec), ...(read ? checkCode(spec, read) : []), ...emptyLayers(spec)];
}
