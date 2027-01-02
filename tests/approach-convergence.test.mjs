import test from 'node:test';
import assert from 'node:assert/strict';
import { startConvergenceReview, convergencePacket, acceptConvergenceReview } from '../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs';
import { applyRecovery } from '../skills/software-development/openspec-delivery/scripts/operator-records.mjs';
import { generateKeyPairSync, sign, createHash as hashRecovery } from 'node:crypto';
import { reviewLedgerIdentity } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/low-touch-policy.mjs";
import { symlinkSync, lstatSync, readFileSync, renameSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { makePrivateTempDir } from './helpers/private-temp.mjs';
import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';

const change = 'example-change';
const inputs = { 'openspec/config.yaml': 'a'.repeat(64), [`openspec/changes/${change}/.openspec.yaml`]: 'b'.repeat(64), [`openspec/changes/${change}/proposal.md`]: 'c'.repeat(64), [`openspec/changes/${change}/tasks.md`]: 'd'.repeat(64) };
const charter = { clauses: ['goal', 'authority'], boundaries: ['execution'], tasks: ['1.1'], gates: ['test'] };
const binding = { route: 'terminal-adapter', qualified: true, independent: true, readOnly: true, client: 'codex', model: 'model', permissions: ['read'] };
const start = () => startConvergenceReview({ change, goal: 'goal', charter, binding, passRule: 'charter-v1', budget: 3 });
const packetHashes = { evidence: 'f'.repeat(64) };
const packet = (record, session = 'review-1') => convergencePacket({ record, inputs, packetHashes, authorSession: 'author', reviewerSession: session });
const receipt = (p, overrides = {}) => ({ identity: p.identity, readOnly: true, reference: 'receipt-' + p.identity.reviewerSession, verdict: 'Verdict: No findings', findings: [], observations: [], coverageLimitations: [], ledgerChecks: [], ...overrides });
const accept = (record, p, review = receipt(p), currentInputs = inputs) => acceptConvergenceReview({ record, packet: p, review, currentInputs, currentPacketHashes: packetHashes, recordIntegrityVerified: true });
const finding = (id, severity = 'Medium') => ({ id, severity, path: 'proposal.md', line: 1, impact: 'impact', trigger: 'trigger', remedy: 'remedy', clause: 'goal' });

test('binding is admitted before review and first record starts at zero', () => {
  for (const b of [{ ...binding, route: 'subagent' }, { ...binding, route: 'unknown' }, { ...binding, permissions: ['read', 'write'] }, { ...binding, qualified: false }, { ...binding, client: 'not-a-qualified-client' }, { ...binding, client: 'opencode' }]) assert.throws(() => startConvergenceReview({ change, goal: 'goal', charter, binding: b, passRule: 'charter-v1', budget: 3 }));
  const r = start(); assert.equal(r.cumulativeCycles, 0); assert.deepEqual(r.entries, []); assert.deepEqual(r.ledger, []);
});

test('complete identity and fresh session are required', () => {
  const r = start(), p = packet(r);
  for (const review of [receipt(p, { identity: { ...p.identity, model: 'other' } }), receipt(p, { identity: { ...p.identity, inputs: {} } }), receipt(p, { readOnly: false })]) assert.throws(() => accept(r, p, review));
  assert.throws(() => accept(r, p, receipt(p), { ...inputs, 'openspec/config.yaml': 'e'.repeat(64) }));
  const result = accept(r, p); assert.equal(result.action, 'freeze-ready'); assert.equal(result.planApproved, false); assert.equal(result.executionAuthorized, false);
  assert.throws(() => packet(result.record));
});

test('a fresh charter accepts the documented read-only containment receipt', () => {
  const r = start(), p = packet(r);
  const boundary = 'Read-only reviewer cannot execute shell commands or rehash external files';
  assert.equal(accept(r, p, receipt(p, {
    coverageLimitations: [{ class: 'containment-boundary', boundary }],
  })).action, 'freeze-ready');
  assert.deepEqual(charter.boundaries, ['execution']);
});

test('ledger preserves severity and requires explicit checks and dispositions', () => {
  let r = start(), p = packet(r);
  r = accept(r, p, receipt(p, { verdict: 'Verdict: Findings', findings: [finding('F1')] })).record;
  p = packet(r, 'review-2');
  assert.throws(() => accept(r, p));
  let out = accept(r, p, receipt(p, { ledgerChecks: [{ id: 'F1', status: 'persistent' }] }));
  assert.equal(out.action, 'blocked'); assert.equal(out.record.ledger[0].severity, 'Medium');
  assert.throws(() => accept(r, p, receipt(p, { ledgerChecks: [{ id: 'F1', status: 'resolved', disposition: 'applied', evidence: 'fixed' }] })));
  out = accept(r, p, receipt(p, { ledgerChecks: [{ id: 'F1', status: 'resolved', disposition: 'applied', evidence: 'fixed', reReviewReference: 'receipt-review-2' }] }));
  assert.equal(out.action, 'freeze-ready'); assert.equal(out.record.ledger[0].severity, 'Medium'); assert.equal(out.record.ledger[0].dispositions[0].reReviewReference, 'receipt-review-2');
});

test('severity, scope, verdict and all limitation classes are enforced', () => {
  const r = start(), p = packet(r);
  const run = (x) => accept(r, p, receipt(p, x));
  assert.equal(run({ verdict: 'Verdict: Findings', findings: [finding('L', 'Low')] }).action, 'freeze-ready');
  assert.equal(run({ verdict: 'Verdict: Findings', findings: [finding('H', 'High')] }).action, 'blocked');
  assert.equal(run({ observations: [{ ...finding('O', 'High'), clause: null, scopeDisposition: 'outside-charter' }] }).action, 'freeze-ready');
  assert.throws(() => run({ findings: [finding('L', 'Low')] }));
  for (const l of [{ class: 'declared-deferral', task: '1.1' }, { class: 'declared-deferral', gate: 'test' }, { class: 'containment-boundary', boundary: 'execution' }]) assert.equal(run({ coverageLimitations: [l] }).action, 'freeze-ready');
  for (const l of [{ class: 'declared-deferral', task: 'missing' }, { class: 'containment-boundary', boundary: 'missing' }, { class: 'unclassified' }]) assert.equal(run({ coverageLimitations: [l] }).action, 'blocked');
});

test('one packet-only re-review per snapshot preserves cycle and inputs', () => {
  let r = start(), p = packet(r);
  let out = accept(r, p, receipt(p, { coverageLimitations: [{ class: 'packet-gap', detail: 'missing evidence' }] }));
  assert.equal(out.action, 'repair-packet'); assert.equal(out.record.cumulativeCycles, 0);
  r = out.record; p = packet(r, 'review-2');
  assert.equal(accept(r, p).action, 'freeze-ready');
  out = accept(r, p, receipt(p, { coverageLimitations: [{ class: 'packet-gap', detail: 'still missing' }] }));
  assert.equal(out.action, 'blocked'); assert.equal(out.record.cumulativeCycles, 0); assert.deepEqual(out.record.entries[1].inputs, inputs);
  assert.throws(() => packet(out.record, 'review-2'));
  assert.throws(() => packet(out.record, 'review-3'), /packet/i);
});

test('bounded loop decisions preserve authority, retry and correction boundaries', async () => {
  const { convergenceDecision } = await import('../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs');
  const record = start();
  const base = { record, authority: { reference: 'grant', write: true, validate: true, review: true }, preflight: true, launchFailures: 0, repeated: false, contradictory: false, drift: false, validation: 'pass', finding: { id: 'F', classification: 'routine', inputs, paths: ['proposal'], evidence: 'e', remedy: 'fix' }, currentInputs: inputs, authorizedPaths: ['proposal'] };
  assert.equal(convergenceDecision(base).action, 'apply-validate-review');
  for (const update of [{ preflight: false }, { drift: true }, { repeated: true }, { contradictory: true }, { validation: 'fail' }, { launchFailures: 2 }, { authority: { ...base.authority, review: false } }, { record: { ...record, cumulativeCycles: 3 } }]) assert.equal(convergenceDecision({ ...base, ...update }).action, 'stop');
  const attempt = { verified: true, reference: 'attempt', binding, inputs };
  assert.equal(convergenceDecision({ ...base, launchFailures: 1 }).action, 'stop');
  assert.equal(convergenceDecision({ ...base, launchFailures: 1, priorAttempt: attempt }).action, 'retry-launch');
  for (const priorAttempt of [{ ...attempt, verified: false }, { ...attempt, reference: '' }, { ...attempt, binding: { ...binding, model: 'other' } }, { ...attempt, inputs: { ...inputs, 'openspec/config.yaml': 'e'.repeat(64) } }]) assert.equal(convergenceDecision({ ...base, launchFailures: 1, priorAttempt }).action, 'stop');
  assert.deepEqual(convergenceDecision(base).authority, { freeze: false, approval: false, execution: false, remote: false });
});

test('synthetic routine corrections reach readiness without an operator relay', async () => {
  const { convergenceDecision } = await import('../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs');
  let record = start(), current = inputs, p = packet(record), out = accept(record, p, receipt(p, { verdict: 'Verdict: Findings', findings: [finding('F1')] }));
  record = out.record;
  for (let cycle = 1; cycle <= 3; cycle++) {
    const request = { record, authority: { reference: 'grant', write: true, validate: true, review: true }, preflight: true, launchFailures: 0, repeated: false, contradictory: false, drift: false, validation: 'pass', finding: { id: 'F1', classification: 'routine', inputs: current, paths: ['proposal'], evidence: 'e', remedy: 'fix' }, currentInputs: current, authorizedPaths: ['proposal'] };
    assert.equal(convergenceDecision(request).action, 'apply-validate-review');
    const amended = { ...current, 'openspec/config.yaml': String(cycle).repeat(64) };
    p = convergencePacket({ record, inputs: amended, packetHashes, authorSession: 'author', reviewerSession: `review-${cycle + 1}`, correction: { verified: true, reference: 'validation', beforeInputs: current, amendedInputs: amended, strictExitCode: 0, metadataExitCode: 0 } });
    const check = cycle < 3 ? { id: 'F1', status: 'persistent' } : { id: 'F1', status: 'resolved', disposition: 'applied', evidence: 'fixed', reReviewReference: `receipt-review-${cycle + 1}` };
    out = accept(record, p, receipt(p, { ledgerChecks: [check] }), amended);
    assert.equal(out.action, cycle < 3 ? 'blocked' : 'freeze-ready');
    record = out.record; current = amended;
    if (out.action === 'freeze-ready') break;
  }
  assert.equal(record.cumulativeCycles, 3); assert.equal(out.remoteAuthorized, false);
  assert.deepEqual(out.inputs, current); assert.equal(out.reference, 'receipt-review-4'); assert.equal(out.policy, 'charter-v1');
  const { resolveDeliveryPolicy } = await import('../skills/software-development/openspec-delivery/scripts/delivery-policy.mjs');
  const parent = 'e'.repeat(40);
  const request = { phase: 'freeze', context: { ok: true, change, parent, target: parent, inputs: current }, selection: { revision: parent, reference: 'parent', preExecutionReview: true, continuousGoal: false, approachConvergence: true }, contractPaths: [], orchestrationAvailable: true, reviewAcceptance: out };
  const policy = resolveDeliveryPolicy(request);
  assert.equal(policy.approachPolicy, 'charter-v1'); assert.equal(policy.planApproved, false); assert.equal(policy.executionAuthorized, false);
  assert.throws(() => resolveDeliveryPolicy({ ...request, context: { ...request.context, inputs } }), /review/);
  assert.throws(() => resolveDeliveryPolicy({ ...request, selection: { ...request.selection, approachConvergence: false } }), /review/);
});

const recoveryModule = '../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/operator-recovery.mjs';
const draftWriter = { implementerFamily: 'family-c', implementerSession: 'draft-writer' };
const recoveryTerms = {
  phase: 'planning', change, inputs, stop: 'planning exhausted', blockers: [],
  limits: { corrections: 3, rounds: 4, reviews: 12, packets: 20, minutes: 120,
    runTokens: 10000, changeTokens: 20000, invocationTokens: 5000, usdMicros: 3000000 },
  usage: { corrections: 3, rounds: 4, reviews: 12, packets: 4, minutes: 45,
    runTokens: 4000, changeTokens: 8000, invocationTokens: 0, usdMicros: 1000000 },
  held: { runTokens: 500, changeTokens: 500 }, deadline: 900000,
  projection: { minutes: 5, packets: 1, invocationTokens: 2000, runTokens: 2000,
    changeTokens: 2000, usdMicros: 200000 }
};

test('Wave 64 diagnoses simultaneous exhaustion without granting the requested increases', async () => {
  const { recoveryCard } = await import(recoveryModule);
  const card = recoveryCard(recoveryTerms, { corrections: 2, rounds: 2 }, 100000);
  assert.deepEqual(card.binding, ['corrections', 'rounds', 'reviews']);
  assert.deepEqual(card.stillBinding, ['reviews']);
  assert.equal(card.counters.corrections.proposed, 5);
  assert.equal(card.counters.rounds.proposed, 6);
  assert.equal(card.counters.runTokens.remaining, 5500);
  assert.equal(card.authorized, false);
  for (const n of [0, -1, 0.1, Infinity, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => recoveryCard(recoveryTerms, { rounds: n }, 100000));
  }
  assert.throws(() => recoveryCard(recoveryTerms, { minutes: 10 }, 100000));
  assert.throws(() => recoveryCard({ ...recoveryTerms, usage: {} }, {}, 100000));
});

test('recovery CLI separates non-cycle holds from the requested totals', async () => {
  const { deliveryCommand } = await import('../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs');
  const held = { ...recoveryTerms, blockers: ['coverage'], deadline: Date.now() + 600000 };
  const card = await deliveryCommand('recovery', { held, additions: { rounds: 1 } });
  assert.equal(card.counters.rounds.proposed, 5);
  assert.equal(card.next, 'resolve blockers');
  assert.match(card.report, /coverage/);
});


function recoveryFixture(t) {
  const root = makePrivateTempDir('recovery-', t);
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const bytes = value => JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v) + '\n';
  const digest = value => hashRecovery('sha256').update(bytes(value)).digest('hex');
  const signed = grant => ({ grant, signature: sign(null, Buffer.from(bytes(grant)), privateKey).toString('base64') });
  const pin = (name, value) => {
    const file = path.join(root, name);
    writeFileSync(file, bytes(value), { mode: 0o600 });
    return { file, sha256: digest(value) };
  };
  const key = pin('key', { publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64') });
  const now = Date.now(), expires = now + 3600000;
  const policy = { revision: '1'.repeat(40), parent: '2'.repeat(40), sourceChange: 'independent-rule',
    integration: '3'.repeat(40), independentAcceptance: '4'.repeat(64), ancestryVerified: true,
    originalReplay: '5'.repeat(64), mapping: '6'.repeat(64) };
  const ledger = path.join(root, change);
  mkdirSync(ledger, { mode: 0o700 });
  const revoke = (sequence, revoked) => pin('revocations', signed({ kind: 'revocations', sequence, revoked,
    issued: now - 1000, expires }));
  const trust = { key, revocations: revoke(1, []), policy, ledger };
  const finding = { id: 'F4', severity: 'Low', security: false, ambiguous: false, scope: 'in-scope', path: 'proposal.md', line: 4,
    impact: 'Unspecified source', evidence: 'Set all five mirrors to the same version.' };
  const held = { ...recoveryTerms, custody: reviewLedgerIdentity(ledger, lstatSync(ledger, { bigint: true })),
    deadline: expires, history: digest(['R1', 'R2', 'R3', 'R4']),
    findings: [finding], authorFamily: 'family-a', priorSessions: ['r4'], rules: digest(policy),
    proof: { complete: true, selected: 'receipt-only', receipt: digest(finding), verdict: 'Verdict: Findings' } };
  const route = { family: 'family-b', session: 'fresh-5', readOnly: true, qualified: true,
    runtime: digest('host'), disclosure: 'one approved export', route: 'direct-cli' };
  const assessment = { sound: true, feasible: true, agreement: true, coverage: true, safe: ['F4'],
    rationale: 'Version is fixed by the packaging rules', evidence: digest('independent report') };
  const request = { trust, held, previous: null };
  function decision(kind, id, fields) {
    return signed({ schemaVersion: 1, kind, id, change, phase: held.phase, issued: now - 100,
      expires, previous: request.previous, policy: digest(policy), snapshot: digest(held), ...fields });
  }
  return { request, decision, assessment, route, digest, revoke, now, finding, root, pin };
}

test('recovery assessment is independent, charged once and cannot authorize ordinary work', async t => {
  await t.test('a preserved planning draft excludes its writer from assessment', () => {
    const f = recoveryFixture(t);
    Object.assign(f.request.held, { implementerFamily: 'family-c', implementerSession: 'draft-writer' });
    for (const fields of [{ family: 'family-c' }, { session: 'draft-writer' }]) {
      const event = f.decision('assess', 'conflict', { route: { ...f.route, ...fields } });
      assert.throws(() => applyRecovery(f.request, event), /independent/);
    }
  });
  await t.test('source holds require both implementer fields', () => {
    for (const phase of ['implementation', 'review']) {
      const f = recoveryFixture(t);
      Object.assign(f.request.held, { phase, candidate: '1'.repeat(40), mode: 'goal-first' });
      assert.throws(() => applyRecovery(f.request, f.decision('assess', 'missing', { route: f.route })), /implementer/);
    }
  });
  const { inspectRecovery } = await import(recoveryModule);
  const { request, decision, route, assessment, digest } = recoveryFixture(t);
  const permit = decision('assess', 'one', { route });
  assert.throws(() => applyRecovery(request, decision('assess', 'bad', { route: { ...route, family: 'family-a' } })), /independent/);
  const reserved = applyRecovery(request, permit);
  assert.equal(reserved.pending, 'one');
  assert.equal(reserved.assessments, 1);
  assert.equal(reserved.usage.reviews, 12);
  assert.equal(reserved.usage.rounds, 4);
  assert.equal(reserved.held.runTokens, 2500);
  assert.throws(() => applyRecovery(request, permit), /history|stale/);
  request.previous = reserved.head;
  assert.equal(inspectRecovery(request).pending, 'one');
  const settled = applyRecovery(request, { kind: 'settle', reservation: 'one', previous: reserved.head,
    assessment, verified: true, actual: { ...request.held.projection, runTokens: 700, changeTokens: 700 } });
  assert.equal(settled.usage.runTokens, 4700);
  assert.equal(settled.held.runTokens, 500);
  assert.equal(settled.limits.rounds, 4);
  assert.equal(settled.assessment, digest(assessment));
});

test('signed control assessments preserve execution packets across phases', async t => {
  const { inspectRecovery, reviewRecovery } = await import(recoveryModule);
  const { request, decision, route, assessment, digest } = recoveryFixture(t);
  const { held } = request;
  held.usage = { ...held.usage, packets: 11, reviews: 11 };
  const actual = { ...held.projection, packets: 0, minutes: 1, runTokens: 100, changeTokens: 100, usdMicros: 10 };
  const commit = event => {
    const state = applyRecovery(request, event);
    request.previous = state.head;
    return state;
  };
  for (let i = 0; i < 9; i++) {
    const id = 'control-' + i;
    const reserved = commit(decision('assess-control', id, { route: { ...route, session: id } }));
    assert.equal(reserved.held.packets, 1);
    assert.equal(reserved.pending, id);
    const state = commit({ kind: 'settle', reservation: id, previous: request.previous, actual,
      verified: true, assessment: { ...assessment, evidence: digest(id) } });
    assert.equal(state.held.packets, 0);
    assert.equal(state.held.invocationTokens, 0);
    assert.equal(state.usage.packets, 11);
  }
  const replay = inspectRecovery(request);
  assert.deepEqual(replay.usage, { ...held.usage, minutes: 54, runTokens: 4900, changeTokens: 8900, usdMicros: 1000090 });
  assert.equal(replay.active.length, 0);
  const base = { maxReviews: 12, budget: { maxRounds: 4, maxPackets: 20 } };
  for (const phase of ['planning', 'execution', 'finish']) {
    const effective = reviewRecovery(request, { change, phase }, base, inputs, true);
    assert.equal(effective.budget.maxPackets - held.usage.packets - effective.assessmentCharges.packets, 9);
    assert.equal(effective.assessmentCharges.changeTokens, 900);
    assert.equal(effective.budget.maxRounds, 4);
  }
  assert.throws(() => commit(decision('cycles', 'expand', { assessment: replay.assessment,
    actions: ['review'], additions: { packets: 1 } })), /accounting|increment/);
});

test('control intent is signed and only fresh verified zero usage releases the hold', async t => {
  const { inspectRecovery } = await import(recoveryModule);
  const { request, decision, route, assessment, digest } = recoveryFixture(t);
  const control = fields => decision('assess-control', 'control', { route, ...fields });
  const tampered = decision('assess', 'control', { route });
  tampered.grant.kind = 'assess-control';
  assert.throws(() => applyRecovery(request, tampered), /signature/);
  for (const fields of [{ route: { ...route, family: 'family-a' } }, { actions: ['review'] },
    { additions: { packets: 1 } }, { disposition: {} }]) {
    assert.throws(() => applyRecovery(request, control(fields)), /independent|control/);
  }
  request.previous = applyRecovery(request, control()).head;
  const actual = { ...request.held.projection, packets: 0, runTokens: 100, changeTokens: 100 };
  const settle = fields => applyRecovery(request, { kind: 'settle', previous: request.previous,
    reservation: 'control', verified: true, actual, assessment, ...fields });
  const missing = { ...actual };
  delete missing.packets;
  for (const fields of [{ reservation: 'wrong' }, { verified: false }, { assessment: {} },
    { actual: missing }, ...[1, 0.1, '0', null].map(packets => ({ actual: { ...actual, packets } }))]) {
    assert.throws(() => settle(fields), /reservation|settlement|evidence|accounting|packets/);
  }
  assert.equal(inspectRecovery(request).held.packets, 1);
  request.previous = settle().head;
  const next = { ...route, session: 'next' };
  assert.throws(() => applyRecovery(request, control({ route: next })), /replayed/);
  request.previous = applyRecovery(request, decision('assess-control', 'next', { route: next })).head;
  assert.throws(() => settle({ reservation: 'next' }), /reused/);
  assert.equal(inspectRecovery(request).pending, 'next');
  const fresh = { ...assessment, evidence: digest('new report') };
  request.previous = settle({ reservation: 'next', assessment: fresh }).head;
  request.previous = applyRecovery(request, decision('assess', 'legacy', { route: { ...route, session: 'legacy' } })).head;
  const legacy = settle({ reservation: 'legacy', assessment: { ...assessment, evidence: digest('legacy') } });
  assert.equal(legacy.assessor.kind, 'assess');
  assert.equal(legacy.usage.packets, request.held.usage.packets);
});

async function assessed(t, setup = () => {}) {
  const api = await import(recoveryModule);
  const fixture = recoveryFixture(t);
  const { request, decision, route, assessment } = fixture;
  setup(fixture);
  function commit(value) {
    const next = applyRecovery(request, value);
    request.previous = next.head;
    return next;
  }
  function assess(id) {
    commit(decision('assess', id, { route: { ...route, session: 'session-' + id } }));
    return commit({ kind: 'settle', reservation: id, previous: request.previous, assessment, verified: true,
      actual: { ...request.held.projection, runTokens: 100, changeTokens: 100 } });
  }
  const state = assess('first');
  const cycle = (id, additions) => decision('cycles', id, { additions, assessment: state.assessment,
    actions: ['correct', 'review'] });
  const disposition = (finding = fixture.finding, id = 'defer') => decision('disposition', id, { assessment: state.assessment,
    actions: ['freeze', 'dispatch'], disposition: { finding, owner: 'driver',
      remedy: 'Name the version source', gate: 'version parity', evidence: 'packaging contract' } });
  return { ...fixture, commit, cycle, assess, disposition, ...api };
}

test('Wave 64 independent decisions survive restart and retain F4 until verified repair', async t => {
  const f = await assessed(t);
  const { request, commit, cycle, disposition, inspectRecovery, recoveryGate, digest } = f;
  const raised = commit(cycle('two', { corrections: 2, rounds: 2, reviews: 2 }));
  assert.deepEqual([raised.limits.corrections, raised.limits.rounds], [5, 6]);
  assert.throws(() => commit(cycle('again', { rounds: 1 })), /fresh/);
  assert.throws(() => recoveryGate(request, 'freeze', inputs), /disposition/);
  const deferred = commit(disposition());
  assert.equal(deferred.obligations[0].finding.id, 'F4');
  const conditions = recoveryGate(request, 'freeze', inputs);
  assert.deepEqual(conditions.open, ['F4']);
  assert.equal(conditions.clean, false);
  assert.throws(() => recoveryGate(request, 'dispatch', inputs), /approval/);
  const local = { approval: conditions.digest, grant: conditions.digest };
  assert.deepEqual(recoveryGate(request, 'dispatch', inputs, local).open, ['F4']);
  assert.throws(() => recoveryGate(request, 'publish', inputs), /publication/);
  const offline = { ...request, offline: true, observedAt: deferred.updated };
  assert.deepEqual(inspectRecovery(offline), inspectRecovery(request));
  assert.throws(() => applyRecovery(offline, disposition()), /Offline/);
  const amended = { ...inputs, ['openspec/changes/' + change + '/proposal.md']:
    digest('Set all five mirrors to the version of the Claude marketplace’s `openspec-development` entry in `.claude-plugin/marketplace.json`.') };
  assert.throws(() => recoveryGate(request, 'dispatch', amended, local), /inputs/);
  const repairFields = { kind: 'repair', previous: request.previous, id: 'repair1', before: inputs, inputs: amended,
    strictExitCode: 0, metadataExitCode: 0, verified: true, amendment: digest('amendment'), priorPlan: digest('saved'),
    implementation: digest('preserved draft') };
  const repair = { ...repairFields, ...draftWriter };
  commit(repair);
  assert.throws(() => recoveryGate(request, 'publish', amended), /publication/);
  const close = { kind: 'close', previous: request.previous, id: 'F4', inputs: amended, verified: true,
    proof: { complete: true, selected: 'receipt-only', receipt: digest('repair review'), verdict: 'Verdict: No findings' },
    independent: true, session: 'fresh-6', gate: 'version parity', gateEvidence: digest('pass') };
  await t.test('a draft preserved by repair excludes its writer from assessment and closure', () => {
    const route = { ...f.route, family: draftWriter.implementerFamily };
    assert.throws(() => commit(f.decision('assess', 'self', { route })), /independent/);
    assert.throws(() => commit({ ...close, session: draftWriter.implementerSession }), /independent/);
  });
  await t.test('one repair binds the planning author and every draft writer before assessment or closure', async t => {
    const journal = await assessed(t, ({ request: { held } }) => {
      held.limits = { ...held.limits, cumulative: 8 };
      held.usage = { ...held.usage, cumulative: 8 };
    });
    journal.commit(journal.cycle('one', { corrections: 1, cumulative: 1 }));
    journal.commit(journal.disposition());
    const implementers = [{ family: 'family-a', session: 'plan-author' },
      { family: 'family-c', session: 'writer' }, { family: 'family-d', session: 'writer-2' }];
    const entry = { ...repairFields, previous: journal.request.previous, implementers };
    assert.throws(() => journal.commit({ ...entry, implementers: [] }), /implementer/);
    journal.commit(entry);
    const state = journal.inspectRecovery(journal.request);
    assert.equal(state.usage.corrections, 4);
    assert.equal(state.usage.cumulative, 9);
    const closure = { ...close, previous: state.head };
    for (const { family, session } of implementers) {
      for (const fields of [{ family }, { session }]) {
        const route = { ...journal.route, ...fields };
        assert.throws(() => journal.commit(journal.decision('assess', 'self', { route })), /independent/);
      }
      assert.throws(() => journal.commit({ ...closure, session }), /independent/);
    }
    assert.equal(journal.commit(closure).obligations.length, 0);
  });
  assert.throws(() => commit({ ...close, independent: false }));
  commit(close);
  assert.throws(() => recoveryGate(request, 'dispatch', amended, local), /approval/);
  const successor = recoveryGate(request, 'freeze', amended);
  assert.deepEqual(recoveryGate(request, 'dispatch', amended,
    { approval: successor.digest, grant: successor.digest }).open, []);
  assert.equal(recoveryGate(request, 'publish', amended).authorized, false);
  const later = { ...amended, ['openspec/changes/' + change + '/proposal.md']: digest('second revision') };
  commit({ ...repair, id: 'repair2', before: amended, inputs: later, previous: request.previous });
  assert.throws(() => recoveryGate(request, 'publish', later), /publication/);
  assert.deepEqual(inspectRecovery(request).obligations.map(item => item.finding.id), ['F4']);
  const next = { ...close, inputs: later, session: 'fresh-7', previous: request.previous };
  assert.throws(() => commit(next), /closure/);
  commit({ ...next, proof: { ...next.proof, receipt: digest('later independent review') } });
  assert.equal(recoveryGate(request, 'publish', later).authorized, false);
});

test('one-cycle recovery rejects replay, forged, revoked, missing and stale authority', async t => {
  const { request, commit, cycle, inspectRecovery, revoke, assess, assessment, digest } = await assessed(t);
  const grant = cycle('once', { corrections: 1 });
  assert.throws(() => commit({ ...grant, signature: 'forged' }), /signature/);
  assert.equal(commit(grant).limits.corrections, 4);
  assert.throws(() => commit(grant));
  request.trust.revocations = revoke(2, ['once']);
  assert.equal(inspectRecovery(request).limits.corrections, 3);
  assessment.evidence = digest('fresh report');
  assess('second');
  request.trust.revocations = revoke(1, []);
  assert.throws(() => inspectRecovery(request), /rollback/);
  request.trust.revocations = revoke(3, ['once']);
  request.trust.key = null;
  assert.throws(() => inspectRecovery(request), /pin/);
});

test('Low disposition cannot cover an unsafe, disputed or substantive finding', async t => {
  for (const mutate of [f => { f.finding.severity = 'Medium'; }, f => { f.finding.security = true; },
    f => { f.assessment.agreement = false; }, f => { f.assessment.safe = []; }]) {
    const f = await assessed(t, mutate);
    assert.throws(() => f.commit(f.disposition()));
  }
});

test('conditional charter replay preserves the selected receipt and never becomes clean', async t => {
  const { conditionalReview } = await import('../skills/software-development/openspec-delivery/scripts/operator-recovery.mjs');
  const f = await assessed(t);
  f.commit(f.disposition());
  const proof = { zeroWaiver: false, proofLevel: 'receipt-only', coverage: 'receipt-only',
    statusSha256: f.request.held.proof.receipt, reviewedPlan: { inputs } };
  const accepted = { policy: 'charter-v1', action: 'freeze-ready', inputs, reference: 'R4',
    record: { ledger: [{ ...f.finding, status: 'open' }] }, reviewProof: proof };
  const result = conditionalReview(f.request, accepted);
  assert.equal(result.action, 'conditional-local');
  assert.equal(result.reviewProof.zeroWaiver, false);
  assert.deepEqual(result.conditions.open, ['F4']);
  for (const altered of [{ zeroWaiver: true }, { statusSha256: '0'.repeat(64) }, { proofLevel: 'unknown' }]) {
    assert.throws(() => conditionalReview(f.request, { ...accepted, reviewProof: { ...proof, ...altered } }));
  }
  assert.throws(() => conditionalReview(f.request, { ...accepted, action: 'blocked' }));
});

test('ordinary correction and review caps advance only within the signed phase', async t => {
  const { convergenceDecision } = await import('../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs');
  const f = await assessed(t);
  const record = { ...start(), cumulativeCycles: 3 };
  const request = { record, authority: { reference: 'local', write: true, validate: true, review: true },
    preflight: true, launchFailures: 0, repeated: false, contradictory: false, drift: false, validation: 'pass',
    finding: { id: 'F4', classification: 'routine', inputs, paths: ['proposal'], evidence: 'e', remedy: 'fix' },
    currentInputs: inputs, authorizedPaths: ['proposal'] };
  assert.equal(convergenceDecision(request).action, 'stop');
  f.commit(f.cycle('one', { corrections: 1, rounds: 1, reviews: 1 }));
  const result = convergenceDecision({ ...request, operatorRecovery: f.request });
  assert.equal(result.action, 'apply-validate-review');
  assert.equal(result.cumulativeCycles, 4);
  assert.equal(convergenceDecision({ ...request, operatorRecovery: f.request,
    record: { ...record, cumulativeCycles: 4 } }).action, 'stop');
  await t.test('charter uses three planning corrections independently of six cumulative corrections', async t => {
    const { correctionDecision } = await import('../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs');
    const journal = await assessed(t, ({ request: { held } }) => {
      held.limits = { ...held.limits, cumulative: 8 };
      held.usage = { ...held.usage, cumulative: 6 };
    });
    journal.commit(journal.cycle('shared', { corrections: 1, cumulative: 1, rounds: 1, reviews: 1 }));
    const funded = { ...request, operatorRecovery: journal.request };
    const decide = cumulativeCycles => correctionDecision({ ...funded, change, goal: record.goal, kind: 'planning',
      actor: 'owner', orchestrator: 'owner', frozen: false, grant: request.authority, cumulativeCycles,
      groupBudgetRemaining: 1, authorityBudgetRemaining: 1, nativeInput: false, identityVerified: true });
    assert.equal(decide(6).action, 'apply-validate-review');
    assert.equal(decide(3).action, 'operator-disposition');
    const charterLimit = (f, used) => f.sharedCorrectionLimit(f.request, change, 'charter', inputs, used);
    assert.equal(charterLimit(journal, 3), 4);
    assert.throws(() => charterLimit(journal, 6));
    const exhausted = await assessed(t, ({ request: { held } }) => {
      held.limits = { ...held.limits, cumulative: 8 };
      held.usage = { ...held.usage, cumulative: 8 };
    });
    exhausted.commit(exhausted.cycle('phase-only', { corrections: 1, rounds: 1, reviews: 1 }));
    assert.throws(() => charterLimit(exhausted, 3));
    assert.equal(convergenceDecision(funded).cumulativeCycles, 4);
  });
  const cap = f.reviewRecovery(f.request, { change, phase: 'planning', purpose: 'approach' },
    { maxReviews: 12, budget: { maxRounds: 4, maxPackets: 20 } }, inputs);
  assert.equal(cap.maxReviews, 13);
  assert.equal(cap.budget.maxRounds, 5);
  assert.equal(cap.budget.maxPackets, 20);
  assert.throws(() => f.reviewRecovery(f.request, { change, phase: 'execution' }, cap, inputs));
});

test('conditional freeze passes only the matching policy path and keeps dispatch separate', async t => {
  const { resolveDeliveryPolicy } = await import('../skills/software-development/openspec-delivery/scripts/delivery-policy.mjs');
  const f = await assessed(t);
  f.commit(f.disposition());
  const conditions = f.recoveryGate(f.request, 'freeze', inputs);
  const parent = f.request.trust.policy.parent;
  const context = { change, inputs, ok: true, parent, target: parent, plan: '3'.repeat(40),
    planDigest: 'a'.repeat(64), directReviewer: true, proofLevel: 'receipt-only', proposeToFreeze: true, proposeToFinishReady: true };
  const request = { phase: 'execute', context, selection: { revision: parent, reference: 'policy',
    preExecutionReview: true, continuousGoal: true, approachConvergence: true },
    contractPaths: [], orchestrationAvailable: true, operatorRecovery: f.request,
    reviewAcceptance: { action: 'conditional-local', inputs, conditions, reference: 'receipt',
      policy: 'charter-v1', reviewProof: { zeroWaiver: false, proofLevel: 'receipt-only',
        coverage: 'receipt-only', statusSha256: f.request.held.proof.receipt, reviewedPlan: { inputs } } } };
  const policy = resolveDeliveryPolicy(request);
  assert.deepEqual(policy.conditions.open, ['F4']);
  assert.equal(policy.proposeToFinishReady, undefined);
  assert.equal(policy.proposeToFreeze, true);
  assert.throws(() => resolveDeliveryPolicy({ ...request, operatorRecovery: undefined }));
  assert.throws(() => resolveDeliveryPolicy({ ...request, reviewAcceptance: { ...request.reviewAcceptance,
    action: 'freeze-ready' } }));
});

test('recovery claims fail closed on missing custody, concurrent writers and partial records', async t => {
  const f = await assessed(t);
  const grant = f.cycle('once', { corrections: 1 });
  const dir = f.request.trust.ledger;
  mkdirSync(path.join(dir, 'lock'));
  assert.throws(() => f.commit(grant));
  assert.throws(() => f.inspectRecovery(f.request));
  rmSync(path.join(dir, 'lock'), { recursive: true, maxRetries: 6 });
  const { head } = f.commit(grant);
  assert.throws(() => f.commit(grant));
  assert.equal(f.inspectRecovery(f.request).head, head);
  writeFileSync(path.join(dir, '0000000003.json'), '{', { mode: 0o600 });
  assert.throws(() => f.inspectRecovery(f.request));
});

test('assessment requires disclosure, independent policy and every remaining resource', async t => {
  for (const changeHeld of [
    f => { f.route.disclosure = ''; },
    f => { f.request.trust.policy.sourceChange = change; },
    f => { f.request.held.proof.complete = false; },
    f => { f.request.held.limits = { ...recoveryTerms.limits, packets: 4 }; },
    f => { f.request.held.limits = { ...recoveryTerms.limits, usdMicros: 1000000 }; },
    f => { f.request.held.limits = { ...recoveryTerms.limits, minutes: 45 }; },
    f => { f.request.held.limits = { ...recoveryTerms.limits, runTokens: 4500 }; },
    f => { f.request.held.deadline = 1; },
  ]) await assert.rejects(assessed(t, changeHeld));
});

test('independent grant history permits a later increment only after new evidence', async t => {
  const f = await assessed(t);
  f.commit(f.cycle('one', { rounds: 1 }));
  f.assessment.evidence = f.digest('next report');
  const next = f.assess('new-route');
  const grant = f.decision('cycles', 'next', { assessment: next.assessment, actions: ['review'], additions: { rounds: 2 } });
  assert.equal(f.commit(grant).limits.rounds, 7);
  assert.equal(f.inspectRecovery(f.request).usage.rounds, 4);
  assert.throws(() => f.commit(f.decision('amendment', 'unsupported', { assessment: next.assessment, actions: ['review'] })));
});

test('launch retry on changed inputs respects the charter recovery limit', async () => {
  const { convergenceDecision } = await import('../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs');
  const currentInputs = { ...inputs, [`openspec/changes/${change}/proposal.md`]: 'e'.repeat(64) };
  const record = { ...start(), cumulativeCycles: 3, entries: [{ inputs }],
    recoveryBinding: { head: 'f'.repeat(64), inputs: 'a'.repeat(64), limit: 4 } };
  const request = { record, currentInputs, launchFailures: 1,
    priorAttempt: { verified: true, reference: 'attempt', binding, inputs: currentInputs },
    authority: { reference: 'grant', write: true, validate: true, review: true },
    preflight: true, repeated: false, contradictory: false, drift: false, validation: 'pass' };
  assert.equal(convergenceDecision(request).action, 'retry-launch');
  const exhausted = convergenceDecision({ ...request, record: { ...record, cumulativeCycles: 4 } });
  assert.equal(exhausted.action, 'stop');
  assert.equal(exhausted.reason, 'Correction budget exhausted');
});

test('only a verified repair permits the next charter packet above its original budget', async t => {
  const f = await assessed(t);
  const first = { ...start(), cumulativeCycles: 3, entries: [{ inputs, reviewerSession: 'r4', coverageLimitations: [] }] };
  const amended = { ...inputs, ['openspec/changes/' + change + '/proposal.md']: 'd'.repeat(64) };
  const correction = { verified: true, reference: 'validation', beforeInputs: inputs, amendedInputs: amended,
    strictExitCode: 0, metadataExitCode: 0 };
  const args = { inputs: amended, packetHashes, authorSession: 'author', reviewerSession: 'r5', correction };
  assert.throws(() => convergencePacket({ ...args, record: first }));
  f.commit(f.cycle('one', { corrections: 1, rounds: 1, reviews: 1 }));
  f.commit({ kind: 'repair', ...draftWriter, previous: f.request.previous, id: 'repair', before: inputs, inputs: amended,
    strictExitCode: 0, metadataExitCode: 0, verified: true, amendment: f.digest('permit'),
    priorPlan: f.digest('previous'), implementation: f.digest('local') });
  const record = { ...first, recoveryBinding: f.charterBinding(f.request, first, amended) };
  const packet = convergencePacket({ ...args, record });
  const accepted = accept(record, packet, receipt(packet), amended);
  assert.equal(f.recoveryGate(f.request, 'publish', amended).authorized, false);
  assert.equal(accepted.record.cumulativeCycles, 4);
  assert.equal(accepted.record.budget, 3);
  assert.equal(accepted.action, 'freeze-ready');
  assert.throws(() => f.charterBinding(f.request, first, inputs));
});

test('recovery cannot be forked by copying the private journal to a replacement directory', async t => {
  const f = await assessed(t);
  const { cpSync } = await import('node:fs');
  const copy = path.join(path.dirname(f.request.trust.ledger), 'other', change);
  cpSync(f.request.trust.ledger, copy, { recursive: true });
  assert.throws(() => f.inspectRecovery({ ...f.request, trust: { ...f.request.trust, ledger: copy } }), /custody/);
});

test('exhausted or uncertain settlement never releases a second assessment', async t => {
  const f = recoveryFixture(t);
  const api = await import(recoveryModule);
  const pending = applyRecovery(f.request, f.decision('assess', 'only', { route: f.route }));
  f.request.previous = pending.head;
  assert.throws(() => applyRecovery(f.request, { kind: 'settle', verified: true, reservation: 'only',
    previous: pending.head, assessment: f.assessment, actual: { ...f.request.held.projection, runTokens: 2001 } }));
  assert.throws(() => applyRecovery(f.request, f.decision('assess', 'second', { route: f.route })));
  assert.equal(api.inspectRecovery(f.request).held.runTokens, 2500);
});

test('conditional work stops at revocation without releasing its publication hold', async t => {
  const f = await assessed(t);
  f.commit(f.disposition());
  f.request.trust.revocations = f.revoke(2, ['defer']);
  assert.throws(() => f.recoveryGate(f.request, 'freeze', inputs));
  assert.throws(() => f.recoveryGate(f.request, 'publish', inputs), /publication/);
});

test('a failed amendment does not consume, bypass or reset the remaining allowance', async t => {
  const f = await assessed(t);
  f.commit(f.cycle('one', { corrections: 1 }));
  const amended = { ...inputs, ['openspec/changes/' + change + '/proposal.md']: 'd'.repeat(64) };
  const repairFields = { kind: 'repair', previous: f.request.previous, id: 'c1', before: inputs, inputs: amended,
    strictExitCode: 0, metadataExitCode: 0, verified: true, amendment: f.digest('permit'),
    priorPlan: f.digest('previous'), implementation: f.digest('local') };
  const entry = { ...repairFields, ...draftWriter };
  assert.throws(() => f.commit({ ...entry, metadataExitCode: 1 }));
  assert.throws(() => f.commit({ ...entry, implementerSession: '' }), /implementer/);
  await t.test('repair rejects the funding assessor family or session for any writer without charging', () => {
    const author = { family: 'family-a', session: 'plan-author' };
    const writer = { family: 'family-c', session: 'writer' };
    for (const conflict of [{ family: f.route.family }, { session: 'session-first' }]) {
      const conflicted = { ...writer, ...conflict };
      assert.throws(() => f.commit({ ...entry, implementerFamily: conflicted.family,
        implementerSession: conflicted.session }), /assessor/);
      for (const implementers of [[{ ...author, ...conflict }, writer], [author, conflicted]]) {
        assert.throws(() => f.commit({ ...repairFields, implementers }), /assessor/);
      }
    }
    assert.throws(() => f.commit({ ...entry, implementers: [author, writer] }), /implementer/);
    assert.equal(f.inspectRecovery(f.request).usage.corrections, 3);
  });
  assert.equal(f.commit(entry).usage.corrections, 4);
  assert.throws(() => f.commit({ ...entry, id: 'c2', previous: f.request.previous, before: amended, inputs }));
  assert.equal(f.inspectRecovery(f.request).usage.corrections, 4);
});

test('unknown holds and a clean substitution cannot admit conditional work', async t => {
  const f = await assessed(t);
  assert.throws(() => f.recoveryCard({ ...recoveryTerms, held: { packets: null } }));
  f.commit(f.disposition());
  assert.throws(() => f.recoveryGate({ ...f.request, offline: true, observedAt: Date.now() }, 'freeze', inputs));
});

test('delivery CLI replays integrated recovery across linked worktrees and blocks omitted custody', async t => {
  const { deliveryCommand } = await import('../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs');
  const f = recoveryFixture(t);
  const primary = path.join(f.root, 'primary');
  mkdirSync(primary);
  const git = (...args) => execFileSync('git', args, { cwd: primary, encoding: 'utf8' }).trim();
  git('init', '-q');
  writeFileSync(path.join(primary, 'AGENTS.md'), '<!-- openspec-operator-recovery: v1 -->\n');
  git('add', 'AGENTS.md');
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'integrate');
  const target = git('rev-parse', 'HEAD');
  const repo = path.join(f.root, 'linked');
  git('worktree', 'add', '-q', '--detach', repo, target);
  const { trust, held } = f.request;
  const policy = trust.policy;
  Object.assign(policy, { parent: target, revision: target, integration: target });
  f.request.integrationEvidence = f.pin('acceptance', { verified: true, independent: true, accepted: true,
    change: policy.sourceChange, revision: target, integration: target,
    originalReplay: policy.originalReplay, mapping: policy.mapping });
  policy.independentAcceptance = f.request.integrationEvidence.sha256;
  const base = { repo, target, change, recordsRoot: path.join(f.root, 'state') };
  trust.ledger = path.join(base.recordsRoot, 'changes', change, 'recovery', change);
  mkdirSync(trust.ledger, { recursive: true, mode: 0o700 });
  held.custody = reviewLedgerIdentity(trust.ledger, lstatSync(trust.ledger, { bigint: true }));
  const { planning } = await import('../skills/software-development/openspec-delivery/scripts/change-guard.mjs');
  const { recoveryBoundary } = await import('../skills/software-development/openspec-delivery/scripts/recovery-custody.mjs');
  const folder = path.join(primary, 'openspec', 'changes', change);
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(primary, 'openspec/config.yaml'), 'schema: spec-driven\n');
  writeFileSync(path.join(folder, '.openspec.yaml'), 'schema: spec-driven\n');
  writeFileSync(path.join(folder, 'tasks.md'), '- [ ] 1.1 Test\n');
  const revision = text => {
    writeFileSync(path.join(folder, 'proposal.md'), text);
    git('add', 'openspec');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'plan');
    return git('rev-parse', 'HEAD');
  };
  const predecessor = revision(f.finding.evidence);
  const successor = revision('Name the exact version source');
  held.inputs = planning(repo, predecessor, change).inputs;
  const repaired = planning(repo, successor, change).inputs;
  const input = { ...base, operatorRecovery: f.request };
  const unpinned = f.decision('assess', 'only', { route: f.route });
  await assert.rejects(deliveryCommand('record-recovery', { ...input, event: unpinned }), /ledger/);
  const ledgerRoot = path.join(f.root, 'review');
  const directory = path.join(ledgerRoot, change);
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const identity = file => reviewLedgerIdentity(file, lstatSync(file, { bigint: true }));
  Object.assign(policy, { ledgerRoot, changeIdentity: identity(directory), ledgerIdentity: identity(ledgerRoot),
    hostSha256: f.digest('host') });
  held.usage = { ...held.usage, reviews: 0, rounds: 0, packets: 0, usdMicros: 0 };
  held.rules = f.digest(policy);
  const spend = (await deliveryCommand('recovery', input)).spend;
  assert.ok(spend.fingerprint);
  const event = f.decision('assess', 'only', { route: f.route, spend });
  const result = await deliveryCommand('record-recovery', { ...input, event });
  f.request.previous = result.head;
  assert.equal((await deliveryCommand('recovery', input)).pending, 'only');
  await assert.rejects(deliveryCommand('finish-readiness', base), /history/);
  const settle = { kind: 'settle', verified: true, reservation: 'only', previous: result.head,
    actual: held.projection, assessment: f.assessment };
  await assert.rejects(deliveryCommand('record-recovery', { ...input, event: settle }), /observation/);
  const observation = f.pin('assessment', settle);
  const settled = await deliveryCommand('record-recovery', { ...input, event: settle, observation });
  assert.equal(settled.assessment, f.digest(f.assessment));
  f.request.previous = settled.head;
  const record = async event => {
    const observation = f.pin('event-' + f.request.previous, event);
    f.request.previous = (await deliveryCommand('record-recovery', { ...input, event, observation })).head;
  };
  await record(f.decision('cycles', 'bonus', { spend, assessment: settled.assessment, actions: ['correct', 'review'],
    additions: { corrections: 1, rounds: 1, reviews: 1 } }));
  await record(f.decision('disposition', 'defer', { spend, assessment: settled.assessment, actions: ['freeze', 'dispatch'],
    disposition: { finding: f.finding, owner: 'driver', remedy: 'name source', gate: 'version', evidence: 'contract' } }));
  await record({ kind: 'repair', ...draftWriter, previous: f.request.previous, id: 'repair', before: held.inputs, inputs: repaired,
    strictExitCode: 0, metadataExitCode: 0, verified: true, amendment: f.digest('permit'),
    priorPlan: f.digest('original'), implementation: f.digest('draft') });
  assert.throws(() => recoveryBoundary('archive-change', { ...input, base: successor }), /publication/);
  await record({ kind: 'close', previous: f.request.previous, id: 'F4', inputs: repaired, verified: true,
    proof: { complete: true, selected: 'receipt-only', receipt: f.digest('new review'), verdict: 'Verdict: No findings' },
    independent: true, session: 'fresh-6', gate: 'version', gateEvidence: f.digest('pass') });
  for (const command of ['archive-change', 'stamp-promoted-specs']) {
    assert.throws(() => recoveryBoundary(command, { ...input, base: predecessor }), /inputs/);
    assert.throws(() => recoveryBoundary(command, { ...input, base: predecessor,
      reviewAcceptance: { inputs: repaired } }), /acceptance/);
    assert.equal(recoveryBoundary(command, { ...input, base: successor }), undefined);
  }
});

