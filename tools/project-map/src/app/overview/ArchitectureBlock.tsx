import { Button, Tooltip, UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import { useMemo } from 'react';
import { SHARED, SHARED_NAMES } from '../../core/layout.ts';
import { cellFindings, hotRow, overviewGraph, type FindingMark as FindingMarkData, type OverviewGraph } from '../../core/overview.ts';
import type { Finding, MapSpec } from '../../core/spec.ts';
import { groupNoun, groupsOf } from '../../core/units.ts';
import { BroadFindings } from '../parts/BroadFindings.tsx';
import { LayerTip } from '../parts/LayerTip.tsx';
import { useFindingSplit } from '../parts/useFindingSplit.ts';
import { useEscape } from '../parts/useEscape.ts';
import { useMap } from '../useMap.ts';
import { ArchCell } from './ArchCell.tsx';
import { Block } from './Block.tsx';
import { useArchLight } from './useArchLight.ts';

type Pick = (group: string | null) => void;
const groupName = (spec: MapSpec, id: string) => SHARED_NAMES[id] ?? spec.groups?.find(g => g.id === id)?.name ?? id;

/** The takeaway: the row most findings are about when one clearly leads, else the grid's shape */
function titleOf(spec: MapSpec, graph: OverviewGraph, local: Finding[], columns: number): string {
  const top = hotRow(local, graph);
  const total = spec.findings?.length ?? 0;
  const where = top?.[0] === SHARED ? 'The shared code' : top && groupName(spec, top[0]);
  if (top) return `${where} holds the most findings: ${top[1]} of ${total}`;
  return `${groupsOf(spec, spec.groups?.length ?? 0)}, ${columns} layers, left to right`;
}

function Head({ graph, layers }: { graph: OverviewGraph; layers: MapSpec['layers'] }) {
  const count = (layer: string) => graph.cells.filter(c => c.layer === layer).reduce((a, c) => a + c.count, 0);
  return (
    <thead>
      <tr>
        <td />
        {layers.map(l => (
          <th key={l.id} scope="col">
            <Tooltip label={<LayerTip layer={l} count={count(l.id)} />} multiline w={300} withArrow position="bottom-start" openDelay={250} events={{ hover: true, focus: true, touch: true }}>
              <UnstyledButton className="pm-arch-head" aria-label={`${l.name}: ${l.what}`}>{l.name}</UnstyledButton>
            </Tooltip>
          </th>
        ))}
      </tr>
    </thead>
  );
}

/** Lit cells are what the active row or the focus covers; the rest dim while anything is lit */
function cellClass(lit: Set<string> | null, id: string): string | undefined {
  if (!lit) return undefined;
  return lit.has(id) ? 'pm-arch-lit' : 'pm-arch-dim';
}

interface RowProps {
  row: string;
  graph: OverviewGraph;
  layers: MapSpec['layers'];
  marks: Map<string, FindingMarkData>;
  light: { lit: Set<string> | null; litItems: Set<string> | null; isHeat: boolean };
  isPicked: boolean;
  onEnter: () => void;
  onLeave: () => void;
  onClick: () => void;
}

function Row({ row, graph, layers, marks, light, isPicked, onEnter, onLeave, onClick }: RowProps) {
  const { spec } = useMap();
  const rowClass = isPicked ? 'pm-arch-row pm-arch-picked' : 'pm-arch-row';
  return (
    <tr className={rowClass} onMouseEnter={onEnter} onMouseLeave={onLeave} onClick={onClick}>
      <th scope="row"><UnstyledButton className="pm-arch-rowname" aria-pressed={isPicked}>{groupName(spec, row)}<IconChevronRight className="pm-hit-chev" size={14} aria-hidden="true" /></UnstyledButton></th>
      {layers.map(l => {
        const cell = graph.cells.find(c => c.group === row && c.layer === l.id);
        const tdClass = cell ? cellClass(light.lit, cell.id) : undefined;
        return <td key={l.id} className={tdClass}>{cell ? <ArchCell ids={cell.ids} layerId={l.id} mark={marks.get(cell.id)} litItems={light.litItems} isHeat={light.isHeat} /> : null}</td>;
      })}
    </tr>
  );
}

/** The grid: one row per area, one column per layer, red where findings point; static, so it prints and never moves */
function Grid({ picked, onPick, isHeat }: { picked: string | null; onPick: Pick; isHeat: boolean }) {
  const { spec, setFocus } = useMap();
  const graph = useMemo(() => overviewGraph(spec), [spec]);
  const { local } = useFindingSplit();
  const marks = useMemo(() => cellFindings(local, graph), [local, graph]);
  const layers = spec.layers.filter(l => graph.cells.some(c => c.layer === l.id));
  const rows = [...new Set(graph.cells.map(c => c.group))];
  const { lit, litItems, hover } = useArchLight(graph, picked);
  const handleClear = () => { onPick(null); setFocus(null); };
  useEscape(handleClear);
  return (
    <div className="pm-frame pm-arch-scroll">
      <table className="pm-arch">
        <Head graph={graph} layers={layers} />
        <tbody>
          {rows.map(row => (
            <Row key={row} row={row} graph={graph} layers={layers} marks={marks} light={{ lit, litItems, isHeat }} isPicked={picked === row}
              onEnter={() => hover.enter(row)} onLeave={hover.leave} onClick={() => { hover.cancel(); onPick(picked === row ? null : row); }} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The architecture at a glance: one row per area, one column per layer, the items by name, and a mark where findings point */
export function ArchitectureBlock({ picked, onPick, isHeat = false }: { picked: string | null; onPick: Pick; isHeat?: boolean }) {
  const { spec, focus, explorer, setFocus } = useMap();
  const graph = useMemo(() => overviewGraph(spec), [spec]);
  const { local, broad } = useFindingSplit();
  const columns = new Set(graph.cells.map(c => c.layer)).size;
  const marked = (spec.findings?.length ?? 0) > 0 ? ' A mark counts the findings about a cell, in the icon of the worst.' : '';
  const shown = explorer?.kind === 'grid' && focus?.type === 'set' ? focus : null;
  return (
    <Block title={titleOf(spec, graph, local, columns)} note={`Each row is one of the ${groupNoun(spec)} and each column one layer.${marked} Hover a row to light what it uses in other rows; click it to list its items.`}>
      {shown ? <div className="pm-lit-bar"><span>Lit: {shown.label}</span><Button size="compact-xs" variant="subtle" onClick={() => setFocus(null)}>Clear</Button></div> : null}
      <BroadFindings findings={broad} />
      <Grid picked={picked} onPick={onPick} isHeat={isHeat} />
    </Block>
  );
}
