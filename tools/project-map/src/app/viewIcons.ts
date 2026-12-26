import { IconAlertTriangle, IconChartBar, IconChartDots3, IconTimelineEvent, IconCode, IconColumns3, IconGridDots, IconLayoutDashboard, IconLayoutRows, IconList, IconListNumbers, IconRoute, IconSitemap, IconStack2, IconTable, IconTableOptions, type Icon } from '@tabler/icons-react';
import type { ViewType } from '../core/pageTypes.ts';

/** One icon per view, from the one icon family the app uses; a tab shows the icon of its first view */
export const VIEW_ICONS: Record<ViewType, Icon> = {
  answer: IconLayoutDashboard, grid: IconGridDots, stack: IconStack2, pipeline: IconColumns3, matrix: IconTableOptions, steps: IconListNumbers,
  table: IconTable, spread: IconChartBar, crosstab: IconChartDots3, storyline: IconTimelineEvent, findings: IconAlertTriangle, flow: IconRoute, chain: IconRoute, stories: IconRoute, bars: IconChartBar, coupling: IconLayoutRows,
  catalog: IconList, flows: IconRoute, paths: IconCode, map: IconSitemap,
};
