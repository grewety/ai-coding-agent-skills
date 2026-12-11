import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { watchPullRequest } from '../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs';
import { observePullRequest } from '../skills/software-development/openspec-delivery/scripts/evidence-cli.mjs';

const head = 'a'.repeat(40);
const input = { repository: 'owner/repo', number: 42, head, timeoutMs: 5000, intervalMs: 1000 };
const observation = (checks, other = {}) => ({ head, prState: 'OPEN', checks,
  reviewThreads: { totalUnresolved: 0, unresolvedThreads: [] }, ...other });

test('PR watch CLI documents --repo and merges the exact repository before polling', async (t) => {
  const { runDeliveryCli } = await import('../skills/software-development/openspec-delivery/scripts/records-maintenance.mjs');
  const cli = fileURLToPath(new URL('../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs', import.meta.url));
  const help = execFileSync(process.execPath, [cli, 'pr-watch', '--help'], { encoding: 'utf8' });
  assert.match(help, /--repo <owner\/repo>/);
  assert.match(help, /read-only at the exact head/);
  const root = mkdtempSync(path.join(tmpdir(), 'pr-watch-repo-'));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const file = path.join(root, 'input.json');
  const { repository, ...withoutRepo } = input;
  writeFileSync(file, JSON.stringify(withoutRepo));
  let observed;
  const calls = [];
  const run = async (executable, args) => {
    assert.equal(executable, 'gh');
    calls.push(args);
    if (args[0] === 'pr') return { stdout: JSON.stringify({ headRefOid: head, state: 'OPEN',
      statusCheckRollup: [{ __typename: 'CheckRun', name: 'verify', status: 'COMPLETED', conclusion: 'SUCCESS' }] }) };
    if (args.includes('--paginate')) return { stdout: JSON.stringify({ total_count: 1,
      check_runs: [{ name: 'verify', head_sha: head, id: 1 }] }) };
    return { stdout: JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: {
      nodes: [], pageInfo: { hasNextPage: false, endCursor: null },
    } } } } }) };
  };
  await runDeliveryCli((command, value) => {
    assert.equal(command, 'pr-watch');
    observed = value;
    return watchPullRequest(value, { observe: identity => observePullRequest(identity, run) });
  }, ['pr-watch', '--input', file, '--repo', repository]);
  assert.deepEqual(observed, input);
  assert.equal(calls.length, 3);
  assert.deepEqual(calls[0].slice(0, 5), ['pr', 'view', '42', '--repo', repository]);
  assert.ok(calls[1].includes(`repos/${repository}/commits/${head}/check-runs?per_page=100`));
  assert.ok(calls[2].includes('owner=owner') && calls[2].includes('name=repo') && calls[2].includes('number=42'));
  assert.ok(calls[2].some(arg => arg.startsWith('query=query')) && !calls.some(args => args.includes('mutation')));
  writeFileSync(file, JSON.stringify(input));
  await runDeliveryCli((_command, value) => {
    assert.equal(value.repository, repository);
    return { state: 'complete' };
  }, ['pr-watch', '--input', file, '--repo', 'Owner/REPO']);
  assert.throws(() => execFileSync(process.execPath, [cli, 'pr-watch', '--input', file, '--repo', 'other/repo']),
    ({ stdout }) => JSON.parse(stdout).error === 'Conflicting PR repository selection');
});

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

async function watchPolls(polls, timeoutMs = 10000) {
  let time = 0;
  const sleeps = [];
  const budgets = [];
  const result = await watchPullRequest({ ...input, timeoutMs }, {
    now: () => time,
    sleep: async ms => { sleeps.push(ms); time += ms; },
    observe: async ({ timeoutMs }) => {
      const poll = polls[budgets.length];
      budgets.push(timeoutMs);
      if (poll instanceof Error) throw poll;
      assert.ok(poll, 'Unexpected poll');
      return observation([poll]);
    },
  });
  assert.equal(result.observations, budgets.length);
  return { result, sleeps, budgets };
}

