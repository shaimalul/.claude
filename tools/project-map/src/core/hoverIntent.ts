const ENTER_DELAY = 120;
const LEAVE_DELAY = 80;

export interface HoverIntent {
  enter: (id: string) => void;
  leave: () => void;
  cancel: () => void;
}

/**
 * Hover with intent: a preview starts only after the pointer rests on a box, and ends a moment after it leaves,
 * so sweeping across the map does not flash paths. Sliding from a previewed box to a neighbour switches at once.
 */
export function createHoverIntent(show: (id: string | null) => void, enterDelay = ENTER_DELAY, leaveDelay = LEAVE_DELAY): HoverIntent {
  let shown: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const set = (id: string | null) => { shown = id; show(id); };
  const clear = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined; };
  return {
    enter: id => {
      clear();
      if (shown !== null) { if (shown !== id) set(id); return; }
      timer = setTimeout(() => set(id), enterDelay);
    },
    leave: () => {
      clear();
      if (shown !== null) timer = setTimeout(() => set(null), leaveDelay);
    },
    cancel: () => { clear(); if (shown !== null) set(null); },
  };
}