test('the private review ledger retains the assessment hold across omitted or competing admissions', async t => {
  const { checkRecoveryLedger, recoveryAnchor } = await import(recoveryModule);
  const f = recoveryFixture(t);
  const root = path.join(f.root, 'review');
  const directory = path.join(root, change);
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const identity = file => reviewLedgerIdentity(file, lstatSync(file, { bigint: true }));
  const policy = f.request.trust.policy;
  Object.assign(policy, { ledgerRoot: root, ledgerIdentity: identity(root), changeIdentity: identity(directory) });
  const assess = f.decision('assess', 'one', { route: f.route });
  mkdirSync(path.join(directory, 'lock'));
  assert.throws(() => applyRecovery(f.request, assess));
  rmSync(path.join(directory, 'lock'), { recursive: true, maxRetries: 6 });
  const record = applyRecovery(f.request, assess);
  f.request.previous = record.head;
  assert.throws(() => checkRecoveryLedger(root, change), /recovery/);
  assert.throws(() => checkRecoveryLedger(root, change, f.request), /pending/);
  assert.throws(() => checkRecoveryLedger(root, change, { ...f.request, held: { ...f.request.held, history: f.digest('other') } }));
  assert.ok(lstatSync(recoveryAnchor(root, change)).isFile());
});

test('a closure cannot invalidate the packet that proved the repair', async t => {
  const f = await assessed(t);
  f.commit(f.cycle('one', { corrections: 1, rounds: 1, reviews: 1 }));
  f.commit(f.disposition());
  const record = { ...start(), cumulativeCycles: 3, entries: [{ inputs }] };
  const amended = { ...inputs, ['openspec/changes/' + change + '/proposal.md']: 'e'.repeat(64) };
  f.commit({ kind: 'repair', ...draftWriter, previous: f.request.previous, id: 'repair', before: inputs, inputs: amended,
    strictExitCode: 0, metadataExitCode: 0, verified: true, amendment: f.digest('permit'),
    priorPlan: f.digest('old plan'), implementation: f.digest('preserved') });
  record.recoveryBinding = f.charterBinding(f.request, record, amended);
  f.commit({ kind: 'close', previous: f.request.previous, id: 'F4', inputs: amended, verified: true,
    proof: { complete: true, selected: 'receipt-only', receipt: f.digest('repair review'), verdict: 'Verdict: No findings' },
    independent: true, session: 'fresh-6', gate: 'version parity', gateEvidence: f.digest('pass') });
  assert.doesNotThrow(() => f.checkCharterBinding(f.request, record, amended));
});

