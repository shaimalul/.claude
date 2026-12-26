const MIN_READABLE = 0.6;
const MAX_ZOOM = 1;
const MARGIN = 24;

interface Rect { x: number; y: number; width: number; height: number }

/** The first view of a column map: the zoom that fits its columns with a margin (never below readable, never above 1), its top-left corner at the margin, under the pinned headers; the reader scrolls down for the rest */
export function startView(canvas: { width: number }, bounds: Rect): { x: number; y: number; zoom: number } {
  const fit = (canvas.width - 2 * MARGIN) / bounds.width;
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_READABLE, Math.floor(fit * 100) / 100));
  return { x: MARGIN - bounds.x * zoom, y: MARGIN - bounds.y * zoom, zoom };
}
