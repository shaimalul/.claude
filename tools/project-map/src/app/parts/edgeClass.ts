/** A link's look: lit when both its ends are lit, faded when something else is lit, plain when nothing is */
export function edgeClass(on: boolean, lit: Set<string> | null): string {
  if (!lit) return '';
  return on ? 'pm-edge-lit' : 'pm-edge-dim';
}
