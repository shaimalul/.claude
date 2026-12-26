// The house colors, every one from Radix Colors' dark scales (MIT, radix-ui/colors src/dark.ts), so they read as one family:
// slate for the neutrals (step 1 ground, 2 surface, 3 raised, 6 and 7 rules, 9 quiet marks, 11 muted text, 12 ink), and the
// same step 11 of each hue for text that carries a meaning. Each hue has one meaning: amber is the one accent (the key
// fact, the pick, the step in progress, what is selected), tomato a risk, blue a link and nothing else. Step 3 is the tint.
// CSS reads them as --pm-* variables.
export const COLORS = {
  ground: '#111113', surface: '#18191b', raised: '#212225', rule: '#363a3f', ruleStrong: '#43484e',
  ink: '#edeef0', muted: '#b0b4ba', soft: '#696e77',
  accent: '#ffca16', onAccent: '#111113', accentTint: '#302008',
  link: '#70b8ff', risk: '#ff977d',
 
  codeGround: '#0c0c0e', codeKeyword: '#baa7ff', codeString: '#71d083', codeNumber: '#ffca16', codeFunction: '#75c7f0', codeType: '#58d5ba', codeComment: '#b0b4ba',
} as const;

/** Chart categories only, never for layers or steps, whose order is shown by position: Radix sky, grass, violet, mint at step 11 */
export const SERIES = ['#75c7f0', '#71d083', '#baa7ff', '#58d5ba'];

const channel = (hex: string, i: number) => {
  const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);

/** WCAG contrast ratio between two #rrggbb colors */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function hueSector(r: number, g: number, b: number, max: number, d: number): number {
  if (max === r) return ((g - b) / d) % 6;
  if (max === g) return (b - r) / d + 2;
  return (r - g) / d + 4;
}

/** Hue in degrees of a #rrggbb color */
export function hue(hex: string): number {
  const [r, g, b] = [0, 1, 2].map(i => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return 0;
  return (hueSector(r, g, b, max, d) * 60 + 360) % 360;
}

