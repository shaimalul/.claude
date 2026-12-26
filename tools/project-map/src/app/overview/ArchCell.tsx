import { UnstyledButton } from '@mantine/core';
import type { MouseEvent } from 'react';
import type { FindingMark as Mark } from '../../core/overview.ts';
import { countOf } from '../../core/units.ts';
import { FindingMark } from '../parts/FindingMark.tsx';
import { useMap } from '../useMap.ts';

const NAMED = 3;

/** A heat cell: the findings that point here as one tinted number, red for a risk; the items it holds as a quiet count */
function HeatCell({ count, layerId, mark }: { count: number; layerId: string; mark?: Mark }) {
  const { spec } = useMap();
  const layer = spec.layers.find(l => l.id === layerId);
  return (
    <div className="pm-heat" title={countOf(layer, count)}>
      {mark ? <span className={`pm-heat-n pm-heat-${mark.worst}`} aria-label={`${mark.count} findings`}>{mark.count}</span> : <span className="pm-heat-n pm-heat-none" aria-label="No findings">·</span>}
    </div>
  );
}

/** One cell: up to three items by name, each opening on its own; more than that as a count in the layer's noun, the first two, and how many more */
export function ArchCell({ ids, layerId, mark, litItems, isHeat = false }: { ids: string[]; layerId: string; mark?: Mark; litItems: Set<string> | null; isHeat?: boolean }) {
  const { spec, explorer, show } = useMap();
  const layer = spec.layers.find(l => l.id === layerId);
  const nodes = ids.map(id => spec.nodes.find(n => n.id === id)).filter(n => n !== undefined);
  const handleItem = (id: string) => (event: MouseEvent) => { event.stopPropagation(); show({ type: 'node', id }); };
  if (isHeat) return <HeatCell count={nodes.length} layerId={layerId} {...(mark ? { mark } : {})} />;
  const named = nodes.length <= NAMED;
  const shown = named ? nodes : nodes.slice(0, 2);
  return (
    <div className="pm-arch-cell">
      {mark ? <FindingMark mark={mark} /> : null}
      {named ? null : <span className="pm-arch-count">{countOf(layer, nodes.length)}</span>}
      {shown.map(n => (
        <UnstyledButton key={n.id} className={litItems?.has(n.id) ? 'pm-arch-item pm-link pm-arch-item-lit' : 'pm-arch-item pm-link'} disabled={!explorer} onClick={handleItem(n.id)} title={n.subtitle ? `${n.label}: ${n.subtitle}` : n.label}>{n.label}</UnstyledButton>
      ))}
      {named ? null : <span className="pm-arch-more">and {nodes.length - shown.length} more</span>}
    </div>
  );
}
