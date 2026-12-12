import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, realpathSync, mkdirSync, readFileSync, renameSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { deliveryFeasibility, discoverMechanicalCompanions, pythonProbe, runPrePrHook, verifyMechanicalCompanions } from '../skills/software-development/openspec-delivery/scripts/delivery-preflight.mjs';
import { archivePromotionState, stampPromotedSpecs, verifyRecordOnlyClosure } from '../skills/software-development/openspec-delivery/scripts/finish-readiness.mjs';
import { archiveChange } from '../skills/software-development/openspec-delivery/scripts/records-maintenance.mjs';
import { createRepresentation, sha256 } from '../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs';
import { observePullRequest, watchPullRequest } from '../skills/software-development/openspec-delivery/scripts/evidence-cli.mjs';
import { compareRebasedPatches } from '../skills/software-development/openspec-delivery/scripts/pr-fix-lineage.mjs';
import { approvalSummary, taskLines } from '../skills/software-development/openspec-delivery/scripts/operator-planning.mjs';
import * as preflight from '../skills/software-development/openspec-delivery/scripts/delivery-preflight.mjs';
import { taskCompletionMatches, workerStop } from '../skills/software-development/openspec-delivery/scripts/delivery-evaluation.mjs';
import * as finish from '../skills/software-development/openspec-delivery/scripts/protected-finish.mjs';

test('finish matches only the exact completion edge and preserves unsettled worker stops', () => {
  assert.equal(finish.taskCompletionMatches, taskCompletionMatches);
  const edge = { reviewedParent: 'parent', acceptanceChild: 'child', taskIds: ['1.1'] };
  assert.equal(taskCompletionMatches(edge, { ...edge, reviewedGateReference: 'gate' }), true);
  assert.equal(taskCompletionMatches(edge, { ...edge, acceptanceChild: 'other' }), false);
  assert.equal(workerStop({ phase: 'settling' }).reason, 'ORIGINAL_SETTLEMENT_PENDING');
  assert.equal(workerStop({ result: { status: 'completed' } }), null);
});

test('planning exports preserve native checkboxes and reject a changed card summary', () => {
  assert.equal(preflight.taskLines, taskLines);
  assert.equal(preflight.approvalSummary, approvalSummary);
  assert.equal(taskLines('- [x] 1.1 Verify').normalized, '- [ ] 1.1 Verify');
  const context = { change: 'demo', parent: 'base', inputs: { plan: 'hash' }, changedPaths: ['plan'] };
  const workspace = { workspace: 'checkout', branch: 'demo', head: 'base' };
  const policy = { mode: 'task-guided' };
  const freeze = { action: 'freeze-ready', change: 'demo', policyRevision: 'base', workspace,
    policy, inputs: context.inputs, proposal: { draftOnly: false } };
  const summary = { gates: ['test'] };
  const cardScope = { verified: true, reference: 'scope', planDigest: 'digest', summary };
  const check = (cardSummary) => approvalSummary({ cardSummary, cardScope }, { context, policy },
    { planDigest: 'digest' }, workspace, freeze);
  assert.equal(check(summary), summary);
  assert.throws(() => check({ gates: [] }), /Task-Guided scope/);
});

const removeTempDirOptions = { recursive: true, force: true, maxRetries: 6, retryDelay: 50 };

test('core scripts, current specs and package inventories retain declared headroom', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const delivery = 'skills/software-development/openspec-delivery';
  const review = 'skills/autonomous-ai-agents/autonomous-implementation-review';
  for (const file of [`${delivery}/scripts/delivery-cli.mjs`, `${delivery}/scripts/change-guard.mjs`,
    `${delivery}/scripts/protected-finish.mjs`, `${review}/scripts/review-inputs.mjs`, `${review}/scripts/review-candidate.mjs`]) {
    assert.ok(statSync(path.join(root, file)).size <= 55000, file);
  }
  const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ?
    files(path.join(dir, entry.name)) : entry.isFile() ? [path.join(dir, entry.name)] : []);
  for (const file of files(path.join(root, 'openspec/specs')).filter((name) => name.endsWith('.md'))) {
    assert.ok(statSync(file).size <= 45000, file);
  }
  for (const [skill, limit] of [[delivery, 49], [review, 50]]) {
    assert.ok(files(path.join(root, skill)).length <= limit, skill);
    for (const file of files(path.join(root, skill, 'scripts'))) assert.ok(statSync(file).size <= 55_000, file);
  }
  assert.ok(statSync(path.join(root, delivery, 'scripts/change-guard.mjs')).size <= 50_000);
  for (const file of ['low-touch-policy.mjs', 'planning-inventory.mjs']) {
    assert.deepEqual(readFileSync(path.join(root, delivery, 'scripts', file)),
      readFileSync(path.join(root, review, 'scripts', file)));
  }
});

