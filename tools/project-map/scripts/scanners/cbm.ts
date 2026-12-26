import type { Facts, Link, Symbol } from '../../src/core/facts.ts';
import { aliasResolver, bindingCheck } from './cbmAliases.ts';
import { chunks, lineOf, projectOf, quoted, rows, run } from './cbmQuery.ts';
import { walkCalls, type Call } from './cbmWalk.ts';

/** Each symbol's tightest enclosing symbol in the same file: closures belong to the function that defines them */
export function containLinks(symbols: Symbol[]): Link[] {
  return symbols.flatMap(child => {
    const parents = symbols.filter(p => p.file === child.file && p.id !== child.id && p.start <= child.start && p.end >= child.end && (p.start < child.start || p.end > child.end));
    const parent = parents.sort((a, b) => (a.end - a.start) - (b.end - b.start))[0];
    return parent ? [{ from: parent.id, to: child.id, kind: 'contains' }] : [];
  });
}

/** CBM scores a call it only matched by name at about 0.55; resolved calls score 0.9 and up */
const MIN_CONFIDENCE = 0.6;
const LABELS = ['Function', 'Method', 'Class'];
const toSymbol = ([qn, name, file, start, end, labels]: string[]): Symbol => ({ id: qn, name, kind: LABELS.find(l => labels.includes(l))?.toLowerCase() ?? 'function', file, start: lineOf(start), end: lineOf(end, lineOf(start)) });
const RETURN = 'RETURN n.qualified_name, n.name, n.file_path, n.start_line, n.end_line, labels(n)';
const IS_CODE = `(${LABELS.map(l => `n:${l}`).join(' OR ')})`;

/** One domain of a big repo: symbols in files matching --from, then their calls --depth steps out, leaving out files matching --skip */
function scanFocused(project: string, root: string, option: (name: string) => string | undefined): Facts {
  const from = option('from') ?? '';
  const binds = bindingCheck(root);
  const starts = rows(project, `MATCH (n) WHERE n.file_path =~ '${from}' AND ${IS_CODE} ${RETURN}`).map(toSymbol).filter(s => !binds(s.file, s.start));
  const resolve = aliasResolver(project, root);
  const callsOf = (ids: string[]): Call[] => chunks(ids).flatMap(part => resolve(
    rows(project, `MATCH (a)-[r:CALLS]->(b) WHERE a.qualified_name IN ${quoted(part)} RETURN a.qualified_name, b.qualified_name, b.file_path, b.start_line, r.confidence`)
      .map(([a, b, toFile, toLine, confidence]) => ({ from: a, to: b, toFile: toFile ?? '', toLine: lineOf(toLine), confidence: Number(confidence ?? 1) }))));
  const skip = option('skip');
  const walked = walkCalls(starts.map(s => s.id), callsOf, { depth: Number(option('depth') ?? 3), minConfidence: Number(option('min-confidence') ?? MIN_CONFIDENCE), ...(skip ? { skip: new RegExp(skip) } : {}) });
  const symbols = chunks([...walked.ids]).flatMap(part => rows(project, `MATCH (n) WHERE n.qualified_name IN ${quoted(part)} ${RETURN}`).map(toSymbol)).filter(s => s.file && !s.file.startsWith('<'));
  const known = new Set(symbols.map(s => s.id));
  return { root, symbols, links: [...walked.links.filter(l => known.has(l.from) && known.has(l.to)), ...containLinks(symbols)] };
}

/** Functions, methods, and classes with their call links, from a CBM index of root (indexed first); --from reads one domain */
export function scanCbm(root: string, args: string[]): Facts {
  run(['index_repository', '--repo-path', root]);
  const option = (name: string) => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const project = option('project') ?? projectOf(root);
  if (option('from')) return scanFocused(project, root, option);
  const symbols: Symbol[] = ['Function', 'Method', 'Class'].flatMap(label => rows(project, `MATCH (n:${label}) RETURN n.qualified_name, n.name, n.file_path, n.start_line, n.end_line`)
    .filter(([, , file]) => file && !file.startsWith('<'))
    .map(([qn, name, file, start, end]) => ({ id: qn, name, kind: label.toLowerCase(), file, start: lineOf(start), end: lineOf(end, lineOf(start)) })));
  const ids = new Set(symbols.map(s => s.id));
  const minConfidence = Number(option('min-confidence') ?? MIN_CONFIDENCE);
  const links: Link[] = rows(project, 'MATCH (a)-[r:CALLS]->(b) RETURN a.qualified_name, b.qualified_name, r.confidence')
    .filter(([a, b, confidence]) => ids.has(a) && ids.has(b) && a !== b && Number(confidence ?? 1) >= minConfidence).map(([from, to]) => ({ from, to, kind: 'calls' }));
  return { root, symbols, links: [...links, ...containLinks(symbols)] };
}
