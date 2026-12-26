import { Anchor, Text } from '@mantine/core';
import { IconAlertCircle, IconPoint } from '@tabler/icons-react';
import { InlineText } from '../parts/InlineText.tsx';
import { useMap } from '../useMap.ts';

/** The answer first: the lead, then the two or three facts not to miss, each in its own bounded tile, and where it was read from */
export function Lead() {
  const { spec } = useMap();
  const source = spec.meta.source;
  return (
    <header className="pm-lead">
      <p className="pm-lead-text"><InlineText text={spec.summary.lead} /></p>
      {spec.summary.points.length ? (
        <ul className="pm-points">
          {spec.summary.points.map(p => {
            const PointIcon = p.tone === 'warn' ? IconAlertCircle : IconPoint;
            return (
              <li key={p.title} className={p.tone === 'warn' ? 'pm-point pm-point-warn' : 'pm-point'}>
                <h3 className="pm-point-title"><PointIcon className="pm-point-icon" size={16} aria-label={p.tone === 'warn' ? 'Caution' : undefined} aria-hidden={p.tone !== 'warn'} />{p.title}</h3>
                <p className="pm-point-text"><InlineText text={p.text} /></p>
              </li>
            );
          })}
        </ul>
      ) : null}
      {source?.url ? (
        <Text size="xs" c="dimmed">
          Read from <Anchor href={source.sha ? `${source.url}/tree/${source.sha}` : source.url} target="_blank" size="xs" className="pm-link">{source.repo ?? source.url}{source.sha ? ` at ${source.sha.slice(0, 7)}` : ''}</Anchor> on {spec.meta.generated}
        </Text>
      ) : null}
    </header>
  );
}
