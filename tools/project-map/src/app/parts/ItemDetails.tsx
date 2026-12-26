import { Button, Group, Text, UnstyledButton } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconChevronDown, IconCode, IconExternalLink, IconRoute } from '@tabler/icons-react';
import { isTechnical } from '../../core/inline.ts';
import type { MapNode } from '../../core/spec.ts';
import { useMap } from '../useMap.ts';
import { CodeView } from './CodeView.tsx';
import { InlineText } from './InlineText.tsx';
import { PathChain } from './PathChain.tsx';
import { ShowButton } from './ShowButton.tsx';

const MAX_FACTS = 6;
const isRaw = (value: string) => isTechnical(value) || /\(\)|::/.test(value);

/** The code, the file, and every raw fact, behind one control: details a reader asks for, never the first thing they see; the editor is built only when opened */
function Source({ node }: { node: MapNode }) {
  const [isOpen, { toggle }] = useDisclosure(false);
  const raw = (node.facts ?? []).filter(([, v]) => isRaw(v));
  if (!node.code && !raw.length && !node.link) return null;
  return (
    <section>
      <UnstyledButton className="pm-hit pm-disclose" aria-expanded={isOpen} onClick={toggle}>
        <IconCode size={16} aria-hidden="true" />
        <span>{node.code ? 'Show the code' : 'Show the source'}</span>
        <IconChevronDown className="pm-hit-chev pm-disclose-chev" size={14} aria-hidden="true" />
      </UnstyledButton>
      {isOpen ? (
        <div className="pm-disclose-body">
          {raw.length ? <dl className="pm-facts">{raw.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="pm-mono pm-break">{v}</dd></div>)}</dl> : null}
          {node.code ? <CodeView code={node.code} {...(node.link ? { link: node.link } : {})} /> : null}
          {node.link && !node.code ? <Button size="xs" variant="subtle" color="gray" leftSection={<IconExternalLink size={14} />} component="a" href={node.link} target="_blank" rel="noreferrer">Open the source</Button> : null}
        </div>
      ) : null}
    </section>
  );
}

/** One item, most useful first: what it is and does, where it sits, its key facts, one action; the code and raw facts folded away */
export function ItemDetails({ node, onPick }: { node: MapNode; onPick?: (id: string) => void }) {
  const { spec, openFlow, toggle } = useMap();
  const flow = spec.flows?.find(f => f.nodeIds?.includes(node.id));
  const facts = (node.facts ?? []).filter(([, v]) => !isRaw(v)).slice(0, MAX_FACTS);
  const sub = node.subtitle && !isTechnical(node.subtitle) ? node.subtitle : undefined;
  return (
    <div className="pm-item">
      <div>
        <h2 className={node.code ? 'pm-name' : 'pm-name pm-name-text'}>{node.label}</h2>
        {sub ? <Text c="dimmed" mt={4}><InlineText text={sub} /></Text> : null}
      </div>
      <Group gap="xs">
        {flow ? <Button size="xs" leftSection={<IconRoute size={14} />} onClick={() => openFlow(flow.id)}>Trace it step by step</Button> : null}
        <ShowButton focus={{ type: 'node', id: node.id }} />
      </Group>
      {facts.length ? <dl className="pm-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd><InlineText text={v} /></dd></div>)}</dl> : null}
      {node.sections?.map(s => (
        <section key={s.title}>
          <h3 className="pm-section-title">{s.title}</h3>
          {s.text ? <Text size="sm"><InlineText text={s.text} /></Text> : null}
          {s.items ? <ul className="pm-plain-list">{s.items.map(i => <li key={i}><InlineText text={i} /></li>)}</ul> : null}
        </section>
      ))}
      <PathChain id={node.id} onPick={onPick ?? toggle} />
      <Source node={node} />
    </div>
  );
}
