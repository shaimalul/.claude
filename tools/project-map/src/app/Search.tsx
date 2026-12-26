import { Spotlight, type SpotlightActionGroupData } from '@mantine/spotlight';
import { useMemo } from 'react';
import { tabWith } from '../core/page.ts';
import { useMap } from './useMap.ts';

/** ⌘K search over every box, flow, and finding; picking one opens it where it lives. Items are searchable only when a view draws them */
export function Search() {
  const { spec, page, explorer, show, openFlow, setTab } = useMap();
  const findingsTab = tabWith(page, 'findings');
  const actions = useMemo<SpotlightActionGroupData[]>(() => [
    ...(explorer ? spec.layers : []).map(l => ({
      group: l.name,
      actions: spec.nodes.filter(n => n.layer === l.id).map(n => ({ id: `node:${n.id}`, label: n.label, description: n.subtitle, onClick: () => show({ type: 'node', id: n.id }) })),
    })),
    { group: 'Flows', actions: (spec.flows ?? []).map(f => ({ id: `flow:${f.id}`, label: f.title, description: f.question, onClick: () => openFlow(f.id) })) },
    { group: 'Findings', actions: (spec.findings ?? []).map(f => ({ id: `finding:${f.id}`, label: f.title, description: f.what, onClick: () => setTab(findingsTab ?? '') })) },
  ].filter(g => g.actions.length && (g.group !== 'Findings' || findingsTab)), [spec, findingsTab, explorer, show, openFlow, setTab]);
  return <Spotlight actions={actions} nothingFound="Nothing matches" highlightQuery limit={30} shortcut={['mod + K', '/']} searchProps={{ placeholder: 'Search boxes, flows, findings' }} scrollable maxHeight={480} />;
}
