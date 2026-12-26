// Short text, checked on every build: a page is read at a glance, so the words that sit on it are capped.
// The caps are the rule; the skill only points here.
import type { MapSpec } from './spec.ts';
import type { Issue } from './validate.ts';

export const CAPS = {
  title: 7, subject: 14, lead: 30, points: 3, pointTitle: 6, pointText: 22, viewTitle: 12, viewNote: 25,
  findingTitle: 14, findingWhat: 35, findingSo: 25, stepTitle: 6, stepText: 20,
} as const;

const wordsIn = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
const over = (what: string, text: string | undefined, cap: number): Issue[] => {
  const n = text ? wordsIn(text) : 0;
  return n > cap ? [{ level: 'error', message: `${what}: ${n} words, the cap is ${cap}` }] : [];
};

const summaryIssues = (spec: MapSpec): Issue[] => [
  ...over('meta title', spec.meta.title, CAPS.title),
  ...over('meta subject', spec.meta.subject, CAPS.subject),
  ...over('summary lead', spec.summary.lead, CAPS.lead),
  ...plain('summary lead', spec.summary.lead),
  ...marks('summary lead', spec.summary.lead, 1),
  ...(spec.summary.points.length > CAPS.points ? [{ level: 'error' as const, message: `summary: ${spec.summary.points.length} points, the cap is ${CAPS.points}` }] : []),
  ...spec.summary.points.flatMap(p => [...over(`point ${p.title} title`, p.title, CAPS.pointTitle), ...over(`point ${p.title} text`, p.text, CAPS.pointText), ...plain(`point ${p.title} title`, p.title), ...plain(`point ${p.title} text`, p.text), ...marks(`point ${p.title} text`, p.text, 0)]),
];

const itemIssues = (spec: MapSpec): Issue[] => [
  ...(spec.findings ?? []).flatMap(f => [...over(`finding ${f.id} title`, f.title, CAPS.findingTitle), ...plain(`finding ${f.id} title`, f.title), ...over(`finding ${f.id} what`, f.what, CAPS.findingWhat), ...over(`finding ${f.id} so`, f.so, CAPS.findingSo), ...plain(`finding ${f.id} so`, f.so)]),
  ...(spec.timeline?.items ?? []).flatMap(t => [...over(`step ${t.id} title`, t.title, CAPS.stepTitle), ...over(`step ${t.id} text`, t.text, CAPS.stepText), ...plain(`step ${t.id} title`, t.title), ...plain(`step ${t.id} text`, t.text)]),
];

const pageIssues = (spec: MapSpec): Issue[] => (spec.page ?? []).flatMap(tab => tab.views.flatMap(v => [
  ...over(`tab ${tab.name} ${v.type} title`, v.title, CAPS.viewTitle),
  ...over(`tab ${tab.name} ${v.type} note`, v.note, CAPS.viewNote),
  ...plain(`tab ${tab.name} ${v.type} title`, v.title),
  ...plain(`tab ${tab.name} ${v.type} note`, v.note),
]));

// Text a reader scans first holds plain words: a URL, a file path, or code goes in an item's details, opened on a click
const TECHNICAL: [string, RegExp][] = [
  ['URL', /https?:\/\/|\b[\w-]+\.svc\b/],
  ['file path', /\b[\w-]*\.(py|ts|tsx|js|jsx|rb|json|ya?ml|md|sh|lock)\b|\w\/[\w.-]+\//],
  ['code', /`|\b[a-z]+_[a-z]+_[a-z_]+\b|\b[A-Z]\w+#\w+|\s\/[\w{}:/-]+\/[\w{}:-]+/],
];

function plain(what: string, text?: string): Issue[] {
  const hit = TECHNICAL.find(([, re]) => text && re.test(text));
  return hit ? [{ level: 'error', message: `${what}: plain words only, move the ${hit[0]} into an item's details` }] : [];
}

// One highlight carries the point; more of them and none stands out
const marks = (what: string, text: string, cap: number): Issue[] => {
  const n = (text.match(/==[^=]+==|\+\+[^+]+\+\+/g) ?? []).length;
  return n > cap ? [{ level: 'error', message: `${what}: ${n} highlights, the cap is ${cap}` }] : [];
};

// A storyline shows every step's words at once, so they read like the summary: plain words only
const storyIssues = (spec: MapSpec): Issue[] => {
  const told = new Set((spec.page ?? []).flatMap(t => t.views.flatMap(v => (v.type === 'storyline' ? v.flows ?? [] : []))));
  return (spec.flows ?? []).filter(f => told.has(f.id)).flatMap(f => f.steps.flatMap((s, i) => plain(`story ${f.id} step ${i + 1}`, `${s.label} ${s.detail}`)));
};

/** Every text on the page that runs past its cap, or holds what belongs in an item's details */
export const checkBrevity = (spec: MapSpec): Issue[] => [...summaryIssues(spec), ...itemIssues(spec), ...pageIssues(spec), ...storyIssues(spec)];
