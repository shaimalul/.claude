// Facts: what a scanner read from a project, in one shape for every language and source.

export interface Symbol {
  id: string;
  name: string;
  kind: string;
  file: string;
  start: number;
  end: number;
  doc?: string;
  meta?: Record<string, string>;
}

export interface Link {
  from: string;
  to: string;
  kind: string;
}

import type { TimelineItem } from './spec.ts';

export interface Facts {
  root: string;
  repo?: string;
  sha?: string;
  symbols: Symbol[];
  links: Link[];
  /** A plan's phases in order, when the source is a plan */
  timeline?: { title: string; items: TimelineItem[] };
}