function ghHttpError(status) {
  return Object.assign(new Error('Command failed: gh pr view'), {
    code: 1,
    stderr: `gh: request failed (HTTP ${status})\n`,
  });
}

const http499 = ghHttpError(499);
const http502 = ghHttpError(502);

test('PR watch recovers after one or two transient errors and resets after a successful poll', async () => {
  for (const [polls, delays] of [
    [[http499, 'success'], 1],
    [[http499, http502, 'success'], 2],
    [[http499, http502, 'pending', http499, http502, 'success'], 5],
  ]) {
    const { result, sleeps } = await watchPolls(polls);
    assert.equal(result.state, 'complete');
    assert.equal(result.observations, polls.length);
    assert.deepEqual(sleeps, Array(delays).fill(1000));
  }
});

test('PR watch fails closed on a third transient error or the watch deadline', async () => {
  const { result, sleeps } = await watchPolls([http499, http502, http499]);
  assert.equal(result.state, 'unverified');
  assert.equal(result.observations, 3);
  assert.equal(result.detail, http499.message);
  assert.deepEqual(sleeps, [1000, 1000]);

  const expired = await watchPolls([http499, http502], 1500);
  assert.equal(expired.result.state, 'unverified');
  assert.equal(expired.result.observations, 2);
  assert.equal(expired.result.detail, http502.message);
  assert.deepEqual(expired.budgets, [1500, 500]);
  assert.deepEqual(expired.sleeps, [1000, 500]);
});

test('PR watch retries allowlisted status codes and transport diagnostics from gh', async () => {
  for (const error of [
    ...[499, 502, 503, 504].map(ghHttpError),
    Object.assign(new Error('request failed'), { code: 'ETIMEDOUT' }),
    ...['read ECONNRESET', 'getaddrinfo EAI_AGAIN', 'net/http: TLS handshake timeout',
      'Post "https://api.github.com/graphql": EOF\n'].map(stderr =>
      Object.assign(new Error('Command failed: gh api graphql'), { code: 1, stderr })),
  ]) {
    const { result, sleeps } = await watchPolls([error, 'success']);
    assert.equal(result.state, 'complete');
    assert.equal(result.observations, 2);
    assert.deepEqual(sleeps, [1000]);
  }
});

test('PR watch fails closed immediately on permanent poll errors', async () => {
  for (const error of [
    ...[401, 403, 404, 422].map(ghHttpError),
    new SyntaxError('Invalid JSON containing "HTTP 502"'),
    Object.assign(new Error('spawn gh ENOENT'), { code: 'ENOENT' }),
    Object.assign(new Error('Command failed: gh api graphql'), { code: 'EOF', stderr: 'gh: permission denied\n' }),
  ]) {
    const { result, sleeps } = await watchPolls([error]);
    assert.equal(result.state, 'unverified');
    assert.equal(result.observations, 1);
    assert.equal(result.detail, error.message);
    assert.deepEqual(sleeps, []);
  }
});

test('PR watch rejects HTTP statuses found only in the command error message', async () => {
  for (const status of [499, 502, 503, 504]) {
    for (const stderr of [undefined, '', 'gh: permission denied\n']) {
      const error = Object.assign(new Error(`Command failed: gh pr view "HTTP ${status}"`), { code: 1, stderr });
      const { result, sleeps } = await watchPolls([error, 'success']);
      assert.equal(result.state, 'unverified');
      assert.equal(result.observations, 1);
      assert.equal(result.detail, error.message);
      assert.deepEqual(sleeps, []);
    }
  }
});

test('PR watch retries stderr transport failures when the command message echoes a permanent HTTP status', async () => {
  for (const stderr of ['read ECONNRESET', 'net/http: TLS handshake timeout',
    'Post "https://api.github.com/graphql": EOF\n']) {
    for (const status of [403, 404]) {
      const error = Object.assign(new Error(`Command failed: gh pr view "HTTP ${status}"`), {
        code: 1,
        stderr,
      });
      const { result, sleeps } = await watchPolls([error, 'success']);
      const pair = `HTTP ${status} with ${stderr.trim()}`;
      assert.equal(result.state, 'complete', pair);
      assert.equal(result.observations, 2, pair);
      assert.deepEqual(sleeps, [1000], pair);
    }
  }
});

