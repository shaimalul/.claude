// The map spec: the one contract between the composer, the validator, the view picker, and the viewer.
import type { PageTab } from './pageTypes.ts';

export type Row = [label: string, value: string];

export const MAP_KINDS = ['repo', 'plan', 'decision', 'system'] as const;
export type MapKind = (typeof MAP_KINDS)[number];

export interface Code {
  file: string;
  start: number;
  end: number;
  lang: string;
  text: string;
}

export interface Section {
  title: string;
  text?: string;
  items?: string[];
  table?: { columns: string[]; rows: string[][] };
}

export interface MapNode {
  id: string;
  layer: string;
  label: string;
  subtitle?: string;
  group?: string;
  facts?: Row[];
  sections?: Section[];
  code?: Code;
  link?: string;
  /** Drawn with a dashed border: a hand-written box the recipe marks (an outcome to avoid, a planned piece) */
  dashed?: boolean;
  /** Code no path reaches; hidden on the map until the reader asks, and drawn dashed */
  unused?: boolean;
}

export interface MapEdge {
  from: string;
  to: string;
  label?: string;
}

export interface Layer {
  id: string;
  name: string;
  what: string;
  where?: string;
  /** The noun for one item and for many: ['tool', 'tools'], so counts read '6 tools' */
  unit?: [one: string, many: string];
  /** Shown in the overview only: a layer every path shares (an entry point) would add one line per box to the map */
  hideOnMap?: boolean;
}

export interface Group {
  id: string;
  name: string;
  summary?: string;
}

export const STEP_KINDS = ['in', 'auth', 'call', 'out', 'back', 'error', 'note'] as const;
export type StepKind = (typeof STEP_KINDS)[number];

export interface FlowStep {
  from: string;
  to: string;
  kind: StepKind;
  label: string;
  detail: string;
}

export interface Flow {
  id: string;
  title: string;
  question: string;
  lanes: { id: string; name: string }[];
  steps: FlowStep[];
  nodeIds?: string[];
}

export const TONES = ['note', 'warn'] as const;
export type Tone = (typeof TONES)[number];

export const SEVERITIES = ['info', 'warn', 'risk'] as const;
export type Severity = (typeof SEVERITIES)[number];

export interface Finding {
  id: string;
  title: string;
  what: string;
  so: string;
  severity: Severity;
  where?: string;
  link?: string;
  nodeIds: string[];
}

export const STATUSES = ['done', 'now', 'next', 'later'] as const;
export type Status = (typeof STATUSES)[number];

export interface TimelineItem {
  id: string;
  when: string;
  title: string;
  text: string;
  status: Status;
  nodeIds?: string[];
}

export interface MapSpec {
  version: 1;
  meta: {
    title: string;
    subject: string;
    kind: MapKind;
    goal?: string;
    audience?: string;
    source?: { repo?: string; sha?: string; url?: string; path?: string };
    generated: string;
  };
  summary: { lead: string; points: { title: string; text: string; tone?: Tone }[] };
  layers: Layer[];
  groups?: Group[];
  /** The noun for one group and for many: ['phase', 'phases'] */
  groupUnit?: [one: string, many: string];
  nodes: MapNode[];
  edges: MapEdge[];
  catalog?: { title: string; intro?: string; layer: string };
  flows?: Flow[];
  findings?: Finding[];
  timeline?: { title: string; items: TimelineItem[] };
  /** The page the agent designed for this content; without one, the page is laid out the automatic way (page.ts) */
  page?: PageTab[];
}
