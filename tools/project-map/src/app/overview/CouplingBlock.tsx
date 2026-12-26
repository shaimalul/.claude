import { Table } from '@mantine/core';
import type { CSSProperties } from 'react';
import { coupling } from '../../core/insights.ts';
import { useMap } from '../useMap.ts';
import { Block } from './Block.tsx';
import { groupNoun } from '../../core/units.ts';

/** A dependency matrix of the areas: each cell counts the shared items both depend on; a darker cell is a stronger coupling */
export function CouplingBlock() {
  const { spec } = useMap();
  const groups = spec.groups ?? [];
  const pairs = coupling(spec);
  const shared = (a: string, b: string) => pairs.find(p => (p.a === a && p.b === b) || (p.a === b && p.b === a))?.shared ?? 0;
  const max = Math.max(1, ...pairs.map(p => p.shared));
  const top = [...pairs].sort((x, y) => y.shared - x.shared)[0];
  const name = (id: string) => groups.find(g => g.id === id)?.name ?? id;
  const title = top ? `${name(top.a)} and ${name(top.b)} share the most code: ${top.shared} items` : `Which ${groupNoun(spec)} share items`;
  return (
    <Block title={title} note={`Each cell counts the shared items both ${groupNoun(spec)} depend on. A darker cell is coupling a change can ripple through.`}>
      <Table.ScrollContainer minWidth={420}>
        <Table className="pm-dsm pm-frame" withColumnBorders verticalSpacing={6} horizontalSpacing={8}>
          <Table.Thead><Table.Tr><Table.Th />{groups.map((g, i) => <Table.Th key={g.id} scope="col" title={g.name} aria-label={g.name}>{i + 1}</Table.Th>)}</Table.Tr></Table.Thead>
          <Table.Tbody>
            {groups.map((row, r) => (
              <Table.Tr key={row.id}>
                <Table.Th scope="row"><span className="pm-dsm-n">{r + 1}</span>{row.name}</Table.Th>
                {groups.map(col => {
                  const n = row.id === col.id ? 0 : shared(row.id, col.id);
                  const style: CSSProperties = { '--pm-v': n / max };
                  return <Table.Td key={col.id} className={n ? 'pm-dsm-cell' : undefined} style={style}>{row.id === col.id ? '·' : n || ''}</Table.Td>;
                })}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Block>
  );
}
