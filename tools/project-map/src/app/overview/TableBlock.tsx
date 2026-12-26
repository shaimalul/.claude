import { UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import type { PageView } from '../../core/pageTypes.ts';
import type { MapNode } from '../../core/spec.ts';
import { countOf } from '../../core/units.ts';
import { useMap } from '../useMap.ts';
import { Block } from './Block.tsx';

const DEFAULT_COLUMNS = 5;
const factOf = (node: MapNode, column: string) => node.facts?.find(([k]) => k === column)?.[1];
const isFlagged = (value?: string) => Number.parseFloat(value ?? '') > 0;
// A value that says nothing has to change: it stays quiet even in a change column
const isQuiet = (value?: string) => !value || /^(none|nothing|no |n\/a|-|—|0$)/i.test(value.trim());
const compare = (a = '', b = '') => (Number.isNaN(Number.parseFloat(a)) || Number.isNaN(Number.parseFloat(b)) ? a.localeCompare(b) : Number.parseFloat(b) - Number.parseFloat(a));

function cellClass(column: string, value: string | undefined, risk: Set<string>, change: Set<string>): string {
  if (risk.has(column) && isFlagged(value)) return 'pm-tcell pm-tcell-risk';
  return change.has(column) && !isQuiet(value) ? 'pm-tcell pm-tcell-change' : 'pm-tcell';
}

function Row({ node, columns, risk, change }: { node: MapNode; columns: string[]; risk: Set<string>; change: Set<string> }) {
  const { focus, toggle } = useMap();
  const isPicked = focus?.type === 'node' && focus.id === node.id;
  return (
    <tr className={isPicked ? 'pm-trow pm-trow-picked' : 'pm-trow'} onClick={() => toggle(node.id)}>
      <th scope="row"><UnstyledButton className="pm-tname pm-link" aria-pressed={isPicked}>{node.label}</UnstyledButton></th>
      {columns.map(c => {
        const value = factOf(node, c);
        return <td key={c} className={cellClass(c, value, risk, change)}>{value ?? '—'}</td>;
      })}
      <td className="pm-tchev"><IconChevronRight size={14} aria-hidden="true" /></td>
    </tr>
  );
}

/** A layer's items as rows and their facts as columns; a column named as risk turns red above zero; a header sorts, a row opens its item */
export function TableBlock({ view }: { view: PageView }) {
  const { spec } = useMap();
  const layer = spec.layers.find(l => l.id === (view.layer ?? spec.catalog?.layer));
  const nodes = useMemo(() => spec.nodes.filter(n => n.layer === layer?.id), [spec, layer]);
  const columns = view.columns ?? (nodes[0]?.facts ?? []).map(([k]) => k).slice(0, DEFAULT_COLUMNS);
  const risk = new Set(view.risk ?? []);
  const change = new Set(view.change ?? []);
  const [sortBy, setSortBy] = useState<string | null>(null);
  const rows = sortBy ? [...nodes].sort((a, b) => compare(factOf(a, sortBy), factOf(b, sortBy))) : nodes;
  const rowNoun = layer?.unit?.[0] ?? layer?.name ?? '';
  const rowName = rowNoun.charAt(0).toUpperCase() + rowNoun.slice(1);
  const flagged = nodes.filter(n => [...risk].some(c => isFlagged(factOf(n, c)))).length;
  const title = risk.size ? `${flagged} of ${countOf(layer, nodes.length)} need a fix` : countOf(layer, nodes.length);
  return (
    <Block title={title} note="Click a header to sort by it, a row to read the item.">
      <div className="pm-frame pm-arch-scroll">
        <table className="pm-table">
          <thead><tr><th scope="col">{rowName}</th>{columns.map(c => <th key={c} scope="col" aria-sort={sortBy === c ? 'descending' : 'none'}><UnstyledButton className="pm-thead" onClick={() => setSortBy(sortBy === c ? null : c)}>{c}</UnstyledButton></th>)}<td /></tr></thead>
          <tbody>{rows.map(n => <Row key={n.id} node={n} columns={columns} risk={risk} change={change} />)}</tbody>
        </table>
      </div>
    </Block>
  );
}
