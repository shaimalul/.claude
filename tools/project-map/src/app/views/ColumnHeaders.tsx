import { Tooltip, UnstyledButton } from '@mantine/core';
import { useViewport } from '@xyflow/react';
import type { CSSProperties } from 'react';
import { COL_W, type BandLayout } from '../../core/layout.ts';
import type { MapSpec } from '../../core/spec.ts';
import { LayerTip } from '../parts/LayerTip.tsx';

const GUTTER = 8;

/** Column names pinned above the canvas: numbered left to right, each exactly its column's width, with what the layer does on hover or focus */
export function ColumnHeaders({ spec, layout, counts }: { spec: MapSpec; layout: BandLayout; counts: Map<string, number> }) {
  const { x, zoom } = useViewport();
  return (
    <div className="pm-columns">
      {layout.columns.map((c, i) => {
        const layer = spec.layers.find(l => l.id === c.layer);
        if (!layer) return null;
        const style: CSSProperties = { insetInlineStart: x + c.x * zoom, inlineSize: COL_W * zoom - GUTTER };
        return (
          <Tooltip key={c.layer} label={<LayerTip layer={layer} count={counts.get(c.layer) ?? 0} />} multiline w={300} withArrow position="bottom-start" openDelay={250} events={{ hover: true, focus: true, touch: true }}>
            <UnstyledButton className="pm-column-head" style={style} aria-label={`${layer.name}: ${layer.what}`}>
              <span className="pm-column-n">{String(i + 1).padStart(2, '0')}</span>
              <span className="pm-column-name">{layer.name}</span>
              <span className="pm-column-count">{counts.get(c.layer) ?? 0}</span>
            </UnstyledButton>
          </Tooltip>
        );
      })}
    </div>
  );
}
