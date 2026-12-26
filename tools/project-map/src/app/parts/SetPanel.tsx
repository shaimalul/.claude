import { CloseButton, Group, ScrollArea } from '@mantine/core';
import { ItemLinks } from './ItemLinks.tsx';

/** The items a finding, a flow, or a timeline step names, layer by layer; each one selects its item on the map */
export function SetPanel({ ids, label, onPick, onClose }: { ids: string[]; label: string; onPick: (id: string) => void; onClose: () => void }) {
  return (
    <ScrollArea className="pm-panel" type="auto" scrollbars="y">
      <div className="pm-panel-head">
        <Group justify="space-between" wrap="nowrap" align="flex-start" gap="xs">
          <h2 className="pm-name pm-name-text">{label}</h2>
          <CloseButton size="sm" onClick={onClose} aria-label="Stop showing these items" />
        </Group>
      </div>
      <div className="pm-panel-body"><ItemLinks ids={new Set(ids)} onPick={onPick} /></div>
    </ScrollArea>
  );
}