test('later phases keep assessment charges but gain no planning rounds or reviews', async t => {
  const f = await assessed(t);
  f.commit(f.cycle('one', { rounds: 1, reviews: 1 }));
  const base = { maxReviews: 12, budget: { maxRounds: 4, maxPackets: 20 } };
  const effective = f.reviewRecovery(f.request, { change, phase: 'execution' }, base, inputs, true);
  assert.equal(effective.maxReviews, 12);
  assert.equal(effective.budget.maxRounds, 4);
  assert.equal(effective.assessmentCharges.changeTokens, 100);
  assert.equal(effective.assessmentCharges.packets, 1);
  assert.throws(() => f.reviewRecovery(f.request, { change, phase: 'planning' },
    { ...base, maxReviews: 11 }, inputs, true));
});

test('one exhausted counter still blocks an uncovered correction or review', async t => {
  const f = await assessed(t);
  f.commit(f.cycle('one', { rounds: 1 }));
  assert.throws(() => f.correctionAllowance(f.request, change, 'planning', inputs, 3, 3));
  assert.throws(() => f.reviewRecovery(f.request, { change, phase: 'planning' },
    { maxReviews: 12, budget: { maxRounds: 4 } }, inputs));
});

for (const reply of ['approve', 'changes: fix F4']) {
  test('conditional predecessor requires a new reply after ' + reply, t => conditionalSuccessor(t, reply));
}

async function conditionalSuccessor(t, reply) {
  const { cardDisplay, readShortAuthority, recordCard, recordReply, recoveryRevision } =
    await import('../skills/software-development/openspec-delivery/scripts/operator-records.mjs');
  const f = await assessed(t);
  f.commit(f.cycle('one', { corrections: 2, rounds: 1, reviews: 1 }));
  f.commit(f.disposition());
  const conditions = f.recoveryGate(f.request, 'freeze', inputs);
  const records = path.join(f.root, 'decisions');
  mkdirSync(records, { mode: 0o700 });
  const plan = '6'.repeat(40);
  const identity = { repo: path.join(f.root, 'repo'), workspace: path.join(f.root, 'workspace'),
    repository: 'demo', change, inputs, conditions, plan, planDigest: f.digest('old plan'),
    policyRevision: f.request.trust.policy.parent, mode: 'goal-first', branch: 'change' };
  const at = Date.now() - 5000;
  const control = { records, thread: 'thread', operator: 'operator', expiresAt: new Date(at + 60000).toISOString() };
  const summary = { outcome: 'Deliver', gates: [['test']], exclusions: ['Publish'],
    restrictions: { inspect: false, noCommits: false, group: null, keepWorktree: true } };
  function approve(subject, id, time, predecessor, recovery) {
    const display = { ...control, card: id, displayedAt: new Date(time).toISOString() };
    const preview = cardDisplay(display, subject, summary);
    const turn = { verified: true, reference: 'conversation', operator: control.operator, thread: control.thread };
    const card = recordCard({ ...display, turn: { ...turn, id: 'display-' + id, kind: 'display', card: id,
      at: display.displayedAt, displaySha256: preview.displaySha256 } }, subject, summary, subject.plan, predecessor, recovery);
    return recordReply({ ...display, cardSha256: card.sha256, turn: { ...turn, id: 'reply-' + id, kind: 'reply',
      immediate: true, inReplyTo: 'display-' + id, at: new Date(time + 100).toISOString(),
      scope: 'routine-in-scope', text: id === 'first' ? reply : 'approve' } }, subject, subject.plan);
  }
  const first = approve(identity, 'first', at);
  if (reply === 'approve') assert.deepEqual(first.entry.approval.conditions, conditions);
  else assert.equal(first.entry.approval, null);
  const amended = { ...inputs, ['openspec/changes/' + change + '/proposal.md']: 'e'.repeat(64) };
  f.commit({ kind: 'repair', ...draftWriter, previous: f.request.previous, id: 'repair', before: inputs, inputs: amended,
    strictExitCode: 0, metadataExitCode: 0, verified: true, amendment: f.digest('permit'),
    priorPlan: identity.planDigest, implementation: f.digest('preserved') });
  const intermediate = { ...amended };
  amended['openspec/changes/' + change + '/proposal.md'] = 'f'.repeat(64);
  const secondRepair = { kind: 'repair', ...draftWriter, previous: f.request.previous, id: 'repair2', before: intermediate,
    inputs: amended, strictExitCode: 0, metadataExitCode: 0, verified: true, amendment: f.digest('permit2'),
    priorPlan: identity.planDigest, implementation: f.digest('preserved') };
  f.commit(secondRepair);
  const original = { ...control, replySha256: first.sha256 };
  assert.throws(() => recoveryRevision({ ...original, replySha256: f.digest('other') }, identity, plan, f.request));
  const revision = recoveryRevision(original, identity, plan, f.request);
  if (reply !== 'approve') assert.equal(revision.feedback, 'fix F4');
  assert.equal(revision.plan, plan);
  const successor = { ...identity, plan: '7'.repeat(40), inputs: amended, planDigest: f.digest('new plan') };
  delete successor.conditions;
  assert.throws(() => approve(successor, 'second', at + 200, plan, f.request));
  f.commit({ kind: 'close', previous: f.request.previous, id: 'F4', inputs: amended, verified: true,
    proof: { complete: true, selected: 'receipt-only', receipt: f.digest('repair review'), verdict: 'Verdict: No findings' },
    independent: true, session: 'fresh-6', gate: 'version parity', gateEvidence: f.digest('pass') });
  assert.throws(() => approve(successor, 'second', at + 200, plan));
  const second = approve(successor, 'second', at + 200, plan, f.request);
  assert.ok(second.entry.approval.approved);
  assert.notEqual(first.entry.approval?.reference, second.entry.approval.reference);
  assert.throws(() => readShortAuthority(original, identity, plan, 'dispatch', false));
}

test('recovery reconciles actual reservations under the normal review lock', async t => {
  const { recoverySpend } = await import('../skills/software-development/openspec-delivery/scripts/policy-context.mjs');
  const { reviewLedgerAnchor } = await import('../skills/software-development/openspec-delivery/scripts/low-touch-policy.mjs');
  const root = makePrivateTempDir('recovery-spend-', t);
  const dir = path.join(root, change);
  mkdirSync(dir, { mode: 0o700 });
  const identity = reviewLedgerIdentity(dir, lstatSync(dir, { bigint: true }));
  writeFileSync(reviewLedgerAnchor(root, change), JSON.stringify({ change, identity }) + '\n', { mode: 0o600 });
  const policy = { ledgerRoot: root, changeIdentity: identity, hostSha256: 'e'.repeat(64) };
  const lookup = () => recoverySpend(policy, recoveryTerms, { budget: { mode: 'tokens' } }, [], true);
  assert.throws(lookup);
  mkdirSync(path.join(dir, 'lock'));
  const actual = lookup();
  assert.equal(actual.usage.reviews.settled, 0);
  assert.equal(actual.usage.packets.held, 0);
  writeFileSync(path.join(dir, 'unexpected'), 'partial');
  assert.throws(lookup);
});

test('shared correction checks also enforce the phase allowance and available review', async t => {
  const f = await assessed(t);
  f.commit(f.cycle('one', { corrections: 1 }));
  assert.throws(() => f.sharedCorrectionLimit(f.request, change, 'planning', inputs, 3));
  assert.throws(() => f.sharedCorrectionLimit(f.request, change, 'planning', inputs, 2));
});

test('overstated review resource limits cannot turn into a recovery assessment', async t => {
  const f = recoveryFixture(t);
  const api = await import(recoveryModule);
  const stale = { fingerprint: 'a'.repeat(64), usage: { reviews: { settled: 11, held: 0 } } };
  assert.throws(() => api.reconcileRecoverySpend(f.request.held, f.request.held, stale));
  assert.throws(() => applyRecovery(f.request, f.decision('assess', 'one', { route: f.route,
    spend: { ...stale, usage: { packets: { settled: 20, held: 0 } } } })));
});

test('assessment settlement rejects foreign and malformed amounts without releasing the hold', async t => {
  const f = recoveryFixture(t);
  const { inspectRecovery } = await import(recoveryModule);
  const pending = applyRecovery(f.request, f.decision('assess', 'one', { route: f.route }));
  f.request.previous = pending.head;
  const settle = actual => applyRecovery(f.request, { kind: 'settle', verified: true, reservation: 'one',
    previous: pending.head, assessment: f.assessment, actual });
  const amounts = f.request.held.projection;
  for (const extra of ['__proto__', 'constructor', 'prototype', 'reviews', 'unknown']) {
    assert.throws(() => settle({ ...amounts, [extra]: 0 }));
  }
  for (const value of [-1, 0.1, null, '1', Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => settle({ ...amounts, packets: value }));
  }
  assert.equal(inspectRecovery(f.request).pending, 'one');
  const settled = settle(amounts);
  assert.equal(settled.usage.invocationTokens, 0);
  assert.equal(settled.held.runTokens, 500);
  assert.equal(settled.usage.packets, 5);
});

test('review reconciliation accepts only ordinary ledger fields and checked integer deltas', async () => {
  const { reconcileRecoverySpend, recoveryCard } = await import(recoveryModule);
  const reconcile = (usage, state = recoveryTerms) => reconcileRecoverySpend(recoveryTerms, state,
    { fingerprint: 'a'.repeat(64), usage });
  for (const key of ['corrections', 'minutes', 'invocationTokens', 'constructor', '__proto__', 'prototype', 'other']) {
    assert.throws(() => reconcile({ [key]: { settled: 100, held: 0 } }));
  }
  for (const extra of [{ other: 1 }, { held: -1 }, { settled: '4' }, { held: null }, { settled: 4.5 },
    { held: Number.MAX_SAFE_INTEGER }]) {
    assert.throws(() => reconcile({ packets: { settled: 4, held: 0, ...extra } }));
  }
  const state = structuredClone(recoveryTerms);
  state.usage.packets = '5';
  assert.throws(() => reconcile({ packets: { settled: 4, held: 0 } }, state));
  for (const field of ['held', 'limits', 'usage', 'projection']) {
    assert.throws(() => recoveryCard({ ...recoveryTerms, [field]: { ...recoveryTerms[field], unexpected: 0 } }));
  }
  state.usage.packets = 5;
  state.held.packets = 2;
  const result = reconcile({ packets: { settled: 5, held: 1 }, changeTokens: { settled: 8100, held: 0 } }, state);
  assert.equal(result.usage.packets, 6);
  assert.equal(result.held.packets, 3);
  assert.equal(result.usage.changeTokens, 8100);
  assert.equal(result.held.changeTokens, 0);
  assert.equal(state.usage.packets, 5);
});

test('signed expiry removes local eligibility while revocation and deadline stay current', async t => {
  const f = await assessed(t);
  const until = f.now + 60000;
  f.commit(f.decision('cycles', 'bonus', { expires: until, assessment: f.inspectRecovery(f.request).assessment,
    actions: ['correct'], additions: { corrections: 1 } }));
  const { grant } = f.disposition();
  f.commit(f.decision('disposition', 'defer', { ...grant, expires: until }));
  const conditions = f.recoveryGate(f.request, 'freeze', inputs);
  assert.equal(f.inspectRecovery(f.request).limits.corrections, 4);
  t.mock.method(Date, 'now', () => until);
  assert.equal(f.inspectRecovery(f.request).limits.corrections, 3);
  assert.throws(() => f.recoveryGate(f.request, 'freeze', inputs), /disposition/);
  assert.throws(() => f.recoveryGate(f.request, 'dispatch', inputs,
    { approval: conditions.digest, grant: conditions.digest }), /disposition/);
  assert.throws(() => f.recoveryGate(f.request, 'publish', inputs), /publication/);
});

test('one clean session closes two deferred findings only on identical receipt and inputs', async t => {
  const f = await assessed(t, ({ request, finding, assessment }) => {
    request.held.findings.push({ ...finding, id: 'F5', line: 5 });
    assessment.safe.push('F5');
  });
  f.commit(f.cycle('one', { corrections: 1, rounds: 1, reviews: 1 }));
  f.commit(f.disposition());
  f.commit(f.disposition(f.request.held.findings[1], 'second'));
  const amended = { ...inputs, [`openspec/changes/${change}/proposal.md`]: f.digest('repair') };
  f.commit({ kind: 'repair', ...draftWriter, previous: f.request.previous, id: 'repair', before: inputs, inputs: amended,
    strictExitCode: 0, metadataExitCode: 0, verified: true, amendment: f.digest('permit'),
    priorPlan: f.digest('plan'), implementation: f.digest('local') });
  const close = { kind: 'close', previous: f.request.previous, id: 'F4', inputs: amended, verified: true,
    proof: { complete: true, selected: 'receipt-only', receipt: f.digest('clean'), verdict: 'Verdict: No findings' },
    independent: true, session: 'fresh-6', gate: 'version parity', gateEvidence: f.digest('pass') };
  f.commit(close);
  assert.throws(() => f.recoveryGate(f.request, 'publish', amended), /publication/);
  const next = { ...close, previous: f.request.previous, id: 'F5' };
  for (const patch of [{ inputs }, { session: 'r4' }, { session: 'session-first' },
    { proof: { ...close.proof, receipt: f.digest('different') } }]) {
    assert.throws(() => f.commit({ ...next, ...patch }), /closure/);
  }
  assert.throws(() => f.commit({ ...next, session: 'invented' }), /closure/);
  const state = f.commit(next);
  assert.equal(state.sessions.filter(session => session === close.session).length, 1);
  assert.equal(state.obligations.length, 0);
  assert.equal(f.recoveryGate(f.request, 'publish', amended).authorized, false);
});

