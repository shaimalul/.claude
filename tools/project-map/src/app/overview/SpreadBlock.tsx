import { UnstyledButton } from '@mantine/core';
import { useState, type CSSProperties } from 'react';
import { spreadOf } from '../../core/factViews.ts';
import type { PageView } from '../../core/pageTypes.ts';
import { countOf } from '../../core/units.ts';
import { useMap } from '../useMap.ts';
import { Block } from './Block.tsx';

const NAMED = 4;

/** How a layer's items spread over one fact's values: one bar per value, biggest first, the items named under it */
export function SpreadBlock({ view }: { view: PageView }) {
  const { spec, toggle } = useMap();
  const [open, setOpen] = useState<Set<string>>(new Set());
  const layer = spec.layers.find(l => l.id === view.layer);
  const nodes = spec.nodes.filter(n => n.layer === layer?.id);
  const spread = spreadOf(nodes, view.fact ?? '', view.bucket);
  const [top] = spread;
  const total = spread.reduce((a, s) => a + s.ids.length, 0);
  const label = (v: string) => (view.bucket === 'major' ? `${view.fact} ${v}.x` : v);
  const title = top ? `${top.ids.length} of ${countOf(layer, total)} on ${label(top.value)}` : `${view.fact}`;
  const name = (id: string) => spec.nodes.find(n => n.id === id)?.label ?? id;
  return (
    <Block title={title} note={`${countOf(layer, total)} by ${view.fact}${view.bucket === 'major' ? ' major version' : ''}. Click a name to read it.`}>
      <ol className="pm-spread">
        {spread.map(s => {
          const style: CSSProperties = { '--pm-share': s.ids.length / total };
          return (
            <li key={s.value} className="pm-spread-row">
              <span className="pm-spread-value">{label(s.value)}</span>
              <span className="pm-spread-count">{s.ids.length} of {total}</span>
              <span className="pm-spread-track"><span className="pm-spread-bar" style={style} /></span>
              <span className="pm-spread-names">
                {(open.has(s.value) ? s.ids : s.ids.slice(0, NAMED)).map(id => <UnstyledButton key={id} className="pm-spread-name pm-link" onClick={() => toggle(id)}>{name(id)}</UnstyledButton>)}
                {s.ids.length > NAMED && !open.has(s.value) ? <UnstyledButton className="pm-spread-name pm-link" onClick={() => setOpen(new Set([...open, s.value]))}>and {s.ids.length - NAMED} more</UnstyledButton> : null}
              </span>
            </li>
          );
        })}
      </ol>
    </Block>
  );
}
