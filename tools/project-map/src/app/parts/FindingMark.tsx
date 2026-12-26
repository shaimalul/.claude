import { IconAlertCircle, IconAlertTriangle, IconInfoCircle } from '@tabler/icons-react';
import type { FindingMark as Mark } from '../../core/overview.ts';
import type { Severity } from '../../core/spec.ts';

const ICONS = { risk: IconAlertTriangle, warn: IconAlertCircle, info: IconInfoCircle };
const WORDS: Record<Severity, string> = { risk: 'a risk', warn: 'one to watch', info: 'a note' };

/** How many findings are about these items, drawn in the worst one's icon: red only for a risk */
export function FindingMark({ mark }: { mark: Mark }) {
  const SeverityIcon = ICONS[mark.worst];
  const label = `${mark.count === 1 ? '1 finding' : `${mark.count} findings`}, the worst ${WORDS[mark.worst]}`;
  return (
    <span className={`pm-mark pm-mark-${mark.worst}`} title={label} aria-label={label} role="img">
      <SeverityIcon size={13} stroke={2} aria-hidden="true" />{mark.count}
    </span>
  );
}