test('PR watch settles required checks by default and waits for optional Deep Review on request', async () => {
  const head = 'a'.repeat(40);
  const input = { repository: 'owner/repo', number: 42, head, timeoutMs: 2000, intervalMs: 1000, requiredChecks: ['verify'] };
  let time = 0;
  const threads = { totalUnresolved: 0, unresolvedThreads: [] };
  const observe = async () => {
    const optional = time ? 'success' : 'pending';
    return { head, prState: 'OPEN', checks: ['success', optional], mergeStateStatus: 'BLOCKED', reviewThreads: threads,
      namedChecks: [{ name: 'verify', state: 'success' }, { name: 'Aikido Security: Deep Review', state: optional }] };
  };
  const options = { observe, now: () => time, sleep: async (ms) => { time += ms; } };
  assert.equal((await watchPullRequest(input, options)).observations, 1);
  assert.equal(time, 0);
  const result = await watchPullRequest({ ...input, settleAll: true }, options);
  assert.equal(result.state, 'complete');
  assert.equal(result.observations, 2);
  assert.equal(result.mergeStateStatus, 'BLOCKED');
  assert.deepEqual(result.unresolvedThreads, []);
  assert.deepEqual(result.checks.map(({ state }) => state), ['success', 'success']);
  time = 0;
  const timedOut = await watchPullRequest({ ...input, settleAll: true, timeoutMs: 1000 }, options);
  assert.equal(timedOut.state, 'timeout');
  assert.equal(timedOut.checks[1].state, 'pending');
  const failedOptional = await watchPullRequest({ ...input, settleAll: true }, {
    ...options,
    observe: async () => ({ head, prState: 'OPEN', checks: ['success', 'failure'], mergeStateStatus: 'BLOCKED', reviewThreads: threads,
      namedChecks: [{ name: 'verify', state: 'success' }, { name: 'Aikido Security: Deep Review', state: 'failure' }] })
  });
  assert.equal(failedOptional.state, 'failure');
});

test('settle-all confirms every paginated run and rechecks the PR head', async () => {
  const head = 'a'.repeat(40);
  const replacement = 'b'.repeat(40);
  const name = 'Aikido Security: Deep Review';
  const rollup = [{ __typename: 'CheckRun', name, status: 'IN_PROGRESS' }];
  const run = (checkHead, finalHead) => {
    let prReads = 0;
    return async (_command, args) => {
      if (args[0] === 'pr') {
        assert.match(args.at(-1), /statusCheckRollup/);
        const final = prReads++ > 0;
        return { stdout: JSON.stringify({ headRefOid: final ? finalHead : head, state: 'OPEN', mergeStateStatus: 'CLEAN',
          statusCheckRollup: final ? [{ ...rollup[0], status: 'COMPLETED', conclusion: 'SUCCESS' }] : rollup }) };
      }
      if (args.includes('--paginate')) return { stdout: JSON.stringify({ total_count: 1, check_runs: [
        { name, head_sha: checkHead, id: 1, status: 'completed', conclusion: 'success' },
      ] }) };
      return emptyReviewThreads();
    };
  };
  const input = { repository: 'owner/repo', number: 42, timeoutMs: 5000, settleAll: true };
  assert.equal((await observePullRequest(input, run(head, head))).namedChecks[0].state, 'success');
  assert.equal((await observePullRequest(input, run(head, replacement))).head, replacement);
  await assert.rejects(observePullRequest(input, run(replacement, head)), /stale check-run/);
});

function emptyReviewThreads() {
  return { stdout: JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: {
    nodes: [], pageInfo: { hasNextPage: false },
  } } } } }) };
}

test('settle-all rejects a legacy-only rollup with a hidden pending check run', async () => {
  const head = 'a'.repeat(40);
  const input = { repository: 'owner/repo', number: 42, head, timeoutMs: 2000, intervalMs: 1000,
    requiredChecks: ['verify'], settleAll: true };
  let time = 0;
  let inventoryQueries = 0;
  const run = async (_command, args) => {
    if (args[0] === 'pr') return { stdout: JSON.stringify({ headRefOid: head, state: 'OPEN', mergeStateStatus: 'BLOCKED',
      statusCheckRollup: [{ __typename: 'StatusContext', context: 'verify', state: 'SUCCESS' }] }) };
    assert.ok(args.includes('--paginate'));
    inventoryQueries++;
    return { stdout: JSON.stringify({ total_count: 1, check_runs: [
      { name: 'Aikido Security: Deep Review', head_sha: head, id: 2, status: 'in_progress', conclusion: null },
    ] }) };
  };
  const result = await watchPullRequest(input, {
    observe: (query) => observePullRequest(query, run),
    now: () => time,
    sleep: async (ms) => { time += ms; },
  });
  assert.equal(time, input.timeoutMs);
  assert.equal(result.observations, 2);
  assert.equal(inventoryQueries, 2);
  assert.equal(result.state, 'unverified');
  assert.match(result.detail, /Incomplete check-run rollup/);
});

test('settle-all repeats the bounded observation for a new or restarted check', async () => {
  const head = 'a'.repeat(40);
  const input = { repository: 'owner/repo', number: 42, head, timeoutMs: 4000, intervalMs: 1000,
    requiredChecks: ['verify'], settleAll: true };
  const makeRun = (name, id, pending = false) => ({ name, id, head_sha: head, details_url: 'https://example.test/' + name,
    status: pending ? 'in_progress' : 'completed', conclusion: pending ? null : 'success' });
  const verify = makeRun('verify', 1);
  const checkName = 'Aikido Security: Deep Review';
  const old = makeRun(checkName, 2);
  const restarted = makeRun(checkName, 3, true);
  const complete = makeRun(checkName, 3);
  const rollup = (runs) => runs.map((run) => ({ __typename: 'CheckRun', name: run.name, detailsUrl: run.details_url,
    status: run.status.toUpperCase(), conclusion: run.conclusion?.toUpperCase() }));
  for (const [initial, confirmation] of [
    [[verify], [verify, restarted]],
    [[verify, old], [verify, restarted]],
    // Same visible rollup on both reads, but a replacement run ID in REST.
    [[verify, old], [verify, complete]],
  ]) {
    let time = 0;
    let prReads = 0;
    let inventories = 0;
    const run = async (_command, args) => {
      const active = time === 0 ? initial : time === 1000 ? [verify, restarted] : [verify, complete];
      if (args[0] === 'pr') {
        assert.match(args.at(-1), /statusCheckRollup/);
        const runs = prReads++ === 1 ? confirmation : active;
        return { stdout: JSON.stringify({ headRefOid: head, state: 'OPEN', mergeStateStatus: 'BLOCKED', statusCheckRollup: rollup(runs) }) };
      }
      if (args.includes('--paginate')) {
        const runs = inventories++ === 1 && time === 0 ? confirmation : active;
        return { stdout: JSON.stringify({ total_count: runs.length, check_runs: runs }) };
      }
      return emptyReviewThreads();
    };
    const result = await watchPullRequest(input, { observe: (query) => observePullRequest(query, run), now: () => time,
      sleep: async (ms) => { time += ms; } });
    assert.equal(result.state, 'complete');
    assert.equal(result.observations, 3);
    assert.equal(result.checks.find(({ name }) => name === checkName).runId, '3');
  }
});

