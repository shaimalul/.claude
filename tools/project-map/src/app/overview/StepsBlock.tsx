import { UnstyledButton } from '@mantine/core';
import { IconCheck, IconCircle, IconPlayerPlayFilled } from '@tabler/icons-react';
import { SHOW_LABELS } from '../../core/page.ts';
import type { Status, TimelineItem } from '../../core/spec.ts';
import { InlineText } from '../parts/InlineText.tsx';
import { useMap } from '../useMap.ts';
import { Block } from './Block.tsx';

const ICONS: Record<Status, typeof IconCheck> = { done: IconCheck, now: IconPlayerPlayFilled, next: IconCircle, later: IconCircle };
const STATUS_NAMES: Record<Status, string> = { done: 'Done', now: 'In progress', next: 'Next', later: 'Later' };

function Step({ item }: { item: TimelineItem }) {
  const { explorer, show } = useMap();
  const StatusIcon = ICONS[item.status];
  const canShow = Boolean(explorer && item.nodeIds?.length);
  const isOwnWhen = item.when.toLowerCase() !== STATUS_NAMES[item.status].toLowerCase();
  return (
    <li className={`pm-step pm-step-${item.status}`}>
      <span className="pm-step-dot" aria-hidden="true"><StatusIcon size={10} /></span>
      <span className="pm-step-meta"><span>{STATUS_NAMES[item.status]}</span>{isOwnWhen ? <span className="pm-step-when">{item.when}</span> : null}</span>
      <h3 className="pm-step-title">{item.title}</h3>
      {item.text ? <p className="pm-step-text"><InlineText text={item.text} /></p> : null}
      {canShow && explorer ? <UnstyledButton className="pm-step-show pm-link" onClick={() => show({ type: 'set', ids: item.nodeIds ?? [], label: item.title })}>{SHOW_LABELS[explorer.kind]}</UnstyledButton> : null}
    </li>
  );
}

/** The steps left to right, one short card each, with where things stand: the step in progress is the one lit */
export function StepsBlock() {
  const { spec } = useMap();
  const items = spec.timeline?.items ?? [];
  const done = items.filter(i => i.status === 'done').length;
  const now = items.find(i => i.status === 'now');
  const title = spec.meta.kind === 'plan' ? `${done} of ${items.length} phases done` : spec.timeline?.title ?? 'The steps';
  return (
    <Block title={title} {...(now ? { note: `Now: ${now.title}. ${done} of ${items.length} done.` } : {})}>
      <ol className="pm-steps">{items.map(item => <Step key={item.id} item={item} />)}</ol>
    </Block>
  );
}
