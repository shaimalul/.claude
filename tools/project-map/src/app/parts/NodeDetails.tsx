import { List, Table, Text } from '@mantine/core';
import type { MapNode } from '../../core/spec.ts';
import { InlineText } from './InlineText.tsx';

/** An item's written details: its facts first, then its sections (text, lists, tables); shared by the panel and the catalog */
export function NodeDetails({ node }: { node: MapNode }) {
  return (
    <>
      {node.facts?.length ? <dl className="pm-facts">{node.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : null}
      {node.sections?.map(s => (
        <section key={s.title}>
          <h3 className="pm-section-title">{s.title}</h3>
          {s.text ? <Text size="sm"><InlineText text={s.text} /></Text> : null}
          {s.items ? <List size="sm" spacing={4}>{s.items.map(i => <List.Item key={i}>{i}</List.Item>)}</List> : null}
          {s.table ? (
            <Table.ScrollContainer minWidth={320}>
              <Table fz="sm" verticalSpacing={6}>
                <Table.Thead><Table.Tr>{s.table.columns.map(c => <Table.Th key={c}>{c}</Table.Th>)}</Table.Tr></Table.Thead>
                <Table.Tbody>{s.table.rows.map(r => <Table.Tr key={r.join('|')}>{r.map((c, i) => <Table.Td key={s.table?.columns[i]} className="pm-break">{c}</Table.Td>)}</Table.Tr>)}</Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          ) : null}
        </section>
      ))}
    </>
  );
}
