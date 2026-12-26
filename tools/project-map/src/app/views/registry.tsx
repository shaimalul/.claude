import type { ReactNode } from 'react';
import type { PageView, ViewType } from '../../core/pageTypes.ts';
import { ArchitectureBlock } from '../overview/ArchitectureBlock.tsx';
import { ComparisonBlock } from '../overview/ComparisonBlock.tsx';
import { CouplingBlock } from '../overview/CouplingBlock.tsx';
import { CrosstabBlock } from '../overview/CrosstabBlock.tsx';
import { FindingsList } from '../overview/FindingsList.tsx';
import { ChainBlock } from '../overview/ChainBlock.tsx';
import { FlowBlock } from '../overview/FlowBlock.tsx';
import { FlowsBlock } from '../overview/FlowsBlock.tsx';
import { HotspotsBlock } from '../overview/HotspotsBlock.tsx';
import { Lead } from '../overview/Lead.tsx';
import { PipelineBlock } from '../overview/PipelineBlock.tsx';
import { SizeBlock } from '../overview/SizeBlock.tsx';
import { SpreadBlock } from '../overview/SpreadBlock.tsx';
import { StackBlock } from '../overview/StackBlock.tsx';
import { StepsBlock } from '../overview/StepsBlock.tsx';
import { StorylineBlock } from '../overview/StorylineBlock.tsx';
import { TableBlock } from '../overview/TableBlock.tsx';
import { CatalogView } from './CatalogView.tsx';
import { FlowsView } from './FlowsView.tsx';
import { MapView } from './MapView.tsx';
import { PathsView } from './PathsView.tsx';

export interface ViewProps {
  view: PageView;
  /** The group whose panel is open beside the tab; the grid and the stack pick it */
  picked: string | null;
  onPick: (group: string | null) => void;
}

/** Every view type the page can draw; catalog, flows, paths, and map fill a tab on their own (SCREENS in page.ts) */
export const RENDER: Record<ViewType, (props: ViewProps) => ReactNode> = {
  answer: () => <Lead />,
  grid: p => <ArchitectureBlock picked={p.picked} onPick={p.onPick} isHeat={Boolean(p.view.heat)} />,
  stack: p => <StackBlock view={p.view} onPick={p.onPick} />,
  pipeline: () => <PipelineBlock />,
  matrix: p => <ComparisonBlock view={p.view} />,
  steps: () => <StepsBlock />,
  table: p => <TableBlock view={p.view} />,
  spread: p => <SpreadBlock view={p.view} />,
  crosstab: p => <CrosstabBlock view={p.view} />,
  storyline: p => <StorylineBlock view={p.view} />,
  findings: p => <FindingsList view={p.view} />,
  flow: p => <FlowBlock view={p.view} />,
  chain: p => <ChainBlock view={p.view} />,
  stories: () => <FlowsBlock />,
  bars: p => (p.view.of === 'size' ? <SizeBlock /> : <HotspotsBlock />),
  coupling: () => <CouplingBlock />,
  catalog: () => <CatalogView />,
  flows: () => <FlowsView />,
  paths: () => <PathsView />,
  map: () => <MapView />,
};
