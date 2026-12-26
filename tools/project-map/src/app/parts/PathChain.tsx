import { UnstyledButton } from '@mantine/core';
import { IconArrowDown } from '@tabler/icons-react';
import { Fragment } from 'react';
import { chainOf } from '../../core/chain.ts';
import { countOf } from '../../core/units.ts';
import { useMap } from '../useMap.ts';

const NAMED = 3;

/** Where an item sits, top to bottom: each layer of its path with the items on it; the item itself lit, the rest open on a click */
export function PathChain({ id, onPick }: { id: string; onPick: (id: string) => void }) {
  const { spec } = useMap();
  const chain = chainOf(spec, id);
  if (chain.length < 2) return null;
  const label = (x: string) => spec.nodes.find(n => n.id === x)?.label ?? x;
  return (
    <section>
      <h3 className="pm-section-title">Where it sits</h3>
      <ol className="pm-chain">
        {chain.map((step, i) => {
          const layer = spec.layers.find(l => l.id === step.layer);
          const shown = step.ids.length > NAMED ? step.ids.slice(0, 2) : step.ids;
          return (
            <Fragment key={step.layer}>
              {i ? <li className="pm-chain-arrow" aria-hidden="true"><IconArrowDown size={14} /></li> : null}
              <li className="pm-chain-step">
                <span className="pm-chain-layer">{layer?.name}</span>
                <span className="pm-chain-items">
                  {shown.map(x => (x === id
                    ? <span key={x} className="pm-chain-self">{label(x)}</span>
                    : <UnstyledButton key={x} className="pm-chain-item pm-link" onClick={() => onPick(x)}>{label(x)}</UnstyledButton>))}
                  {step.ids.length > shown.length ? <span className="pm-muted">and {countOf(layer, step.ids.length - shown.length)} more</span> : null}
                </span>
              </li>
            </Fragment>
          );
        })}
      </ol>
    </section>
  );
}
