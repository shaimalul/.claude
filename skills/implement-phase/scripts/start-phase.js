#!/usr/bin/env node
/**
 * Phase 1 of /implement-phase: decides whether a phase may start and pins where it starts.
 * STOPs on a blocker whose Phase Index Status is not Done. Uncommitted work never stops it:
 * on a dirty tree the start point is a snapshot commit of the working tree (untracked files
 * files and the index left as they are), kept under refs/implement-phase/<plan>-<NN>, so
 * review, lint, the quality gate, and the cascade see only this phase's edits. A re-run of a
 * Partial phase reuses its recorded start point. Prints the start point, the baseline file,
 * the chat title, and the later phase files the cascade step checks.
 *
 * Usage: node start-phase.js <ai_plans/slug/NN-phase.md>
 * Prints KEY=value lines. Exit: 0 start, 1 STOP (the line says why and what to do), 64 usage.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { PHASE_SECTIONS, parsePhase, parseIndex, phaseFiles, numberOf } = require('../../plan-to-docs/scripts/plan-doc');

const WORKTREE_TREE = path.join(__dirname, '..', '..', 'quality-gate', 'scripts', 'worktree-tree.sh');
const git = (...args) => spawnSync('git', args, { encoding: 'utf8' }).stdout.trim();
const stop = message => {
  console.log(`STOP: ${message}`);
  process.exit(1);
};

function planName(dir) {
  const readme = path.join(dir, 'README.md');
  const heading = fs.existsSync(readme) && /^# (.+)$/m.exec(fs.readFileSync(readme, 'utf8'));
  return heading ? heading[1].trim() : path.basename(dir).replace(/-/g, ' ');
}

/**
 * HEAD on a clean tree. On a dirty one, the working tree as a commit on top of HEAD, under a
 * ref so git gc keeps it. '' when git fails.
 */
function freshStart(ref) {
  if (!git('status', '--porcelain')) return git('rev-parse', 'HEAD');
  const tree = spawnSync('bash', [WORKTREE_TREE], { encoding: 'utf8' }).stdout.trim();
  const head = git('rev-parse', '--verify', '--quiet', 'HEAD');
  const identity = ['-c', 'user.name=implement-phase', '-c', 'user.email=implement-phase@localhost'];
  const sha = tree && git(...identity, 'commit-tree', tree, ...(head ? ['-p', head] : []), '-m', `implement-phase snapshot ${ref}`);
  if (sha) git('update-ref', `refs/implement-phase/${ref}`, sha);
  return sha;
}

function checkBlockers(phase, index, number) {
  if (!index.hasStatus) return;
  const blockers = phase.blockedBy ?? index.rows.find(row => row.number === number)?.blockedBy ?? [];
  const open = blockers.map(n => index.rows.find(row => row.number === n)).filter(row => row && !/^Done\b/.test(row.status));
  if (open.length) stop(open.map(row => `phase ${row.number} (${row.file}) blocks this one and is ${row.status || 'not started'}`).join('; '));
}

function main([file]) {
  if (!file || !fs.existsSync(file)) {
    console.error('Usage: start-phase.js <ai_plans/slug/NN-phase.md>');
    process.exit(64);
  }
  const dir = path.dirname(file);
  const number = numberOf(file);
  const phase = parsePhase(fs.readFileSync(file, 'utf8'));
  const readme = path.join(dir, 'README.md');
  const index = fs.existsSync(readme) ? parseIndex(fs.readFileSync(readme, 'utf8')) : { rows: [], reruns: {}, hasStatus: false };
  checkBlockers(phase, index, number);
  const status = index.rows.find(row => row.number === number)?.status ?? '';
  const rerun = /^Partial\b/.test(status) ? index.reruns[number] : null;
  const slug = `${path.basename(dir)}-${String(number).padStart(2, '0')}`;
  const baseline = path.join(git('rev-parse', '--absolute-git-dir'), 'implement-phase', `${slug}.json`);
  const start = rerun ? rerun.start : freshStart(slug);
  if (!start) stop(`git could not snapshot the working tree; run \`bash ${WORKTREE_TREE}\` to see why`);
  const missing = PHASE_SECTIONS.filter(name => !(name in phase.sections));
  if (missing.length) console.log(`WARN: the phase has no ${missing.map(name => `"## ${name}"`).join(', ')} section`);
  console.log([
    `PHASE=${number}`,
    `TITLE=${phase.title}`,
    `CHAT_TITLE=${planName(dir)} - Phase ${number}: ${phase.title || path.basename(file, '.md')}`,
    `START=${start}`,
    `BASELINE=${rerun ? rerun.baseline : baseline}`,
    `RERUN=${rerun ? 'yes' : 'no'}`,
    `FUTURE=${phaseFiles(dir).filter(name => numberOf(name) > number).map(name => path.join(dir, name)).join(' ')}`,
  ].join('\n'));
}

main(process.argv.slice(2));
