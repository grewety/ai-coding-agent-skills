import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, realpathSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { deliveryFeasibility, pythonProbe, runPrePrHook } from '../skills/software-development/openspec-delivery/scripts/delivery-preflight.mjs';

test('local feasibility measures package and script bounds and refuses bad evidence', (t) => {
  const root = mkdtempSync(path.join(realpathSync(tmpdir()), 'feasibility-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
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
    ['bad-proof', 'grok', 'invalid', { mode: 'native-home', home: '/tmp/grok-home' }, false],
    ['bad-auth', 'claude', 'receipt-only', { mode: 'xai-api-key' }, false],
  ]) {
    input.feasibility.host = ref(`${name}.json`, { schemaVersion: 3, reviewer: { client, model: 'test' }, maxBudgetUsd: 2.5,
      ...(proofLevel === undefined ? {} : { proofLevel }), authentication });
    assert.equal(run().checks.find((v) => v.id === 'reviewEstimate').ok, expected, name);
    if (name === 'grok') assert.equal(run().checks.find((v) => v.id === 'reviewEstimate').costSettlement, 'retained-upper-bound');
  }
  input.feasibility.host = host;
  const script = path.join(root, 'skills/software-development/openspec-delivery/scripts/x.mjs');
  writeFileSync(script, Buffer.alloc(65536));
  assert.equal(run().checks.find((v) => v.id === 'scripts').ok, true);
  writeFileSync(script, Buffer.alloc(65537));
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
  t.after(() => rmSync(root, { recursive: true, force: true }));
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
