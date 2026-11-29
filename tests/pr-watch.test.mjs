import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watchPullRequest } from '../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs';

const head = 'a'.repeat(40);
const input = { repository: 'owner/repo', number: 42, head, timeoutMs: 5000, intervalMs: 1000 };
const observation = (checks, other = {}) => ({ head, prState: 'OPEN', checks, ...other });

test('PR watch binds the exact head and reports failure or completion', async () => {
  for (const [value, state] of [[observation(['success']), 'complete'], [observation(['failure']), 'failure'],
    [observation(['success'], { head: 'b'.repeat(40) }), 'changed-head'], [observation([]), 'unverified'],
    [observation(['unknown']), 'unverified']]) {
    assert.equal((await watchPullRequest(input, { observe: async () => value })).state, state);
  }
});
test('PR watch expires under a finite deadline and fails closed on read errors', async () => {
  let time = 0;
  const pending = await watchPullRequest(input, { now: () => time, sleep: async (ms) => { time += ms; },
    observe: async () => observation(['pending']) });
  assert.equal(pending.state, 'timeout');
  assert.equal(pending.observations, 5);
  time = 0;
  const late = await watchPullRequest(input, { now: () => time, observe: async () => { time = 5000; return observation(['success']); } });
  assert.equal(late.state, 'timeout');
  assert.equal((await watchPullRequest(input, { observe: async () => { throw new Error('offline'); } })).state, 'unverified');
  await assert.rejects(watchPullRequest({ ...input, timeoutMs: 0 }), /bounds/);
  await assert.rejects(watchPullRequest({ ...input, repository: 'owner/repo;command' }), /identity/);
});

test('finish preflight preserves finish-readiness admission', async () => {
  const { deliveryCommand } = await import('../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs');
  const input = { change: 'synthetic' };
  await assert.rejects(deliveryCommand('finish-preflight', input));
  await assert.rejects(deliveryCommand('finish-readiness', input));
});

test('checkbox-child reduced gates require adopting parent and the exact two commands', async () => {
  const { verifyChildGatePolicy } = await import('../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs');
  const integratedSpec = '### Requirement: Verified checkbox-only gate inheritance\n';
  const childArgv = [['openspec', 'validate', '--all', '--strict'], ['npm', 'run', 'validate:openspec', '--', '--require-issue']];
  assert.doesNotThrow(() => verifyChildGatePolicy({ integratedSpec, childArgv }));
  assert.throws(() => verifyChildGatePolicy({ integratedSpec: '', childArgv }), /does not adopt/);
  assert.throws(() => verifyChildGatePolicy({ integratedSpec: '```md\n' + integratedSpec + '```', childArgv }), /does not adopt/);
  assert.throws(() => verifyChildGatePolicy({ integratedSpec: '<!--\n' + integratedSpec + '-->', childArgv }), /does not adopt/);
  assert.throws(() => verifyChildGatePolicy({ integratedSpec, childArgv: childArgv.slice(0, 1) }), /requires strict/);
  assert.throws(() => verifyChildGatePolicy({ integratedSpec, childArgv: childArgv.toReversed() }), /requires strict/);
});

test('settle-all waits for pending required checks after a failure', async () => {
  let time = 0;
  let calls = 0;
  const requiredChecks = ['verify', 'Aikido: check code'];
  const result = await watchPullRequest({ ...input, settleAll: true, requiredChecks }, {
    now: () => time, sleep: async (ms) => { time += ms; },
    observe: async () => ({ ...observation(['failure', calls++ ? 'success' : 'pending']), namedChecks: [
      { name: requiredChecks[0], state: 'failure' }, { name: requiredChecks[1], state: calls > 1 ? 'success' : 'pending' },
    ] }),
  });
  assert.equal(result.state, 'failure');
  assert.equal(calls, 2);
  assert.deepEqual(result.checks.map((check) => check.state), ['failure', 'success']);
  const missing = await watchPullRequest({ ...input, settleAll: true, requiredChecks }, {
    observe: async () => ({ ...observation(['success']), namedChecks: [{ name: 'verify', state: 'success' }] }),
  });
  assert.equal(missing.state, 'unverified');
});

test('settle-all requires distinct, exact-head identities for duplicate check names', async () => {
  const watch = (namedChecks) => watchPullRequest({ ...input, settleAll: true, requiredChecks: ['verify'] }, {
    observe: async () => observation(['success', 'success'], { namedChecks }),
  });
  const checks = [
    { name: 'verify', state: 'success', detailsUrl: 'https://example.test/run/1', head },
    { name: 'verify', state: 'failure', detailsUrl: 'https://example.test/run/2', head },
  ];
  const result = await watch(checks);
  assert.equal(result.state, 'failure');
  assert.equal(result.checks.length, 2);
  assert.equal((await watch([checks[0], { ...checks[1], head: 'b'.repeat(40) }])).state, 'unverified');
  assert.equal((await watch([checks[0], { ...checks[1], detailsUrl: checks[0].detailsUrl }])).state, 'unverified');
  assert.equal((await watch([checks[0], { name: 'verify', state: 'success', head }])).state, 'unverified');
  assert.equal((await watch(checks.map(({ detailsUrl, ...check }, index) => ({ ...check, runId: String(index + 1) })))).state, 'failure');
});