test('nested direct-edit recovery requires an independent key and digest at the CLI', t => {
  const f = recoveryFixture(t);
  const { file, sha256 } = f.request.trust.key;
  const cli = path.resolve('skills/software-development/openspec-delivery/scripts/delivery-cli.mjs');
  const run = (input, ...args) => {
    const result = spawnSync(process.execPath, [cli, 'finish-readiness', '--input', f.pin('input', input).file,
      ...args], { encoding: 'utf8' });
    assert.equal(result.status, 1, result.stderr);
    return JSON.parse(result.stdout).error;
  };
  const nested = { directEdit: { operatorRecovery: f.request } };
  const flags = (key, pin) => ['--operator-key', key, '--operator-key-sha256', pin];
  for (const args of [[], flags(file + '.other', sha256), flags(file, f.digest('other'))]) {
    assert.match(run(nested, ...args), /independent operator key/);
  }
  assert.match(run(nested, ...flags(file, sha256)), /Missing recovery change or repository/);
  const other = { trust: { key: { file, sha256: f.digest('other') } } };
  assert.match(run({ operatorRecovery: f.request, directEdit: { operatorRecovery: other } },
    ...flags(file, sha256)), /independent operator key/);
});

test('legacy clean charter binds the closure receipt through successor freeze and execution', async t => {
  const { charterObservation } = await import('../skills/software-development/openspec-delivery/scripts/operator-planning.mjs');
  const { resolveDeliveryPolicy } = await import('../skills/software-development/openspec-delivery/scripts/delivery-policy.mjs');
  const f = await assessed(t, ({ request }) => { request.held.proof.selected = 'legacy'; });
  f.commit(f.cycle('one', { corrections: 1, rounds: 1, reviews: 1 }));
  f.commit(f.disposition());
  const amended = { ...inputs, [`openspec/changes/${change}/proposal.md`]: f.digest('legacy repair') };
  f.commit({ kind: 'repair', ...draftWriter, previous: f.request.previous, id: 'repair', before: inputs, inputs: amended,
    strictExitCode: 0, metadataExitCode: 0, verified: true, amendment: f.digest('permit'),
    priorPlan: f.digest('plan'), implementation: f.digest('local') });
  const record = start();
  const packet = convergencePacket({ record, inputs: amended, packetHashes, authorSession: 'author', reviewerSession: 'fresh-6' });
  const review = receipt(packet);
  f.commit({ kind: 'close', previous: f.request.previous, id: 'F4', inputs: amended, verified: true,
    proof: { complete: true, selected: 'legacy', receipt: f.digest(review), verdict: 'Verdict: No findings' },
    independent: true, session: 'fresh-6', gate: 'version parity', gateEvidence: f.digest('pass') });
  const verifier = path.resolve('skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs');
  const verifierSha256 = hashRecovery('sha256').update(readFileSync(verifier)).digest('hex');
  const parent = f.request.trust.policy.parent;
  const workspace = path.join(f.root, 'checkout');
  mkdirSync(workspace);
  const grant = { verified: true, reference: 'planning', change, policyRevision: parent, workspace,
    write: true, validate: true, minutes: 30, minutesUsed: 1, corrections: 3, stop: 'limit',
    stopReached: false, review: true, reviewBinding: binding };
  const input = { repo: workspace, workspace, planningGrant: grant, proposal: { phase: 'freeze' },
    operatorRecovery: f.request, charter: { verifier, verifierSha256,
      inventory: { verified: true, reference: 'checked', match: true, verifierSha256 },
      observation: f.pin('charter', { record, packet, review, currentPacketHashes: packetHashes, recordIntegrityVerified: true }) } };
  const context = { change, inputs: amended, ok: true, parent, target: parent,
    plan: '7'.repeat(40), planDigest: f.digest('successor') };
  const reviewAcceptance = await charterObservation(input, context, { goal: 'goal' }, { workspace });
  const selection = { revision: parent, reference: 'policy', preExecutionReview: true, continuousGoal: false, approachConvergence: true };
  for (const phase of ['freeze', 'execute']) {
    const request = { phase, context, selection, contractPaths: [], orchestrationAvailable: true,
      operatorRecovery: f.request, reviewAcceptance };
    assert.equal(resolveDeliveryPolicy(request).planApproved, false);
    assert.throws(() => resolveDeliveryPolicy({ ...request, reviewAcceptance: { ...reviewAcceptance,
      reviewProof: { statusSha256: f.digest('different') } } }), /retained history/);
  }
  assert.equal(reviewAcceptance.reviewProof.statusSha256, f.digest(review));
});

function sourceGoal(corrections) {
  return { schemaVersion: 1, outcome: 'Fix source', scope: ['source.mjs'], invariants: ['Keep inputs'],
    nonGoals: ['Publish'], adaptableAssumptions: [], acceptance: ['Pass gates'], gates: [['test']],
    localAuthority: { commits: false, stop: 'local' }, budgets: { minutes: 20, corrections } };
}

async function recoveryAdmission(t, phase, versioned = false, goal = false,
  { shared = false, priorReviews = shared, maxRounds = shared ? 4 : 1, tokens = false, maxRunTokens = 10000, usdMicros = 5000000, corrections = 3, correctionLimit = 3, handoff = false, cumulative = 4 } = {}) {
  const { checkReviewSpend, claimReviewRun, settleReviewRun, reviewSpendScope } =
    await import('../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-spend.mjs');
  const { reviewLedgerAnchor } = await import('../skills/software-development/openspec-delivery/scripts/low-touch-policy.mjs');
  const { planning } = await import('../skills/software-development/openspec-delivery/scripts/change-guard.mjs');
  const repo = makePrivateTempDir('source-history-', t);
  const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
  git('init', '-q');
  const folder = path.join(repo, 'openspec', 'changes', change);
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(repo, 'openspec/config.yaml'), 'schema: spec-driven\n');
  writeFileSync(path.join(folder, '.openspec.yaml'), 'schema: spec-driven\n');
  writeFileSync(path.join(folder, 'tasks.md'), '- [ ] 1.1 Test\n');
  writeFileSync(path.join(folder, 'proposal.md'), 'Test');
  const save = (text, file = 'source.mjs') => {
    writeFileSync(path.join(repo, file), text);
    git('add', '.');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'change');
    return git('rev-parse', 'HEAD');
  };
  if (goal) {
    mkdirSync(path.join(folder, 'specs', 'demo'), { recursive: true });
    writeFileSync(path.join(folder, 'specs', 'demo', 'spec.md'), '## ADDED Requirements\n');
  }
  const budget = versioned ? { schemaVersion: 2, maxRounds, maxPackets: 20,
    ...(tokens ? { mode: 'tokens', maxInvocationTokens: 4000, maxRunTokens, maxChangeTokens: 20000 } :
      { mode: 'unlimited' }) } : undefined;
  writeFileSync(path.join(repo, 'AGENTS.md'), '<!-- openspec-operator-recovery: v1 -->\n' +
    '<!-- openspec-delivery-mode: goal-first -->\n' +
    (shared && !handoff ? '<!-- openspec-low-touch: ' + JSON.stringify({ budget, maxReviews: 12 }) + ' -->\n' : ''));
  if (shared) {
    git('add', 'AGENTS.md');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'policy');
    writeFileSync(path.join(folder, 'proposal.md'), ['```openspec-goal-contract', JSON.stringify(sourceGoal(handoff ? 3 : 2)), '```', ''].join('\n'));
    const requirement = '### Requirement: Demo\nThe implementation SHALL work.\n';
    writeFileSync(path.join(folder, 'specs', 'demo', 'spec.md'), '## ADDED Requirements\n' + requirement);
    mkdirSync(path.join(repo, 'openspec/specs/demo'), { recursive: true });
    writeFileSync(path.join(repo, 'openspec/specs/demo/spec.md'),
      '---\nmetadata_version: 1\nartifact: spec\ncapability: demo\n---\n## Requirements\n' + requirement);
  }
  const plan = save('original');
  const parent = shared ? git('rev-parse', 'HEAD^') : plan;
  const initial = shared && !handoff ? save('corrected') : plan;
  const frozen = planning(repo, initial, change, shared && !handoff).inputs;
  const recordsRoot = makePrivateTempDir('source-records-', t);
  const f = await assessed(t, ({ request, root, digest, pin }) => {
    const { trust, held } = request;
    trust.ledger = path.join(recordsRoot, 'changes', change, 'recovery', change);
    mkdirSync(trust.ledger, { recursive: true, mode: 0o700 });
    held.custody = reviewLedgerIdentity(trust.ledger, lstatSync(trust.ledger, { bigint: true }));
    const integration = handoff ? parent : initial;
    Object.assign(trust.policy, { parent, revision: integration, integration });
    request.integrationEvidence = pin('acceptance', { verified: true, independent: true, accepted: true,
      change: trust.policy.sourceChange, revision: integration, integration,
      originalReplay: trust.policy.originalReplay, mapping: trust.policy.mapping });
    trust.policy.independentAcceptance = request.integrationEvidence.sha256;
    const ledgerRoot = path.join(root, 'ordinary');
    const directory = path.join(ledgerRoot, change);
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    const identity = file => reviewLedgerIdentity(file, lstatSync(file, { bigint: true }));
    const changeIdentity = identity(directory);
    if (budget) writeFileSync(reviewLedgerAnchor(ledgerRoot, change),
      JSON.stringify({ change, identity: changeIdentity }) + '\n', { mode: 0o400 });
    Object.assign(request.trust.policy, { ledgerRoot, changeIdentity, ledgerIdentity: identity(ledgerRoot),
      hostSha256: digest('host') });
    Object.assign(held, { phase, mode: 'goal-first', deadline: Date.now() + 1800000, inputs: frozen, candidate: initial, rules: digest(request.trust.policy),
      ...(phase !== 'planning' && { implementerFamily: 'family-c', implementerSession: 'writer' }),
      limits: { ...held.limits, corrections: correctionLimit, cumulative: 8, rounds: maxRounds, reviews: shared ? 12 : 2, usdMicros },
      usage: { ...held.usage, corrections, cumulative: shared ? 6 : 8, reviews: priorReviews ? 12 : 0, rounds: priorReviews ? 4 : 0, packets: priorReviews ? 12 : 0, usdMicros: 0 } });
    if (handoff) {
      if (cumulative === null) {
        delete held.limits.cumulative;
        delete held.usage.cumulative;
      } else held.usage.cumulative = cumulative;
    }
    if (tokens) {
      held.limits.runTokens = maxRunTokens;
      Object.assign(held.usage, { changeTokens: 4000, reviews: 1, rounds: 1, packets: 1 });
    }
  });
  const policy = f.request.trust.policy;
  async function admit(target, attempt, { maxTotalUsd = 5, stage = 'execution', base = initial, omit = false,
    explicit, grant = true, finishReference = 'finish', maxPackets, reviewInputs = frozen } = {}) {
    const requestSha256 = f.digest([target, attempt, stage, base]);
    const phaseGrant = { kind: 'contained-review-phase', verified: true, reference: 'phase', change,
      phase: stage, policyRevision: policy.parent, requestSha256, authorityReference: stage === 'finish' ? finishReference : stage,
      ...(budget && { ledgerIdentity: policy.ledgerIdentity }) };
    const admission = { schemaVersion: budget ? 2 : 1, configurationSha256: policy.hostSha256,
      ledger: policy.ledgerRoot, phase: stage, phaseGrant, budget, operatorRecovery: omit ? undefined : f.request };
    const request = { mode: stage === 'planning' ? 'approach' : 'candidate', policy: { parent: policy.parent, finishReference },
      snapshot: { target, base, authority: { reference: stage } }, worker: { identity: { change, attempt, workspace: repo, inputs: reviewInputs, candidate: target },
        authority: { executionReference: 'execution' } } };
    const context = { request, excluded: [],
      policy: { mode: explicit ? 'explicit' : 'auto-approved', phases: ['planning', 'execution', 'finish'], maxReviews: shared ? 12 : 2, maxAutoRecoveries: 3,
        ...(budget ? { budget } : { maxTotalUsd }) },
      expect: { schemaVersion: budget ? 2 : 1, configurationSha256: policy.hostSha256,
        requestSha256, exportSha256: f.digest(attempt) }, prepared: { manifest: { packets: [{}] } },
      config: { schemaVersion: 4, packetConcurrency: 1, maxBudgetUsd: 1 }, transport: budget ? 'direct-cli' : 'role-bound' };
    if (tokens) {
      context.expect.runtime = { client: 'fixture' };
      admission.tokenQualification = { schemaVersion: 1, kind: 'bounded-review-tokens', verified: true,
        reference: 'limits', enforcementReference: 'fixture', configurationSha256: policy.hostSha256,
        runtimes: [{ runtimeSha256: f.digest(context.expect.runtime), maxInputTokens: 3000,
          maxOutputTokens: 1000, maxRequests: 1, overheadTokens: 1, tokensPerByte: 1 }] };
    }
    if (shared) {
      const scope = reviewSpendScope(request, context.expect, context.prepared, context.config, admission, budget, policy.ledgerIdentity);
      admission.retryGrant = { ...scope, kind: 'contained-review-retry', verified: true, runs: 1, reference: 'retry-' + attempt };
    }
    if (explicit) {
      if (explicit === 'absent') context.policy = null;
      if (maxPackets) admission.caps = { maxPackets };
      const scope = reviewSpendScope(request, context.expect, context.prepared, context.config, admission);
      if (grant) admission.explicitGrant = { ...scope, kind: 'contained-review-single-run', verified: true,
        reference: 'exact-' + attempt, runs: 1, ...(grant === 'wrong' && { target: 'f'.repeat(40) }) };
    }
    return checkReviewSpend({ ...context, file: f.pin('admission', admission).file });
  }
  const edge = (before, candidate, id) => f.decision('source', id, { before, candidate, inputs: frozen,
    implementerFamily: 'family-c', implementerSession: 'writer',
    paths: ['source.mjs'], reference: f.digest(['failure', id]), gateEvidence: f.digest(['gates', candidate]) });
  const append = event => {
    const state = applyRecovery(f.request, event, undefined, { repo });
    f.request.previous = state.head;
    return state;
  };
  const reserve = async spend => {
    await claimReviewRun(spend);
    await settleReviewRun(spend, { settled: true, statusSha256: f.digest(spend.scope.attempt) });
  };
  if (tokens) await reserve(await admit(initial, 'original', { stage: phase === 'planning' ? 'planning' : 'execution' }));
  return { ...f, budget, initial, parent, plan, frozen, save, git, recordsRoot, repo, admit, reserve, claimReviewRun, edge, append };
}

test('legacy recovery admits and claims within the original USD grant after assessment', async t => {
  const f = await recoveryAdmission(t, 'review');
  await assert.rejects(f.admit(f.initial, 'omit', { omit: true }), /history/);
  const first = await f.admit(f.initial, 'first', { maxTotalUsd: 2.2 });
  assert.equal(first.identityPin, f.request.trust.policy.ledgerIdentity);
  await assert.rejects(f.claimReviewRun(await f.admit(f.initial, 'over', { maxTotalUsd: 2.199999 })), /cost cap/);
  await f.reserve(first);
  f.commit(f.cycle('extra', { corrections: 1, cumulative: 1, reviews: 1 }));
  const next = f.save('corrected');
  f.append(f.edge(f.initial, next, 'first-fix'));
  await assert.rejects(f.claimReviewRun(await f.admit(next, 'second-over', { maxTotalUsd: 4.199999 })), /cost cap/);
  await f.reserve(await f.admit(next, 'second', { maxTotalUsd: 4.2 }));
});

test('review admission follows only authenticated source descendants and rechecks under lock', async t => {
  const f = await recoveryAdmission(t, 'review', true);
  f.commit(f.cycle('extra', { corrections: 2, cumulative: 2, rounds: 2, reviews: 1 }));
  await f.reserve(await f.admit(f.initial, 'original'));
  const one = f.save('correction one');
  const two = f.save('correction two');
  await assert.rejects(f.admit(one, 'premature'));
  assert.throws(() => f.append(f.edge(f.initial, two, 'skipped')));
  const first = f.edge(f.initial, one, 'first-fix');
  assert.throws(() => f.append({ ...first, grant: { ...first.grant, candidate: two } }));
  f.append(first);
  await assert.rejects(f.admit(f.initial, 'stale'));
  const delayed = await f.admit(one, 'delayed');
  await f.reserve(await f.admit(one, 'one'));
  const second = f.edge(one, two, 'second-fix');
  assert.throws(() => f.append(f.edge(f.initial, one, 'replayed')));
  f.append(second);
  await assert.rejects(f.claimReviewRun(delayed));
  await f.reserve(await f.admit(two, 'two'));
  const other = f.save('different', 'other.mjs');
  await assert.rejects(f.admit(other, 'unrelated'));
  await assert.rejects(f.admit(other, 'stale-finish', { stage: 'finish', base: one }));
  const finish = await f.admit(other, 'finish', { stage: 'finish', base: two });
  await assert.rejects(f.claimReviewRun(finish), /count cap/);
  assert.throws(() => f.append(f.edge(two, other, 'out-of-scope')));
});

test('two implementation corrections charge both counters and invalidate source closure', async t => {
  const { correctionDecision } = await import('../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs');
  const f = await recoveryAdmission(t, 'implementation');
  f.commit(f.cycle('extra', { corrections: 2, cumulative: 2 }));
  f.commit(f.disposition());
  const decide = (candidate, cumulativeCycles) => correctionDecision({
    change, candidate, operatorRecovery: f.request, goal: 'Fix source', actor: 'owner', orchestrator: 'owner',
    kind: 'source', frozen: true, currentInputs: f.frozen, authorizedPaths: ['source.mjs'], cumulativeCycles,
    finding: { id: 'F4', classification: 'routine', inputs: f.frozen, paths: ['source.mjs'], evidence: 'gate', remedy: 'fix' },
    repeated: false, contradictory: false, groupBudgetRemaining: 2, authorityBudgetRemaining: 2,
    nativeInput: false, identityVerified: true, qualifiedImplementer: 'worker',
    grant: { write: true, validate: true, review: true, launch: true } });
  assert.equal(decide(f.initial, 8).action, 'dispatch-implementer');
  const one = f.save('first');
  const two = f.save('second');
  assert.throws(() => f.append(f.edge(one, two, 'wrong-before')));
  await t.test('a source correction excludes the authorizing cycle assessor family and session', async t => {
    const other = await recoveryAdmission(t, 'implementation');
    other.commit(other.cycle('extra', { corrections: 1, cumulative: 1 }));
    const edge = other.edge(other.initial, other.save('fixed'), 'fix').grant;
    for (const fields of [{ implementerFamily: other.route.family }, { implementerSession: 'session-first' }]) {
      assert.throws(() => other.append(other.decision('source', 'fix', { ...edge, ...fields })), /assessor/);
    }
    assert.equal(other.append(other.decision('source', 'fix', edge)).usage.corrections, 4);
    const route = { ...other.route, family: 'family-d', session: 'second-assessor' };
    other.commit(other.decision('assess', 'second', { route }));
    const settled = other.commit({ kind: 'settle', reservation: 'second', previous: other.request.previous,
      assessment: { ...other.assessment, evidence: other.digest('second') }, verified: true, actual: other.request.held.projection });
    other.commit(other.decision('cycles', 'next', { assessment: settled.assessment, actions: ['correct'],
      additions: { corrections: 1, cumulative: 1 } }));
    const next = other.edge(edge.candidate, other.save('second fix'), 'fix-2').grant;
    assert.throws(() => other.append(other.decision('source', 'fix-2',
      { ...next, implementerFamily: route.family })), /assessor/);
    assert.equal(other.append(other.decision('source', 'fix-2', next)).usage.corrections, 5);
  });
  const first = f.append(f.edge(f.initial, one, 'fix-one'));
  assert.equal(first.usage.corrections, 4);
  assert.equal(first.usage.cumulative, 9);
  const history = [null, null, null, { rejectedSha: f.initial, successorSha: one,
    group: 'goal', reference: first.sources[0].reference }];
  const allowance = (head, entries) => f.correctionAllowance(f.request, change, 'implementation', f.frozen, 3, 4, head, entries);
  assert.equal(allowance(one, history), 5);
  assert.throws(() => allowance(two, history));
  assert.throws(() => allowance(one, history.slice(0, 3)));
  assert.throws(() => allowance(one, [...history.slice(0, 3), { ...history[3], reference: f.digest('other') }]));
  const close = candidate => ({ kind: 'close', previous: f.request.previous, id: 'F4',
    inputs: f.frozen, candidate, verified: true, independent: true, session: 'session-' + candidate,
    proof: { complete: true, selected: 'receipt-only', candidate, receipt: f.digest(candidate), verdict: 'Verdict: No findings' },
    gate: 'version parity', gateEvidence: f.digest(['gates', candidate]) });
  assert.throws(() => f.commit(close(f.initial)));
  f.commit(close(one));
  assert.equal(decide(f.initial, 9).action, 'operator-disposition');
  assert.equal(decide(one, 9).action, 'dispatch-implementer');
  const correction = f.edge(one, two, 'fix-two').grant;
  const signed = fields => f.decision('source', 'fix-two', { ...correction, ...fields });
  await t.test('source corrections require an identified implementer', async t => {
    const other = await recoveryAdmission(t, 'implementation');
    other.commit(other.cycle('extra', { corrections: 1, cumulative: 1 }));
    const edge = other.edge(other.initial, other.save('fixed'), 'fix').grant;
    for (const key of ['implementerFamily', 'implementerSession']) {
      assert.throws(() => other.append(other.decision('source', 'fix', { ...edge, [key]: '' })), /implementer/);
    }
  });
  const second = f.append(signed({ implementerFamily: 'family-d', implementerSession: 'writer-2' }));
  assert.equal(second.usage.corrections, 5);
  assert.equal(second.usage.cumulative, 10);
  assert.equal(decide(two, 10).action, 'operator-disposition');
  const publish = candidate => f.recoveryGate(f.request, 'publish', f.frozen, { candidate });
  assert.throws(() => publish(two));
  await t.test('changed correction implementers cannot assess or close their work', () => {
    for (const session of ['writer-2', 'writer']) {
      assert.throws(() => f.commit({ ...close(two), session }), /independent/);
    }
    for (const fields of [{ family: 'family-d' }, { family: 'family-c' }, { session: 'writer-2' }, { session: 'writer' }]) {
      const route = { ...f.route, ...fields };
      assert.throws(() => f.commit(f.decision('assess', 'conflict', { route })), /independent/);
    }
  });
  const stale = close(two);
  stale.proof.receipt = f.digest(one);
  assert.throws(() => f.commit(stale));
  assert.throws(() => f.commit({ ...close(two), proof: close(one).proof }));
  assert.throws(() => f.commit({ ...close(two), gateEvidence: close(one).gateEvidence }));
  f.commit(close(two));
  assert.throws(() => publish(one));
  assert.equal(publish(two).authorized, false);
  assert.throws(() => f.append(f.edge(two, f.save('third'), 'exhausted')));
});

