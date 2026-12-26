import { Table } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { comparisonLayers } from '../../core/overviewBlocks.ts';
import type { PageView } from '../../core/pageTypes.ts';
import { useMap } from '../useMap.ts';
import { Block } from './Block.tsx';

/** What one layer asks of another (the recipe's rows and across, else the first two columns): needs down the side, options across the top, the option that meets the most tinted */
export function ComparisonBlock({ view }: { view: PageView }) {
  const { spec } = useMap();
  const layers = view.rows && view.across ? [view.rows, view.across] : comparisonLayers(spec);
  if (!layers) return null;
  const [rows, columns] = layers.map(id => spec.nodes.filter(n => n.layer === id));
  const [rowLayer, columnLayer] = layers.map(id => spec.layers.find(l => l.id === id));
  const meets = (row: string, column: string) => spec.edges.some(e => e.from === row && e.to === column);
  const score = (column: string) => rows.filter(r => meets(r.id, column)).length;
  const best = [...columns].sort((a, b) => score(b.id) - score(a.id))[0];
  return (
    <Block title={`${best.label} meets ${score(best.id)} of ${rows.length} ${rowLayer?.unit?.[1] ?? 'rows'}`} note={`Each ${columnLayer?.unit?.[0] ?? 'column'} against each ${rowLayer?.unit?.[0] ?? 'row'}; a tick means the source says it meets it.`}>
      <Table.ScrollContainer minWidth={560}>
        <Table className="pm-matrix pm-frame" withColumnBorders verticalSpacing="sm">
          <Table.Thead>
            <Table.Tr><Table.Th>{rowLayer?.name}</Table.Th>{columns.map(c => <Table.Th key={c.id} scope="col" className={c.id === best.id ? 'pm-pick' : undefined}>{c.label}</Table.Th>)}</Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.map(r => (
              <Table.Tr key={r.id}>
                <Table.Th scope="row">{r.label}</Table.Th>
                {columns.map(c => <Table.Td key={c.id} className={c.id === best.id ? 'pm-pick' : undefined} ta="center">{meets(r.id, c.id) ? <IconCheck size={16} aria-label="Meets it" /> : <span className="pm-visually-hidden">Does not</span>}</Table.Td>)}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Block>
  );
}
