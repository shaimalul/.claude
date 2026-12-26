import type { PageView } from '../../core/pageTypes.ts';
import { SequenceDiagram } from '../parts/SequenceDiagram.tsx';
import { useMap } from '../useMap.ts';
import { Block } from './Block.tsx';

/** One story drawn in place, step by step: its question as the note */
export function FlowBlock({ view }: { view: PageView }) {
  const { spec } = useMap();
  const flow = spec.flows?.find(f => f.id === view.flow) ?? spec.flows?.[0];
  if (!flow) return null;
  return <Block title={flow.title} note={flow.question}><SequenceDiagram flow={flow} /></Block>;
}
