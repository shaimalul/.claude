import type { Flow } from '../../core/spec.ts';
import type { PageView } from '../../core/pageTypes.ts';
import { InlineText } from '../parts/InlineText.tsx';
import { useMap } from '../useMap.ts';
import { Block } from './Block.tsx';

function Story({ flow }: { flow: Flow }) {
  const lane = (id: string) => flow.lanes.find(l => l.id === id)?.name ?? id;
  return (
    <section className="pm-story">
      <h3 className="pm-story-title">{flow.title}</h3>
      <p className="pm-story-q">{flow.question}</p>
      <ol className="pm-story-steps">
        {flow.steps.map((s, i) => (
          <li key={`${i}-${s.label}`} className={`pm-story-step pm-story-${s.kind}`}>
            <span className="pm-story-n">{i + 1}</span>
            <div>
              <span className="pm-story-who">{s.from === s.to ? lane(s.from) : `${lane(s.from)} → ${lane(s.to)}`}</span>
              <p className="pm-story-label"><InlineText text={s.label} /></p>
              <p className="pm-story-detail"><InlineText text={s.detail} /></p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** One or two stories told as numbered steps, who hands what to whom, side by side: today against the change */
export function StorylineBlock({ view }: { view: PageView }) {
  const { spec } = useMap();
  const flows = (view.flows ?? []).map(id => spec.flows?.find(f => f.id === id)).filter(f => f !== undefined);
  const title = flows.length === 2 ? 'Before and after' : flows[0]?.title ?? '';
  const note = flows.length === 2 ? 'The same story told twice, side by side.' : undefined;
  return (
    <Block title={title} {...(note ? { note } : {})}>
      <div className={flows.length === 2 ? 'pm-stories pm-stories-two' : 'pm-stories'}>{flows.map(f => <Story key={f.id} flow={f} />)}</div>
    </Block>
  );
}
