import type { ReactNode } from 'react';
import { InlineText } from '../parts/InlineText.tsx';
import { useViewText } from '../parts/ViewText.tsx';

/** One view on a page: the takeaway as its heading (the recipe's, else the view's own), a line on how to read it, then the view */
export function Block({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const own = useViewText();
  const shownNote = own.note ?? note;
  return (
    <section className="pm-block">
      <header className="pm-block-head">
        <h2 className="pm-block-q"><InlineText text={own.title ?? title} /></h2>
        {shownNote ? <p className="pm-block-note"><InlineText text={shownNote} /></p> : null}
      </header>
      {children}
    </section>
  );
}
