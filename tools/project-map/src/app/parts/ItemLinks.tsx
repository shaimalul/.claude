import { NavLink, Text } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import { isTechnical } from '../../core/inline.ts';
import { countOf } from '../../core/units.ts';
import { useMap } from '../useMap.ts';

/** Items to open, grouped by layer with a count in each layer's noun; every row looks clickable */
export function ItemLinks({ ids, onPick, title }: { ids: Set<string>; onPick: (id: string) => void; title?: string }) {
  const { spec } = useMap();
  const layers = spec.layers.map(layer => ({ layer, nodes: spec.nodes.filter(n => n.layer === layer.id && ids.has(n.id)) })).filter(x => x.nodes.length);
  if (!layers.length) return null;
  return (
    <section>
      {title ? <h3 className="pm-section-title">{title}</h3> : null}
      {layers.map(({ layer, nodes }) => (
        <div key={layer.id}>
          <Text size="xs" c="dimmed" mt="sm" mb={4}>{layer.name} · {countOf(layer, nodes.length)}</Text>
          {nodes.map(n => (
            <NavLink key={n.id} className="pm-row-link" label={n.label} description={n.subtitle && !isTechnical(n.subtitle) ? n.subtitle : undefined} onClick={() => onPick(n.id)}
              rightSection={<IconChevronRight size={14} stroke={1.5} />} py={6} />
          ))}
        </div>
      ))}
    </section>
  );
}