test('source lineage checks the signed Git delta and holds publication through exact closure', async t => {
  const { recoveryBoundary } = await import('../skills/software-development/openspec-delivery/scripts/recovery-custody.mjs');
  const f = await recoveryAdmission(t, 'implementation');
  f.commit(f.cycle('extra', { corrections: 1, cumulative: 1 }));
  f.commit(f.disposition());
  const input = { repo: f.repo, target: f.initial, change, recordsRoot: f.recordsRoot, operatorRecovery: f.request };
  const record = event => {
    if (event.grant) event = f.decision(event.grant.kind, event.grant.id,
      { ...event.grant, spend: recoveryBoundary('recovery', input).spend });
    const observation = f.pin('observed', event);
    f.request.previous = recoveryBoundary('record-recovery', { ...input, event, observation }).head;
  };
  const fixed = f.save('repaired');
  const unrelated = f.save('drift', 'other.mjs');
  assert.throws(() => record(f.edge(fixed, unrelated, 'mismatched-path')));
  assert.throws(() => record(f.edge(f.initial, unrelated, 'skipped-parent')));
  record(f.edge(f.initial, fixed, 'verified'));
  const publish = base => recoveryBoundary('archive-change', { ...input, plan: f.initial, base });
  assert.throws(() => publish(fixed), /publication/);
  record({ kind: 'close', previous: f.request.previous, id: 'F4', verified: true, independent: true,
    candidate: fixed, inputs: f.frozen, session: 'fresh-6', gate: 'version parity', gateEvidence: f.digest(['gates', fixed]),
    proof: { selected: 'receipt-only', candidate: fixed, receipt: f.digest('clean'), complete: true, verdict: 'Verdict: No findings' } });
  assert.throws(() => publish(f.initial), /publication/);
  assert.throws(() => publish(unrelated), /publication/);
  assert.equal(publish(fixed), undefined);
  f.git('checkout', '-q', '--detach', fixed);
  const completed = f.save('- [x] 1.1 Test\n', `openspec/changes/${change}/tasks.md`);
  assert.equal(publish(completed), undefined);
});

test('source lineage never extends the cumulative ceiling through a phase-only grant', async t => {
  const f = await recoveryAdmission(t, 'implementation');
  f.commit(f.cycle('phase-only', { corrections: 2 }));
  assert.equal(f.correctionAllowance(f.request, change, 'implementation', f.frozen, 3, 3, f.initial, []), 3);
  assert.throws(() => f.append(f.edge(f.initial, f.save('uncovered'), 'exhausted')));
});

async function recoveryDelivery(t, phase, reviewOnly = false, existing, localLimit = 3, increase = 2) {
  const { correctionDecision } = await import('../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs');
  const { deliveryDecision, goalContractIdentity } = await import('../skills/software-development/openspec-delivery/scripts/delivery-control.mjs');
  const { createRepresentation, sha256, stableJson } = await import('../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs');
  const f = existing ?? await recoveryAdmission(t, phase, true, true, { corrections: reviewOnly ? 2 : localLimit, correctionLimit: localLimit });
  const until = f.now + 60000;
  if (!existing) f.commit(f.decision('cycles', 'bonus', { expires: until, assessment: f.inspectRecovery(f.request).assessment,
    actions: reviewOnly ? ['review'] : ['correct', 'review'],
    additions: reviewOnly ? { rounds: 2, reviews: 2 } : { corrections: increase, cumulative: increase,
      ...(phase === 'review' && { rounds: 2, reviews: 2 }) } }));
  const contract = existing && f.plan !== f.parent ? await import('../skills/software-development/openspec-delivery/scripts/change-guard.mjs')
    .then(({ goalSnapshot }) => goalSnapshot(f.repo, f.plan, change, f.parent)) :
    { inputs: f.frozen, taskCount: 1, contract: sourceGoal(3) };
  const { budgets, gates: [argv] } = contract.contract;
  const policy = { mode: 'goal-first', policyRevision: f.parent };
  const planDigest = goalContractIdentity({ ...contract, change, policyRevision: f.parent });
  const identity = { plan: f.plan, planDigest, change, workspace: f.repo };
  const binding = { ...identity, ...policy, schemaVersion: 1, verified: true };
  const history = [1, 2, 3].slice(0, existing ? 2 : f.request.held.usage.corrections).map(n => ({ rejectedSha: String(n).repeat(40), successorSha: f.initial,
    reference: 'failure-' + n, group: 'goal' }));
  const observed = { preflightReady: true, stopReached: false, ownership: 'exclusive', host: 'ready',
    humanInput: 'none', remoteRequired: false, plan: f.plan, planDigest, minutesUsed: 1, groupMinutesUsed: 1,
    correctionAncestryVerified: true, correctionHistory: history, adaptations: [],
    alignment: { scope: 'aligned', invariants: 'aligned', nonGoals: 'aligned', acceptance: 'aligned', localAuthority: 'aligned' },
    activeAttempt: { group: 'goal', implementerSession: 'writer' }, failure: 'routine-in-scope', failureReference: 'failure' };
  const decisionInput = (step, head, evidence = {}) => ({
    phase: step, candidate: { ...identity, head, customPlanning: Boolean(existing), tree: f.git('rev-parse', head + '^{tree}'), taskIds: ['1.1'] },
    identity, contract, policy, operatorRecovery: f.request, observed: { ...observed, correctionsUsed: history.length,
      ownership: evidence.delegated && step === 'dispatch' ? 'runtime-admission' : 'exclusive' },
    approval: { ...binding, kind: 'exact-goal-approval', approved: true, reference: 'approval' },
    grant: { ...binding, kind: 'local-execution-grant', reference: 'execution', approvalReference: 'approval',
      localOnly: true, budgets: { ...budgets, corrections: Math.min(localLimit, budgets.corrections) }, commits: false, stop: 'local' },
    restrictions: { inspect: false, noCommits: true, group: null }, ...evidence });
  const decide = (...args) => deliveryDecision(decisionInput(...args));
  const dispatch = (candidate, cumulativeCycles) => correctionDecision({ change, candidate, operatorRecovery: f.request,
    goal: 'Fix source', actor: 'owner', orchestrator: 'owner', kind: 'source', frozen: true,
    currentInputs: f.frozen, authorizedPaths: ['source.mjs'], cumulativeCycles: cumulativeCycles ?? f.request.held.usage.cumulative + history.length - f.request.held.usage.corrections,
    finding: { id: 'F4', classification: 'routine', inputs: f.frozen, paths: ['source.mjs'], evidence: 'gate', remedy: 'fix' },
    repeated: false, contradictory: false, groupBudgetRemaining: 2, authorityBudgetRemaining: 2,
    nativeInput: false, identityVerified: true, qualifiedImplementer: 'worker',
    grant: { write: true, validate: true, review: true, launch: true } });
  const complete = async (correct = true, head = correct ? f.save('fixed') : f.initial) => {
    if (correct) {
      const edge = f.edge(f.initial, head, 'correction');
      f.append(edge);
      history.push({ group: 'goal', rejectedSha: f.initial, successorSha: head, reference: edge.grant.reference });
    }
    if (!existing) await f.reserve(await f.admit(head, 'corrected'));
    const tree = f.git('rev-parse', head + '^{tree}');
    const checkout = path.join(f.root, 'checkout');
    const observedAt = new Date().toISOString();
    const stream = name => createRepresentation({ original: Buffer.from('ok'),
      provenance: { source: 'command-' + name, revision: head, scope: 'gate', environmentScope: 'disposable-checkout',
        command: argv, exitStatus: 0, pagination: 'complete', observedAt, readbackType: 'lossless-representation' },
      labels: { representation: 'lossless-representation', completeness: 'complete', confidentiality: 'restricted' } });
    const observation = { head, tree, ignoredGenerated: [] };
    const payload = { schemaVersion: 1, kind: 'disposable-gate-run', implementation: f.repo, checkout,
      head, tree, plan: f.plan, planDigest, mode: policy.mode, change, generated: [], initial: observation,
      final: observation, bootstrapCount: 0, commands: [{ schemaVersion: 1, kind: 'command-capture',
        complete: true, interruption: null, cwd: checkout, argv, revision: head, exitStatus: 0, observedAt,
        stdout: stream('stdout'), stderr: stream('stderr') }] };
    const wrapperSha256 = sha256(stableJson(payload));
    const handoff = { request: { acceptance: ['gate-run:' + wrapperSha256] }, result: {
      identity: { ...identity, role: 'reviewer', candidate: head, group: 'goal', task: '1.1', implementerSession: 'writer' },
      status: 'completed', runtime: { session: 'independent', readOnly: true }, coverageLimitations: [],
      verdict: 'no_findings', nativeVerdict: 'Verdict: No findings', findings: [] } };
    return { head, evidence: { gateRun: { ...payload, wrapperSha256 }, handoff } };
  };
  return { ...f, decisionInput, decide, dispatch, complete, history, until, planDigest };
}

test('review-phase recovery dispatches through orchestration and delivery then accepts exact result', async t => {
  const f = await recoveryDelivery(t, 'review');
  assert.equal(f.dispatch(f.initial).action, 'dispatch-implementer');
  assert.equal(f.decide('correction', f.initial).action, 'correct');
  const { head, evidence } = await f.complete();
  assert.equal(f.decide('result', head, evidence).action, 'accept-result');
  assert.equal(f.dispatch(f.initial).action, 'operator-disposition');
  assert.equal(f.decide('correction', f.initial).action, 'stop');
});

test('completed source result survives expiry while dispatch and new correction stay blocked', async t => {
  const f = await recoveryDelivery(t, 'implementation');
  const { head, evidence } = await f.complete();
  assert.equal(f.decide('result', head, evidence).action, 'accept-result');
  t.mock.method(Date, 'now', () => f.until);
  assert.equal(f.decide('result', head, evidence).action, 'accept-result');
  assert.equal(f.dispatch(head).action, 'operator-disposition');
  for (const step of ['boundary', 'dispatch', 'correction']) assert.equal(f.decide(step, head).action, 'stop');
  assert.notEqual(f.decide('result', head).action, 'accept-result');
  const failed = structuredClone(evidence);
  Object.assign(failed.handoff.result, { verdict: 'findings', report: { sha256: 'failure' } });
  assert.equal(f.decide('result', head, failed).action, 'stop');
  f.history.at(-1).reference = 'drift';
  assert.equal(f.decide('result', head, evidence).action, 'stop');
});

for (const explicit of ['explicit', 'absent']) {
  test('unversioned explicit admission with ' + explicit + ' policy preserves exact grants and packet limits', async t => {
    const f = await recoveryAdmission(t, 'review');
    f.commit(f.cycle('extra', { rounds: 1, reviews: 1 }));
    for (const grant of [false, 'wrong']) await assert.rejects(f.admit(f.initial, 'bad', { explicit, grant }), /single-run/);
    const limited = await f.admit(f.initial, 'limited', { explicit, maxPackets: 2 });
    await assert.rejects(f.claimReviewRun(limited), /packet cap/);
    const spend = await f.admit(f.initial, 'first', { explicit, maxPackets: 3 });
    assert.equal(spend.identityPin, f.request.trust.policy.ledgerIdentity);
    await f.reserve(spend);
    await assert.rejects(f.claimReviewRun(spend));
  });
}

for (const condition of ['deadline', 'capacity', 'finish', 'expired']) {
  test('authenticated integration permits archive and closure review only for the proven merge, ' + condition,
    t => integrationLifecycle(t, condition));
}

async function integrationLifecycle(t, condition) {
  const { recoveryBoundary } = await import('../skills/software-development/openspec-delivery/scripts/recovery-custody.mjs');
  const { archiveChange } = await import('../skills/software-development/openspec-delivery/scripts/records-maintenance.mjs');
  const { createRepresentation } = await import('../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs');
  const tokens = condition === 'tokens';
  const f = await recoveryAdmission(t, 'review', tokens, tokens || condition === 'delegated',
    { tokens, shared: tokens, priorReviews: false, usdMicros: condition === 'capacity' ? 2200000 : 5000000 });
  const extra = f.cycle('extra', { corrections: 1, cumulative: 1, reviews: 1 });
  const expiry = f.now + 60000;
  f.commit(condition === 'expired' ? f.decision('cycles', 'extra', { ...extra.grant, expires: expiry }) : extra);
  f.commit(f.disposition());
  const fixed = f.save('fixed');
  if (tokens) {
    const context = { repo: f.repo, target: f.initial, change, recordsRoot: f.recordsRoot, operatorRecovery: f.request };
    const card = () => recoveryBoundary('recovery', context);
    const record = event => {
      f.request.previous = recoveryBoundary('record-recovery', { ...context, event }).head;
    };
    const spend = card().spend;
    assert.equal(spend.usage.runTokens.settled, 4000);
    const rollback = structuredClone(spend);
    rollback.usage.runTokens.settled = 0;
    assert.throws(() => f.reconcileRecoverySpend(f.request.held, f.inspectRecovery(f.request), rollback), /rolled back/);
    record(f.decision('source', 'fix', { ...f.edge(f.initial, fixed, 'fix').grant, spend }));
    const next = card();
    assert.equal(next.spend.usage.runTokens.settled, 0);
    assert.equal(next.counters.runTokens.used, 100);
    assert.equal(next.counters.runTokens.held, 0);
    assert.equal(next.counters.changeTokens.used, 4100);
    record(f.decision('assess', 'after-fix', { spend: next.spend, route: { ...f.route, session: 'new-assessor' } }));
    assert.equal(card().counters.runTokens.held, f.request.held.projection.runTokens);
    f.commit({ kind: 'settle', reservation: 'after-fix', previous: f.request.previous, verified: true,
      assessment: { ...f.assessment, evidence: f.digest('after-fix') },
      actual: { ...f.request.held.projection, runTokens: 50, changeTokens: 50 } });
  } else f.append(f.edge(f.initial, fixed, 'fix'));
  await f.reserve(await f.admit(fixed, 'review'));
  const { input, integrate, merged, unrelated, changed, changedSource } = simulatedMerge(f, fixed, recoveryBoundary);
  if (condition === 'deadline') t.mock.method(Date, 'now', () => f.request.held.deadline);
  if (condition === 'expired') t.mock.method(Date, 'now', () => expiry);
  if (condition === 'deadline' || condition === 'capacity') {
    const blocked = recoveryBoundary('recovery', input);
    assert.ok(blocked.blockers.includes(condition === 'deadline' ? 'deadline' : 'usdMicros'));
  }
  assert.throws(() => integrate(merged));
  f.commit({ kind: 'close', previous: f.request.previous, id: 'F4', verified: true, independent: true,
    candidate: fixed, inputs: f.frozen, session: 'fresh-6', gate: 'version parity', gateEvidence: f.digest(['gates', fixed]),
    proof: { selected: 'receipt-only', candidate: fixed, receipt: f.digest('clean'), complete: true, verdict: 'Verdict: No findings' } });
  assert.throws(() => recoveryBoundary('archive-change', input));
  for (const head of [unrelated, changed, changedSource]) assert.throws(() => integrate(head));
  assert.throws(() => integrate(merged, { remote: f.digest('altered') }));
  assert.throws(() => integrate(merged, { finishReference: 'other' }));
  integrate(merged);
  if (tokens) {
    const card = recoveryBoundary('recovery', input);
    assert.equal(card.counters.runTokens.used, 4150);
    assert.equal(card.counters.changeTokens.used, 8150);
    assert.equal(f.inspectRecovery(f.request).integration.integrated, merged);
    return;
  }
  if (condition === 'delegated') {
    const delivery = await recoveryDelivery(t, 'review', false, f);
    const delegated = { grant: { limits: { totalMs: 600000, groupMs: 600000, corrections: 3 } } };
    const decision = delivery.decide('dispatch', fixed, { delegated });
    assert.equal(decision.action, 'stop');
    assert.equal(decision.reason, 'RECOVERY_UNVERIFIED');
    return;
  }
  const event = f.decision('advance', 'finish', { candidate: fixed, inputs: f.frozen, mode: 'goal-first',
    correctionsUsed: 4, cumulativeUsed: 9, nextPhase: 'finish', spend: recoveryBoundary('recovery', input).spend });
  const advance = () => recoveryBoundary('record-recovery', { ...input, event });
  if (condition === 'finish' || condition === 'expired') {
    if (condition === 'expired') {
      assert.equal(f.inspectRecovery(f.request).limits.cumulative, 8);
      for (const cumulativeUsed of [8, 10]) {
        const altered = f.decision('advance', 'finish', { ...event.grant, cumulativeUsed });
        assert.throws(() => recoveryBoundary('record-recovery', { ...input, event: altered }), /cumulative correction count/);
      }
    }
    f.request.previous = advance().head;
    const state = f.inspectRecovery(f.request);
    assert.equal(state.phase, 'finish');
    assert.equal(state.usage.cumulative, 9);
    assert.equal(state.limits.cumulative, 8);
    if (condition === 'finish') {
      await t.test('integrated finish admits assess-control but keeps disposition sealed', () => {
        assert.equal(state.integration.integrated, merged);
        const id = 'finish-control';
        const before = recoveryBoundary('recovery', input);
        const fields = { phase: 'finish', spend: before.spend,
          route: { ...f.route, session: 'finish-inspector' } };
        const record = (event, observation) => recoveryBoundary('record-recovery', { ...input, event, observation });
        assert.throws(() => record(f.decision('disposition', id, fields)), /Recovery is sealed at integration/);
        const reserved = record(f.decision('assess-control', id, fields));
        assert.equal(reserved.pending, id);
        f.request.previous = reserved.head;
        const settlement = { kind: 'settle', previous: reserved.head, reservation: id, verified: true,
          assessment: { ...f.assessment, evidence: f.digest('finish inspection') },
          actual: { minutes: 1, packets: 0, invocationTokens: 50, runTokens: 50, changeTokens: 50, usdMicros: 10 } };
        f.request.previous = record(settlement, f.pin('finish-observation', settlement)).head;
        const settled = f.inspectRecovery(f.request);
        assert.equal(settled.phase, 'finish');
        assert.deepEqual(settled.integration, state.integration);
        assert.equal(settled.pending, null);
        assert.deepEqual(recoveryBoundary('recovery', input).counters.packets, before.counters.packets);
        assert.deepEqual(settled.held, state.held);
        assert.deepEqual(settled.limits, state.limits);
        assert.deepEqual(settled.usage, { ...state.usage, minutes: state.usage.minutes + 1,
          runTokens: state.usage.runTokens + 50, changeTokens: state.usage.changeTokens + 50,
          usdMicros: state.usage.usdMicros + 10 });
      });
    }
  } else assert.throws(advance);
  for (const command of ['archive-change', 'stamp-promoted-specs']) {
    assert.equal(recoveryBoundary(command, input), undefined);
    assert.throws(() => recoveryBoundary(command, { ...input, base: unrelated }));
    assert.throws(() => recoveryBoundary(command, { ...input, base: changed }));
  }
  const archived = await simulateArchive(input, archiveChange, createRepresentation);
  const closure = f.save('fixed');
  assert.throws(() => recoveryBoundary('push-triggers', { ...input, candidate: closure }), /archived.*checkpoint/i);
  const options = { stage: 'finish', base: merged };
  await assert.rejects(f.admit(closure, 'wrong-grant', { ...options, finishReference: 'other' }));
  await assert.rejects(f.admit(closure, 'wrong-base', { ...options, base: unrelated }));
  const drift = f.save('altered', archived + '/proposal.md');
  await assert.rejects(f.admit(drift, 'changed-archive', options));
  await assert.rejects(f.admit(changedSource, 'unrelated', options));
  const admitted = await f.admit(closure, 'closure', options);
  if (condition === 'capacity') await assert.rejects(f.claimReviewRun(admitted), /cost cap/);
  else await f.reserve(admitted);
}

for (const reviewOnly of [true, false]) {
  test('recovery accepts a result without a source event under ' + (reviewOnly ? 'review-only authority' : 'expired authority'), async t => {
    const f = await recoveryDelivery(t, 'review', reviewOnly);
    const { head, evidence } = await f.complete(false);
    assert.equal(f.decide('result', head, evidence).action, 'accept-result');
    t.mock.method(Date, 'now', () => f.until);
    assert.equal(f.decide('result', head, evidence).action, 'accept-result');
    assert.equal(f.decide('boundary', head).action, 'stop');
    assert.equal(f.decide('result', f.save('drift'), evidence).action, 'stop');
  });
}

test('recovery rejects Task-Guided source recovery before assessment', async t => {
  for (const phase of ['implementation', 'review']) {
    const f = recoveryFixture(t);
    Object.assign(f.request.held, { phase, candidate: '1'.repeat(40), mode: 'task-guided' });
    assert.throws(() => applyRecovery(f.request, f.decision('assess', 'blocked', { route: f.route })), /Goal-First/);
  }
});

test('recovery rejects unused implementation review increments', async t => {
  const f = await recoveryAdmission(t, 'implementation');
  assert.throws(() => f.commit(f.cycle('unused', { rounds: 1, reviews: 1 })), /cycle/);
});