test('promotion stamps only new current specs and preserves invalid headers for diagnosis', (t) => {
  const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'promoted-spec-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  const change = 'promote-fixture';
  const requirement = '### Requirement: Example\nThe system SHALL respond.\n\n#### Scenario: Example\n- **WHEN** called\n- **THEN** it responds\n';
  const delta = `openspec/changes/${change}/specs/example/spec.md`;
  const current = path.join(repo, 'openspec/specs/example/spec.md');
  git('init', '-q');
  mkdirSync(path.dirname(path.join(repo, delta)), { recursive: true });
  writeFileSync(path.join(repo, delta), '## ADDED Requirements\n\n' + requirement);
  git('add', '--', delta);
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'freeze delta');
  const input = { repo, change, base: git('rev-parse', 'HEAD') };
  const body = '# Example\n\n## Requirements\n\n' + requirement;
  const invalid = '---\nartifact: invalid\n---\n' + body;
  mkdirSync(path.dirname(current), { recursive: true });
  writeFileSync(current, invalid);
  assert.throws(() => stampPromotedSpecs(input), /metadata does not match/);
  assert.equal(readFileSync(current, 'utf8'), invalid);
  writeFileSync(current, body);
  assert.deepEqual(stampPromotedSpecs(input).stamped, ['openspec/specs/example/spec.md']);
  assert.equal(readFileSync(current, 'utf8'), '---\nmetadata_version: 1\nartifact: spec\ncapability: example\n---\n' + body);
  if (process.platform !== 'win32') assert.equal(statSync(current).mode & 0o777, 0o600);
  assert.deepEqual(stampPromotedSpecs(input).stamped, []);
  const withBom = Buffer.concat([Buffer.from('\uFEFF'), readFileSync(current)]);
  writeFileSync(current, withBom);
  assert.deepEqual(stampPromotedSpecs(input).stamped, []);
  assert.deepEqual(readFileSync(current), withBom);
  git('add', '--', current);
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'promote example');
  writeFileSync(current, body);
  assert.throws(() => stampPromotedSpecs({ ...input, base: git('rev-parse', 'HEAD') }), /frontmatter/);
  if (process.platform !== 'win32') {
    renameSync(current, current + '.original');
    symlinkSync(current + '.original', current);
    assert.throws(() => stampPromotedSpecs({ ...input, base: git('rev-parse', 'HEAD') }), /canonical/);
  }
});

test('archive verifies promotion, unchanged skipped specs and both validation gates', async (t) => {
  for (const mode of ['promoted', 'new', 'skip-mutated', 'promotion-omitted']) {
    const promoted = mode === 'promoted' || mode === 'skip-mutated';
    const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'archive-spec-'));
    t.after(() => rmSync(repo, removeTempDirOptions));
    const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
    const change = 'sample-change';
    const active = path.join(repo, 'openspec', 'changes', change);
    const archive = path.join(repo, 'openspec', 'changes', 'archive', '2026-12-07-sample-change');
    const current = path.join(repo, 'openspec', 'specs', 'sample', 'spec.md');
    const requirement = '### Requirement: Example\nThe system SHALL respond.\n\n#### Scenario: Example\n- **WHEN** called\n- **THEN** it responds\n';
    const body = '# Sample Specification\n\n## Purpose\n\nDocument an example.\n\n## Requirements\n\n' + requirement;
    const header = '---\nmetadata_version: 1\nartifact: spec\ncapability: sample\n---\n';
    const write = (file, value) => {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, value);
    };
    git('init', '-q');
    write(path.join(active, 'specs/sample/spec.md'), '## ADDED Requirements\n\n' + requirement);
    if (promoted) write(current, header + body);
    if (mode === 'promotion-omitted') write(current, header + body.replace('Requirement: Example', 'Requirement: Unrelated'));
    git('add', '.');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'prepare archive');
    const base = git('rev-parse', 'HEAD');
    const calls = [];
    const run = async ({ argv }) => {
      calls.push(argv);
      if (argv[1] === 'context') {
        const stdout = createRepresentation({
          original: Buffer.from(JSON.stringify({ root: { path: repo, source: 'nearest', role: 'openspec_root' } })),
          provenance: { source: 'stdout', command: argv, environmentScope: 'local', exitStatus: 0,
            observedAt: new Date().toISOString(), revision: base, scope: 'archive', pagination: 'complete',
            readbackType: 'lossless-representation' },
          labels: { representation: 'lossless-representation', completeness: 'complete', confidentiality: 'restricted' },
        });
        return { exitStatus: 0, stdout };
      }
      if (argv[1] === 'archive') {
        mkdirSync(path.dirname(archive), { recursive: true });
        renameSync(active, archive);
        if (mode === 'new') write(current, body);
        if (mode === 'skip-mutated') write(current, header + body + '\nChanged during archive.\n');
      }
      if (calls.length > 4 && ['promoted', 'new'].includes(mode)) assert.equal(readFileSync(current, 'utf8'), header + body);
      return { exitStatus: 0 };
    };
    if (mode === 'skip-mutated' || mode === 'promotion-omitted') {
      await assert.rejects(archiveChange({ repo, change, base }, run),
        mode === 'skip-mutated' ? /changed current spec bytes/ : /missing or differs/);
      continue;
    }
    const result = await archiveChange({ repo, change, base }, run);
    assert.equal(result.skipSpecs, promoted);
    assert.deepEqual(result.stamped, promoted ? [] : ['openspec/specs/sample/spec.md']);
    const strict = ['openspec', 'validate', '--all', '--strict'];
    const metadata = ['npm', 'run', 'validate:openspec', '--', '--require-issue'];
    assert.deepEqual(calls, [
      ['openspec', 'context', '--json'], strict, metadata,
      ['openspec', 'archive', change, '--yes', ...(promoted ? ['--skip-specs'] : [])], strict, metadata,
    ]);
  }
});

