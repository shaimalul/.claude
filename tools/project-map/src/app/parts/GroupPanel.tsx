import { CloseButton, Group, ScrollArea, Text } from '@mantine/core';
import { SHARED_NAMES, bandOf } from '../../core/layout.ts';
import { useMap } from '../useMap.ts';
import { ItemLinks } from './ItemLinks.tsx';

/** One group's items, layer by layer; each opens in the view that draws it (the map, the paths, or this overview) */
export function GroupPanel({ group, onClose }: { group: string; onClose: () => void }) {
  const { spec, show } = useMap();
  const info = spec.groups?.find(g => g.id === group);
  const named = (spec.groups ?? []).map(g => g.id);
  const first = spec.layers.find(l => spec.nodes.some(n => n.layer === l.id))?.id;
  const ids = new Set(spec.nodes.filter(n => bandOf(n, first, named) === group).map(n => n.id));
  const handlePick = (id: string) => show({ type: 'node', id });
  return (
    <ScrollArea className="pm-panel" type="auto" scrollbars="y">
      <div className="pm-panel-head">
        <Group justify="space-between" wrap="nowrap" align="flex-start" gap="xs">
          <h2 className="pm-name pm-name-text">{info?.name ?? SHARED_NAMES[group] ?? group}</h2>
          <CloseButton size="sm" onClick={onClose} aria-label="Close the group" />
        </Group>
        {info?.summary ? <Text size="sm" c="dimmed" mt={4}>{info.summary}</Text> : null}
      </div>
      <div className="pm-panel-body"><ItemLinks ids={ids} onPick={handlePick} /></div>
    </ScrollArea>
  );
}