async function liveTokenRecovery(t, fromPlanning) {
  const { recoveryBoundary } = await import('../skills/software-development/openspec-delivery/scripts/recovery-custody.mjs');
  const maxRunTokens = 7000;
  const f = fromPlanning ? await planningAdvance(t, true, maxRunTokens) :
    await recoveryAdmission(t, 'review', true, true, { shared: true, priorReviews: false,
      tokens: true, maxRunTokens, corrections: 2, correctionLimit: 2 });
  const { request, initial, recordsRoot, repo } = f;
  const input = { repo, target: initial, change, recordsRoot, operatorRecovery: request };
  const card = () => recoveryBoundary('recovery', input);
  const record = event => {
    request.previous = recoveryBoundary('record-recovery', { ...input, event }).head;
  };
  const delivery = await recoveryDelivery(t, 'review', false, f);
  let candidate = initial;
  if (fromPlanning) f.advance();
  else {
    f.commit(f.cycle('first-fix', { corrections: 1, cumulative: 1 }));
    candidate = f.save('corrected candidate B');
    const edge = f.edge(initial, candidate, 'fix').grant;
    record(f.decision('source', 'fix', { ...edge, spend: card().spend }));
    delivery.history.push({ group: 'goal', rejectedSha: initial, successorSha: candidate, reference: edge.reference });
  }
  await t.test('offline card matches live after ' + (fromPlanning ? 'advance' : 'source'), () => {
    const live = card();
    const offline = recoveryBoundary('recovery', { ...input, operatorRecovery: {
      ...request, offline: true, observedAt: f.inspectRecovery(request).updated } });
    assert.deepEqual(offline.counters, live.counters);
    assert.deepEqual(offline.stillBinding, live.stillBinding);
    assert.deepEqual(offline.blockers, live.blockers);
  });
  const phase = 'review';
  record(f.decision('assess', 'fresh', { phase, spend: card().spend, route: { ...f.route, session: 'fresh-assessor' } }));
  const settled = f.commit({ kind: 'settle', reservation: 'fresh', previous: request.previous, verified: true,
    assessment: { ...f.assessment, evidence: f.digest('fresh review') },
    actual: { ...request.held.projection, runTokens: 1500, changeTokens: 1500 } });
  record(f.decision('cycles', 'next', { phase, spend: card().spend, assessment: settled.assessment,
    actions: ['correct', 'review'], additions: { corrections: 1, cumulative: 1, rounds: 1, reviews: 1 } }));
  const state = f.inspectRecovery(request);
  assert.ok(state.usage.runTokens + state.held.runTokens + request.held.projection.runTokens > maxRunTokens);
  const current = card();
  assert.equal(current.counters.runTokens.used, 1600);
  assert.equal(current.counters.runTokens.held, 0);
  assert.equal(current.counters.changeTokens.used, 5600);
  assert.deepEqual(current.blockers, []);
  await t.test('live delivery and orchestration admit the funded correction', () => {
    assert.equal(delivery.decide('correction', candidate).action, 'correct');
    assert.equal(delivery.dispatch(candidate, state.usage.cumulative).action, 'dispatch-implementer');
  });
  const spend = await f.admit(candidate, 'funded-review');
  assert.equal(spend.assessmentCharges.runTokens, 1600);
  await f.reserve(spend);
  assert.equal(card().counters.runTokens.used, 5600);
}

test('a corrections-only grant cannot reuse the settled planning review allowance', async t => {
  const { recoveryBoundary } = await import('../skills/software-development/openspec-delivery/scripts/recovery-custody.mjs');
  const { convergenceDecision } = await import('../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs');
  const f = await recoveryAdmission(t, 'planning', true, true, { shared: true });
  const { request, initial, frozen, repo, recordsRoot } = f;
  const input = { repo, target: initial, change, recordsRoot, operatorRecovery: request };
  const card = () => recoveryBoundary('recovery', input);
  const record = (kind, id, fields) => {
    const event = f.decision(kind, id, { ...fields, spend: card().spend });
    request.previous = recoveryBoundary('record-recovery', { ...input, event }).head;
  };
  for (const stage of ['planning', 'execution', 'finish']) {
    for (let i = 0; i < 4; i++) await f.reserve(await f.admit(initial, stage + i, { stage }));
  }
  record('cycles', 'first-bonus', { assessment: f.digest(f.assessment), actions: ['correct', 'review'],
    additions: { corrections: 1, rounds: 1, reviews: 1 } });
  const file = 'openspec/changes/' + change + '/proposal.md';
  const amended = { ...frozen, [file]: f.digest('repair') };
  f.commit({ kind: 'repair', ...draftWriter, previous: request.previous, id: 'repair', before: frozen, inputs: amended,
    strictExitCode: 0, metadataExitCode: 0, verified: true, amendment: f.digest('permit'),
    priorPlan: f.digest('plan'), implementation: f.digest('local') });
  const charter = { ...start(), cumulativeCycles: 4, entries: [{ inputs: amended }] };
  charter.recoveryBinding = f.charterBinding(request, charter, amended);
  await f.reserve(await f.admit(initial, 'repair-review', { stage: 'planning', reviewInputs: amended }));
  record('assess', 'second', { route: { ...f.route, session: 'second-assessor' } });
  const settled = f.commit({ kind: 'settle', reservation: 'second', previous: request.previous, verified: true,
    assessment: { ...f.assessment, evidence: f.digest('second report') }, actual: request.held.projection });
  record('cycles', 'correction-only', { assessment: settled.assessment, actions: ['correct'], additions: { corrections: 1 } });
  const { counters } = card();
  assert.equal(counters.corrections.remaining, 1);
  assert.equal(counters.rounds.used, 5);
  assert.equal(counters.reviews.used, 13);
  assert.equal(counters.rounds.remaining, 0);
  assert.equal(counters.reviews.remaining, 0);
  const result = convergenceDecision({ record: charter, operatorRecovery: request,
    authority: { reference: 'local', write: true, validate: true, review: true },
    preflight: true, launchFailures: 0, repeated: false, contradictory: false, drift: false, validation: 'pass',
    finding: { id: 'F5', classification: 'routine', inputs: amended, paths: [file], evidence: 'review', remedy: 'fix' },
    currentInputs: amended, authorizedPaths: [file] });
  assert.equal(result.action, 'stop');
});

test('recovery shared 12/12 planning to execution to finish uses fresh signed authority and the same ledger', async t => {
  const { recoveryBoundary } = await import('../skills/software-development/openspec-delivery/scripts/recovery-custody.mjs');
  await t.test('live token admission after planning advances to review', t => liveTokenRecovery(t, true));
  await t.test('live token admission after candidate A changes to B', t => liveTokenRecovery(t, false));
  await t.test('token recovery reconciles planning through review and finish', async t => {
    const journal = await planningAdvance(t, true);
    const { request, initial, frozen, recordsRoot, repo } = journal;
    const context = { repo, target: initial, change, recordsRoot, operatorRecovery: request };
    const card = () => recoveryBoundary('recovery', context);
    assert.equal(card().counters.runTokens.used, 4100);
    const control = journal.decision('assess-control', 'inspect', { spend: card().spend,
      route: { ...journal.route, session: 'control-inspector' } });
    request.previous = recoveryBoundary('record-recovery', { ...context, event: control }).head;
    const settlement = { kind: 'settle', reservation: 'inspect', previous: request.previous, verified: true,
      assessment: { ...journal.assessment, evidence: journal.digest('no review launched') },
      actual: { ...request.held.projection, packets: 0, runTokens: 50, changeTokens: 50 } };
    const record = observation => recoveryBoundary('record-recovery', { ...context, event: settlement, observation });
    assert.throws(() => record(journal.pin('wrong', { ...settlement, verified: false })), /observation/);
    request.previous = record(journal.pin('verified', settlement)).head;
    assert.equal(card().counters.packets.used, 2);
    journal.advance();
    assert.equal(card().counters.runTokens.used, 150);
    await journal.reserve(await journal.admit(initial, 'review'));
    const review = card();
    assert.equal(review.counters.runTokens.used, 4150);
    const event = journal.decision('advance', 'to-finish', { phase: 'review', nextPhase: 'finish',
      candidate: initial, inputs: frozen, mode: 'goal-first', correctionsUsed: 2, cumulativeUsed: 8, spend: review.spend });
    request.previous = recoveryBoundary('record-recovery', { ...context, event }).head;
    const finish = card();
    assert.equal(finish.counters.runTokens.used, 150);
    assert.equal(finish.counters.changeTokens.used, 8150);
    assert.equal(finish.counters.reviews.used, 2);
    assert.equal(finish.counters.packets.used, 3);
    const state = journal.inspectRecovery(request);
    for (const key of ['changeTokens', 'reviews', 'packets']) {
      const spend = structuredClone(finish.spend);
      spend.usage[key].settled = 0;
      assert.throws(() => journal.reconcileRecoverySpend(request.held, state, spend), /rolled back/);
    }
  });
  await t.test('token recovery reconciles a candidate change through assessment and integration',
    t => integrationLifecycle(t, 'tokens'));
  const f = await recoveryAdmission(t, 'planning', true, true, { shared: true });
  const { request, initial, frozen } = f;
  const input = { repo: f.repo, target: initial, change, recordsRoot: f.recordsRoot, operatorRecovery: request };
  const spend = () => recoveryBoundary('recovery', input).spend;
  const record = event => {
    request.previous = recoveryBoundary('record-recovery', { ...input, event }).head;
    return f.inspectRecovery(request);
  };
  const run = async (stage, attempt) => f.reserve(await f.admit(initial, attempt, { stage }));
  for (const stage of ['planning', 'execution', 'finish']) {
    for (let i = 0; i < 4; i++) await run(stage, stage + i);
  }
  assert.equal(spend().usage.reviews.settled, 12);
  await assert.rejects(run('planning', 'held'), /round cap/);
  f.commit(f.cycle('planning-extra', { rounds: 2, reviews: 2 }));
  await run('planning', 'plan-extra');
  await assert.rejects(run('execution', 'no-transfer'), /round cap/);
  let phase = 'planning';
  const advance = nextPhase => f.decision('advance', 'to-' + nextPhase, { phase, nextPhase,
    candidate: initial, inputs: frozen, mode: 'goal-first', correctionsUsed: 1, cumulativeUsed: 7, spend: spend(),
    ...(phase === 'planning' && { sourceLimit: 2, implementerFamily: 'family-c', implementerSession: 'writer' }) });
  const authorize = nextPhase => {
    const event = advance(nextPhase);
    assert.throws(() => record({ ...event, grant: { ...event.grant, candidate: 'a'.repeat(40) } }));
    const current = record(event);
    assert.equal(current.phase, nextPhase);
    assert.equal(current.assessment, null);
    phase = nextPhase;
    assert.throws(() => record(event));
    if (phase === 'review') {
      const live = recoveryBoundary('recovery', input);
      const offline = recoveryBoundary('recovery', { ...input, operatorRecovery: {
        ...request, offline: true, observedAt: current.updated } });
      assert.equal(live.counters.rounds.used, 4);
      assert.equal(offline.counters.rounds, null);
      assert.match(offline.report, /rounds.*unknown/);
      assert.equal(offline.next, 'resolve blockers');
      assert.deepEqual(offline.counters.reviews, live.counters.reviews);
    }
    const id = 'assessment-' + phase;
    record(f.decision('assess', id, { phase, spend: spend(), route: { ...f.route, session: id } }));
    const settled = f.commit({ kind: 'settle', reservation: id, previous: request.previous, verified: true,
      assessment: { ...f.assessment, evidence: f.digest(id) }, actual: { ...request.held.projection, runTokens: 0, changeTokens: 0 } });
    const cycle = additions => f.decision('cycles', 'bonus-' + phase, { phase, spend: spend(), assessment: settled.assessment,
      actions: ['review'], additions });
    if (phase === 'finish') assert.throws(() => record(cycle({ corrections: 1 })));
    return record(cycle({ rounds: 1, reviews: 1 }));
  };
  assert.equal(authorize('review').limits.reviews, 14);
  const refreshed = recoveryBoundary('recovery', { ...input, operatorRecovery: {
    ...request, offline: true, observedAt: f.inspectRecovery(request).updated } });
  assert.deepEqual(refreshed.counters, recoveryBoundary('recovery', input).counters);
  await run('execution', 'execution-extra');
  await assert.rejects(run('execution', 'over'), /round cap|count cap/);
  await assert.rejects(run('finish', 'without-finish'), /round cap|count cap/);
  const last = authorize('finish');
  assert.equal(last.limits.reviews, 15);
  assert.equal(last.assessments, 3);
  assert.equal(last.usage.packets, 15);
  await run('finish', 'finish-extra');
  assert.equal(spend().usage.reviews.settled, 15);
  const { finishReadiness } = await import('../skills/software-development/openspec-delivery/scripts/finish-readiness.mjs');
  await t.test('integration blocks delegated dispatch before the finish advance', t => integrationLifecycle(t, 'delegated'));
  const delivery = await recoveryDelivery(t, 'finish', false, f);
  delivery.history.length = 1;
  await t.test('delegated work stops after the journal advances to finish', () => {
    const delegated = { grant: { limits: { totalMs: 600000, groupMs: 600000, corrections: 2 } } };
    for (const step of ['dispatch', 'boundary', 'correction']) {
      const decision = delivery.decide(step, initial, { delegated });
      assert.equal(decision.action, 'stop');
      assert.equal(decision.reason, 'RECOVERY_UNVERIFIED');
    }
  });
  for (const step of ['dispatch', 'boundary', 'correction']) assert.equal(delivery.decide(step, initial).action, 'stop');
  const { evidence } = await delivery.complete(false);
  const result = delivery.decide('result', initial, evidence);
  assert.equal(result.action, 'accept-result');
  const failed = structuredClone(evidence);
  Object.assign(failed.handoff.result, { verdict: 'findings', report: { sha256: 'failure' } });
  assert.equal(delivery.decide('result', initial, failed).action, 'stop');
  await t.test('delegated finish results cannot spend spare correction budget', () => {
    const delegated = { id: { task: '1.1' }, request: { mutablePaths: ['source.mjs'] },
      grant: { limits: { totalMs: 600000, groupMs: 600000, corrections: 2 } } };
    assert.equal(delivery.decide('result', initial, { ...evidence, delegated }).action, 'accept-result');
    failed.handoff.result.findings = [{ path: 'source.mjs' }];
    const decision = delivery.decide('result', initial, { ...failed, delegated });
    assert.equal(decision.action, 'stop');
    assert.equal(decision.reason, 'BUDGET_EXHAUSTED');
  });
  const head = f.save('- [x] 1.1 Test\n', 'openspec/changes/' + change + '/tasks.md');
  const gates = f.pin('child-gates', (await delivery.complete(false, head)).evidence.gateRun);
  const ready = { ...input, base: f.parent, plan: f.plan, head, mode: 'goal-first', 'expect-plan': delivery.planDigest,
    'gate-run': gates.file, 'gate-run-sha256': gates.sha256 };
  recoveryBoundary('finish-readiness', ready);
  const status = finishReadiness(ready, { ...result, independentZeroWaiver: true }, { reviewedParent: initial });
  assert.equal(status.ready, true, JSON.stringify(status.issue));
  await assert.rejects(run('finish', 'over-finish'), /round cap|count cap/);
  assert.throws(() => record(advance('review')));
  request.trust.revocations = f.revoke(2, ['bonus-finish']);
  assert.equal(f.inspectRecovery(request).active.some(item => item.id === 'bonus-finish'), false);
});

test('implementation to review keeps the same execution round and run tokens offline', async t => {
  const { recoveryBoundary } = await import('../skills/software-development/openspec-delivery/scripts/recovery-custody.mjs');
  const f = await recoveryAdmission(t, 'implementation', true, true, { shared: true, priorReviews: false, maxRounds: 1, tokens: true });
  const { request, initial, repo, recordsRoot } = f;
  const input = { repo, target: initial, change, recordsRoot, operatorRecovery: request };
  const before = recoveryBoundary('recovery', input);
  const event = f.decision('advance', 'review', { nextPhase: 'review', candidate: initial, inputs: f.frozen,
    mode: 'goal-first', correctionsUsed: 3, cumulativeUsed: 6, spend: before.spend });
  request.previous = recoveryBoundary('record-recovery', { ...input, event }).head;
  const live = recoveryBoundary('recovery', input);
  const offline = recoveryBoundary('recovery', { ...input, operatorRecovery: {
    ...request, offline: true, observedAt: f.inspectRecovery(request).updated } });
  assert.equal(live.counters.rounds.used, 1);
  assert.ok(live.binding.includes('rounds'));
  assert.equal(live.counters.runTokens.used, 4100);
  assert.deepEqual(offline.counters, live.counters);
  assert.deepEqual(offline.binding, live.binding);
});

test('recovery phase succession retains open findings, revoked authority and cumulative usage', async t => {
  const { recoveryBoundary } = await import('../skills/software-development/openspec-delivery/scripts/recovery-custody.mjs');
  const f = await recoveryAdmission(t, 'implementation');
  const input = { repo: f.repo, target: f.initial, change, recordsRoot: f.recordsRoot, operatorRecovery: f.request };
  f.commit(f.cycle('extra', { corrections: 1, cumulative: 1 }));
  f.commit(f.disposition());
  const head = f.save('fixed');
  f.append(f.edge(f.initial, head, 'source'));
  f.request.trust.revocations = f.revoke(2, ['extra']);
  const advance = (nextPhase, overrides = {}) => f.decision('advance', 'to-' + nextPhase, {
    phase: f.inspectRecovery(f.request).phase, nextPhase, candidate: head, mode: 'goal-first', correctionsUsed: 4, cumulativeUsed: 9,
    inputs: f.frozen, spend: recoveryBoundary('recovery', input).spend, ...overrides });
  const record = event => recoveryBoundary('record-recovery', { ...input, event });
  assert.throws(() => record(advance('review', { cumulativeUsed: 8 })), /cumulative correction count/);
  assert.throws(() => record(advance('review', { mode: 'task-guided' })));
  assert.throws(() => record(advance('review', { correctionsUsed: 3 })));
  assert.throws(() => record(advance('review', { candidate: f.initial })));
  assert.throws(() => record(advance('review', { spend: {} })));
  f.request.previous = record(advance('review')).head;
  const state = f.inspectRecovery(f.request);
  assert.deepEqual(state.obligations.map(item => item.finding.id), ['F4']);
  assert.equal(state.usage.cumulative, 9);
  assert.equal(state.usage.corrections, 4);
  assert.deepEqual(state.snapshot.revoked, ['extra']);
  assert.throws(() => record(advance('finish')));
  assert.throws(() => f.recoveryGate(f.request, 'publish', f.frozen, { candidate: head }));
  f.request.trust.revocations = f.revoke(3, []);
  assert.throws(() => f.inspectRecovery(f.request), /rollback/);
});

test('recovery revocation stops a boundary without invalidating the completed result', async t => {
  const f = await recoveryDelivery(t, 'review');
  const { head, evidence } = await f.complete();
  assert.equal(f.decide('boundary', head).action, 'continue');
  f.request.trust.revocations = f.revoke(2, ['bonus']);
  assert.equal(f.decide('boundary', head).action, 'stop');
  assert.equal(f.decide('result', head, evidence).action, 'accept-result');
});

test('retained charter survives sequential one-cycle grants and freezes after expiry', async t => {
  const { charterObservation, proposalFreeze } = await import('../skills/software-development/openspec-delivery/scripts/operator-planning.mjs');
  const f = await assessed(t);
  const verifier = path.resolve('skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs');
  const verifierSha256 = hashRecovery('sha256').update(readFileSync(verifier)).digest('hex');
  const parent = f.request.trust.policy.parent;
  const workspace = path.join(f.root, 'checkout');
  mkdirSync(workspace);
  const file = 'openspec/changes/' + change + '/proposal.md';
  const planningGrant = { verified: true, reference: 'planning', change, policyRevision: parent, workspace,
    write: true, validate: true, minutes: 30, minutesUsed: 1, corrections: 3, stop: 'limit', paths: [file],
    stopReached: false, commits: true, review: true, reviewBinding: binding };
  const proposal = { goal: 'goal', proposeToFreeze: true, reviewRequested: true };
  const until = f.now + 600000;
  const cycles = (id, assessment) => f.commit(f.decision('cycles', id, { assessment, expires: until,
    actions: ['correct', 'review'], additions: { corrections: 1, rounds: 1, reviews: 1 } }));
  cycles('first-cycle', f.digest(f.assessment));
  let record = { ...start(), cumulativeCycles: 3, entries: [{ inputs, reviewerSession: 'r4', coverageLimitations: [] }] };
  for (const n of [4, 5]) {
    const before = record.entries.at(-1).inputs;
    const amended = { ...inputs, [file]: f.digest(n) };
    f.commit({ kind: 'repair', ...draftWriter, previous: f.request.previous, id: 'repair-' + n, before, inputs: amended,
      strictExitCode: 0, metadataExitCode: 0, verified: true, amendment: f.digest(n),
      priorPlan: f.digest('plan'), implementation: f.digest('local') });
    record.recoveryBinding = f.charterBinding(f.request, record, amended);
    assert.equal(record.recoveryBinding.limit, n);
    const correction = { verified: true, reference: 'validation', beforeInputs: before, amendedInputs: amended,
      strictExitCode: 0, metadataExitCode: 0 };
    const packet = convergencePacket({ record, inputs: amended, packetHashes, authorSession: 'author',
      reviewerSession: 'r' + (n + 1), correction });
    const review = receipt(packet, n === 4 ? { verdict: 'Verdict: Findings', findings: [finding('F5')] } :
      { ledgerChecks: [{ id: 'F5', status: 'resolved', disposition: 'applied', evidence: 'fixed', reReviewReference: 'receipt-r6' }] });
    const context = { change, parent, inputs: amended, changedPaths: [file] };
    const input = { repo: workspace, workspace, planningGrant, proposal: { phase: n === 4 ? 'correct' : 'freeze' },
      issue: { verified: true, reference: 'issue', change, bound: true },
      baseline: { verified: true, reference: 'baseline', upstreamVerified: true, head: parent },
      validation: f.pin('validation', { ...context, verified: true, reference: 'validation', policyRevision: parent,
        nativeReady: true, strictExitCode: 0, metadataExitCode: 0, issueReference: 'issue' }),
      correction: { preflight: true, launchFailures: 0, repeated: false, contradictory: false, drift: false,
        validation: 'pass', finding: { id: 'F5', classification: 'routine', evidence: 'review', inputs: amended,
          remedy: 'fix', paths: [file] } },
      operatorRecovery: f.request, charter: { verifier, verifierSha256,
        inventory: { verified: true, reference: 'checked', match: true, verifierSha256 },
        observation: f.pin('charter', { record, packet, review, currentPacketHashes: packetHashes, recordIntegrityVerified: true }) } };
    if (n === 4) {
      f.assessment.evidence = f.digest('second report');
      cycles('second-cycle', f.assess('second').assessment);
      const next = await charterObservation(input, context, proposal, { workspace });
      assert.equal(next.action, 'apply-validate-review');
      record = accept(record, packet, review, amended).record;
    } else {
      t.mock.method(Date, 'now', () => until);
      assert.throws(() => f.charterBinding(f.request, record, amended));
      assert.throws(() => f.checkCharterBinding(f.request, record, amended));
      const charter = await charterObservation(input, context, proposal, { workspace });
      assert.equal(proposalFreeze({ input, context, proposal, workspace: { workspace }, charter,
        policy: { approachPolicy: 'charter-v1', proposeToFreeze: true } }).action, 'freeze-ready');
      assert.throws(() => f.checkCharterBinding(f.request, { ...record,
        recoveryBinding: { ...record.recoveryBinding, limit: 6 } }, amended, true));
    }
  }
});

