import { createTheme, type MantineColorsTuple } from '@mantine/core';
import { COLORS } from '../core/palette.ts';

// Radix amber dark, light to dark; [5] is the accent the app uses for what is selected
const amber: MantineColorsTuple = ['#ffe7b3', '#ffd60a', '#ffca16', '#ffc53d', '#ffc53d', COLORS.accent, '#8f6424', '#714f19', '#5c3d05', '#4d3000'];
// Mantine's dark scale from Radix slate: [0] text, [2] dimmed text, [4] and [5] borders, [6] fields, [7] the page
const dark: MantineColorsTuple = [COLORS.ink, COLORS.muted, COLORS.muted, COLORS.soft, COLORS.ruleStrong, COLORS.rule, COLORS.surface, COLORS.ground, '#0c0c0e', '#08080a'];

// One type scale, each step 1.25 times the last: 13 labels, 14 data and UI, 16 reading text, 20 view headings, 25 the answer
export const theme = createTheme({
  primaryColor: 'amber',
  primaryShade: 5,
  autoContrast: true,
  luminanceThreshold: 0.3,
  colors: { amber, dark },
  fontFamily: '"IBM Plex Sans", system-ui, sans-serif',
  fontFamilyMonospace: '"IBM Plex Mono", ui-monospace, monospace',
  fontSizes: { xs: '0.8125rem', sm: '0.875rem', md: '1rem', lg: '1.25rem', xl: '1.5625rem' },
  lineHeights: { xs: '1.5', sm: '1.5', md: '1.5', lg: '1.3', xl: '1.25' },
  headings: { fontFamily: '"IBM Plex Sans", system-ui, sans-serif', fontWeight: '600' },
  defaultRadius: 'md',
  cursorType: 'pointer',
});