test('archive promotion classifies exact removals and renames without overwriting conflicting specs', () => {
  const capability = 'sample';
  const header = '---\nmetadata_version: 1\nartifact: spec\ncapability: sample\n---\n';
  const old = header + '### Requirement: Old\nThe system SHALL respond.\n';
  const renamed = old.replace('Requirement: Old', 'Requirement: New');
  const delta = '## RENAMED Requirements\n\n- FROM: `### Requirement: Old`\n- TO: `### Requirement: New`\n';
  assert.equal(archivePromotionState({ capability, delta, current: renamed, previous: old }), 'promoted');
  assert.equal(archivePromotionState({ capability, delta, current: old, previous: old }), 'pending');
  assert.throws(() => archivePromotionState({ capability, delta, current: renamed }), /unpinned/);
  const removal = '## REMOVED Requirements\n\n### Requirement: Old\n';
  assert.equal(archivePromotionState({ capability, delta: removal, current: renamed }), 'promoted');
  const conflicting = '## ADDED Requirements\n\n### Requirement: Old\nThe system SHALL wait.\n';
  assert.throws(() => archivePromotionState({ capability, delta: conflicting, current: old }), /conflicting/);
});

test('rebase comparison binds both ranges and refuses altered successor content', (t) => {
  const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'rebase-proof-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  const commit = (name, contents, message) => { writeFileSync(path.join(repo, name), contents); git('add', '.'); git('commit', '-qm', message); return git('rev-parse', 'HEAD'); };
  git('init', '-q'); git('config', 'user.name', 'Fixture'); git('config', 'user.email', 'fixture@example.invalid');
  const base = commit('base.txt', 'base\n', 'base');
  const oldPlan = commit('plan.txt', 'plan\n', 'plan');
  const oldHead = commit('code.txt', 'reviewed\n', 'implementation');
  git('checkout', '-qb', 'successor', base);
  commit('unrelated.txt', 'upstream\n', 'upstream');
  git('cherry-pick', oldPlan); const newPlan = git('rev-parse', 'HEAD');
  git('cherry-pick', oldHead); const newHead = git('rev-parse', 'HEAD');
  const comparison = { repo, oldPlan, oldHead, newPlan, newHead };
  assert.match(compareRebasedPatches(comparison).rangeDiffSha256, /^[a-f0-9]{64}$/);
  const changed = commit('code.txt', 'unreviewed\n', 'changed');
  assert.throws(() => compareRebasedPatches({ ...comparison, newHead: changed }), /range-diff|patch/);
  assert.throws(() => compareRebasedPatches({ ...comparison, oldPlan: oldHead }), /identity/);
});

test('rebase exact-match parsing ignores equals signs in commit subjects', (t) => {
  const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'rebase-subject-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  const save = (file, value, subject) => { writeFileSync(path.join(repo, file), value); git('add', '.'); git('commit', '-qm', subject); return git('rev-parse', 'HEAD'); };
  git('init', '-q'); git('config', 'user.name', 'Fixture'); git('config', 'user.email', 'fixture@example.invalid');
  const base = save('base', 'base', 'base'); const oldPlan = save('plan', 'plan', 'plan');
  save('code', 'old intermediate', 'review = first'); const oldHead = save('code', 'final', 'review = second');
  git('checkout', '-qb', 'new', base); save('upstream', 'upstream', 'upstream');
  git('cherry-pick', oldPlan); const newPlan = git('rev-parse', 'HEAD');
  save('code', 'new intermediate', 'review = first'); const newHead = save('code', 'final', 'review = second');
  assert.throws(() => compareRebasedPatches({ repo, oldPlan, oldHead, newPlan, newHead }), /patch differs|range-diff/);
});