async function planningAdvance(t, tokens = false, maxRunTokens) {
  const { recoveryBoundary } = await import('../skills/software-development/openspec-delivery/scripts/recovery-custody.mjs');
  const f = await recoveryAdmission(t, 'planning', true, true, { shared: true, priorReviews: false, tokens, maxRunTokens });
  const input = { repo: f.repo, target: f.initial, change, recordsRoot: f.recordsRoot, operatorRecovery: f.request };
  const advance = (fields = {}) => {
    const event = f.decision('advance', 'to-review', { nextPhase: 'review', mode: 'goal-first', inputs: f.frozen,
      candidate: f.initial, sourceLimit: 2, correctionsUsed: 2, cumulativeUsed: 8,
      ...('implementers' in fields ? {} : { implementerFamily: 'family-c', implementerSession: 'writer' }),
      spend: recoveryBoundary('recovery', input).spend, ...fields });
    f.request.previous = recoveryBoundary('record-recovery', { ...input, event }).head;
    return f.inspectRecovery(f.request);
  };
  return { ...f, advance };
}

test('planning advance charges every ordinary source correction to the cumulative count', async t => {
  const f = await planningAdvance(t);
  await t.test('multiple writers before a source hold or planning advance remain excluded', async t => {
    const prior = await planningAdvance(t);
    const implementers = [{ family: 'family-c', session: 'writer' }, { family: 'family-d', session: 'writer-2' }];
    for (const invalid of [[], [implementers[0], { family: 'family-d' }]]) {
      assert.throws(() => prior.advance({ implementers: invalid }), /implementer/);
    }
    prior.advance({ implementers });
    const source = recoveryFixture(t);
    Object.assign(source.request.held, { phase: 'review', mode: 'goal-first', candidate: f.initial, implementers });
    for (const fixture of [prior, source]) {
      for (const { family, session } of implementers) {
        for (const fields of [{ family }, { session }]) {
          const route = { ...fixture.route, session: 'fresh-source', ...fields };
          const event = fixture.decision('assess', 'conflict', { phase: 'review', route });
          assert.throws(() => applyRecovery(fixture.request, event), /independent/);
        }
      }
    }
  });
  const state = f.advance();
  await t.test('assessment excludes the implementer family and session after planning or a source hold', () => {
    const source = recoveryFixture(t);
    Object.assign(source.request.held, { phase: 'review', mode: 'goal-first', candidate: f.initial,
      implementerFamily: 'family-c', implementerSession: 'writer' });
    const conflict = (fixture, fields) => fixture.decision('assess', 'conflict', {
      phase: 'review', route: { ...fixture.route, session: 'fresh-source', ...fields } });
    for (const fixture of [f, source]) {
      for (const fields of [{ family: 'family-c' }, { session: 'writer' }]) {
        assert.throws(() => applyRecovery(fixture.request, conflict(fixture, fields)), /independent/);
      }
    }
  });
  assert.equal(state.usage.cumulative, 8);
  assert.equal(state.usage.corrections, 2);
  const id = 'execution';
  f.commit(f.decision('assess', id, { phase: 'review', route: { ...f.route, session: id } }));
  const settled = f.commit({ kind: 'settle', reservation: id, previous: f.request.previous, verified: true,
    assessment: { ...f.assessment, evidence: f.digest(id) }, actual: { ...f.request.held.projection, runTokens: 0, changeTokens: 0 } });
  f.commit(f.decision('cycles', 'bonus', { phase: 'review', assessment: settled.assessment,
    actions: ['correct'], additions: { corrections: 1 } }));
  assert.equal(f.correctionAllowance(f.request, change, 'review', f.frozen, 2, 2, f.initial, []), 2);
  const edge = f.edge(f.initial, f.save('excess'), 'excess');
  assert.throws(() => f.append(f.decision('source', 'excess', { ...edge.grant, phase: 'review' })), /exhausted/);
});

test('planning advance refuses missing, reduced or excessive cumulative counts', async t => {
  const f = await planningAdvance(t);
  for (const cumulativeUsed of [undefined, 6, 9]) assert.throws(() => f.advance({ cumulativeUsed }));
  assert.throws(() => f.advance({ correctionsUsed: 3, cumulativeUsed: 9 }));
  assert.throws(() => f.advance({ correctionsUsed: 0, cumulativeUsed: 8 }));
});

test('planning advance binds the source ceiling independently of the planning ceiling', async t => {
  const f = await planningAdvance(t);
  for (const key of ['implementerFamily', 'implementerSession']) {
    assert.throws(() => f.advance({ [key]: '' }), /implementer/);
  }
  assert.throws(() => f.advance({ sourceLimit: 3 }));
  assert.throws(() => f.advance({ sourceLimit: 1 }));
  assert.throws(() => f.advance({ sourceLimit: undefined }));
  const state = f.advance();
  assert.equal(f.request.held.limits.corrections, 3);
  assert.equal(state.limits.corrections, 2);
  const delivery = await recoveryDelivery(t, 'review', false, f);
  assert.equal(delivery.decide('result', f.initial, (await delivery.complete(false)).evidence).action, 'accept-result');
});

test('planning advance refuses an open disposition before any repair', async t => {
  const f = await planningAdvance(t);
  f.commit(f.disposition());
  assert.throws(() => f.advance(), /successor|obligation/);
  const { deliveryCommand } = await import('../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs');
  const input = { repo: f.repo, target: f.initial, recordsRoot: f.recordsRoot, change, plan: f.plan,
    head: f.initial, operatorRecovery: f.request };
  await assert.rejects(deliveryCommand('decision', input), /conditional proof/);
  for (const command of ['status', 'init']) {
    const status = await deliveryCommand(command, input);
    assert.deepEqual(status.open, ['F4']);
    assert.equal(status.publicationHold, true);
  }
  assert.equal(f.inspectRecovery(f.request).phase, 'planning');
});

test('reopened source obligations allow a second correction with the retained planning receipt', async t => {
  const { recoveryBoundary } = await import('../skills/software-development/openspec-delivery/scripts/recovery-custody.mjs');
  const { resolveDeliveryPolicy } = await import('../skills/software-development/openspec-delivery/scripts/delivery-policy.mjs');
  const { planning } = await import('../skills/software-development/openspec-delivery/scripts/change-guard.mjs');
  const f = await planningAdvance(t);
  const { parent, request, repo } = f;
  f.commit(f.cycle('repair-plan', { corrections: 1 }));
  f.commit(f.disposition());
  const file = 'openspec/changes/' + change + '/proposal.md';
  const plan = f.save('Repaired F4\n' + readFileSync(path.join(repo, file), 'utf8'), file);
  const { inputs, modes } = planning(repo, plan, change, true);
  f.commit({ kind: 'repair', ...draftWriter, previous: request.previous, id: 'repair', before: f.frozen, inputs, verified: true,
    strictExitCode: 0, metadataExitCode: 0, amendment: f.digest('permit'), priorPlan: f.digest('plan'), implementation: f.digest('local') });
  const receipt = f.digest('closed planning review');
  f.commit({ kind: 'close', previous: request.previous, id: 'F4', verified: true, independent: true,
    inputs, session: 'plan-review', gate: 'version parity', gateEvidence: f.digest('validated'),
    proof: { selected: 'receipt-only', receipt, complete: true, verdict: 'Verdict: No findings' } });
  const delivery = await recoveryDelivery(t, 'review', false, { ...f, plan, frozen: inputs });
  delivery.history.length = 0;
  const reviewAcceptance = { action: 'freeze-ready', reference: 'clean', policy: 'charter-v1',
    inputs, planningModes: modes, reviewProof: { statusSha256: receipt } };
  const policyInput = { context: { change, inputs, modes, ok: true, plan, planDigest: delivery.planDigest,
    parent, target: f.initial, goalFirstOptIn: true, lowTouch: true }, contractPaths: [], orchestrationAvailable: true,
    deliveryBoundary: { reversibleLocal: true, prescribedMethod: false, orderedDependencies: false, stagedAuthority: false },
    selection: { revision: parent, reference: 'policy', preExecutionReview: true, approachConvergence: true,
      continuousGoal: false, goalFirst: true }, operatorRecovery: request, reviewAcceptance };
  assert.equal(resolveDeliveryPolicy({ ...policyInput, phase: 'freeze' }).mode, 'goal-first');
  f.advance({ inputs, candidate: plan, correctionsUsed: 0, cumulativeUsed: 7 });
  const phase = 'review';
  f.commit(f.decision('assess', 'source-review', { phase, route: { ...f.route, session: 'fresh-source' } }));
  const settled = f.commit({ kind: 'settle', reservation: 'source-review', previous: request.previous, verified: true,
    assessment: { ...f.assessment, evidence: f.digest('new assessment') }, actual: request.held.projection });
  f.commit(f.decision('cycles', 'source-grant', { phase, assessment: settled.assessment,
    actions: ['correct'], additions: { corrections: 1, cumulative: 1 } }));
  const correct = (before, id) => {
    const candidate = f.save(id);
    const edge = f.decision('source', id, { ...f.edge(before, candidate, id).grant, inputs, phase });
    const state = f.append(edge);
    assert.deepEqual(state.obligations.map(item => item.finding.id), ['F4']);
    delivery.history.push({ group: 'goal', rejectedSha: before, successorSha: candidate, reference: edge.grant.reference });
    return candidate;
  };
  const head = correct(plan, 'first-fix');
  const input = { repo, target: f.initial, recordsRoot: f.recordsRoot, change, plan, head, operatorRecovery: request,
    reviewAcceptance, deliveryPhase: 'correction' };
  assert.throws(() => recoveryBoundary('finish-readiness', input), /publication hold/);
  assert.throws(() => resolveDeliveryPolicy({ ...policyInput, phase: 'execute',
    reviewAcceptance: { ...reviewAcceptance, reviewProof: { statusSha256: request.held.proof.receipt } } }), /retained history/);
  recoveryBoundary('decision', input);
  const policy = resolveDeliveryPolicy({ ...policyInput, phase: 'execute' });
  const { evidence } = await delivery.complete(false, head);
  await t.test('source status and decision expose deferred F4 and hold publication after a clean review', async () => {
    const { deliveryCommand, decisionOutput } = await import('../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs');
    const { deliveryStatus } = await import('../skills/software-development/openspec-delivery/scripts/delivery-status.mjs');
    const decision = delivery.decide('result', head, { ...evidence, policy });
    assert.equal(decision.action, 'accept-result');
    const identity = { change, planDigest: delivery.planDigest };
    const ready = deliveryStatus({ change, policy, identity, decision, candidate: { change, head, tasksComplete: true },
      finish: { ready: true, head } });
    assert.equal(ready.state, 'finish-ready');
    const output = decisionOutput({ identity, policy, decision }, ready, recoveryBoundary('decision', input));
    const status = await deliveryCommand('status', input);
    for (const result of [status, output, output.status]) {
      assert.deepEqual(result.open, ['F4']);
      assert.equal(result.publicationHold, true);
      assert.notEqual(result.state, 'finish-ready');
      assert.notEqual(result.recommendedNextAction?.code, 'REQUEST_FINISH_AUTHORITY');
    }
  });
  Object.assign(evidence.handoff.result, { verdict: 'findings', report: { sha256: 'failure' } });
  assert.equal(delivery.decide('result', head, { ...evidence, policy }).action, 'correct');
  assert.equal(delivery.decide('correction', head, { policy }).action, 'correct');
  const second = correct(head, 'second-fix');
  assert.throws(() => recoveryBoundary('finish-readiness', { ...input, head: second }), /publication hold/);
});

test('unequal Goal-First ceilings admit a signed fourth correction and its exact result', async t => {
  const f = await recoveryDelivery(t, 'review', false, undefined, 1, 3);
  let head = f.initial;
  for (const id of ['second', 'third', 'fourth']) {
    assert.equal(f.dispatch(head).action, 'dispatch-implementer');
    assert.equal(f.decide('correction', head).action, 'correct');
    const child = f.save(id);
    const edge = f.edge(head, child, id);
    f.append(edge);
    f.history.push({ group: 'goal', rejectedSha: head, successorSha: child, reference: edge.grant.reference });
    head = child;
  }
  assert.equal(f.decide('result', head, (await f.complete(false, head)).evidence).action, 'accept-result');
  assert.equal(f.decide('correction', head).reason, 'BUDGET_EXHAUSTED');
  assert.equal(f.dispatch(head).action, 'operator-disposition');
});

test('push-triggers stops when recovery custody cannot be located', async t => {
  const { deliveryCommand } = await import('../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs');
  const f = await recoveryAdmission(t, 'review');
  f.commit(f.disposition());
  const candidate = f.initial;
  await t.test('protected finish commands enforce nested recovery records and reject conflicting locations', async () => {
    const { recoveryBoundary } = await import('../skills/software-development/openspec-delivery/scripts/recovery-custody.mjs');
    const recordsLayout = { recordsRoot: f.recordsRoot };
    const options = { repo: f.repo, change, recordsLayout };
    for (const command of ['finish', 'continue', 'reserve-finish-trigger']) {
      assert.throws(() => recoveryBoundary(command, options), /history required/);
      assert.throws(() => recoveryBoundary(command, { ...options, ...recordsLayout }), /history required/);
      assert.throws(() => recoveryBoundary(command, { ...options, recordsRoot: f.root }), /conflict/i);
    }
  });
  await t.test('external archive-change and finish without repo enforce the cwd hold', async t => {
    const code = makePrivateTempDir('external-code-', t);
    execFileSync('git', ['init', '-q', code]);
    const cwd = process.cwd();
    try {
      process.chdir(code);
      const request = { change, recordsRoot: f.recordsRoot, openspecStore: f.repo, storeTarget: f.initial };
      for (const command of ['archive-change', 'finish']) {
        await assert.rejects(deliveryCommand(command, { ...request, repo: code }), /history required/);
        await assert.rejects(deliveryCommand(command, request), /history required/);
      }
    } finally { process.chdir(cwd); }
  });
  await t.test('contributions without repo enforce recovery custody in cwd', async () => {
    const { recoveryBoundary } = await import('../skills/software-development/openspec-delivery/scripts/recovery-custody.mjs');
    const cwd = process.cwd();
    try {
      process.chdir(f.repo);
      for (const command of ['contribute', 'renew-contribution']) {
        assert.throws(() => recoveryBoundary(command, { change, recordsRoot: f.recordsRoot }), /history required/);
      }
    } finally { process.chdir(cwd); }
  });
  const input = { candidate, recordsRoot: f.recordsRoot, pushGrant: { verified: true, candidate, reference: 'push' },
    observed: { verified: true, candidate, triggers: [] }, external: [] };
  for (const identity of [{}, { change }, { repo: f.repo }]) {
    const result = await deliveryCommand('push-triggers', { ...input, ...identity });
    assert.equal(result.action, 'stop');
    assert.equal(result.reason, 'RECOVERY_CUSTODY_UNVERIFIED');
  }
  await assert.rejects(deliveryCommand('push-triggers', { ...input, repo: f.repo, change }), /history required/);
  await assert.rejects(deliveryCommand('push-triggers', { ...input, repo: f.repo, change,
    target: candidate, operatorRecovery: f.request }), /publication hold/);
});

test('source decision reports the publication hold without conditional planning approval', async t => {
  const { deliveryCommand } = await import('../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs');
  const f = await recoveryAdmission(t, 'review', true, true, { shared: true, priorReviews: false });
  f.commit(f.cycle('extra', { corrections: 1, cumulative: 1 }));
  f.commit(f.disposition());
  const head = f.save('fix');
  f.append(f.edge(f.initial, head, 'fix'));
  const input = { repo: f.repo, target: f.initial, recordsRoot: f.recordsRoot, change, plan: f.plan, head,
    operatorRecovery: f.request, deliveryPhase: 'correction',
    deliveryBoundary: { reversibleLocal: true, prescribedMethod: false, orderedDependencies: false, stagedAuthority: false },
    selection: { revision: f.parent, reference: 'policy', preExecutionReview: false, continuousGoal: false } };
  for (const command of ['decision', 'status']) {
    const result = await deliveryCommand(command, input);
    assert.deepEqual(result.open, ['F4']);
    assert.equal(result.publicationHold, true);
  }
});

test('finish checkpoint status and init show a blocked source publication hold', async t => {
  const { deliveryCommand } = await import('../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs');
  const f = await recoveryAdmission(t, 'review', true, true, { shared: true, priorReviews: false });
  f.commit(f.disposition());
  const identity = { repo: f.repo, change, candidate: f.initial, plan: f.plan };
  const input = { repo: f.repo, target: f.initial, recordsRoot: f.recordsRoot, change, head: f.initial,
    operatorRecovery: f.request, finishCheckpoint: f.pin('checkpoint', { identity }) };
  await assert.rejects(deliveryCommand('finish', input), /publication hold/);
  for (const command of ['status', 'init']) {
    const status = await deliveryCommand(command, input);
    assert.deepEqual(status.open, ['F4']);
    assert.equal(status.publicationHold, true);
    assert.equal(status.state, 'blocked');
    assert.equal(status.stopPredicate, 'RECOVERY_PUBLICATION_HOLD');
    assert.equal(status.recommendedNextAction.code, 'RESOLVE_STOP');
  }
});

async function postAdvance(t, cumulative = 4, fields = {}) {
  const { recoveryBoundary } = await import('../skills/software-development/openspec-delivery/scripts/recovery-custody.mjs');
  const f = await recoveryAdmission(t, 'planning', true, true, { shared: true, priorReviews: false, handoff: true, cumulative });
  const input = { repo: f.repo, target: f.parent, change, recordsRoot: f.recordsRoot, operatorRecovery: f.request };
  const inspect = () => f.inspectRecovery(f.request);
  const advance = (nextPhase, candidate, extra = {}) => {
    const { phase, usage } = inspect();
    const event = f.decision('advance', 'to-' + nextPhase, { phase, nextPhase, candidate, mode: 'goal-first',
      inputs: f.frozen, correctionsUsed: usage.corrections, cumulativeUsed: usage.cumulative,
      spend: recoveryBoundary('recovery', input).spend, ...extra });
    f.request.previous = recoveryBoundary('record-recovery', { ...input, event }).head;
    return inspect();
  };
  advance('implementation', f.plan, { sourceLimit: 3, correctionsUsed: 0,
    implementerFamily: 'original', implementerSession: 'original-writer', ...fields });
  const history = [];
  const allowance = (head = inspect().candidate) => f.correctionAllowance(f.request, change, inspect().phase,
    f.frozen, 3, history.length, head, history);
  const correct = (id, fields = {}) => {
    const { candidate: before, phase } = inspect();
    const candidate = f.save(id);
    const event = f.decision('source', id, { ...f.edge(before, candidate, id).grant, phase,
      spend: recoveryBoundary('recovery', input).spend, ...fields });
    f.request.previous = recoveryBoundary('record-recovery', { ...input, event }).head;
    history.push({ group: 'goal', rejectedSha: before, successorSha: candidate, reference: event.grant.reference });
    return inspect();
  };
  return { ...f, input, inspect, advance, allowance, correct };
}

test('post-advance ordinary corrections charge both ceilings once', async t => {
  const f = await postAdvance(t);
  assert.throws(() => f.allowance(f.parent), /history/);
  for (let n = 1; n <= 3; n++) {
    assert.equal(f.allowance(), 3);
    const state = f.correct('fix-' + n);
    assert.equal(state.sources.length, n);
    assert.equal(state.usage.corrections, n);
    assert.equal(state.usage.cumulative, 4 + n);
  }
  assert.throws(() => f.allowance(), /allowance/);
  assert.throws(() => f.correct('fourth'), /exhausted/);
});

async function postAdvanceDelivery(t) {
  const { deliveryCommand } = await import('../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs');
  const f = await postAdvance(t);
  const repo = path.join(f.root, 'main');
  f.git('branch', '-M', 'change/' + change);
  f.git('worktree', 'add', '-q', '-b', 'main', repo, f.parent);
  f.git('update-ref', 'refs/remotes/origin/main', f.parent);
  f.git('remote', 'add', 'origin', 'git@github.com:Example/Fixture.git');
  const delivery = await recoveryDelivery(t, 'implementation', false, f);
  delivery.history.length = 0;
  const { observed, approval, grant, restrictions } = delivery.decisionInput('dispatch', f.plan);
  observed.activeAttempt.group = '1';
  const retained = { verified: true, reference: 'checked' };
  const reviewer = f.digest('reviewer');
  const runtime = { node: process.version, openspec: '2.4.2' };
  const preflight = {
    live: { ...retained, head: f.parent, branch: 'main', remote: 'origin', repository: 'example/fixture' },
    auth: { ...retained, authenticated: true, requiredScopesPresent: true, repository: 'example/fixture' },
    local: { ...retained, activeChangeInventoryVerified: true },
    reviewer: { ...retained, outcome: 'pass', configurationSha256: reviewer, expectedConfigurationSha256: reviewer, packageSha256: reviewer },
    relay: { ...retained, ready: true, materialRetained: false, configurationSha256: reviewer },
    runtime: { ...retained, ...runtime, expected: runtime },
    checkpoint: { ...retained, head: f.parent, policyRevision: f.parent, prerequisitesVerified: true },
    companions: { ...retained, actual: { reviewer }, expected: { reviewer } },
  };
  const command = (deliveryPhase, extra = {}) => deliveryCommand('decision', {
    ...f.input, repo, workspace: f.repo, plan: f.plan, deliveryPhase, observed, approval, grant, restrictions, preflight,
    deliveryBoundary: { reversibleLocal: true, prescribedMethod: false, orderedDependencies: false, stagedAuthority: false },
    selection: { revision: f.parent, reference: 'policy', preExecutionReview: false, continuousGoal: false }, ...extra });
  return { ...delivery, command };
}

