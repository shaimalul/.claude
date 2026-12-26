import { Progress } from '@mantine/core';
import { Fragment } from 'react';
import { sizeByGroup } from '../../core/insights.ts';
import { groupedLayer } from '../../core/overviewBlocks.ts';
import { countOf } from '../../core/units.ts';
import { useMap } from '../useMap.ts';
import { Block } from './Block.tsx';

/** Where the work sits: each area's items in the layer the areas own, biggest first */
export function SizeBlock() {
  const { spec } = useMap();
  const layerId = groupedLayer(spec);
  const layer = spec.layers.find(l => l.id === layerId);
  if (!layerId || !layer) return null;
  const sizes = sizeByGroup(spec, layerId);
  const max = sizes[0]?.count ?? 1;
  const name = (id: string) => spec.groups?.find(g => g.id === id)?.name ?? id;
  return (
    <Block title={`${name(sizes[0]?.group ?? '')} has the most ${layer.unit?.[1] ?? 'items'}`} note={`${layer.name} per ${spec.groupUnit?.[0] ?? 'area'}, biggest first.`}>
      <div className="pm-bars">
        {sizes.map(s => (
          <Fragment key={s.group}>
            <span className="pm-ellipsis">{name(s.group)}</span>
            <Progress value={(s.count / max) * 100} size="md" color="gray.3" aria-label={countOf(layer, s.count)} />
            <span className="pm-bars-value">{countOf(layer, s.count)}</span>
          </Fragment>
        ))}
      </div>
    </Block>
  );
}
