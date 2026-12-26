import { ViewportPortal } from '@xyflow/react';
import type { CSSProperties } from 'react';
import { BAND_LABEL, COL_W, SHARED_NAMES, type BandLayout } from '../../core/layout.ts';
import type { MapSpec } from '../../core/spec.ts';
import { BOX } from '../parts/sizes.ts';

const HEAD_GAP = 28;

/** Dotted lines between the columns and a quiet label on each band, drawn in map coordinates so they pan and zoom with it */
export function Lanes({ spec, layout }: { spec: MapSpec; layout: BandLayout }) {
  const last = layout.bands[layout.bands.length - 1];
  const bottom = last ? last.top + last.height : 0;
  const name = (group: string) => SHARED_NAMES[group] ?? spec.groups?.find(g => g.id === group)?.name ?? group;
  return (
    <ViewportPortal>
      {layout.columns.slice(0, -1).map(c => {
        const style: CSSProperties = { transform: `translate(${c.x + BOX.width + (COL_W - BOX.width) / 2}px, ${-HEAD_GAP}px)`, blockSize: bottom + HEAD_GAP };
        return <div key={`lane-${c.layer}`} className="pm-lane" style={style} />;
      })}
      {layout.bands.length > 1 ? layout.bands.map((b, i) => {
        const style: CSSProperties = { transform: `translate(0px, ${b.top - BAND_LABEL}px)`, inlineSize: (layout.columns.length - 1) * COL_W + BOX.width };
        return <div key={`band-${b.group}`} className={i ? 'pm-band pm-band-rule' : 'pm-band'} style={style}>{name(b.group)}</div>;
      }) : null}
    </ViewportPortal>
  );
}
