import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { aliasTarget, type Call } from './cbmWalk.ts';
import { chunks, quoted, rows } from './cbmQuery.ts';

const BINDS = /\brequire\(|^\s*import\b/;

/** Whether a symbol's first line binds an imported name (`const { x } = require(...)`) rather than defining code */
export function bindingCheck(root: string): (file: string, line: number) => boolean {
  const lines = new Map<string, string[]>();
  const linesOf = (file: string) => { try { return readFileSync(join(root, file), 'utf8').split('\n'); } catch { return []; } };
  return (file, line) => {
    if (!lines.has(file)) lines.set(file, linesOf(file));
    return BINDS.test(lines.get(file)?.[line - 1] ?? '');
  };
}

/** Calls to names bound by require or import, sent on to the functions they name: CBM stops such calls at the local binding. Two queries per batch */
export function aliasResolver(project: string, root: string): (calls: (Call & { toLine: number })[]) => Call[] {
  const binds = bindingCheck(root);
  const imports = new Map<string, string[]>();
  const known = new Map<string, string>();
  const tail = (id: string) => id.split('.').pop() ?? id;
  return calls => {
    const bound = new Set(calls.filter(c => binds(c.toFile, c.toLine)));
    const files = [...new Set([...bound].map(c => c.toFile))].filter(f => !imports.has(f));
    files.forEach(f => imports.set(f, []));
    chunks(files).forEach(part => rows(project, `MATCH (f:File)-[:IMPORTS]->(m) WHERE f.file_path IN ${quoted(part)} RETURN f.file_path, m.qualified_name`).forEach(([f, m]) => imports.get(f)?.push(m)));
    const fresh = [...new Set([...bound].flatMap(c => (imports.get(c.toFile) ?? []).map(m => `${m}.${tail(c.to)}`)))].filter(id => !known.has(id));
    fresh.forEach(id => known.set(id, ''));
    chunks(fresh).forEach(part => rows(project, `MATCH (n) WHERE n.qualified_name IN ${quoted(part)} RETURN n.qualified_name, n.file_path`).forEach(([id, file]) => known.set(id, file)));
    const found = new Map([...known].filter(([, file]) => file));
    return calls.map(call => {
      const plain = { from: call.from, to: call.to, toFile: call.toFile, confidence: call.confidence };
      const hit = bound.has(call) ? aliasTarget(call.to, imports.get(call.toFile) ?? [], found) : undefined;
      return hit ? { ...plain, to: hit.id, toFile: hit.file } : plain;
    });
  };
}
