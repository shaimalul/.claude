import { crosstabOf, patternsOf } from '../../core/factViews.ts';
import type { PageView } from '../../core/pageTypes.ts';
import { countOf } from '../../core/units.ts';
import { useMap } from '../useMap.ts';
import { Block } from './Block.tsx';

const NAMED = 3;

/** Which items hold which entries of a list fact; items with the same entries share one row, so the pattern shows, not the noise */
export function CrosstabBlock({ view }: { view: PageView }) {
  const { spec } = useMap();
  const layer = spec.layers.find(l => l.id === view.layer);
  const nodes = spec.nodes.filter(n => n.layer === layer?.id);
  const table = crosstabOf(nodes, view.fact ?? '');
  const rows = patternsOf(table);
  const [top] = rows;
  const name = (id: string) => spec.nodes.find(n => n.id === id)?.label ?? id;
  const title = top ? `${top.ids.length} of ${countOf(layer, nodes.length)} share one set of ${view.fact?.toLowerCase()}` : `${view.fact}`;
  return (
    <Block title={title} note={`Each row is a set of ${countOf(layer, 2).split(' ')[1]} with the same ${view.fact?.toLowerCase()}; a dot marks each one they hold.`}>
      <div className="pm-frame pm-arch-scroll">
        <table className="pm-xtab">
          <thead><tr><th scope="col">{layer?.name}</th>{table.columns.map(c => <th key={c} scope="col"><span className="pm-xtab-col">{c}</span></th>)}</tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.has.join('|') || 'none'}>
                <th scope="row">
                  <span className="pm-xtab-count">{countOf(layer, r.ids.length)}</span>
                  <span className="pm-xtab-names">{r.ids.slice(0, NAMED).map(name).join(', ')}{r.ids.length > NAMED ? ` and ${r.ids.length - NAMED} more` : ''}</span>
                </th>
                {r.has.length ? table.columns.map(c => <td key={c}>{r.has.includes(c) ? <span className="pm-xtab-dot" role="img" aria-label={`holds ${c}`} /> : null}</td>) : <td colSpan={table.columns.length} className="pm-xtab-none">None</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Block>
  );
}
