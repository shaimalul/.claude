import { Anchor, Button, Group, Text, UnstyledButton } from '@mantine/core';
import { IconAlertCircle, IconAlertTriangle, IconChevronDown, IconChevronRight, IconInfoCircle } from '@tabler/icons-react';
import { useState } from 'react';
import type { PageView } from '../../core/pageTypes.ts';
import type { Finding, Severity } from '../../core/spec.ts';
import { InlineText } from '../parts/InlineText.tsx';
import { ShowButton } from '../parts/ShowButton.tsx';
import { useMap } from '../useMap.ts';
import { Block } from './Block.tsx';

const ORDER: Severity[] = ['risk', 'warn', 'info'];
const ICONS = { risk: IconAlertTriangle, warn: IconAlertCircle, info: IconInfoCircle };
const NOUNS: Record<Severity, [string, string]> = { risk: ['risk', 'risks'], warn: ['to watch', 'to watch'], info: ['note', 'notes'] };

function Item({ finding, isOpen, onToggle }: { finding: Finding; isOpen: boolean; onToggle: () => void }) {
  const SeverityIcon = ICONS[finding.severity];
  return (
    <li className={`pm-frow pm-frow-${finding.severity}`}>
      <UnstyledButton className="pm-frow-head" aria-expanded={isOpen} onClick={onToggle}>
        <SeverityIcon className="pm-finding-icon" size={18} aria-label={finding.severity} />
        <span className="pm-frow-text">
          <span className="pm-frow-title">{finding.title}</span>
          <span className="pm-so"><span className="pm-so-label">Do:</span><span><InlineText text={finding.so} /></span></span>
        </span>
        <span className="pm-frow-more">{isOpen ? 'Less' : 'Why'}<IconChevronDown className="pm-frow-chev" size={14} aria-hidden="true" /></span>
      </UnstyledButton>
      {isOpen ? (
        <div className="pm-frow-body">
          <Text size="md"><InlineText text={finding.what} /></Text>
          <Group gap="sm" mt="xs">
            {finding.where ? <Anchor size="xs" ff="monospace" {...(finding.link ? { href: finding.link, target: '_blank' } : {})}>{finding.where}</Anchor> : null}
            <ShowButton focus={{ type: 'set', ids: finding.nodeIds, label: finding.title }} size="compact-xs" />
          </Group>
        </div>
      ) : null}
    </li>
  );
}


/** Findings worst first, one line each; a click opens what it is and what to do. With a limit, the worst few and a way to the rest */
export function FindingsList({ view }: { view: PageView }) {
  const { spec, page, tab, setTab } = useMap();
  const all = [...(spec.findings ?? [])].sort((a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity));
  const [open, setOpen] = useState<string | null>(null);
  const [isAll, setIsAll] = useState(false);
  const shown = view.limit && !isAll ? all.slice(0, view.limit) : all;
  const fullTab = page.find(t => t.name !== tab && t.views.some(v => v.type === 'findings' && !v.limit))?.name;
  const handleMore = () => (fullTab ? setTab(fullTab) : setIsAll(true));
  return (
    <Block title={all.length === 1 ? '1 thing to know before a change' : `${all.length} things to know before a change`} note={`Worst first. Each says what to do; click Why for the evidence.`}>
      {ORDER.map(sev => {
        const own = shown.filter(f => f.severity === sev);
        if (!own.length) return null;
        return (
          <section key={sev} className="pm-fgroup">
            <h3 className={`pm-fgroup-title pm-fgroup-${sev}`}>{own.length} {NOUNS[sev][own.length === 1 ? 0 : 1]}</h3>
            <ul className="pm-flist">{own.map(f => <Item key={f.id} finding={f} isOpen={open === f.id} onToggle={() => setOpen(open === f.id ? null : f.id)} />)}</ul>
          </section>
        );
      })}
      {shown.length < all.length ? <Button variant="subtle" size="xs" w="fit-content" rightSection={<IconChevronRight size={14} />} onClick={handleMore}>All {all.length} findings</Button> : null}
    </Block>
  );
}
