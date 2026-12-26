import 'react';

// CSS variables components pass through style; the stylesheet reads them.
declare module 'react' {
  interface CSSProperties {
    '--pm-col'?: string | number;
    '--pm-row'?: string | number;
    '--pm-span'?: number;
    '--pm-v'?: number;
    '--pm-canvas-h'?: string;
    '--pm-share'?: number;
  }
}