test('rebase comparison accepts only a computed declared mechanical union', (t) => {
  const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'rebase-union-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  const save = (message) => { git('add', '.'); git('commit', '-qm', message); return git('rev-parse', 'HEAD'); };
  git('init', '-q'); git('config', 'user.name', 'Fixture'); git('config', 'user.email', 'fixture@example.invalid');
  const skill = 'skills/software-development/example-skill';
  mkdirSync(path.join(repo, skill), { recursive: true });
  writeFileSync(path.join(repo, skill, 'SKILL.md'), '---\nversion: 1.0.0\n---\n');
  writeFileSync(path.join(repo, 'AGENTS.md'), `<!-- openspec-mechanical-companions: ${JSON.stringify({ packages: { [skill]: ['README.md'] } })} -->\n`);
  const original = '# example-skill\nVersion 1.0.0\nalpha\nbeta\ngamma\ndelta\nepsilon\n';
  writeFileSync(path.join(repo, 'README.md'), original); const oldParent = save('parent');
  writeFileSync(path.join(repo, 'plan.txt'), 'plan\n'); const oldPlan = save('plan');
  writeFileSync(path.join(repo, skill, 'SKILL.md'), '---\nversion: 1.1.0\n---\n');
  writeFileSync(path.join(repo, 'README.md'), original.replace('1.0.0', '1.1.0')); const oldHead = save('implementation');
  git('checkout', '-qb', 'upstream', oldParent);
  writeFileSync(path.join(repo, 'README.md'), original + 'upstream note\n'); const newParent = save('upstream');
  git('cherry-pick', oldPlan); const newPlan = git('rev-parse', 'HEAD');
  writeFileSync(path.join(repo, skill, 'SKILL.md'), '---\nversion: 1.1.0\n---\n');
  writeFileSync(path.join(repo, 'README.md'), original.replace('1.0.0', '1.1.0') + 'upstream note\n');
  const newHead = save('implementation');
  const input = { repo, oldPlan, oldHead, newPlan, newHead };
  assert.throws(() => compareRebasedPatches(input), /patch differs/);
  const proof = compareRebasedPatches({ ...input, union: { oldParent, newParent, scope: [skill] } });
  assert.deepEqual(proof.mechanicalUnion, ['README.md']);
  assert.throws(() => compareRebasedPatches({ ...input, union: { oldParent, newParent, scope: ['skills/software-development/other'] } }), /scope drift/);
  writeFileSync(path.join(repo, 'README.md'), original.replace('1.0.0', '1.1.0') + 'unreviewed note\n');
  const changed = save('unreviewed');
  assert.throws(() => compareRebasedPatches({ ...input, newHead: changed, union: { oldParent, newParent, scope: [skill] } }));
});

test('mechanical union rejects a transient unreviewed non-companion edit', (t) => {
  const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'rebase-transient-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  const save = (message) => { git('add', '.'); git('commit', '-qm', message); return git('rev-parse', 'HEAD'); };
  git('init', '-q'); git('config', 'user.name', 'Fixture'); git('config', 'user.email', 'fixture@example.invalid');
  const skill = 'skills/software-development/example-skill';
  writeFileSync(path.join(repo, 'AGENTS.md'), `<!-- openspec-mechanical-companions: ${JSON.stringify({ packages: { [skill]: ['README.md'] } })} -->\n`);
  const original = '# example-skill\nVersion 1.0.0\na\nb\nc\nd\ne\n';
  writeFileSync(path.join(repo, 'README.md'), original); writeFileSync(path.join(repo, 'code.txt'), 'old\n');
  const oldParent = save('parent'); writeFileSync(path.join(repo, 'plan.txt'), 'plan\n'); const oldPlan = save('plan');
  writeFileSync(path.join(repo, 'README.md'), original.replace('1.0.0', '1.1.0'));
  writeFileSync(path.join(repo, 'code.txt'), 'temporary reviewed\n'); save('first');
  writeFileSync(path.join(repo, 'code.txt'), 'old\n'); const oldHead = save('second');
  git('checkout', '-qb', 'upstream', oldParent); writeFileSync(path.join(repo, 'README.md'), original + 'upstream\n');
  const newParent = save('upstream'); git('cherry-pick', oldPlan); const newPlan = git('rev-parse', 'HEAD');
  writeFileSync(path.join(repo, 'README.md'), original.replace('1.0.0', '1.1.0') + 'upstream\n');
  writeFileSync(path.join(repo, 'code.txt'), 'temporary unreviewed\n'); save('first');
  writeFileSync(path.join(repo, 'code.txt'), 'old\n'); const newHead = save('second');
  assert.throws(() => compareRebasedPatches({ repo, oldPlan, oldHead, newPlan, newHead,
    union: { oldParent, newParent, scope: [skill] } }), /range-diff|mapping|patch differs/);
});