test('PR watch rejects command failures that echo transport tokens in the repository name', async () => {
  for (const token of ['ECONNRESET', 'ETIMEDOUT', 'EAI_AGAIN', 'EOF']) {
    const repository = `owner/${token}`;
    const error = Object.assign(new Error(`Command failed: gh pr view 42 --repo ${repository} --json headRefOid,state,statusCheckRollup\n`),
      { code: 1, stderr: '' });
    const sleeps = [];
    const result = await watchPullRequest({ ...input, repository }, {
      now: () => 0,
      sleep: async ms => { sleeps.push(ms); },
      observe: async () => { throw error; },
    });
    assert.equal(result.state, 'unverified');
    assert.equal(result.observations, 1);
    assert.equal(result.detail, error.message);
    assert.deepEqual(sleeps, []);
  }
});

test('PR watch reports a changed head before fetching its checks or threads', async () => {
  const observedHead = 'b'.repeat(40);
  const result = await watchPullRequest(input, {
    sleep: async () => assert.fail('Changed head must not retry'),
    observe: identity => observePullRequest(identity, async (_command, args) => {
      assert.equal(args[0], 'pr');
      return { stdout: JSON.stringify({ headRefOid: observedHead, state: 'OPEN', statusCheckRollup: [] }) };
    }),
  });
  assert.equal(result.state, 'changed-head');
  assert.equal(result.observedHead, observedHead);
  assert.equal(result.observations, 1);
});

