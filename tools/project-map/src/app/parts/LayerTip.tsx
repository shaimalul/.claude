import { Text } from '@mantine/core';
import type { Layer } from '../../core/spec.ts';
import { countOf } from '../../core/units.ts';
import { InlineText } from './InlineText.tsx';

/** What a column's layer does, its count in its own noun, and where it lives: the tooltip on every column head */
export function LayerTip({ layer, count }: { layer: Layer; count: number }) {
  return (
    <div>
      <Text size="sm" fw={600}>{layer.name} · {countOf(layer, count)}</Text>
      <Text size="sm"><InlineText text={layer.what} /></Text>
      {layer.where ? <Text size="xs" c="dimmed" ff="monospace" mt={4}>{layer.where}</Text> : null}
    </div>
  );
}