test('declared companions discover exact assertions and admit only scoped mechanical edits', (t) => {
  const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'mechanical-companion-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  git('init', '-q'); git('config', 'user.name', 'Fixture'); git('config', 'user.email', 'fixture@example.invalid');
  mkdirSync(path.join(repo, 'tests'), { recursive: true });
  mkdirSync(path.join(repo, '.claude-plugin'), { recursive: true });
  const skill = 'skills/software-development/example-skill', file = 'tests/inventory.test.mjs';
  const catalog = '.claude-plugin/marketplace.json';
  mkdirSync(path.join(repo, skill), { recursive: true });
  writeFileSync(path.join(repo, skill, 'SKILL.md'), '---\nversion: 1.2.3\n---\n');
  const marker = `<!-- openspec-mechanical-companions: ${JSON.stringify({ packages: { [skill]: [file, catalog] } })} -->\n`;
  writeFileSync(path.join(repo, 'AGENTS.md'), marker);
  const manifest = { plugins: [{ name: 'example-plugin', version: '1.0.0', skills: ['./' + skill] },
    { name: 'other-plugin', version: '1.0.0', skills: ['./skills/software-development/other'] }] };
  writeFileSync(path.join(repo, catalog), JSON.stringify(manifest, null, 2));
  writeFileSync(path.join(repo, file), 'const skill = "example-skill";\nconst version = "1.2.3";\nassert.equal(security.mode, 1); // skills\n');
  git('add', '.'); git('commit', '-qm', 'parent'); const parent = git('rev-parse', 'HEAD');
  const discovered = discoverMechanicalCompanions({ repo, parent, scope: [skill] });
  assert.ok(discovered.assertions.some((entry) => entry.path === file && entry.line === 2));
  const catalogAssertions = discovered.assertions.filter((entry) => entry.path === catalog);
  assert.equal(catalogAssertions.length, 1);
  assert.ok(catalogAssertions[0].text.includes('1.0.0'));
  writeFileSync(path.join(repo, skill, 'SKILL.md'), '---\nversion: 1.3.0\n---\n');
  writeFileSync(path.join(repo, file), 'const skill = "example-skill";\nconst version = "1.3.0";\nassert.equal(security.mode, 1); // skills\n');
  git('add', '.'); git('commit', '-qm', 'version'); const head = git('rev-parse', 'HEAD');
  const proof = { repo, parent, plan: parent, head, scope: [skill], paths: [file] };
  assert.equal(verifyMechanicalCompanions(proof), true);
  assert.throws(() => verifyMechanicalCompanions({ ...proof, scope: ['skills/software-development/other'] }), /scope drift/);
  const near = 'const skill = "example-skill";\n\n\n\n\nconst version = "1.2.3";\n';
  writeFileSync(path.join(repo, file), near);
  git('add', '.'); git('commit', '-qm', 'non-assertion version baseline');
  const outsideAssertion = git('rev-parse', 'HEAD');
  writeFileSync(path.join(repo, skill, 'SKILL.md'), '---\nversion: 1.4.0\n---\n');
  writeFileSync(path.join(repo, file), near.replace('1.2.3', '1.4.0'));
  git('add', '.'); git('commit', '-qm', 'unrelated version substitution');
  assert.throws(() => verifyMechanicalCompanions({ ...proof, parent: outsideAssertion, plan: outsideAssertion,
    head: git('rev-parse', 'HEAD') }), /Non-mechanical/);
  writeFileSync(path.join(repo, file), 'const skill = "example-skill";\nconst version = "2.0.0";\nassert.equal(security.mode, 1); // skills\nrunUnrelatedCode();\n');
  git('add', '.'); git('commit', '-qm', 'substantive');
  assert.throws(() => verifyMechanicalCompanions({ ...proof, head: git('rev-parse', 'HEAD') }), /Non-mechanical/);
  writeFileSync(path.join(repo, file), 'const skill = "example-skill";\nconst version = "1.2.3";\nassert.equal(security.mode, 0); // skills\n');
  git('add', '.'); git('commit', '-qm', 'non-mechanical numeric edit');
  assert.throws(() => verifyMechanicalCompanions({ ...proof, head: git('rev-parse', 'HEAD') }), /Non-mechanical/);
  writeFileSync(path.join(repo, file), 'const skill = "example-skill";\nconst version = "1.2.3";\nassert.equal(security.mode, 1); // skills\n');
  manifest.plugins[0].version = '1.1.0';
  writeFileSync(path.join(repo, catalog), JSON.stringify(manifest, null, 2));
  git('add', '.'); git('commit', '-qm', 'catalog version');
  assert.equal(verifyMechanicalCompanions({ ...proof, head: git('rev-parse', 'HEAD'), paths: [catalog] }), true);
  manifest.plugins[1].version = '1.1.0';
  writeFileSync(path.join(repo, catalog), JSON.stringify(manifest, null, 2));
  git('add', '.'); git('commit', '-qm', 'unrelated catalog version');
  assert.throws(() => verifyMechanicalCompanions({ ...proof, head: git('rev-parse', 'HEAD'), paths: [catalog] }), /Unrelated catalog/);
});

test('mechanical companion rejects moved assertions and unrelated numeric edits', (t) => {
  const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'companion-hardening-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  git('init', '-q'); git('config', 'user.name', 'Fixture'); git('config', 'user.email', 'fixture@example.invalid');
  const skill = 'skills/software-development/example-skill';
  mkdirSync(path.join(repo, skill), { recursive: true });
  writeFileSync(path.join(repo, skill, 'SKILL.md'), '---\nversion: 1.0.0\n---\n');
  writeFileSync(path.join(repo, 'AGENTS.md'), `<!-- openspec-mechanical-companions: ${JSON.stringify({ packages: { [skill]: ['README.md'] } })} -->\n`);
  writeFileSync(path.join(repo, 'README.md'), 'example-skill has 49 files and budget 25 USD.\n');
  git('add', '.'); git('commit', '-qm', 'plan'); const parent = git('rev-parse', 'HEAD');
  writeFileSync(path.join(repo, 'README.md'), 'example-skill has 50 files and budget 30 USD.\n');
  git('add', '.'); git('commit', '-qm', 'bad numeric edit'); const head = git('rev-parse', 'HEAD');
  assert.throws(() => verifyMechanicalCompanions({ repo, parent, plan: parent, head, scope: [skill], paths: ['README.md'] }), /Non-mechanical/);
});

test('mechanical companion rejects moving an assertion into a skipped test', (t) => {
  const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'companion-move-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  git('init', '-q'); git('config', 'user.name', 'Fixture'); git('config', 'user.email', 'fixture@example.invalid');
  const skill = 'skills/software-development/example-skill', file = 'tests/inventory.test.mjs';
  mkdirSync(path.join(repo, skill), { recursive: true }); mkdirSync(path.join(repo, 'tests'));
  writeFileSync(path.join(repo, skill, 'SKILL.md'), '---\nversion: 1.0.0\n---\n');
  writeFileSync(path.join(repo, 'AGENTS.md'), `<!-- openspec-mechanical-companions: ${JSON.stringify({ packages: { [skill]: [file] } })} -->\n`);
  const spacer = '// unrelated\n'.repeat(20);
  writeFileSync(path.join(repo, file), 'const skill = "example-skill";\ntest("active", () => {\nassert.equal(files.length, 2);\n});\n' + spacer + 'test.skip("inactive", () => {\n});\n');
  git('add', '.'); git('commit', '-qm', 'plan'); const parent = git('rev-parse', 'HEAD');
  writeFileSync(path.join(repo, file), 'const skill = "example-skill";\ntest("active", () => {\n});\n' + spacer + 'test.skip("inactive", () => {\nassert.equal(files.length, 1);\n});\n');
  git('add', '.'); git('commit', '-qm', 'moved'); const head = git('rev-parse', 'HEAD');
  assert.throws(() => verifyMechanicalCompanions({ repo, parent, plan: parent, head, scope: [skill], paths: [file] }), /Non-mechanical/);
});

