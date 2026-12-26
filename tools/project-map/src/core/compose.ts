import { autoFlows } from './autoFlows.ts';
import { groupsOf } from './groups.ts';
import { languageOf } from './language.ts';
import type { Facts, Symbol } from './facts.ts';
import type { ExtraNode, LayerRule, Match, Recipe } from './recipe.ts';
import type { Code, Group, MapEdge, MapNode, MapSpec } from './spec.ts';

const DEFAULT_HOPS = 3;

export function matches(symbol: Symbol, match: Match): boolean {
  const test = (pattern: string | undefined, value: string) => pattern === undefined || new RegExp(pattern).test(value);
  return (!match.kind || match.kind.includes(symbol.kind))
    && test(match.file, symbol.file) && test(match.name, symbol.name)
    && (match.notName === undefined || !new RegExp(match.notName).test(symbol.name))
    && (match.notFile === undefined || !new RegExp(match.notFile).test(symbol.file))
    && Object.entries(match.meta ?? {}).every(([k, v]) => new RegExp(v).test(symbol.meta?.[k] ?? ''));
}

const firstSentence = (text = '') => text.trim().split(/(?<=\.)\s/)[0] ?? '';
const FIELDS: Record<string, (symbol: Symbol) => string> = { doc: s => firstSentence(s.doc), file: s => s.file, name: s => s.name, head: s => s.name.split('.')[0], tail: s => s.name.split('.').pop() ?? s.name,
  base: s => s.file.split('/').pop() ?? s.file, dir: s => s.file.split('/').slice(0, -1).join('/') };
function field(symbol: Symbol, key: string): string {
  if (key.startsWith('meta:')) return symbol.meta?.[key.slice(5)] ?? '';
  return (FIELDS[key] ?? FIELDS.name)(symbol);
}

function codeOf(symbol: Symbol, read: (file: string) => string | null): Code | undefined {
  const lines = read(symbol.file)?.split('\n');
  if (!lines) return undefined;
  return { file: symbol.file, start: symbol.start, end: symbol.end, lang: languageOf(symbol.file), text: lines.slice(symbol.start - 1, symbol.end).join('\n') };
}

function nodeOf(symbol: Symbol, rule: LayerRule, facts: Facts, read: (file: string) => string | null): MapNode {
  const link = facts.repo && facts.sha ? `https://github.com/${facts.repo}/blob/${facts.sha}/${symbol.file}#L${symbol.start}-L${symbol.end}` : undefined;
  const code = rule.code ? codeOf(symbol, read) : undefined;
  return {
    id: symbol.id, layer: rule.id, label: field(symbol, rule.label ?? 'name'), subtitle: field(symbol, rule.subtitle ?? (symbol.doc ? 'doc' : 'file')) || undefined,
    facts: [['File', `${symbol.file}:${symbol.start}`], ...Object.entries(symbol.meta ?? {}).map(([k, v]): [string, string] => [k.charAt(0).toUpperCase() + k.slice(1), v])],
    ...(code ? { code } : {}), ...(link ? { link } : {}),
  };
}

/** Links between kept symbols, walking through symbols no layer keeps (private helpers) up to `hops` steps */
function edgesOf(kept: Set<string>, facts: Facts, kinds: string[], hops: number): MapEdge[] {
  const next = new Map<string, string[]>();
  facts.links.filter(l => kinds.includes(l.kind)).forEach(l => next.set(l.from, [...(next.get(l.from) ?? []), l.to]));
  const edges: MapEdge[] = [];
  kept.forEach(from => {
    let frontier = next.get(from) ?? [];
    const seen = new Set([from]);
    for (let hop = 0; hop < hops && frontier.length; hop += 1) {
      frontier.filter(id => kept.has(id) && !seen.has(id)).forEach(to => edges.push({ from, to }));
      frontier.forEach(id => seen.add(id));
      frontier = frontier.filter(id => !kept.has(id)).flatMap(id => next.get(id) ?? []).filter(id => !seen.has(id));
    }
  });
  return edges.filter((e, i) => edges.findIndex(x => x.from === e.from && x.to === e.to) === i);
}

