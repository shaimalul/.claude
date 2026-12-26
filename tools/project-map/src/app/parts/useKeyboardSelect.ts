import { useEffect, useRef } from 'react';

const KEYS = new Set(['Enter', ' ']);

/** Enter or Space on a focused box toggles it, the same as a click: React Flow's own keys change only its internal selection */
export function useKeyboardSelect<T extends HTMLElement>(toggle: (id: string) => void) {
  const ref = useRef<T>(null);
  const latest = useRef(toggle);
  useEffect(() => { latest.current = toggle; });
  useEffect(() => {
    const host = ref.current;
    if (!host) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!KEYS.has(event.key) || !(event.target instanceof HTMLElement)) return;
      const id = event.target.closest('.react-flow__node')?.getAttribute('data-id');
      if (!id) return;
      event.preventDefault();
      latest.current(id);
    };
    host.addEventListener('keydown', handleKeyDown);
    return () => host.removeEventListener('keydown', handleKeyDown);
  }, []);
  return ref;
}