test('local feasibility measures package and script bounds and refuses bad evidence', (t) => {
  const root = mkdtempSync(path.join(realpathSync(tmpdir()), 'feasibility-'));
  t.after(() => rmSync(root, removeTempDirOptions));
  execFileSync('git', ['init', '-q', root]);
  for (const name of ['skills/software-development/openspec-delivery', 'skills/autonomous-ai-agents/autonomous-implementation-review']) {
    mkdirSync(path.join(root, name, 'scripts'), { recursive: true });
    writeFileSync(path.join(root, name, 'SKILL.md'), 'fixture');
    writeFileSync(path.join(root, name, 'scripts', 'x.mjs'), 'ok');
  }
  const source = path.join(root, 'hermes'); mkdirSync(path.join(source, 'tools'), { recursive: true });
  writeFileSync(path.join(source, 'tools', 'skills_guard.py'), '# fixture');
  const ref = (name, value) => { const file = path.join(root, name), bytes = Buffer.from(JSON.stringify(value)); writeFileSync(file, bytes); return { file, sha256: createHash('sha256').update(bytes).digest('hex') }; };
  const manifest = ref('manifest.json', { schemaVersion: 1, packets: [{ paths: ['plan/file.md'] }] });
  const host = ref('host.json', { schemaVersion: 3, reviewer: { client: 'claude', model: 'test' }, maxBudgetUsd: 2.5 });
  const env = { ...process.env, HERMES_SOURCE: source, PYTHONPATH: source };
  const input = { repo: root, feasibility: { manifest, host, maxPackets: 1, maxUsd: 2.5 } };
  const run = () => deliveryFeasibility(input, { env, probe: () => true });
  assert.equal(run().ok, true);
  assert.equal(run().checks.find((v) => v.id === 'reviewEstimate').costSettlement, 'reported');
  input.feasibility.maxUsd = 2.49;
  assert.equal(run().checks.find((v) => v.id === 'reviewEstimate').ok, false);
  input.feasibility.maxUsd = 2.5;
  input.feasibility.host = ref('bad-host.json', { schemaVersion: 3, reviewer: { client: 'claude', model: 'test' }, maxBudgetUsd: 10.1 });
  assert.equal(run().checks.find((v) => v.id === 'reviewEstimate').ok, false);
  for (const [name, client, proofLevel, authentication, expected] of [
    ['grok', 'grok', 'receipt-only', { mode: 'native-home', home: '/tmp/grok-home' }, true],
    ['claude', 'claude', undefined, { mode: 'native-home', home: '/tmp/claude-home' }, true],
    ['agy', 'agy', 'receipt-only', { mode: 'native-home', home: '/tmp/agy-home' }, true],
    ['agy-whole-file', 'agy', 'whole-file-read', { mode: 'native-home', home: '/tmp/agy-home' }, false],
    ['bad-proof', 'grok', 'invalid', { mode: 'native-home', home: '/tmp/grok-home' }, false],
    ['bad-auth', 'claude', 'receipt-only', { mode: 'xai-api-key' }, false],
  ]) {
    input.feasibility.host = ref(`${name}.json`, { schemaVersion: 3, reviewer: { client, model: 'test' }, maxBudgetUsd: 2.5,
      ...(proofLevel === undefined ? {} : { proofLevel }), authentication });
    assert.equal(run().checks.find((v) => v.id === 'reviewEstimate').ok, expected, name);
    if (name === 'grok') assert.equal(run().checks.find((v) => v.id === 'reviewEstimate').costSettlement, 'retained-upper-bound');
  }
  input.feasibility.host = ref('fallback.json', { schemaVersion: 3,
    reviewer: { client: 'agy', model: 'claude-opus-5-5-medium' }, maxBudgetUsd: 2.5, proofLevel: 'receipt-only',
    authentication: { mode: 'native-home', home: '/tmp/agy-home' },
    fallbackReviewer: { client: 'agy', model: 'gemini-4-carbon-medium' } });
  assert.equal(run().checks.find((v) => v.id === 'reviewEstimate').ok, false);
  input.feasibility.maxPackets = 2; input.feasibility.maxUsd = 5;
  assert.equal(run().checks.find((v) => v.id === 'reviewEstimate').estimatedUsd, 5);
  input.feasibility.maxPackets = 1; input.feasibility.maxUsd = 2.5;
  input.feasibility.host = host;
  const script = path.join(root, 'skills/software-development/openspec-delivery/scripts/x.mjs');
  const fixture = path.join(root, 'fixture.js');
  writeFileSync(fixture, Buffer.alloc(60000));
  execFileSync('git', ['-C', root, 'add', 'fixture.js']);
  writeFileSync(script, Buffer.alloc(55000));
  assert.equal(run().checks.find((v) => v.id === 'scripts').ok, true);
  writeFileSync(fixture, Buffer.alloc(65537));
  assert.match(run().checks.find((v) => v.id === 'scripts').error, /fixture[.]js/);
  writeFileSync(fixture, Buffer.alloc(65536));
  assert.equal(run().checks.find((v) => v.id === 'scripts').ok, true);
  writeFileSync(script, Buffer.alloc(55001));
  assert.equal(run().checks.find((v) => v.id === 'scripts').ok, false);
  for (let i = 0; i < 48; i++) writeFileSync(path.join(root, 'skills/autonomous-ai-agents/autonomous-implementation-review/scripts', `f${i}`), 'x');
  assert.equal(run().checks.find((v) => v.id === 'packages').ok, true);
  writeFileSync(path.join(root, 'skills/autonomous-ai-agents/autonomous-implementation-review/scripts', 'overflow'), 'x');
  assert.equal(run().checks.find((v) => v.id === 'packages').ok, false);
  delete env.PYTHONPATH;
  assert.equal(run().checks.find((v) => v.id === 'hermes').ok, false);
  writeFileSync(manifest.file, '{}');
  assert.equal(run().checks.find((v) => v.id === 'reviewEstimate').ok, false);
});


