import type { CSSProperties } from 'react';
import type { Flow, FlowStep, StepKind } from '../../core/spec.ts';
import { InlineText } from './InlineText.tsx';

const KIND_NAMES: Record<StepKind, string> = { in: 'In', auth: 'Auth', call: 'Call', out: 'Out', back: 'Back', error: 'Error', note: 'Note' };

function Arrow({ step, lanes, row }: { step: FlowStep; lanes: string[]; row: number }) {
  const [a, b] = [lanes.indexOf(step.from), lanes.indexOf(step.to)];
  // A step inside one lane spans to its neighbour so its label has room
  const self = a === b;
  const lo = self ? Math.min(a, lanes.length - 2) : Math.min(a, b);
  const hi = self ? lo + 1 : Math.max(a, b);
  const style: CSSProperties = { '--pm-col': `${lo + 2} / ${hi + 3}`, '--pm-row': row, '--pm-span': hi - lo + 1 };
  const classes = ['pm-arrow', `pm-arrow-${step.kind}`, b < a ? 'pm-arrow-back' : '', self ? 'pm-arrow-self' : ''].join(' ');
  return (
    <div className={classes} style={style}>
      <span className="pm-arrow-label">{step.label}</span>
      <span className="pm-arrow-line" aria-hidden="true" />
    </div>
  );
}

/** One flow as a sequence diagram: a column per lane, a row per step, and what happens on the right */
export function SequenceDiagram({ flow }: { flow: Flow }) {
  const lanes = flow.lanes.map(l => l.id);
  const grid: CSSProperties = { '--pm-span': lanes.length };
  return (
    <div className="pm-seq" style={grid} role="table" aria-label={flow.title}>
      <span className="pm-seq-head" />
      {flow.lanes.map(l => <span key={l.id} className="pm-seq-head">{l.name}</span>)}
      <span className="pm-seq-head pm-seq-head-text">What happens</span>
      {flow.lanes.map((l, i) => <span key={`life-${l.id}`} className="pm-lifeline" style={{ '--pm-col': i + 2, '--pm-row': `2 / ${flow.steps.length + 2}` }} aria-hidden="true" />)}
      {flow.steps.flatMap((s, i) => {
        const key = `${i}-${s.from}-${s.to}`;
        return [
          <span key={`n-${key}`} className="pm-seq-n" style={{ '--pm-row': i + 2 }}>{i + 1}</span>,
          <Arrow key={`a-${key}`} step={s} lanes={lanes} row={i + 2} />,
          <p key={`d-${key}`} className="pm-seq-detail" style={{ '--pm-row': i + 2 }}><span className={`pm-kind pm-kind-${s.kind}`}>{KIND_NAMES[s.kind]}</span> <InlineText text={s.detail} /></p>,
        ];
      })}
    </div>
  );
}
