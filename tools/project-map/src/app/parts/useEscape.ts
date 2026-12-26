import { useEffect, useRef } from 'react';

/** Runs `onEscape` when Escape is pressed anywhere: the common "clear the selection" key. Subscribes once */
export function useEscape(onEscape: () => void): void {
  const latest = useRef(onEscape);
  useEffect(() => { latest.current = onEscape; });
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => { if (event.key === 'Escape') latest.current(); };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);
}