test('scanner probe forwards only the required environment', () => {
  let observed;
  const ok = pythonProbe('/trusted', { PATH: '/bin', PYTHONPATH: '/trusted', SECRET_TOKEN: 'secret',
    NODE_OPTIONS: '--require malicious', PYTHONSTARTUP: '/bad' }, { spawn: (command, args, options) => {
    observed = { command, args, environment: options.env }; return { status: 0, stdout: 'skills-guard-v16\n' };
  } });
  assert.equal(ok, true);
  assert.equal(observed.command, 'python3');
  assert.deepEqual(Object.keys(observed.environment).sort(), ['HERMES_SOURCE', 'HOME', 'LC_ALL', 'PATH',
    'PYTHONDONTWRITEBYTECODE', 'PYTHONNOUSERSITE', 'PYTHONPATH'].sort());
  assert.equal(observed.environment.HOME, '/nonexistent');
});

test('pre-PR hook binds the exact command and reports a failed capture', async (t) => {
  const root = mkdtempSync(path.join(realpathSync(tmpdir()), 'hook-'));
  t.after(() => rmSync(root, removeTempDirOptions));
  const checkout = path.join(root, 'checkout'); mkdirSync(checkout);
  const head = 'a'.repeat(40), argv = ['scanner', '--local'], timeoutMs = 5000;
  const authority = { schemaVersion: 1, kind: 'pre-pr-local-hook', authorized: true, reference: 'grant', checkout, head, argv, timeoutMs };
  const file = path.join(root, 'authority.json'), bytes = Buffer.from(JSON.stringify(authority)); writeFileSync(file, bytes);
  const input = { checkout, head, argv, timeoutMs, output: path.join(root, 'capture.json'),
    authority: { file, sha256: createHash('sha256').update(bytes).digest('hex') } };
  const result = await runPrePrHook(input, async (command, capture) => {
    assert.equal(command, 'capture'); assert.equal(capture.revision, head); assert.equal(capture.detached, true);
    return { ok: false, exitStatus: 1 };
  });
  assert.equal(result.ok, false); assert.equal(result.authorityReference, 'grant');
  await assert.rejects(runPrePrHook({ ...input, argv: ['other'] }), /authority/);
});

test('record-only proof binds the complete trees, relocation and new receipt', (t) => {
  const repo = mkdtempSync(path.join(tmpdir(), 'record-only-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  git('init', '-q'); git('config', 'user.name', 'Fixture'); git('config', 'user.email', 'fixture@example.invalid');
  const change = 'sample-change', active = `openspec/changes/${change}`;
  const archive = `openspec/changes/archive/2026-12-01-${change}`;
  mkdirSync(path.join(repo, active), { recursive: true });
  mkdirSync(path.join(repo, 'openspec/changes/archive'), { recursive: true });
  writeFileSync(path.join(repo, active, 'proposal.md'), 'approved bytes\n');
  writeFileSync(path.join(repo, 'product.txt'), 'product\n');
  git('add', '.'); git('commit', '-qm', 'integrated'); const verified = git('rev-parse', 'HEAD');
  renameSync(path.join(repo, active), path.join(repo, archive));
  mkdirSync(path.join(repo, archive, 'evidence'));
  const receiptPath = `${archive}/evidence/receipt.json`, bytes = Buffer.from('{"receipt":true}\n');
  writeFileSync(path.join(repo, receiptPath), bytes);
  git('add', '-A'); git('commit', '-qm', 'archive'); const head = git('rev-parse', 'HEAD');
  const proof = { repo, change, verified, head, archive, receiptPath, receiptSha256: sha256(bytes) };
  assert.equal(verifyRecordOnlyClosure(proof), true);
  assert.throws(() => verifyRecordOnlyClosure({ ...proof, receiptSha256: '0'.repeat(64) }), /Receipt bytes/);
  const waived = Buffer.from('{"schemaVersion":3,"recordKind":"operator-waived-closure-receipt"}\n');
  writeFileSync(path.join(repo, receiptPath), waived);
  git('add', '.'); git('commit', '-qm', 'waived receipt');
  assert.throws(() => verifyRecordOnlyClosure({ ...proof, head: git('rev-parse', 'HEAD'), receiptSha256: sha256(waived) }), /fresh factual closure review/);
  writeFileSync(path.join(repo, receiptPath), bytes);
  writeFileSync(path.join(repo, 'product.txt'), 'hidden change\n');
  git('add', '.'); git('commit', '-qm', 'unrelated');
  assert.throws(() => verifyRecordOnlyClosure({ ...proof, head: git('rev-parse', 'HEAD') }), /Non-archive/);
  writeFileSync(path.join(repo, 'product.txt'), 'product\n');
  writeFileSync(path.join(repo, archive, 'proposal.md'), 'changed bytes\n');
  git('add', '.'); git('commit', '-qm', 'altered relocation');
  assert.throws(() => verifyRecordOnlyClosure({ ...proof, head: git('rev-parse', 'HEAD') }), /Relocated|archive content/);
});
