import { NavLink, ScrollArea, Stack, Text, Title } from '@mantine/core';
import { IconRoute } from '@tabler/icons-react';
import { SequenceDiagram } from '../parts/SequenceDiagram.tsx';
import { ShowButton } from '../parts/ShowButton.tsx';
import { useMap } from '../useMap.ts';

/** Every flow in a list; the picked one drawn step by step */
export function FlowsView() {
  const { spec, flowId, openFlow } = useMap();
  const flows = spec.flows ?? [];
  const flow = flows.find(f => f.id === flowId) ?? flows[0];
  if (!flow) return null;
  return (
    <div className="pm-catalog">
      <ScrollArea type="auto" scrollbars="y" className="pm-catalog-list">
        <Stack gap={2} p="md">
          <Text size="sm" c="dimmed">{flows.length === 1 ? 'One story' : `${flows.length} stories`}, each following one request or event from start to end.</Text>
          {flows.map(f => <NavLink key={f.id} className="pm-row-link" active={f.id === flow.id} label={f.title} description={f.question} leftSection={<IconRoute size={16} stroke={1.5} />} onClick={() => openFlow(f.id)} py={6} />)}
        </Stack>
      </ScrollArea>
      <ScrollArea type="auto">
        <Stack gap="sm" p="xl">
          <Title order={2} fz="h3">{flow.title}</Title>
          <Text c="dimmed" className="pm-measure">{flow.question}</Text>
          <SequenceDiagram flow={flow} />
          <ShowButton focus={{ type: 'set', ids: flow.nodeIds ?? [], label: flow.title }} />
        </Stack>
      </ScrollArea>
    </div>
  );
}
