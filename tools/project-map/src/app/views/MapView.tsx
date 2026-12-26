import { Select, Switch } from '@mantine/core';
import { IconFilter, IconSearch } from '@tabler/icons-react';
import { Controls, ReactFlow, ReactFlowProvider, useReactFlow } from '@xyflow/react';
import { useMemo, useState } from 'react';
import { pathOf } from '../../core/path.ts';
import { EDGE_TYPES } from '../parts/ArcEdge.tsx';
import { NODE_TYPES } from '../parts/BoxNode.tsx';
import { DetailPanel } from '../parts/DetailPanel.tsx';
import { SetPanel } from '../parts/SetPanel.tsx';
import { useEscape } from '../parts/useEscape.ts';
import { useKeyboardSelect } from '../parts/useKeyboardSelect.ts';
import { useReadableStart } from '../parts/useReadableStart.ts';
import { useMap } from '../useMap.ts';
import { ColumnHeaders } from './ColumnHeaders.tsx';
import { Lanes } from './Lanes.tsx';
import { useMapCanvas } from './useMapCanvas.ts';

function Toolbar({ group, onGroup, showUnused, onShowUnused, onFind }: {
  group: string | null; onGroup: (g: string | null) => void; showUnused: boolean; onShowUnused: (v: boolean) => void; onFind: (id: string) => void;
}) {
  const { spec, focus, setFocus } = useMap();
  const findData = useMemo(() => spec.layers.map(l => ({ group: l.name, items: spec.nodes.filter(n => n.layer === l.id).map(n => ({ value: n.id, label: n.label })) })).filter(g => g.items.length), [spec]);
  const handleFind = (id: string | null) => (id ? onFind(id) : setFocus(null));
  return (
    <div className="pm-toolbar">
      {spec.groups?.length ? <Select size="xs" w={200} leftSection={<IconFilter size={14} />} placeholder="All groups" aria-label="Show one group" data={spec.groups.map(g => ({ value: g.id, label: g.name }))} value={group} onChange={onGroup} clearable searchable /> : null}
      <Select size="xs" w={260} leftSection={<IconSearch size={14} />} placeholder="Jump to…" aria-label="Jump to an item" data={findData} value={focus?.type === 'node' ? focus.id : null} onChange={handleFind} clearable searchable limit={40} />
      {spec.nodes.some(n => n.unused) ? <Switch size="xs" label="Show unused code" checked={showUnused} onChange={e => onShowUnused(e.currentTarget.checked)} /> : null}
      <span className="pm-toolbar-hint">Hover to preview a path · click to keep it · click again or Esc to clear</span>
    </div>
  );
}

/** The panel beside the map, only while something is picked: the selected item, or the items a finding or flow named */
function SidePanel({ onPick, onFit }: { onPick: (id: string) => void; onFit: () => void }) {
  const { spec, focus, setFocus } = useMap();
  const handleClose = () => setFocus(null);
  if (focus?.type === 'set') return <SetPanel key={focus.label} ids={focus.ids} label={focus.label} onPick={onPick} onClose={handleClose} />;
  const node = focus?.type === 'node' ? spec.nodes.find(n => n.id === focus.id) : undefined;
  return node ? <DetailPanel key={node.id} node={node} path={pathOf(spec.edges, node.id)} onPick={onPick} onClose={handleClose} onFit={onFit} /> : null;
}

function MapCanvas() {
  const { spec, focus, setFocus, toggle } = useMap();
  const { fitView } = useReactFlow();
  const keysRef = useKeyboardSelect<HTMLDivElement>(toggle);
  const [group, setGroup] = useState<string | null>(null);
  const [showUnused, setShowUnused] = useState(false);
  const canvas = useMapCanvas(group, showUnused);
  const start = useReadableStart(canvas.startIds);
  const handleClear = () => setFocus(null);
  useEscape(handleClear);
  const handleGroup = (next: string | null) => setGroup(next);
  const handleShowUnused = (next: boolean) => setShowUnused(next);
  const counts = useMemo(() => new Map(spec.layers.map(l => [l.id, canvas.nodes.filter(n => spec.nodes.find(x => x.id === n.id)?.layer === l.id).length])), [spec, canvas.nodes]);
  const handleFitPath = () => void fitView({ nodes: canvas.startIds.map(id => ({ id })), duration: 200, padding: 0.2, maxZoom: 1 });
  return (
    <div className={focus ? 'pm-workspace pm-workspace-open' : 'pm-workspace'}>
      <div className="pm-canvas-col">
        <Toolbar group={group} onGroup={handleGroup} showUnused={showUnused} onShowUnused={handleShowUnused} onFind={canvas.jumpTo} />
        <ColumnHeaders spec={spec} layout={canvas.layout} counts={counts} />
        <div className="pm-canvas" ref={keysRef}>
          <ReactFlow key={`${group}-${showUnused}`} nodes={canvas.nodes} edges={canvas.edges} nodeTypes={NODE_TYPES} edgeTypes={EDGE_TYPES}
            onNodeClick={canvas.onNodeClick} onNodeMouseEnter={canvas.onNodeMouseEnter} onNodeMouseLeave={canvas.onNodeMouseLeave} onPaneClick={handleClear}
            nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} zoomOnDoubleClick={false}
            onInit={start} minZoom={0.15} maxZoom={1.6} onlyRenderVisibleElements>
            <Lanes spec={spec} layout={canvas.layout} />
            <Controls showInteractive={false} position="bottom-right" />
          </ReactFlow>
        </div>
      </div>
      <SidePanel onPick={canvas.jumpTo} onFit={handleFitPath} />
    </div>
  );
}

export function MapView() {
  return <ReactFlowProvider><MapCanvas /></ReactFlowProvider>;
}
