import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// One JS file and one CSS file with fonts inlined, so scripts/build.ts can fold the viewer into a single offline HTML page.
// The dev server has one fixed port: the e2e tests reuse it when it runs.
export const DEV_PORT = 5290;
export default defineConfig({
  plugins: [react()],
  server: { port: DEV_PORT, strictPort: true },
  // One chunk on purpose: the offline page inlines it, so the size warning is raised to the bundle's real size
  build: { assetsInlineLimit: 100_000_000, cssCodeSplit: false, chunkSizeWarningLimit: 2_000, rolldownOptions: { output: { codeSplitting: false } } },
});
