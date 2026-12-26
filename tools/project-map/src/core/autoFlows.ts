import type { Flow, FlowStep, MapEdge, MapNode } from './spec.ts';

export interface AutoFlows {
  layer: string;
  lanes: { id: string; name: string }[];
  before: FlowStep[];
  after: FlowStep[];
  question?: string;
}

const fill = (text: string, node: MapNode) => text.replaceAll('{label}', node.label).replaceAll('{subtitle}', node.subtitle ?? '');

function downstream(id: string, edges: MapEdge[]): Set<string> {
  const seen = new Set([id]);
  let frontier = [id];
  while (frontier.length) frontier = edges.filter(e => frontier.includes(e.from) && !seen.has(e.to) && Boolean(seen.add(e.to))).map(e => e.to);
  return seen;
}

/** One flow per box of a layer: the fixed opening steps, its real path lane by lane, then the fixed closing steps */
export function autoFlows(spec: { nodes: MapNode[]; edges: MapEdge[] }, rule: AutoFlows): Flow[] {
  const laneIds = rule.lanes.map(l => l.id);
  return spec.nodes.filter(n => n.layer === rule.layer).map(node => {
    const path = downstream(node.id, spec.edges);
    const hops = laneIds.slice(laneIds.indexOf(rule.layer) + 1).flatMap((lane, i, rest) => {
      const here = spec.nodes.filter(n => n.layer === lane && path.has(n.id));
      const from = i === 0 ? rule.layer : rest[i - 1];
      return here.length ? [{ from, to: lane, kind: 'call' as const, label: here.map(n => n.label).join(', '), detail: here.map(n => n.subtitle).filter(Boolean).join(' ') || `${here.length} in this layer` }] : [];
    });
    const fixed = (steps: FlowStep[]) => steps.map(s => ({ ...s, label: fill(s.label, node), detail: fill(s.detail, node) }));
    return { id: `flow:${node.id}`, title: node.label, question: fill(rule.question ?? '{subtitle}', node), lanes: rule.lanes, steps: [...fixed(rule.before), ...hops, ...fixed(rule.after)], nodeIds: [...path] };
  });
}
