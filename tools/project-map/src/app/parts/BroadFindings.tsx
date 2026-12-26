import { UnstyledButton } from '@mantine/core';
import { IconAlertCircle, IconAlertTriangle, IconInfoCircle } from '@tabler/icons-react';
import { tabWith } from '../../core/page.ts';
import type { Finding } from '../../core/spec.ts';
import { useMap } from '../useMap.ts';

const ICONS = { risk: IconAlertTriangle, warn: IconAlertCircle, info: IconInfoCircle };

/** The findings about most of the map, said once above it instead of as a mark on every row; each opens the Findings tab */
export function BroadFindings({ findings }: { findings: Finding[] }) {
  const { page, setTab } = useMap();
  const findingsTab = tabWith(page, 'findings');
  if (!findings.length) return null;
  return (
    <p className="pm-broad">
      <span className="pm-broad-label">True almost everywhere:</span>
      {findings.map(f => {
        const SeverityIcon = ICONS[f.severity];
        return (
          <UnstyledButton key={f.id} className={`pm-mark pm-mark-${f.severity} pm-broad-item`} disabled={!findingsTab} onClick={() => setTab(findingsTab ?? '')}>
            <SeverityIcon size={13} stroke={2} aria-label={f.severity} />{f.title}
          </UnstyledButton>
        );
      })}
    </p>
  );
}
