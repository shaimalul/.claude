// Small Markdown readers for plan files: sections by heading, pipe tables, and backticked paths in bullets.

/** The text under each `## Heading`, keyed by heading */
export function sections(text: string): Map<string, string> {
  const out = new Map<string, string>();
  let current = '';
  text.split('\n').forEach(line => {
    const head = /^##\s+(.+?)\s*$/.exec(line);
    if (head) current = head[1];
    else if (current) out.set(current, `${out.get(current) ?? ''}${line}\n`);
  });
  return out;
}

/** Rows of the first pipe table in a block, as cells with Markdown links and backticks removed */
export function table(block = ''): string[][] {
  const rows = block.split('\n').filter(l => l.trim().startsWith('|') && !/^\|\s*-+/.test(l.trim()));
  const clean = (cell: string) => cell.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*]/g, '').trim();
  return rows.slice(1).map(r => r.trim().replace(/^\||\|$/g, '').split('|').map(clean));
}

/** Paths a bullet list names first, in backticks or plain: "- src/a.ts - why" gives src/a.ts */
export function bulletPaths(block = ''): string[] {
  return block.split('\n').map(l => /^\s*-\s+`?([^\s`]+)`?/.exec(l)?.[1]).filter((p): p is string => Boolean(p && /[/.]/.test(p)));
}

/** The first paragraph of a block, on one line */
export const firstParagraph = (block = '') => block.trim().split(/\n\s*\n/)[0]?.replace(/\s+/g, ' ') ?? '';
