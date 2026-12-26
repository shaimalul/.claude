import { Button, CloseButton, Group, ScrollArea, Tabs, Text, ThemeIcon } from '@mantine/core';
import { IconCode, IconFocusCentered, IconPoint, IconRoute } from '@tabler/icons-react';
import type { MapNode } from '../../core/spec.ts';
import { useMap } from '../useMap.ts';
import { CodeView } from './CodeView.tsx';
import { ItemLinks } from './ItemLinks.tsx';
import { NodeDetails } from './NodeDetails.tsx';

function Head({ node, onClose, onFit }: { node: MapNode; onClose: () => void; onFit: () => void }) {
  const { spec, openFlow } = useMap();
  const layer = spec.layers.find(l => l.id === node.layer);
  const group = spec.groups?.find(g => g.id === node.group);
  const flow = spec.flows?.find(f => f.nodeIds?.includes(node.id));
  const KindIcon = node.code ? IconCode : IconPoint;
  return (
    <div className="pm-panel-head">
      <Group justify="space-between" wrap="nowrap" gap="xs">
        <span className="pm-crumbs pm-ellipsis">{[group?.name, layer?.name].filter(Boolean).join(' › ')}</span>
        <CloseButton size="sm" onClick={onClose} aria-label="Close the details" />
      </Group>
      <Group gap="sm" wrap="nowrap" align="flex-start" mt="xs">
        <ThemeIcon variant="default" size="lg" radius="md" aria-hidden="true"><KindIcon size={18} stroke={1.75} /></ThemeIcon>
        <div>
          <h2 className={node.code ? 'pm-name' : 'pm-name pm-name-text'}>{node.label}</h2>
          {node.subtitle && node.subtitle !== node.code?.file ? <Text size="sm" c="dimmed">{node.subtitle}</Text> : null}
        </div>
      </Group>
      <Group gap="xs" mt="md">
        {flow ? <Button size="xs" leftSection={<IconRoute size={14} />} onClick={() => openFlow(flow.id)}>Trace it step by step</Button> : null}
        <Button size="xs" variant="default" leftSection={<IconFocusCentered size={14} />} onClick={onFit}>Fit its path</Button>
      </Group>
    </div>
  );
}

/** Everything about the picked item, most useful first: what it is, what it calls and what calls it, its real code, its whole path */
export function DetailPanel({ node, path, onPick, onClose, onFit }: { node: MapNode; path: Set<string>; onPick: (id: string) => void; onClose: () => void; onFit: () => void }) {
  const { spec } = useMap();
  const calls = new Set(spec.edges.filter(e => e.from === node.id).map(e => e.to));
  const callers = new Set(spec.edges.filter(e => e.to === node.id).map(e => e.from));
  const rest = new Set([...path].filter(id => id !== node.id));
  return (
    <ScrollArea className="pm-panel" type="auto" scrollbars="y">
      <Head node={node} onClose={onClose} onFit={onFit} />
      <Tabs defaultValue="overview" keepMounted={false} className="pm-panel-body">
        <Tabs.List>
          <Tabs.Tab value="overview">Overview</Tabs.Tab>
          {node.code ? <Tabs.Tab value="code">Code</Tabs.Tab> : null}
          <Tabs.Tab value="path">Path · {rest.size}</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="overview" pt="sm">
          <NodeDetails node={node} />
          <ItemLinks title="Calls" ids={calls} onPick={onPick} />
          <ItemLinks title="Called by" ids={callers} onPick={onPick} />
        </Tabs.Panel>
        {node.code ? <Tabs.Panel value="code" pt="md"><CodeView code={node.code} {...(node.link ? { link: node.link } : {})} /></Tabs.Panel> : null}
        <Tabs.Panel value="path" pt="sm"><ItemLinks ids={rest} onPick={onPick} /></Tabs.Panel>
      </Tabs>
    </ScrollArea>
  );
}
