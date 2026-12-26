import type { Symbol } from './facts.ts';
import type { Recipe } from './recipe.ts';
import type { Group, MapEdge, MapNode } from './spec.ts';

function ownGroup(rule: NonNullable<Recipe['groups']>, file: string): string | undefined {
  const patterns = Array.isArray(rule.pattern) ? rule.pattern : [rule.pattern];
  const found = patterns.map(p => new RegExp(p).exec(file)?.[1]).find(Boolean);
  return found ? rule.alias?.[found] ?? found : undefined;
}

const MANY = '';

/** The group links bring to a box: one group when they agree, MANY when two disagree or one is already shared */
function merged(values: (string | undefined)[]): string | undefined {
  const known = values.filter((v): v is string => v !== undefined);
  if (!known.length) return undefined;
  return known.includes(MANY) || new Set(known).size > 1 ? MANY : known[0];
}

/** Groups passed along links until nothing changes, downstream first, then up to boxes only their callees place; a box two groups reach stays shared */
function spread(own: Map<string, string | undefined>, edges: MapEdge[]): void {
  const fixed = new Set([...own].filter(([, g]) => g).map(([id]) => id));
  const pass = (from: 'from' | 'to', to: 'from' | 'to') => {
    const sources = new Map<string, string[]>();
    edges.forEach(e => sources.set(e[to], [...(sources.get(e[to]) ?? []), e[from]]));
    let changed = true;
    while (changed) {
      changed = false;
      sources.forEach((ids, id) => {
        const next = fixed.has(id) ? undefined : merged(ids.map(source => own.get(source)));
        if (next !== undefined && next !== own.get(id)) { own.set(id, next); changed = true; }
      });
    }
    own.forEach((g, id) => { if (g !== undefined) fixed.add(id); });
  };
  pass('from', 'to');
  pass('to', 'from');
  own.forEach((g, id) => { if (g === MANY) own.set(id, undefined); });
}

/** Each box's group: its own file's, or the one its links bring; the groups in the recipe's order */
export function groupsOf(recipe: Recipe, nodes: MapNode[], symbols: Map<string, Symbol>, edges: MapEdge[]): { groups?: Group[]; nodes: MapNode[] } {
  const rule = recipe.groups;
  if (!rule) return { nodes };
  const own = new Map(nodes.map(n => [n.id, ownGroup(rule, symbols.get(n.id)?.file ?? '')]));
  spread(own, edges);
  const ids = [...new Set([...(rule.order ?? []), ...[...own.values()].filter((g): g is string => Boolean(g))])];
  const groups = [...ids.map(id => ({ id, name: rule.names?.[id] ?? id, ...(rule.summaries?.[id] ? { summary: rule.summaries[id] } : {}) })), ...(rule.extra ?? [])];
  return { groups, nodes: nodes.map(n => (own.get(n.id) ? { ...n, group: own.get(n.id) } : n)) };
}
