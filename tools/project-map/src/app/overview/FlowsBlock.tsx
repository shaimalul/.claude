import { Button, NavLink } from '@mantine/core';
import { IconChevronRight, IconRoute } from '@tabler/icons-react';
import { tabWith } from '../../core/page.ts';
import { useMap } from '../useMap.ts';
import { Block } from './Block.tsx';

const TOP = 6;

/** The questions this map answers step by step; each opens its story */
export function FlowsBlock() {
  const { spec, page, openFlow, setTab } = useMap();
  const flowsTab = tabWith(page, 'flows');
  const flows = spec.flows ?? [];
  return (
    <Block title={flows.length === 1 ? 'One story, step by step' : `${flows.length} stories, step by step`} note="Each one follows a single request or event from start to end.">
      <div className="pm-frame">
        {flows.slice(0, TOP).map(f => (
          <NavLink key={f.id} className="pm-row-link" label={f.question} description={f.title} leftSection={<IconRoute size={16} stroke={1.5} />}
            rightSection={<IconChevronRight size={14} stroke={1.5} />} onClick={() => openFlow(f.id)} />
        ))}
      </div>
      {flows.length > TOP && flowsTab ? <Button variant="subtle" size="xs" w="fit-content" rightSection={<IconChevronRight size={14} />} onClick={() => setTab(flowsTab)}>All {flows.length} stories</Button> : null}
    </Block>
  );
}
