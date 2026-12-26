export type Mark = 'key' | 'change';
export interface InlinePart { text: string; code: boolean; mark?: Mark }

const plain = (text: string) => text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1$2');

function partOf(part: string): InlinePart {
  if (part.length > 1 && part.startsWith('`') && part.endsWith('`')) return { text: part.slice(1, -1), code: true };
  if (part.length > 4 && part.startsWith('==') && part.endsWith('==')) return { text: plain(part.slice(2, -2)), code: false, mark: 'key' };
  if (part.length > 4 && part.startsWith('++') && part.endsWith('++')) return { text: plain(part.slice(2, -2)), code: false, mark: 'change' };
  return { text: plain(part), code: false };
}

/** Inline markdown as the reader should see it: `code` spans kept apart, ==a key fact== and ++a change++ marked, **bold** and *emphasis* markers dropped */
export function inlineParts(text: string): InlinePart[] {
  return text.split(/(`[^`]+`|==[^=]+==|\+\+[^+]+\+\+)/).filter(Boolean).map(partOf);
}

/** A URL or a file path: it belongs in an item's details, never in a label a reader scans */
export const isTechnical = (text: string) => /https?:\/\/|\b[\w-]+\.svc\b|\w\/[\w.-]+\/|\.(py|ts|tsx|js|rb)(:\d+)?$/.test(text);
