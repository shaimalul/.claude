import { Box, NavLink, ScrollArea, Stack, Text, TextInput } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { countOf } from '../../core/units.ts';
import { ItemDetails } from '../parts/ItemDetails.tsx';
import { useMap } from '../useMap.ts';

/** A list beside a detail view: every item of the catalog layer, grouped, searchable, one open at a time */
export function CatalogView() {
  const { spec } = useMap();
  const items = useMemo(() => spec.nodes.filter(n => n.layer === spec.catalog?.layer), [spec]);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(items[0]?.id);
  const node = items.find(n => n.id === picked) ?? items[0];
  const { show } = useMap();
  // A step of the chain that is in this list opens here; any other opens where items open
  const handleChain = (id: string) => (items.some(i => i.id === id) ? setPicked(id) : show({ type: 'node', id }));
  const q = query.trim().toLowerCase();
  const shown = items.filter(n => !q || `${n.label} ${n.subtitle ?? ''}`.toLowerCase().includes(q));
  const groups = [...(spec.groups ?? []).map(g => ({ id: g.id, name: g.name })), { id: undefined, name: 'Other' }];
  const layer = spec.layers.find(l => l.id === spec.catalog?.layer);
  return (
    <div className="pm-catalog">
      <ScrollArea type="auto" scrollbars="y" className="pm-catalog-list">
        <Stack gap={4} p="md">
          <Text size="sm" c="dimmed">{spec.catalog?.intro}</Text>
          <TextInput size="xs" leftSection={<IconSearch size={14} />} placeholder={`Filter ${countOf(layer, items.length)}`} aria-label="Filter" value={query} onChange={e => setQuery(e.currentTarget.value)} mt="xs" />
          {groups.map(g => {
            const own = shown.filter(n => n.group === g.id);
            if (!own.length) return null;
            return (
              <section key={g.name}>
                <Text size="xs" c="dimmed" mt="sm">{g.name}</Text>
                {own.map(n => <NavLink key={n.id} className="pm-row-link" active={n.id === node?.id} label={<span className="pm-mono">{n.label}</span>} description={n.subtitle} onClick={() => setPicked(n.id)} py={6} />)}
              </section>
            );
          })}
        </Stack>
      </ScrollArea>
      <ScrollArea type="auto" scrollbars="y">{node ? <Box key={node.id} p="xl" className="pm-measure"><ItemDetails node={node} onPick={handleChain} /></Box> : null}</ScrollArea>
    </div>
  );
}
