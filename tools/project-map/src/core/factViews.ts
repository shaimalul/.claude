// Views over a layer's facts: how the items spread over one fact's values, and which items hold which entries of a list fact.
import type { MapNode } from './spec.ts';

export type Bucket = 'major';
const factOf = (node: MapNode, fact: string) => node.facts?.find(([k]) => k === fact)?.[1]?.trim() ?? '';
const keyOf = (value: string, bucket?: Bucket) => (bucket === 'major' ? value.split('.')[0] ?? value : value);

/** Items grouped by one fact's value (or its major version), biggest group first */
export function spreadOf(nodes: MapNode[], fact: string, bucket?: Bucket): { value: string; ids: string[] }[] {
  const groups = new Map<string, string[]>();
  nodes.forEach(n => {
    const value = factOf(n, fact);
    if (!value) return;
    const key = keyOf(value, bucket);
    groups.set(key, [...(groups.get(key) ?? []), n.id]);
  });
  return [...groups].map(([value, ids]) => ({ value, ids })).sort((a, b) => b.ids.length - a.ids.length);
}

const NONE = /^(none|nothing|-|—)$/i;
const listOf = (value: string) => value.split(',').map(v => v.trim()).filter(v => v && !NONE.test(v));

/** A list fact as a grid: its entries as columns, most common first, and per item the entries it holds */
export function crosstabOf(nodes: MapNode[], fact: string): { columns: string[]; rows: { id: string; has: string[] }[] } {
  const lists = nodes.map(n => ({ id: n.id, list: listOf(factOf(n, fact)) }));
  const counts = new Map<string, number>();
  lists.forEach(l => l.list.forEach(v => counts.set(v, (counts.get(v) ?? 0) + 1)));
  const columns = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([v]) => v);
  return { columns, rows: lists.map(l => ({ id: l.id, has: columns.filter(c => l.list.includes(c)) })) };
}

/** Rows of a crosstab that hold the same entries, merged into one row with every item it stands for, biggest first */
export function patternsOf(table: ReturnType<typeof crosstabOf>): { has: string[]; ids: string[] }[] {
  const groups = new Map<string, { has: string[]; ids: string[] }>();
  table.rows.forEach(r => {
    const key = r.has.join('|');
    const group = groups.get(key) ?? { has: r.has, ids: [] };
    groups.set(key, { ...group, ids: [...group.ids, r.id] });
  });
  return [...groups.values()].sort((a, b) => b.ids.length - a.ids.length);
}
