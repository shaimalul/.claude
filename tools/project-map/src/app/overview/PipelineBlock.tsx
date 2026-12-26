import { Text } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import { Fragment } from 'react';
import { countOf } from '../../core/units.ts';
import { useMap } from '../useMap.ts';
import { Block } from './Block.tsx';

const EXAMPLES = 3;

/** Every layer as one stage, left to right: what it does, how many it holds, and its first few items */
export function PipelineBlock() {
  const { spec } = useMap();
  const stages = spec.layers.filter(l => !l.hideOnMap).map(layer => ({ layer, nodes: spec.nodes.filter(n => n.layer === layer.id) })).filter(s => s.nodes.length);
  return (
    <Block title={`What a request passes through: ${stages.length} stages`} note="Each stage is one layer, in the order a request reaches it. Open the Map tab to follow one item end to end.">
      <div className="pm-pipeline">
        {stages.map(({ layer, nodes }, i) => (
          <Fragment key={layer.id}>
            {i ? <IconChevronRight className="pm-stage-arrow" size={18} aria-hidden="true" /> : null}
            <div className="pm-stage">
              <Text fw={600} size="sm">{layer.name}</Text>
              <span className="pm-stage-count">{countOf(layer, nodes.length)}</span>
              <Text size="sm" c="dimmed">{layer.what}</Text>
              <Text size="xs" ff="monospace" className="pm-break">{nodes.slice(0, EXAMPLES).map(n => n.label).join(', ')}{nodes.length > EXAMPLES ? ` and ${nodes.length - EXAMPLES} more` : ''}</Text>
            </div>
          </Fragment>
        ))}
      </div>
    </Block>
  );
}