/** A symbol's own group: the first pattern whose capture matches its file, through the alias table */
/** Only boxes reachable from the starting layer, with the links between them; everything when there is no start */
function pruned(nodes: MapNode[], edges: MapEdge[], from?: string): { kept: MapNode[]; edges: MapEdge[] } {
  if (!from) return { kept: nodes, edges };
  const seen = new Set(nodes.filter(n => n.layer === from).map(n => n.id));
  let frontier = [...seen];
  while (frontier.length) frontier = edges.filter(e => frontier.includes(e.from) && !seen.has(e.to) && Boolean(seen.add(e.to))).map(e => e.to);
  return { kept: nodes.filter(n => seen.has(n.id)), edges: edges.filter(e => seen.has(e.from) && seen.has(e.to)) };
}

/** The recipe's hand-written boxes and links, fan-out links, findings (listed or matched), and flows */
/** A hand-written box with its code text read from the lines it names */
function filled({ code, ...node }: ExtraNode, read: (file: string) => string | null): MapNode {
  if (!code) return node;
  const text = code.text ?? read(code.file)?.split('\n').slice(code.start - 1, code.end).join('\n') ?? '';
  return { ...node, code: { ...code, text } };
}

function extrasOf(recipe: Recipe, facts: Facts, nodes: MapNode[], edges: MapEdge[], read: (file: string) => string | null) {
  const allNodes = [...nodes, ...(recipe.extra?.nodes ?? []).map(n => filled(n, read))];
  const fanOut = (recipe.extra?.links ?? []).flatMap(l => allNodes.filter(n => n.layer === l.toLayer).map(n => ({ from: l.from, to: n.id })));
  const allEdges = [...fanOut, ...edges, ...(recipe.extra?.edges ?? [])];
  const picked = (match?: Match) => (match ? facts.symbols.filter(s => matches(s, match) && nodes.some(n => n.id === s.id)).map(s => s.id) : []);
  const findings = recipe.findings?.map(({ match, nodeIds, ...f }) => ({ ...f, nodeIds: [...(nodeIds ?? []), ...picked(match)] }));
  const flows = [...(recipe.flows ?? []), ...(recipe.autoFlows ? autoFlows({ nodes: allNodes, edges: allEdges }, recipe.autoFlows) : [])];
  return { allNodes, allEdges, findings, flows };
}

/** The map: facts placed into the recipe's layers, linked, grouped, with the recipe's meaning around them */
export function compose(recipe: Recipe, facts: Facts, read: (file: string) => string | null): MapSpec {
  const symbols = new Map(facts.symbols.map(s => [s.id, s]));
  const inSourceOrder = [...facts.symbols].sort((a, b) => a.file.localeCompare(b.file) || a.start - b.start);
  const placed = inSourceOrder.flatMap(s => {
    const rule = recipe.layers.find(r => matches(s, r.match));
    return rule ? [nodeOf(s, rule, facts, read)] : [];
  });
  const linked = edgesOf(new Set(placed.map(n => n.id)), facts, recipe.links?.kinds ?? ['calls'], recipe.links?.through ?? DEFAULT_HOPS);
  const { kept: placedKept, edges } = pruned(placed, linked, recipe.prune?.from);
  const reached = new Set(edges.map(e => e.to));
  const unusedLayers = new Set(recipe.layers.filter(r => r.unusedWhenUnreached).map(r => r.id));
  const marked = placedKept.map(n => (unusedLayers.has(n.layer) && !reached.has(n.id) ? { ...n, unused: true } : n));
  const { groups, nodes } = groupsOf(recipe, marked, symbols, edges);
  const { allNodes, allEdges, findings, flows } = extrasOf(recipe, facts, nodes, edges, read);
  const source = recipe.meta.source ?? (facts.repo ? { repo: facts.repo, sha: facts.sha, url: `https://github.com/${facts.repo}` } : { path: facts.root });
  return {
    version: 1,
    meta: { ...recipe.meta, source, generated: new Date().toISOString().slice(0, 10) },
    summary: recipe.summary,
    layers: recipe.layers.map(({ id, name, what, where, hideOnMap, unit }) => ({ id, name, what, ...(where ? { where } : {}), ...(hideOnMap ? { hideOnMap } : {}), ...(unit ? { unit } : {}) })),
    ...(groups ? { groups } : {}),
    ...(recipe.groups?.unit ? { groupUnit: recipe.groups.unit } : {}),
    nodes: allNodes, edges: allEdges,
    ...(recipe.catalog ? { catalog: recipe.catalog } : {}),
    ...(flows.length ? { flows } : {}),
    ...(findings ? { findings } : {}),
    ...(recipe.timeline ?? facts.timeline ? { timeline: recipe.timeline ?? facts.timeline } : {}),
    ...(recipe.page ? { page: recipe.page } : {}),
  };
}
