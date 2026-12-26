import { inlineParts, type InlinePart } from '../../core/inline.ts';

function Part({ part }: { part: InlinePart }) {
  if (part.code) return <code className="pm-inline-code">{part.text}</code>;
  if (part.mark) return <strong className={`pm-mark-${part.mark}`}>{part.text}</strong>;
  return <>{part.text}</>;
}

/** Text from a source: its `code` spans set as code, its key fact in the accent and its changes in weight, its markdown markers gone */
export function InlineText({ text }: { text: string }) {
  return <>{inlineParts(text).map((p, i) => <Part key={`${i}-${p.text}`} part={p} />)}</>;
}
