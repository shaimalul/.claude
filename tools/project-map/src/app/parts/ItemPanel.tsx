import { CloseButton, Group, ScrollArea } from '@mantine/core';
import type { MapNode } from '../../core/spec.ts';
import { useMap } from '../useMap.ts';
import { ItemDetails } from './ItemDetails.tsx';

/** The side panel for one item outside the map: where it sits, then the item in full */
export function ItemPanel({ node, onClose }: { node: MapNode; onClose: () => void }) {
  const { spec } = useMap();
  const where = [spec.groups?.find(g => g.id === node.group)?.name, spec.layers.find(l => l.id === node.layer)?.name].filter(Boolean).join(' › ');
  return (
    <ScrollArea className="pm-panel" type="auto" scrollbars="y">
      <div className="pm-panel-head">
        <Group justify="space-between" wrap="nowrap" gap="xs">
          <span className="pm-crumbs pm-ellipsis">{where}</span>
          <CloseButton size="sm" onClick={onClose} aria-label="Close the details" />
        </Group>
      </div>
      <div className="pm-panel-body"><ItemDetails node={node} /></div>
    </ScrollArea>
  );
}
