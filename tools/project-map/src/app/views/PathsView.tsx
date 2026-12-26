import { Button, ScrollArea, Tooltip, UnstyledButton } from '@mantine/core';
import { useEffect, useMemo, useRef } from 'react';
import { SHARED_NAMES } from '../../core/layout.ts';
import { findingMark } from '../../core/overview.ts';
import { pathRows, type PathRow } from '../../core/paths.ts';
import { drawnLayers } from '../../core/shape.ts';
import type { Layer } from '../../core/spec.ts';
import { countOf } from '../../core/units.ts';
import { BroadFindings } from '../parts/BroadFindings.tsx';
import { FindingMark } from '../parts/FindingMark.tsx';
import { ItemPanel } from '../parts/ItemPanel.tsx';
import { LayerTip } from '../parts/LayerTip.tsx';
import { useEscape } from '../parts/useEscape.ts';
import { useFindingSplit } from '../parts/useFindingSplit.ts';
import { useMap } from '../useMap.ts';

/** The ids the focus lights: the picked item, or every item a finding or flow names */
function useLitIds(): Set<string> {
  const { focus } = useMap();
  return useMemo(() => {
    if (!focus) return new Set<string>();
    return new Set(focus.type === 'set' ? focus.ids : [focus.id]);
  }, [focus]);
}

function Item({ id, lit }: { id: string; lit: Set<string> }) {
  const { spec, toggle } = useMap();
  const { local } = useFindingSplit();
  const node = spec.nodes.find(n => n.id === id);
  const mark = useMemo(() => findingMark(local, [id]), [local, id]);
  if (!node) return null;
  const itemClass = lit.has(id) ? 'pm-path-item pm-link pm-path-item-lit' : 'pm-path-item pm-link';
  return (
    <span className="pm-path-entry">
      <UnstyledButton className={itemClass} onClick={() => toggle(id)} title={node.subtitle} aria-pressed={lit.has(id)}>{node.label}</UnstyledButton>
      {mark ? <FindingMark mark={mark} /> : null}
    </span>
  );
}

function Row({ row, layers, lit }: { row: PathRow; layers: Layer[]; lit: Set<string> }) {
  const isLit = layers.some(l => row.cells[l.id]?.some(id => lit.has(id)));
  return (
    <tr className={isLit ? 'pm-path-row pm-path-row-lit' : 'pm-path-row'} data-lit={isLit || undefined}>
      {layers.map(l => <td key={l.id}>{row.cells[l.id]?.map(id => <Item key={id} id={id} lit={lit} />)}</td>)}
    </tr>
  );
}

function Head({ layers, rows }: { layers: Layer[]; rows: PathRow[] }) {
  const count = (layer: string) => new Set(rows.flatMap(r => r.cells[layer] ?? [])).size;
  return (
    <thead>
      <tr>
        {layers.map((l, i) => (
          <th key={l.id} scope="col">
            <Tooltip label={<LayerTip layer={l} count={count(l.id)} />} multiline w={300} withArrow position="bottom-start" openDelay={250} events={{ hover: true, focus: true, touch: true }}>
              <UnstyledButton className="pm-arch-head" aria-label={`${l.name}: ${l.what}`}><span className="pm-column-n">{String(i + 1).padStart(2, '0')}</span> {l.name} <span className="pm-column-count">{count(l.id)}</span></UnstyledButton>
            </Tooltip>
          </th>
        ))}
      </tr>
    </thead>
  );
}

/** Rows under a heading per group, in the map's group order */
function Body({ rows, layers, lit }: { rows: PathRow[]; layers: Layer[]; lit: Set<string> }) {
  const { spec } = useMap();
  const groups = [...new Set(rows.map(r => r.group))];
  const name = (g?: string) => spec.groups?.find(x => x.id === g)?.name ?? SHARED_NAMES.__shared;
  const titled = (spec.groups?.length ?? 0) > 1;
  return groups.map(g => {
    const own = rows.filter(r => r.group === g);
    return (
      <tbody key={g ?? 'none'}>
        {titled ? <tr className="pm-path-group"><th colSpan={layers.length} scope="colgroup">{name(g)} <span className="pm-column-count">{countOf(layers[0], own.length)}</span></th></tr> : null}
        {own.map(r => <Row key={r.id} row={r} layers={layers} lit={lit} />)}
      </tbody>
    );
  });
}

/** Straight paths as a table: one row per item of the first column, one column per layer, each cell what the path reaches there */
export function PathsView() {
  const { spec, focus, setFocus } = useMap();
  const rows = useMemo(() => pathRows(spec), [spec]);
  const layers = useMemo(() => drawnLayers(spec), [spec]);
  const lit = useLitIds();
  const { broad } = useFindingSplit();
  const tableRef = useRef<HTMLTableElement>(null);
  const handleClear = () => setFocus(null);
  useEscape(handleClear);
  useEffect(() => { tableRef.current?.querySelector('[data-lit]')?.scrollIntoView({ block: 'nearest' }); }, [focus]);
  const node = focus?.type === 'node' ? spec.nodes.find(n => n.id === focus.id) : undefined;
  return (
    <div className={node ? 'pm-workspace pm-workspace-open' : 'pm-workspace'}>
      <ScrollArea className="pm-page" type="auto">
        <div className="pm-page-inner">
          <section className="pm-block">
            <h2 className="pm-block-q">{countOf(layers[0], rows.length)}, each one straight path through {layers.length} layers</h2>
            <p className="pm-block-note">Each row follows one of the {layers[0]?.unit?.[1] ?? 'items'} left to right; a cell lists what its path reaches in that layer. Click an item to read it and its code.</p>
            <BroadFindings findings={broad} />
            {focus?.type === 'set' ? <div className="pm-lit-bar"><span>Lit: {focus.label}</span><Button size="compact-xs" variant="subtle" onClick={handleClear}>Clear</Button></div> : null}
            <div className="pm-frame pm-arch-scroll"><table className="pm-arch pm-paths" ref={tableRef}><Head layers={layers} rows={rows} /><Body rows={rows} layers={layers} lit={lit} /></table></div>
          </section>
        </div>
      </ScrollArea>
      {node ? <ItemPanel key={node.id} node={node} onClose={handleClear} /> : null}
    </div>
  );
}
