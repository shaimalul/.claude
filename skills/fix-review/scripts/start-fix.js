#!/usr/bin/env node
/**
 * Phase 1 of /fix-review: finds the review report for this checkout, checks that its repo and
 * branch are this checkout's, and writes review-progress.md beside it with every Standards and
 * Spec finding as a Pending row.
 *
 * Usage: node start-fix.js [review-report.content.html | review-report.html]
 *   no path: the newest report under ~/.claude/review-assets for this repo and branch
 * Prints the report and tracker paths. Exit: 0 written, 1 STOP (the line says why), 64 usage.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { HEADER, toRow } = require('./tracker');
const { PREFIXES } = require('../../review/scripts/findings-format');

const ASSETS = path.join(os.homedir(), '.claude', 'review-assets');
const FRAGMENT = 'review-report.content.html';
// A Spec row's own prefix wins; else missing and wrong are Blockers, and scope creep is a question for the user
function specSeverity(kind, what) {
  const own = /^\[[^\]]+\]/.exec(what)?.[0] ?? (PREFIXES.includes(`[${kind}]`) ? `[${kind}]` : null);
  return own ?? (/^not asked/i.test(kind) ? '[Question]' : '[Blocker]');
}
const git = (...args) => spawnSync('git', args, { encoding: 'utf8' }).stdout.trim();
const plain = html => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const stop = message => {
  console.log(`STOP: ${message}`);
  process.exit(1);
};

/** owner/name of a hosted remote; '' for a local folder or no remote, which have none */
const hostedRepo = url => /^(?:\w+:\/\/|[^/]+@[^/]+:).*?([^/:]+\/[^/]+?)(?:\.git)?$/.exec(url)?.[1] ?? '';

/** owner/name and the source branch from a report's masthead */
function mastOf(html) {
  const spans = [.../<p class="mast-meta">([\s\S]*?)<\/p>/.exec(html)?.[1].matchAll(/<span>([\s\S]*?)<\/span>/g) ?? []].map(([, text]) => plain(text));
  return { repo: (spans[0] ?? '').replace(/#\d+\s*$/, '').trim(), branch: (spans[1] ?? '').split(' to ')[0] };
}

function newestReport(repo, branch) {
  const candidates = fs.existsSync(ASSETS) ? fs.readdirSync(ASSETS).map(dir => path.join(ASSETS, dir, FRAGMENT)).filter(file => fs.existsSync(file)) : [];
  return candidates.filter(file => {
    const mast = mastOf(fs.readFileSync(file, 'utf8'));
    return mast.repo === repo && mast.branch === branch;
  }).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
}

function findingsOf(html) {
  const part = name => html.split(`data-part="${name}"`)[1]?.split('</section>')[0] ?? '';
  const standards = [...part('standards').matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map(([, row]) => {
    const where = plain(/<a\b[^>]*>([\s\S]*?)<\/a>/.exec(row)?.[1] ?? '').replace(/, line (\d+)$/, ':$1');
    const text = plain(/class="say"[^>]*>([\s\S]*?)<\/div>/.exec(row)?.[1] ?? '');
    const prefix = /^\[[^\]]+\]/.exec(text)?.[0] ?? '[Question]';
    return { severity: prefix, where, summary: text.slice(prefix.length).trim() };
  });
  const spec = [...part('spec').matchAll(/<tr>\s*<td>([\s\S]*?)<\/td>\s*<td>([\s\S]*?)<\/td>\s*<td>([\s\S]*?)<\/td>/g)]
    .map(([, kind, where, what]) => ({ severity: specSeverity(plain(kind), plain(what)), where: plain(where), summary: `Spec, ${plain(kind).toLowerCase()}: ${plain(what).replace(/^\[[^\]]+\]\s*/, '')}` }));
  return [...standards, ...spec];
}

function main([given]) {
  const repo = hostedRepo(git('remote', 'get-url', 'origin'));
  const branch = git('branch', '--show-current');
  const report = given ? path.join(path.dirname(given), FRAGMENT) : newestReport(repo, branch);
  if (!report || !fs.existsSync(report)) stop(`no review report for ${repo || 'this repo'} on ${branch}: run /review first, or pass the report path`);
  const html = fs.readFileSync(report, 'utf8');
  const mast = mastOf(html);
  if ((repo && mast.repo !== repo) || mast.branch !== branch) stop(`the report is for ${mast.repo} on ${mast.branch}, this checkout is ${repo || 'another repo'} on ${branch}. Check out ${mast.branch} in ${mast.repo} first`);
  const tracker = path.join(path.dirname(report), 'review-progress.md');
  const rows = findingsOf(html).map(toRow);
  fs.writeFileSync(tracker, ['## Review Findings Progress', '', ...HEADER, ...rows, '', '### Questions for User', ''].join('\n'));
  console.log(`REPORT=${report}\nTRACKER=${tracker}\nFINDINGS=${rows.length}`);
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { findingsOf, mastOf };
