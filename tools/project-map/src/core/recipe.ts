import type { AutoFlows } from './autoFlows.ts';
import type { Code, Finding, Flow, Group, MapEdge, MapNode, MapSpec, TimelineItem } from './spec.ts';

/** A hand-written box; its code may name only the lines, and the composer reads the text from the file */
export type ExtraNode = Omit<MapNode, 'code'> & { code?: Omit<Code, 'text'> & { text?: string } };

/** Which symbols a layer takes: every given test must pass; patterns are regular expressions */
export interface Match {
  kind?: string[];
  file?: string;
  name?: string;
  notName?: string;
  notFile?: string;
  meta?: Record<string, string>;
}

export interface LayerRule {
  id: string;
  name: string;
  what: string;
  where?: string;
  match: Match;
  label?: string;
  subtitle?: string;
  code?: boolean;
  unusedWhenUnreached?: boolean;
  hideOnMap?: boolean;
  /** The noun for one item and for many, in the reader's words: ['tool', 'tools'] */
  unit?: [one: string, many: string];
}

/** A finding whose boxes are listed, or picked by a match */
export type RecipeFinding = Omit<Finding, 'nodeIds'> & { nodeIds?: string[]; match?: Match };

export const ADAPTERS = ['python', 'cbm', 'plan', 'none'] as const;
export type Adapter = (typeof ADAPTERS)[number];

/** What the agent writes after interviewing the user: the meaning; the scanner supplies the facts */
export interface Recipe {
  scan: { adapter: Adapter; root: string; args?: string[] };
  meta: Omit<MapSpec['meta'], 'generated' | 'source'> & { source?: MapSpec['meta']['source'] };
  summary: MapSpec['summary'];
  layers: LayerRule[];
  groups?: { unit?: [one: string, many: string]; pattern: string | string[]; alias?: Record<string, string>; names?: Record<string, string>; summaries?: Record<string, string>; order?: string[]; extra?: Group[] };
  links?: { kinds: string[]; through?: number };
  /** Keep only boxes reachable from this layer: maps one domain of a big repo */
  prune?: { from: string };
  catalog?: MapSpec['catalog'];
  flows?: Flow[];
  findings?: RecipeFinding[];
  timeline?: { title: string; items: TimelineItem[] };
  /** Boxes and links the code cannot show (people, vendors, decisions), written by hand */
  extra?: { nodes: ExtraNode[]; edges: MapEdge[]; links?: { from: string; toLayer: string }[] };
  /** One step-by-step flow per box of a layer, built from its real path */
  autoFlows?: AutoFlows;
  /** The page designed with the user: tabs and the views in each; without it, the automatic layout */
  page?: MapSpec['page'];
}
