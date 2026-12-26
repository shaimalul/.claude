import { UnstyledButton } from '@mantine/core';
import { IconArrowDown, IconChevronRight } from '@tabler/icons-react';
import { Fragment } from 'react';
import { SHARED_NAMES, SHARED } from '../../core/layout.ts';
import type { PageView } from '../../core/pageTypes.ts';
import type { Layer, MapNode } from '../../core/spec.ts';
import { countOf } from '../../core/units.ts';
import { isTechnical } from '../../core/inline.ts';
import { useMap } from '../useMap.ts';
import { Block } from './Block.tsx';

// A band shows this many boxes by name; more than that rolls up into one box per group, when that makes fewer boxes
const MAX_BOXES = 8;

function ItemBox({ node }: { node: MapNode }) {
  const { focus, toggle } = useMap();
  const isPicked = focus?.type === 'node' && focus.id === node.id;
  const sub = node.subtitle && !isTechnical(node.subtitle) ? node.subtitle : undefined;
  return (
    <UnstyledButton className="pm-hit pm-sbox" aria-pressed={isPicked} onClick={() => toggle(node.id)}>
      <span className="pm-sbox-text">
        <span className={node.code ? 'pm-sbox-label pm-mono' : 'pm-sbox-label'}>{node.label}</span>
        {sub ? <span className="pm-sbox-sub">{sub}</span> : null}
      </span>
      <IconChevronRight className="pm-hit-chev" size={14} aria-hidden="true" />
    </UnstyledButton>
  );
}

function GroupBox({ group, nodes, layer, onPick }: { group: string; nodes: MapNode[]; layer: Layer; onPick: (g: string) => void }) {
  const { spec } = useMap();
  const name = spec.groups?.find(g => g.id === group)?.name ?? SHARED_NAMES[SHARED];
  return (
    <UnstyledButton className="pm-hit pm-sbox" onClick={() => onPick(group)}>
      <span className="pm-sbox-text">
        <span className="pm-sbox-label">{name}</span>
        <span className="pm-sbox-sub">{countOf(layer, nodes.length)}</span>
      </span>
      <IconChevronRight className="pm-hit-chev" size={14} aria-hidden="true" />
    </UnstyledButton>
  );
}

function Band({ layer, nodes, onPick }: { layer: Layer; nodes: MapNode[]; onPick: (g: string) => void }) {
  const groups = [...new Set(nodes.map(n => n.group ?? SHARED))];
  const rollUp = nodes.length > MAX_BOXES && groups.length > 1 && groups.length < nodes.length;
  return (
    <div className="pm-band-row">
      <div className="pm-band-head"><span className="pm-band-name">{layer.name}</span><span className="pm-column-count">{countOf(layer, nodes.length)}</span></div>
      <div className="pm-band-boxes">
        {rollUp ? groups.map(g => <GroupBox key={g} group={g} nodes={nodes.filter(n => (n.group ?? SHARED) === g)} layer={layer} onPick={onPick} />) : nodes.map(n => <ItemBox key={n.id} node={n} />)}
      </div>
    </div>
  );
}

/** The layers as bands, top to bottom in the order a request travels, each item a box: the picture for a first look */
export function StackBlock({ view, onPick }: { view: PageView; onPick: (group: string | null) => void }) {
  const { spec } = useMap();
  const layers = spec.layers.filter(l => (view.layers ? view.layers.includes(l.id) : spec.nodes.some(n => n.layer === l.id)));
  const first = layers[0];
  const last = layers[layers.length - 1];
  const title = first && last ? `From ${first.name.toLowerCase()} to ${last.name.toLowerCase()}, top to bottom` : 'The layers';
  return (
    <Block title={title} note="Each band is one layer, top to bottom in the order a call reaches it. Click a card to open it.">
      <div className="pm-stack-diagram">
        {layers.map((l, i) => (
          <Fragment key={l.id}>
            {i ? <div className="pm-band-arrow" aria-hidden="true"><IconArrowDown size={18} stroke={2} /><span>calls</span></div> : null}
            <Band layer={l} nodes={spec.nodes.filter(n => n.layer === l.id && !n.unused)} onPick={g => onPick(g)} />
          </Fragment>
        ))}
      </div>
    </Block>
  );
}
