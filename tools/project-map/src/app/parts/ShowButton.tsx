import { Button, type ButtonProps } from '@mantine/core';
import type { Focus } from '../MapState.tsx';
import { SHOW_LABELS } from '../../core/page.ts';
import { useMap } from '../useMap.ts';
import { VIEW_ICONS } from '../viewIcons.ts';

/** "Show on the map", "Show in the paths", or "Show on the grid": lights the items in the view that draws them; nothing when no view does, or when this view already shows the item */
export function ShowButton({ focus, size = 'xs', variant = 'default', mt }: { focus: NonNullable<Focus>; size?: ButtonProps['size']; variant?: ButtonProps['variant']; mt?: ButtonProps['mt'] }) {
  const { explorer, tab, show } = useMap();
  const empty = focus.type === 'set' && !focus.ids.length;
  if (!explorer || empty || (focus.type === 'node' && tab === explorer.tab)) return null;
  const ViewIcon = VIEW_ICONS[explorer.kind];
  return <Button size={size} variant={variant} w="fit-content" mt={mt} leftSection={<ViewIcon size={size === 'xs' ? 14 : 12} />} onClick={() => show(focus)}>{SHOW_LABELS[explorer.kind]}</Button>;
}
