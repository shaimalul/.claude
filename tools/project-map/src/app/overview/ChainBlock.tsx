import { UnstyledButton } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import { Fragment, useState } from 'react';
import type { PageView } from '../../core/pageTypes.ts';
import type { FlowStep } from '../../core/spec.ts';
import { InlineText } from '../parts/InlineText.tsx';
import { useMap } from '../useMap.ts';
import { Block } from './Block.tsx';

// A card face holds plain words; a route, a snake_case or Class#method name moves to the detail under the row
const isPlain = (label: string) => !/[/_#{}()]|::|[a-z][A-Z]/.test(label);
/** A plain face for a step whose label is code: what it does to whom, from its kind and its lanes */
const SELF: Record<FlowStep['kind'], string> = { in: 'Receives the request', auth: 'Checks the caller', call: 'Does the work', out: 'Sends', back: 'Answers', error: 'Fails', note: 'Note' };
const faceOf = (s: FlowStep, lane: (id: string) => string) => {
  if (s.from === s.to) return SELF[s.kind];
  return s.kind === 'back' ? `Answers ${lane(s.to)}` : `${KIND_NAMES[s.kind]} ${lane(s.to)}`;
};
const KIND_NAMES: Record<FlowStep['kind'], string> = { in: 'Reaches', auth: 'Checks the caller at', call: 'Calls', out: 'Sends to', back: 'Answers', error: 'Fails at', note: 'Note' };

/** One request as a row of numbered cards: who hands what to whom, in a few words; a card opens its detail below the row */
export function ChainBlock({ view }: { view: PageView }) {
  const { spec } = useMap();
  const flow = spec.flows?.find(f => f.id === view.flow) ?? spec.flows?.[0];
  const [open, setOpen] = useState<number | null>(null);
  if (!flow) return null;
  const lane = (id: string) => flow.lanes.find(l => l.id === id)?.name ?? id;
  const step = open === null ? undefined : flow.steps[open];
  return (
    <Block title={flow.title} note={`${flow.steps.length} steps in order. Click a step to read what happens.`}>
      <ol className="pm-chainrow">
        {flow.steps.map((s, i) => (
          <Fragment key={`${i}-${s.label}`}>
            <li>
              <UnstyledButton className={`pm-hit pm-chainrow-step pm-chainrow-${s.kind}`} aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                <span className="pm-chainrow-n">{i + 1}</span>
                <span className="pm-chainrow-text">
                  <span className="pm-chainrow-who">{s.from === s.to ? lane(s.from) : `${lane(s.from)} → ${lane(s.to)}`}</span>
                  <span className="pm-chainrow-label">{isPlain(s.label) ? <InlineText text={s.label} /> : faceOf(s, lane)}</span>
                </span>
                <IconChevronDown className="pm-hit-chev pm-disclose-chev" size={14} aria-hidden="true" />
              </UnstyledButton>
            </li>
          </Fragment>
        ))}
      </ol>
      {step ? <div className="pm-chainrow-detail" role="status"><p><InlineText text={step.detail} /></p>{isPlain(step.label) ? null : <code className="pm-inline-code">{step.label}</code>}</div> : null}
    </Block>
  );
}