test('finish preflight preserves finish-readiness admission', async () => {
  const { deliveryCommand } = await import('../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs');
  const input = { change: 'synthetic' };
  await assert.rejects(deliveryCommand('finish-preflight', input));
  await assert.rejects(deliveryCommand('finish-readiness', input));
  const direct = await deliveryCommand('finish-readiness', { directEdit: {} });
  assert.equal(direct.ready, false);
  assert.equal(direct.predicate, 'DIRECT_EDIT_EVIDENCE_UNVERIFIED');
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

test('required-only watch requires distinct, exact-head identities for duplicate check names', async () => {
  const watch = (namedChecks) => watchPullRequest({ ...input, requiredChecks: ['verify'] }, {
    observe: async () => observation(['success', 'success'], { namedChecks }),
  });
  const checks = [
    { name: 'verify', state: 'success', detailsUrl: 'https://example.test/run/1', head },
    { name: 'verify', state: 'failure', detailsUrl: 'https://example.test/run/2', head },
  ];
  const result = await watch(checks);
  assert.equal(result.state, 'failure');
  assert.equal((await watch([checks[0], { ...checks[1], head: 'b'.repeat(40) }])).state, 'unverified');
  assert.equal((await watch([checks[0], { ...checks[1], detailsUrl: checks[0].detailsUrl }])).state, 'unverified');
  assert.equal((await watch([checks[0], { name: 'verify', state: 'success', head }])).state, 'unverified');
  assert.equal((await watch(checks.map(({ detailsUrl, ...check }, index) => ({ ...check, runId: String(index + 1) })))).state, 'failure');
});

test('settle-all defers a missing aggregate only while exact-head checks are pending', async () => {
  const matrix = { name: 'Verify skills (windows-latest)', head };
  const pending = [{ ...matrix, state: 'pending' }];
  const settled = [{ ...matrix, state: 'success' }];
  const verify = { name: 'verify', state: 'success', head, runId: '2' };
  const watch = (...polls) => {
    let time = 0;
    let index = 0;
    return watchPullRequest({ ...input, settleAll: true, requiredChecks: ['verify'] }, {
      now: () => time, sleep: async ms => { time += ms; },
      observe: async () => {
        const namedChecks = polls[Math.min(index++, polls.length - 1)];
        return observation(namedChecks.map(check => check.state), { namedChecks });
      },
    });
  };
  const complete = await watch(pending, [...settled, { ...verify, state: 'pending' }], [...settled, verify]);
  assert.equal(complete.state, 'complete');
  assert.equal(complete.observations, 3);
  assert.deepEqual(complete.checks, [...settled, verify]);
  const missing = await watch(pending, settled);
  assert.equal(missing.state, 'unverified');
  assert.equal(missing.observations, 2);
  const duplicate = await watch([...pending, verify, { ...verify, runId: '3' }]);
  assert.equal(duplicate.state, 'unverified');
  assert.equal(duplicate.observations, 1);
  assert.equal((await watch([{ ...pending[0], head: 'b'.repeat(40) }])).state, 'unverified');
  assert.equal((await watch(pending)).state, 'timeout');
});

test('optional skipped checks settle but required skipped checks and unresolved threads block', async () => {
  const optional = observation(['success', 'skipped'], { namedChecks: [
    { name: 'verify', state: 'success' }, { name: 'optional', state: 'skipped' },
  ] });
  const watch = (value, requiredChecks = ['verify']) => watchPullRequest({ ...input, settleAll: true, requiredChecks }, { observe: async () => value });
  assert.equal((await watch(optional)).state, 'complete');
  let time = 0;
  const legacy = await watchPullRequest(input, { now: () => time, sleep: async (ms) => { time += ms; },
    observe: async () => observation(['skipped']) });
  assert.equal(legacy.state, 'timeout');
  assert.equal((await watch(optional, ['optional'])).state, 'failure');
  const threads = { totalUnresolved: 1, unresolvedThreads: [{ id: 'thread', isOutdated: false, comments: [{ url: 'https://example.test/comment', commitOid: head }] }] };
  const result = await watch({ ...optional, reviewThreads: threads });
  assert.equal(result.state, 'unresolved-threads');
  assert.deepEqual(result.reviewThreads, threads);
  assert.equal((await watch({ ...optional, reviewThreads: undefined })).state, 'unverified');
});

test('PR observation reads complete gh-compatible pages and rejects incomplete readbacks', async () => {
  const calls = [];
  const rollup = [1, 2].map((n) => ({ __typename: 'CheckRun', name: 'verify', status: 'COMPLETED',
    conclusion: n === 1 ? 'SUCCESS' : 'SKIPPED', detailsUrl: `https://example.test/${n}` }));
  const page = (n) => ({ total_count: 2, check_runs: [{ name: 'verify', details_url: `https://example.test/${n}`, head_sha: head, id: n }] });
  const thread = { id: 'T1', isResolved: false, isOutdated: true, path: 'src/a', line: 2,
    comments: { nodes: [{ url: 'https://example.test/comment', commit: { oid: head } }], pageInfo: { hasNextPage: false } } };
  const query = (nodes, next, cursor) => ({ data: { repository: { pullRequest: { reviewThreads: { nodes,
    pageInfo: { hasNextPage: next, endCursor: cursor } } } } } });
  let truncate = false;
  const run = async (_command, args) => {
    calls.push(args);
    if (args[0] === 'pr') return { stdout: JSON.stringify({ headRefOid: head, state: 'OPEN', statusCheckRollup: rollup }) };
    if (args.includes('--paginate')) return { stdout: JSON.stringify(page(1)) + '\n' + (truncate ? '' : JSON.stringify(page(2)) + '\n') };
    return { stdout: JSON.stringify(args.includes('cursor=next') ? query([thread], false, null) : query([], true, 'next')) };
  };
  const result = await observePullRequest({ repository: 'owner/repo', number: 42, timeoutMs: 5000 }, run);
  assert.deepEqual(result.checks, ['success', 'skipped']);
  assert.equal(result.reviewThreads.totalUnresolved, 1);
  assert.equal(result.reviewThreads.unresolvedThreads[0].url, 'https://example.test/comment');
  assert.equal(result.reviewThreads.unresolvedThreads[0].commitOid, head);
  assert.equal(result.reviewThreads.unresolvedThreads[0].comments[0].commitOid, head);
  assert.ok(calls.some((args) => args.includes('--paginate') && !args.includes('--slurp')));
  truncate = true;
  await assert.rejects(observePullRequest({ repository: 'owner/repo', number: 42, timeoutMs: 5000 }, run), /pagination/);
});

test('PR observation verifies paginated check-run completeness for unique names', async () => {
  const calls = [];
  const rollup = [{ __typename: 'CheckRun', name: 'verify', status: 'COMPLETED', conclusion: 'SUCCESS' }];
  const run = async (_command, args) => {
    calls.push(args);
    if (args[0] === 'pr') return { stdout: JSON.stringify({ headRefOid: head, state: 'OPEN', statusCheckRollup: rollup }) };
    if (args.includes('--paginate')) return { stdout: JSON.stringify({ total_count: 2, check_runs: [
      { name: 'verify', head_sha: head, id: 1 }, { name: 'security', head_sha: head, id: 2 },
    ] }) + '\n' };
    throw new Error('Unexpected thread readback');
  };
  await assert.rejects(observePullRequest({ repository: 'owner/repo', number: 42, timeoutMs: 5000 }, run), /Incomplete check-run rollup/);
  assert.ok(calls.some((args) => args.includes('--paginate')));
});

const settledRun = (name, id) => ({ name, id, head_sha: head, status: 'completed', conclusion: 'success',
  details_url: `https://example.test/run/${id}` });
const verifyRun = settledRun('verify', 1);
const securityRun = settledRun('security', 2);

function watchRollup(firstRollup, runs, { recovers = false } = {}) {
  let time = 0;
  const sleeps = [];
  const run = async (_command, args) => {
    if (args[0] === 'pr') {
      const rollup = recovers && time > 0 ? runs : firstRollup;
      return { stdout: JSON.stringify({ headRefOid: head, state: 'OPEN', mergeStateStatus: 'CLEAN',
        statusCheckRollup: rollup.map(({ name, details_url }) => ({ __typename: 'CheckRun', name,
          detailsUrl: details_url, status: 'COMPLETED', conclusion: 'SUCCESS' })) }) };
    }
    if (args.includes('--paginate')) return { stdout: JSON.stringify({ total_count: runs.length, check_runs: runs }) };
    assert.ok(recovers && time > 0, 'Unreconciled inventories must not reach confirmation');
    return { stdout: JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: {
      nodes: [], pageInfo: { hasNextPage: false, endCursor: null },
    } } } } }) };
  };
  return watchPullRequest({ ...input, settleAll: true, requiredChecks: ['verify'], timeoutMs: 2500 }, {
    observe: (query) => observePullRequest(query, run), now: () => time,
    sleep: async (ms) => { sleeps.push(ms); time += ms; },
  }).then((result) => ({ result, sleeps }));
}

