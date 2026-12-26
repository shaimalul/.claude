import { ActionIcon, Button, Kbd, Tabs, Tooltip } from '@mantine/core';
import { spotlight } from '@mantine/spotlight';
import { IconBrandGithub, IconSearch } from '@tabler/icons-react';
import { SCREENS } from '../core/page.ts';
import type { PageTab } from '../core/pageTypes.ts';
import { Search } from './Search.tsx';
import { useMap } from './useMap.ts';
import { VIEW_ICONS } from './viewIcons.ts';
import { RENDER } from './views/registry.tsx';
import { ScrollTab } from './views/ScrollTab.tsx';


function Actions() {
  const { spec } = useMap();
  const source = spec.meta.source;
  const sourceUrl = source?.url && source.sha ? `${source.url}/tree/${source.sha}` : source?.url;
  return (
    <div className="pm-actions">
      <Button variant="default" size="xs" leftSection={<IconSearch size={14} />} rightSection={<Kbd size="xs">⌘K</Kbd>} onClick={spotlight.open}>Search</Button>
      {sourceUrl ? (
        <Tooltip label={`Open ${source?.repo ?? 'the source'}`} withArrow>
          <ActionIcon component="a" href={sourceUrl} target="_blank" rel="noreferrer" variant="subtle" color="gray" size="lg" aria-label="Open the source repo"><IconBrandGithub size={18} /></ActionIcon>
        </Tooltip>
      ) : null}
    </div>
  );
}

/** The open tab's content: a full-screen view on its own, else its views stacked */
function TabContent({ tab }: { tab: PageTab }) {
  const [only] = tab.views;
  if (tab.views.length === 1 && only && SCREENS.includes(only.type)) return RENDER[only.type]({ view: only, picked: null, onPick: () => undefined });
  return <ScrollTab key={tab.name} tab={tab} />;
}

/** The frame: what this map is, one tab per tab of its page (no tab bar when there is one), search, and the source */
export function Shell() {
  const { spec, page, tab, setTab } = useMap();
  const current = page.find(t => t.name === tab) ?? page[0];
  const handleTab = (value: string | null) => { if (value) setTab(value); };
  return (
    <div className="pm-app">
      <header className="pm-bar">
        <div className="pm-brand">
          <h1 className="pm-brand-title" title={spec.meta.subject}>{spec.meta.title}</h1>
        </div>
        {page.length > 1 ? (
          <Tabs value={current?.name ?? null} onChange={handleTab} className="pm-tabs">
            <Tabs.List>
              {page.map(t => { const ViewIcon = VIEW_ICONS[t.views[0]?.type ?? 'answer']; return <Tabs.Tab key={t.name} value={t.name} leftSection={<ViewIcon size={16} stroke={1.75} />}>{t.name}</Tabs.Tab>; })}
            </Tabs.List>
          </Tabs>
        ) : <span />}
        <Actions />
      </header>
      <main className="pm-main">{current ? <TabContent tab={current} /> : null}</main>
      <Search />
    </div>
  );
}
