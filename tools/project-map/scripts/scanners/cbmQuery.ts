import { execFileSync } from 'node:child_process';

// codebase-memory-mcp reads 60+ languages. PM_CBM names the command (a wrapper when CBM runs in a sandbox); default: on PATH.
const CBM = process.env.PM_CBM ?? 'codebase-memory-mcp';
export function run(args: string[]): string {
  try {
    return execFileSync(CBM, ['cli', '--quiet', ...args], { encoding: 'utf8', maxBuffer: 1 << 30 });
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') throw new Error(`${CBM} not found: install codebase-memory-mcp, or set PM_CBM to its path`);
    throw error;
  }
}
export const lineOf = (value: string, fallback = 1) => { const n = Number(value); return Number.isFinite(n) && n > 0 ? n : fallback; };
export const projectOf = (root: string) => root.replace(/^\//, '').replace(/[/.]/g, '-');

export function rows(project: string, query: string): string[][] {
  const out: string[][] = [];
  let cursor: string | undefined;
  do {
    const page = JSON.parse(run(['query_graph', '--project', project, '--format', 'json', '--max-rows', '20000', '--query', query, ...(cursor ? ['--cursor', cursor] : [])]));
    out.push(...page.rows);
    cursor = page.has_more ? page.next_cursor ?? page.next : undefined;
  } while (cursor);
  return out;
}

const CHUNK = 150;
export const quoted = (ids: string[]) => `[${ids.map(id => `'${id.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`).join(', ')}]`;
export const chunks = <T>(items: T[]) => Array.from({ length: Math.ceil(items.length / CHUNK) }, (_, i) => items.slice(i * CHUNK, (i + 1) * CHUNK));
