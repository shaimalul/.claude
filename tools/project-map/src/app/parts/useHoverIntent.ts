import { useEffect, useMemo, useState } from 'react';
import { createHoverIntent } from '../../core/hoverIntent.ts';

/** The box under the pointer, but only once the pointer rests on it (see createHoverIntent) */
export function useHoverIntent() {
  const [hovered, setHovered] = useState<string | null>(null);
  const intent = useMemo(() => createHoverIntent(setHovered), []);
  useEffect(() => () => intent.cancel(), [intent]);
  return { hovered, enter: intent.enter, leave: intent.leave, cancel: intent.cancel };
}
