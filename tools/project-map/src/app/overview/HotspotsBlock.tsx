import { Progress, UnstyledButton } from '@mantine/core';
import { Fragment } from 'react';
import { hotspots } from '../../core/insights.ts';
import { useMap } from '../useMap.ts';
import { Block } from './Block.tsx';
import { groupNoun, groupsOf } from '../../core/units.ts';

const TOP = 6;

/** Shared code ranked by how many areas depend on it: where one change reaches furthest */
export function HotspotsBlock() {
  const { spec, explorer, show } = useMap();
  const total = spec.groups?.length ?? 0;
  const top = hotspots(spec).slice(0, TOP).map(h => ({ ...h, node: spec.nodes.find(n => n.id === h.id) }));
  const first = top[0];
  const noun = groupNoun(spec);
  if (!first?.node) return null;
  return (
    <Block title={`${first.node.label} is used by ${first.groups} of ${groupsOf(spec, total)}`} note={`The shared items most ${noun} depend on. A change here reaches every one of them.`}>
      <div className="pm-bars">
        {top.map(h => (
          <Fragment key={h.id}>
            <UnstyledButton className="pm-mono pm-ellipsis" fz="sm" disabled={!explorer} onClick={() => show({ type: 'node', id: h.id })} title={h.node?.subtitle}>{h.node?.label}</UnstyledButton>
            <Progress value={(h.groups / total) * 100} size="md" color="gray.3" aria-label={`${h.groups} of ${groupsOf(spec, total)}`} />
            <span className="pm-bars-value">{h.groups} of {total}</span>
          </Fragment>
        ))}
      </div>
    </Block>
  );
}
