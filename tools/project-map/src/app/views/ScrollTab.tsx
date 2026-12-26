import { ScrollArea } from '@mantine/core';
import { useMemo, useState } from 'react';
import { layoutRows } from '../../core/page.ts';
import type { PageTab, PageView } from '../../core/pageTypes.ts';
import { GroupPanel } from '../parts/GroupPanel.tsx';
import { ItemPanel } from '../parts/ItemPanel.tsx';
import { ViewTextContext } from '../parts/ViewText.tsx';
import { useMap } from '../useMap.ts';
import { RENDER } from './registry.tsx';

function View({ view, picked, onPick }: { view: PageView; picked: string | null; onPick: (group: string | null) => void }) {
  const text = useMemo(() => ({ ...(view.title ? { title: view.title } : {}), ...(view.note ? { note: view.note } : {}) }), [view.title, view.note]);
  return <ViewTextContext.Provider value={text}>{RENDER[view.type]({ view, picked, onPick })}</ViewTextContext.Provider>;
}

/** A tab of views stacked top to bottom, two half views side by side; beside it, the picked item or group */
export function ScrollTab({ tab }: { tab: PageTab }) {
  const { spec, focus, setFocus } = useMap();
  const [picked, setPicked] = useState<string | null>(null);
  const node = focus?.type === 'node' ? spec.nodes.find(n => n.id === focus.id) : undefined;
  const group = node ? null : picked;
  // One panel at a time: a group picked replaces the open item, an item picked replaces the open group
  const handlePick = (group: string | null) => { setFocus(null); setPicked(group); };
  const isOpen = Boolean(node || group);
  return (
    <div className={isOpen ? 'pm-workspace pm-workspace-open' : 'pm-workspace'}>
      <ScrollArea className="pm-page" type="auto">
        <div className="pm-page-inner">
          {layoutRows(tab.views).map(row => (
            <div key={row.map(v => `${v.type}-${v.flow ?? v.layer ?? ''}`).join('|')} className={row.length > 1 ? 'pm-pair' : 'pm-row'}>
              {row.map(v => <View key={`${v.type}-${v.flow ?? v.layer ?? ''}`} view={v} picked={picked} onPick={handlePick} />)}
            </div>
          ))}
        </div>
      </ScrollArea>
      {node ? <ItemPanel key={node.id} node={node} onClose={() => setFocus(null)} /> : null}
      {group ? <GroupPanel key={group} group={group} onClose={() => setPicked(null)} /> : null}
    </div>
  );
}