test('settle-all retries an initial count mismatch or missing run match and confirms the reconciled rollup', async () => {
  for (const rollup of [[verifyRun], [verifyRun, settledRun('security', 3)]]) {
    const { result, sleeps } = await watchRollup(rollup, [verifyRun, securityRun], { recovers: true });
    assert.equal(result.state, 'complete');
    assert.equal(result.observations, 2);
    assert.deepEqual(sleeps, [1000]);
    assert.deepEqual(result.checks.map(({ runId, state }) => [runId, state]), [['1', 'success'], ['2', 'success']]);
  }
});

test('settle-all reports an incomplete rollup at the deadline when the count never reconciles', async () => {
  const { result, sleeps } = await watchRollup([verifyRun], [verifyRun, securityRun]);
  assert.equal(result.state, 'unverified');
  assert.equal(result.detail, 'Incomplete check-run rollup');
  assert.equal(result.observations, 3);
  assert.deepEqual(sleeps, [1000, 1000, 500]);
});

test('settle-all rejects stale, invalid or duplicate run identities even during a count mismatch', async () => {
  for (const invalid of [{ head_sha: 'b'.repeat(40) }, { id: 0 }, { id: verifyRun.id }]) {
    const { result, sleeps } = await watchRollup([verifyRun], [verifyRun, { ...securityRun, ...invalid }]);
    assert.equal(result.state, 'unverified');
    assert.equal(result.detail, 'Ambiguous or stale check-run readback');
    assert.deepEqual(sleeps, []);
  }
});
