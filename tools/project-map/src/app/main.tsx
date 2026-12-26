import '@mantine/core/styles.css';
import '@mantine/spotlight/styles.css';
import '@xyflow/react/dist/style.css';
import './app.css';
import './map.css';
import './content.css';
import './flows.css';
import './grid.css';
import './views.css';
import { MantineProvider } from '@mantine/core';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { COLORS } from '../core/palette.ts';
import { loadSpec } from './loadSpec.ts';
import { MapProvider } from './MapState.tsx';
import { Shell } from './Shell.tsx';
import { theme } from './theme.ts';

const root = document.getElementById('root');
if (!root) throw new Error('index.html needs <div id="root">');
// The palette is the one source of color: the stylesheet reads it as --pm-* variables
Object.entries(COLORS).forEach(([name, value]) => document.documentElement.style.setProperty(`--pm-${name.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}`, value));

loadSpec().then(spec => {
  document.title = spec.meta.title;
  createRoot(root).render(
    <StrictMode>
      <MantineProvider theme={theme} forceColorScheme="dark">
        <MapProvider spec={spec}><Shell /></MapProvider>
      </MantineProvider>
    </StrictMode>,
  );
}).catch((error: unknown) => { root.textContent = `This map could not load: ${error instanceof Error ? error.message : String(error)}`; });