test('post-advance dispatch at the plan skips the ignored dependency link', async t => {
  const f = await postAdvanceDelivery(t);
  writeFileSync(path.join(f.repo, '.git/info/exclude'), '/node_modules\n');
  const link = path.join(f.repo, 'node_modules');
  symlinkSync(makePrivateTempDir('dependencies-', t), link, 'junction');
  assert.equal(f.decide('dispatch', f.plan, { candidate: { head: null } }).reason, 'RECOVERY_UNVERIFIED');
  const result = await f.command('dispatch');
  assert.equal(result.action, 'dispatch', JSON.stringify(result));
  assert.equal(f.inspect().usage.corrections, 0);
  assert.equal((await f.command('dispatch', { head: f.plan })).action, 'stop');
  rmSync(link);
  assert.equal((await f.command('dispatch', { head: f.save('other') })).reason, 'RECOVERY_UNVERIFIED');
});

const initialWriters = { implementers: [{ family: 'one', session: 'writer' }, { family: 'two', session: 'second' }] };

test('post-advance first candidate binds writers and freezes the exact review head', async t => {
  const f = await postAdvance(t);
  const head = f.save('first candidate');
  const state = f.advance('review', head, initialWriters);
  assert.equal(state.candidate, head);
  const replay = f.inspectRecovery({ ...f.request, offline: true, observedAt: state.updated });
  assert.equal(replay.candidate, head);
  assert.deepEqual(replay.implementerSessions, state.implementerSessions);
  assert.equal(state.sources.length, 0);
  assert.equal(state.usage.corrections, 0);
  for (const { family, session } of initialWriters.implementers) {
    assert.ok(state.implementerFamilies.includes(family));
    assert.ok(state.implementerSessions.includes(session));
    for (const conflict of [{ family }, { session }]) {
      const route = { ...f.route, session: 'independent', ...conflict };
      assert.throws(() => f.commit(f.decision('assess', 'conflict', { phase: 'review', route })), /independent/);
    }
  }
  assert.throws(() => f.advance('finish', f.save('replacement'), initialWriters), /successor/);
  f.git('checkout', '-q', '--detach', head);
  assert.equal(f.allowance(), 3);
  assert.equal(f.correct('review-fix').usage.cumulative, 5);
});

test('post-advance direct finish requires unchanged committed inputs, descent and writer identity', async t => {
  const f = await postAdvance(t);
  const finish = head => f.advance('finish', head, initialWriters);
  const sibling = f.git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid',
    'commit-tree', f.plan + '^{tree}', '-p', f.parent, '-m', 'sibling with identical planning inputs');
  assert.throws(() => finish(sibling), /ancestry/);
  const head = f.save('C1');
  assert.throws(() => finish(f.save('drift', 'openspec/changes/' + change + '/proposal.md')), /inputs/);
  assert.throws(() => f.advance('finish', head), /implementer/);
  assert.throws(() => f.advance('finish', head, { ...initialWriters, correctionsUsed: 1 }), /successor/);
  assert.equal(finish(head).candidate, head);
});

test('post-advance cumulative capacity, prior assessors and source history remain binding', async t => {
  const f = await postAdvance(t, 7);
  assert.equal(f.allowance(), 1);
  for (const fields of [{ implementerFamily: f.route.family }, { implementerSession: 'session-first' }]) {
    f.git('checkout', '-q', '--detach', f.plan);
    assert.throws(() => f.correct('conflict', fields), /assessor/);
  }
  f.git('checkout', '-q', '--detach', f.plan);
  f.correct('only');
  assert.throws(() => f.allowance(), /allowance/);
  assert.throws(() => f.correct('excess'), /exhausted/);
  assert.throws(() => f.advance('review', f.save('replacement'), initialWriters), /successor/);
  const optional = await postAdvance(t, null);
  assert.equal(optional.allowance(), 3);
  assert.equal(optional.correct('ordinary').usage.cumulative, undefined);
});

for (const reason of ['expiry', 'revocation', 'deadline']) {
  test('post-advance denies new work after ' + reason, async t => {
    const expires = Date.now() + 60000;
    const f = await postAdvance(t, 4, reason === 'expiry' ? { expires } : {});
    if (reason === 'revocation') f.request.trust.revocations = f.revoke(2, ['to-implementation']);
    else t.mock.method(Date, 'now', () => reason === 'expiry' ? expires : f.request.held.deadline - 1000);
    assert.throws(() => f.allowance(), /allowance/);
    assert.throws(() => f.correct('blocked'), /exhausted|blockers/);
    assert.equal(f.inspect().usage.corrections, 0);
  });
}

test('post-advance exception excludes a hold originating in implementation', async t => {
  const f = await recoveryAdmission(t, 'implementation', true, true, { shared: true, priorReviews: false, corrections: 0 });
  assert.throws(() => f.correctionAllowance(f.request, change, 'implementation', f.frozen, 3, 0, f.initial, []), /allowance/);
  assert.throws(() => f.append(f.edge(f.initial, f.save('unfunded'), 'denied')), /exhausted/);
});

function simulatedMerge(f, fixed, recoveryBoundary) {
  const published = f.save('- [x] 1.1 Test\n', `openspec/changes/${change}/tasks.md`);
  f.git('checkout', '-q', '--detach', f.initial);
  const unrelated = f.save('other work', 'other.mjs');
  f.git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'merge', '--no-ff', '-qm', 'integrate', published);
  const merged = f.git('rev-parse', 'HEAD');
  const changed = f.save('drift', `openspec/changes/${change}/proposal.md`);
  f.git('checkout', '-q', '--detach', merged);
  const changedSource = f.save('drift');
  f.git('checkout', '-q', '--detach', merged);
  const input = { repo: f.repo, target: f.initial, change, recordsRoot: f.recordsRoot, operatorRecovery: f.request,
    plan: f.initial, base: merged };
  const integrate = (head, overrides = {}) => {
    const identity = { repo: f.repo, change, candidate: published, plan: f.initial, policyRevision: f.parent };
    const finishCheckpoint = f.pin('checkpoint', { identity, schemaVersion: 1, verified: true,
      kind: 'protected-finish-checkpoint' });
    const bound = { verified: true, identity, grantReference: 'finish' };
    const finishRemote = f.pin('remote', { verified: true, identity, grantReference: 'finish',
      implementation: { ...bound, state: 'MERGED', head: published, mergeCommit: merged },
      integrated: { ...bound, mergeCommit: merged, head, gate: f.pin('integrated-gate', { head }) } });
    const observation = f.pin('finish', { action: 'prepare-closure', head, identity, grantReference: 'finish',
      checkpointSha256: finishCheckpoint.sha256, readback: finishRemote.file });
    const event = f.decision('integration', 'merged', { phase: f.inspectRecovery(f.request).phase, candidate: fixed, published, mergeCommit: merged,
      integrated: head, inputs: f.frozen, finishReference: 'finish', evidence: observation.sha256,
      checkpoint: finishCheckpoint.sha256, remote: finishRemote.sha256,
      spend: recoveryBoundary('recovery', input).spend, ...overrides });
    f.request.previous = recoveryBoundary('record-recovery', { ...input, event, observation, finishCheckpoint, finishRemote }).head;
  };
  return { input, integrate, merged, unrelated, changed, changedSource };
}

async function candidateHandover(f, head, gateReference) {
  const { workerRequest } = await import('./delivery-runtime-fixtures.mjs');
  const verifier = path.resolve('skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs');
  const { createAttempt, publishResult } = await import('../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs');
  const sha256 = bytes => hashRecovery('sha256').update(bytes).digest('hex');
  const attempt = 'review-c1';
  const directory = path.join(f.root, attempt);
  const { approval, grant } = f.decisionInput('result', head);
  const request = workerRequest({ workspace: f.repo, plan: f.plan, planDigest: f.planDigest,
    evaluated: { context: { inputs: f.frozen } }, request: { approval, grant } }, head, gateReference, attempt, directory);
  Object.assign(request.identity, { change, implementerSession: 'writer' });
  request.outcome = 'Review the initial implementation';
  request.scope = ['source.mjs'];
  const runtime = { adapter: 'synthetic', client: 'synthetic', version: '1', session: 'independent',
    provider: 'synthetic', model: 'fixture', configurationSource: 'test', configurationScope: attempt, readOnly: true };
  const expected = await createAttempt({ directory, request, excludedRoots: [f.repo] });
  const verifierSha256 = sha256(readFileSync(verifier));
  const completion = { kind: "exit", code: 0, signal: null };
  const report = Buffer.from("Verdict: No findings\n");
  const lifecycle = Buffer.from(JSON.stringify({ schemaVersion: 1, attempt, session: runtime.session,
    event: "terminal", status: "completed", completion }) + "\n");
  const files = { "report.md": report, "native.txt": report, "lifecycle.jsonl": lifecycle };
  const descriptor = (name) => ({ path: path.join(directory, name), sha256: sha256(files[name]), bytes: files[name].length });
  const result = { schemaVersion: 1, identity: request.identity, requestSha256: expected.requestSha256, runtime, status: "completed",
    verdict: "no_findings", nativeVerdict: "Verdict: No findings", findings: [], coverageLimitations: [], report: descriptor("report.md"),
    reportKind: "native", evidence: [descriptor("native.txt"), descriptor("lifecycle.jsonl")], outputs: {}, completion, nativeReport: descriptor("native.txt") };
  await publishResult({ expected, runtime, result, files });
  return { kind: "portable-role", verifier, verifierSha256, expected, runtime };
}

test('post-advance C1 passes exact review, result, finish, integration and archive custody', async t => {
  const { recoveryBoundary } = await import('../skills/software-development/openspec-delivery/scripts/recovery-custody.mjs');
  const f = await postAdvanceDelivery(t);
  const head = f.save('implementation');
  f.advance('review', head, initialWriters);
  const scope = { change, phase: 'execution', target: head };
  assert.throws(() => f.reviewRecovery(f.request, { ...scope, target: f.plan }, {}, f.frozen), /target/);
  assert.ok(f.reviewRecovery(f.request, scope, {}, f.frozen).assessmentCharges);
  const { evidence } = await f.complete(false, head);
  const handover = await candidateHandover(f, head, evidence.gateRun.wrapperSha256);
  const result = await f.command('result', { head, handover, attempt: { id: 'review-c1' },
    gateRun: f.pin('gates', evidence.gateRun) });
  assert.equal(result.action, 'accept-result', JSON.stringify(result));
  assert.equal(f.advance('finish', head).usage.corrections, 0);
  const { input, integrate, merged } = simulatedMerge(f, head, recoveryBoundary);
  integrate(merged);
  assert.equal(f.inspect().integration.candidate, head);
  assert.equal(recoveryBoundary('archive-change', input), undefined);
  const { archiveChange } = await import('../skills/software-development/openspec-delivery/scripts/records-maintenance.mjs');
  const { createRepresentation } = await import('../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs');
  await simulateArchive(input, archiveChange, createRepresentation);
});

async function simulateArchive(input, archiveChange, createRepresentation) {
  const archived = 'openspec/changes/archive/2027-01-01-' + change;
  const result = await archiveChange(input, async ({ cwd, argv, revision }) => {
    if (argv[1] === 'context') return { exitStatus: 0, stdout: createRepresentation({
      original: Buffer.from(JSON.stringify({ root: { path: cwd, source: 'nearest', role: 'openspec_root' } })),
      provenance: { source: 'stdout', command: argv, environmentScope: 'local', exitStatus: 0, observedAt: new Date().toISOString(),
        revision, scope: 'archive', pagination: 'complete', readbackType: 'lossless-representation' },
      labels: { representation: 'lossless-representation', completeness: 'complete', confidentiality: 'restricted' } }) };
    if (argv[1] === 'archive') {
      mkdirSync(path.dirname(path.join(cwd, archived)), { recursive: true });
      renameSync(path.join(cwd, 'openspec/changes', change), path.join(cwd, archived));
    }
    return { exitStatus: 0 };
  });
  assert.equal(result.archive, archived);
  return archived;
}

test('post-advance deferred closure excludes every initial writer', async t => {
  const f = await postAdvance(t);
  f.advance('review', f.save('C1'), initialWriters);
  const phase = 'review';
  f.commit(f.decision('assess', 'check', { phase, route: { ...f.route, session: 'assessor' } }));
  const { assessment } = f.commit({ kind: 'settle', reservation: 'check', previous: f.request.previous,
    assessment: { ...f.assessment, evidence: f.digest('fresh') }, verified: true, actual: f.request.held.projection });
  f.commit(f.decision('disposition', 'defer', { ...f.disposition().grant, phase, assessment }));
  const { candidate, sources } = f.correct('resolve');
  const close = fields => f.commit({ kind: 'close', previous: f.request.previous, id: 'F4', verified: true, independent: true,
    candidate, inputs: f.frozen, session: 'closer', gate: 'version parity', gateEvidence: sources[0].gateEvidence,
    proof: { selected: 'receipt-only', candidate, receipt: f.digest('clean'), complete: true, verdict: 'Verdict: No findings' },
    ...fields });
  assert.throws(() => close({ session: 'fresh' }), /independent/);
  for (const family of ['', null]) {
    assert.throws(() => close({ family, session: 'fresh' }), /independent/);
  }
  for (const { family, session } of initialWriters.implementers) {
    assert.throws(() => close({ family: 'independent', session }), /independent/);
    assert.throws(() => close({ family }), /independent/);
  }
  assert.equal(close({ family: 'independent' }).obligations.length, 0);
});

import { hash, jsonBytes } from '../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs';

const digest = value => hash(jsonBytes(value));
function fourth() {
  let record = start();
  let before;
  for (let cycle = 0; cycle <= 3; cycle++) {
    const current = { ...inputs, 'openspec/config.yaml': String(cycle).repeat(64) };
    const correction = before && { verified: true, reference: 'validation', beforeInputs: before,
      amendedInputs: current, strictExitCode: 0, metadataExitCode: 0 };
    const p = convergencePacket({ record, inputs: current, packetHashes, authorSession: 'author',
      reviewerSession: 'old-' + cycle, correction });
    const check = cycle === 3 ? { id: 'F', status: 'resolved', disposition: 'applied', evidence: 'fixed',
      reReviewReference: 'receipt-old-3' } : { id: 'F', status: 'persistent' };
    const review = receipt(p, cycle ? { ledgerChecks: [check] } : { verdict: 'Verdict: Findings', findings: [finding('F')] });
    record = accept(record, p, review, current).record;
    before = current;
  }
  const modes = Object.fromEntries(Object.keys(inputs).map(key => [key, '100644']));
  const decision = { schemaVersion: 1, reference: 'operator-4', change, parent: 'a'.repeat(40), target: 'b'.repeat(40),
    predecessorSha256: digest(record), beforeSha256: digest({ inputs: before, modes }),
    successorSha256: digest({ inputs, modes }), expiresAt: '2035-01-01T00:00:00.000Z' };
  const { expiresAt, ...terms } = decision;
  const amendment = { ...terms, decisionSha256: digest(decision) };
  const admission = { decision, beforeModes: modes, modes, at: '2026-01-01T00:00:00.000Z',
    reservation: { change, predecessorSha256: digest(record), decisionSha256: digest(decision),
      state: 'reserved', session: 'fourth', failures: 0 }, status: 'active' };
  return { record, inputs, packetHashes, authorSession: 'author', reviewerSession: 'fourth', admission,
    correction: { verified: true, reference: 'strict', strictExitCode: 0, metadataExitCode: 0,
      beforeInputs: before, amendedInputs: inputs, amendment } };
}

test('authorized fourth correction preserves the exhausted record and charges once', () => {
  const request = fourth();
  const p = convergencePacket(request);
  const proof = { ...request, packet: p, review: receipt(p), currentInputs: inputs,
    currentPacketHashes: packetHashes, recordIntegrityVerified: true };
  const out = acceptConvergenceReview(proof);
  assert.equal(out.record.cumulativeCycles, 4);
  assert.equal(out.record.budget, 3);
  assert.deepEqual(out.record.entries.slice(0, -1), request.record.entries);
  assert.deepEqual(out.record.ledger, request.record.ledger);
  assert.deepEqual(acceptConvergenceReview(proof), out);
});

function charge(request, overrides = {}) {
  const packet = convergencePacket(request);
  return acceptConvergenceReview({ ...request, packet, review: receipt(packet, overrides),
    currentInputs: request.inputs, currentPacketHashes: packetHashes, recordIntegrityVerified: true });
}

test('fourth correction checks the full history, live reservation and closed decision', () => {
  for (const mutate of [
    q => delete q.admission,
    q => delete q.correction.amendment,
    q => q.correction.amendment.extra = true,
    q => q.correction.amendment.parent = 'A'.repeat(40),
    q => q.correction.amendment.target = '0'.repeat(64),
    q => q.correction.amendment.change = 'other-change',
    q => q.correction.amendment.reference = 'copied',
    q => q.correction.amendment.decisionSha256 = 'a'.repeat(64),
    q => q.record.entries.splice(1, 1),
    q => q.record.entries[0].receipt.findings[0].impact = 'changed',
    q => q.record.ledger[0].dispositions.pop(),
    q => q.record.charter.tasks.push('1.2'),
    q => q.record.binding.model = 'other',
    q => q.record.budget = 4,
    q => q.record.budget = 2,
    q => q.record.cumulativeCycles = 2,
    q => q.admission.decision.reference = 'forged',
    q => q.admission.status = 'revoked',
    q => q.admission.at = q.admission.decision.expiresAt,
    q => q.admission.reservation.state = 'consumed',
    q => q.admission.reservation.state = 'uncertain',
    q => q.admission.reservation.session = 'another',
    q => q.admission.reservation.failures = 2,
    q => q.admission.beforeModes['openspec/config.yaml'] = '100755',
    q => q.admission.modes['openspec/config.yaml'] = '100755',
    q => q.inputs['openspec/config.yaml'] = 'e'.repeat(64),
    q => q.correction.metadataExitCode = 1,
    q => q.correction.strictExitCode = 1,
  ]) {
    const request = structuredClone(fourth());
    mutate(request);
    assert.throws(() => convergencePacket(request), String(mutate));
  }
});

test('first gap or blocker consumes once and only the gap permits an unchanged packet repair', () => {
  const request = fourth();
  const gap = { coverageLimitations: [{ class: 'packet-gap', detail: 'evidence' }] };
  for (const outcome of [gap, { verdict: 'Verdict: Findings', findings: [finding('new')] }, {}]) {
    const first = charge(request, outcome);
    assert.equal(first.action, 'recorded');
    assert.equal(first.record.cumulativeCycles, 4);
    assert.deepEqual(charge(request, outcome), first);
    const repair = { ...request, record: first.record, correction: undefined, reviewerSession: 'repair',
      admission: { ...request.admission, first: request.admission,
        reservation: { ...request.admission.reservation, state: 'repair', session: 'repair',
          firstStatusSha256: digest(first.reference), chargedSha256: digest(first.record) } } };
    assert.throws(() => charge({ ...repair, inputs: { ...inputs, 'openspec/config.yaml': 'f'.repeat(64) } }));
    assert.throws(() => charge({ ...request, record: first.record }));
    if (outcome !== gap) {
      assert.throws(() => charge(repair));
      continue;
    }
    assert.equal(first.historicalAction, 'repair-packet');
    const fixed = charge(repair);
    assert.equal(fixed.record.cumulativeCycles, 4);
    assert.equal(fixed.historicalAction, 'freeze-ready');
    const stopped = charge(repair, gap);
    assert.equal(stopped.historicalAction, 'blocked');
    assert.equal(stopped.record.cumulativeCycles, 4);
    assert.throws(() => charge({ ...repair, record: stopped.record, reviewerSession: 'again' }));
  }
});

test('definite failure retains exclusive successor, prior cost and one separately approved retry', async () => {
  const { convergenceDecision } = await import('../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs');
  const amendmentRequest = fourth();
  const { record, admission } = amendmentRequest;
  const priorAttempt = { verified: true, reference: 'attempt', binding, inputs };
  const retry = { record, amendmentRequest, priorAttempt, currentInputs: inputs, launchFailures: 1,
    authority: { reference: 'grant', write: true, validate: true, review: true },
    preflight: true, repeated: false, contradictory: false, drift: false, validation: 'pass' };
  const decide = overrides => convergenceDecision({ ...retry, ...overrides }).action;
  assert.equal(decide(), 'stop');
  Object.assign(admission.reservation, { failures: 1, retryAuthorized: true, priorOutput: 'attempt',
    priorStatusSha256: digest(priorAttempt) });
  const retained = structuredClone(retry);
  assert.equal(decide(), 'retry-launch');
  assert.deepEqual(retry, retained);
  for (const override of [{ priorAttempt: null }, { launchFailures: 0 }, { launchFailures: 2 },
    { priorAttempt: { ...priorAttempt, binding: { ...binding, model: 'new' } } },
    { amendmentRequest: undefined }, { currentInputs: { ...inputs, 'openspec/config.yaml': 'b'.repeat(64) } }]) {
    assert.equal(decide(override), 'stop');
  }
  admission.reservation.state = 'uncertain';
  assert.equal(decide(), 'stop');
  assert.equal(record.cumulativeCycles, 3);
});
