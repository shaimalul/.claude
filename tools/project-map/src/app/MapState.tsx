import { createContext, useMemo, useState, type ReactNode } from 'react';
import { explorerOf, pageOf, tabWith, type ExplorerKind } from '../core/page.ts';
import type { PageTab } from '../core/pageTypes.ts';
import type { MapSpec } from '../core/spec.ts';

/** What is lit: one box and its whole path, or a named set of boxes (a finding, a phase) */
export type Focus = { type: 'node'; id: string } | { type: 'set'; ids: string[]; label: string } | null;

export interface MapState {
  spec: MapSpec;
  page: PageTab[];
  /** The open tab, by name */
  tab: string;
  /** The tab and view that show an item or a set of items, or null when no view draws them */
  explorer: { tab: string; kind: ExplorerKind } | null;
  focus: Focus;
  flowId: string | null;
  setTab: (tab: string) => void;
  /** Select a box, or clear it when it is already selected */
  toggle: (id: string) => void;
  setFocus: (focus: Focus) => void;
  /** Light an item or a set, and open the explorer tab on it */
  show: (focus: Focus) => void;
  openFlow: (flowId: string) => void;
}

export const MapContext = createContext<MapState | null>(null);

/** The tab that tells this flow: the flows screen, else the tab with this flow drawn inline */
const flowTab = (page: PageTab[], id: string) => tabWith(page, 'flows') ?? page.find(t => t.views.some(v => v.type === 'flow' && v.flow === id))?.name ?? null;

export function MapProvider({ spec, children }: { spec: MapSpec; children: ReactNode }) {
  const page = useMemo(() => pageOf(spec), [spec]);
  const explorer = useMemo(() => explorerOf(page), [page]);
  const [tab, setTab] = useState(page[0]?.name ?? '');
  const [focus, setFocus] = useState<Focus>(null);
  const [flowId, setFlowId] = useState<string | null>(spec.flows?.[0]?.id ?? null);
  const value = useMemo<MapState>(() => ({
    spec, page, tab, explorer, focus, flowId, setTab, setFocus,
    toggle: id => setFocus(current => (current?.type === 'node' && current.id === id ? null : { type: 'node', id })),
    show: next => { setFocus(next); if (explorer) setTab(explorer.tab); },
    openFlow: id => { setFlowId(id); const at = flowTab(page, id); if (at) setTab(at); },
  }), [spec, page, tab, explorer, focus, flowId]);
  return <MapContext.Provider value={value}>{children}</MapContext.Provider>;
}
