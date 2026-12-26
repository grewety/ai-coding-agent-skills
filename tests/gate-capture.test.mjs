import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { captureGateBundle, verifyCheckboxInheritance } from '../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs';
import { captureCommand, captureGates, evidenceCommand } from '../skills/software-development/openspec-delivery/scripts/evidence-cli.mjs';
import { deliveryCommand } from '../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs';
import { finishReadiness } from '../skills/software-development/openspec-delivery/scripts/finish-readiness.mjs';
import { verifyCapture, verifyGateBundle, verifyGateRun, verifyRepresentation } from '../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs';
import { policyContext } from '../skills/software-development/openspec-delivery/scripts/change-guard.mjs';
import { makePrivateTempDir } from './helpers/private-temp.mjs';

function fixture(t, { privateRoot = false } = {}) {
  const root = privateRoot ? makePrivateTempDir('gates-test-', t) :
    mkdtempSync(path.join(realpathSync(os.tmpdir()), 'gates-test-'));
  if (!privateRoot) t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const previousPath = process.env.PATH;
  process.env.PATH = `${path.dirname(process.execPath)}${path.delimiter}${previousPath}`;
  t.after(() => { process.env.PATH = previousPath; });
  const repo = path.join(root, 'repo'); mkdirSync(repo);
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const write = (name, value) => { const file = path.join(repo, name); mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, value); };
  const commit = message => { git('add', '-A'); git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', message); return git('rev-parse', 'HEAD'); };
  git('init', '-q', '-b', 'main');
  configureFixtureGit(repo);
  write('AGENTS.md', '<!-- openspec-low-touch: {} -->\n');
  write('openspec/config.yaml', 'schema: spec-driven\n');
  const base = commit('base'); git('switch', '-q', '-c', 'change/sample');
  const dir = 'openspec/changes/sample';
  write(`${dir}/.openspec.yaml`, 'schema: spec-driven\n');
  write(`${dir}/proposal.md`, '# Proposal\n');
  write(`${dir}/tasks.md`, '# Tasks\n\n- [ ] 1.1 Result\n');
  write(`${dir}/specs/result/spec.md`, '## ADDED Requirements\n\n### Requirement: Result\nThe result SHALL pass.\n\n#### Scenario: Pass\n- **WHEN** read\n- **THEN** passes\n');
  const plan = commit('plan');
  write('openspec/specs/result/spec.md', '---\nmetadata_version: 1\nartifact: spec\ncapability: result\n---\n# Result\n\n## Requirements\n\n### Requirement: Result\nThe result SHALL pass.\n\n#### Scenario: Pass\n- **WHEN** read\n- **THEN** passes\n');
  const parent = commit('result');
  return { root, repo, dir, write, git, commit, base, plan, parent };
}
const spec = (code, timeoutMs = 5000) => ({ argv: ['node', '-e', code], timeoutMs });
const read = file => JSON.parse(readFileSync(file, 'utf8'));

test('parallel isolated capture binds the exact revision and retains failures', async t => {
  const f = fixture(t);
  const previous = process.env.TEST_GATE_BARRIER_ROOT;
  process.env.TEST_GATE_BARRIER_ROOT = f.root;
  t.after(() => { if (previous === undefined) delete process.env.TEST_GATE_BARRIER_ROOT; else process.env.TEST_GATE_BARRIER_ROOT = previous; });
  const ready = ['first', 'second'].map(name => `require('node:path').join(process.env.TEST_GATE_BARRIER_ROOT, ${JSON.stringify(name)})`);
  const gates = ready.map((file, index) => spec(`
    const fs = require('node:fs');
    fs.writeFileSync(${file}, 'ready');
    const wait = setInterval(() => {
      if (fs.existsSync(${ready[1 - index]})) clearInterval(wait);
    }, 10);
  `));
  const output = path.join(f.root, 'parallel.json');
  const result = await deliveryCommand('gate-capture', { repo: f.repo, head: f.parent, gates, output });
  const bundle = read(output);
  assert.equal(result.ok, true, JSON.stringify(bundle.results.map(({ error, record }) => ({ error, interruption: record?.interruption })))); assert.equal(result.execution, 'parallel');
  assert.notEqual(bundle.results[0].checkout, bundle.results[1].checkout);
  assert.equal(verifyGateBundle(bundle, { head: f.parent, gates }).passed, true);
  assert.equal((await evidenceCommand("verify", { file: output, sha256: result.fileSha256, expected: { head: f.parent, gates } })).ok, true);
  assert.throws(() => verifyGateBundle(bundle, { head: f.plan, gates }), /identity/);
  const failGates = [spec('process.exit(4)'), spec("console.log('still ran')")];
  const failed = await captureGateBundle({ repo: f.repo, head: f.parent, gates: failGates, output: path.join(f.root, 'fail.json') });
  assert.equal(failed.ok, false);
  assert.equal(read(failed.output).results.length, 2);
  assert.equal(verifyGateBundle(read(failed.output), { head: f.parent, gates: failGates }).passed, false);
});

test('gate capture rejects private absolute paths before creating evidence', async t => {
  const f = fixture(t);
  for (const arg of ['/home/alice/private/rules', '--config=C:\\Users\\Alice\\rules', '/tmp/private-rules', '/srv/private/rules', '--config=/opt/private/rules', '--config:/srv/rules', '-I/srv/rules', '../outside/rules', 'D:\\private\\rules',
    '--config=C:private/rules', '--config=//server/share/rules', 'tests/../../rules',
    '--registry=file:///private/rules', '--registry=file:///C:/private/rules',
    '--registry=git+file:///private/rules', '-Ifile:///srv/rules',
    '--registry=https://registry.example /private/rules', '--registry=https://registry.example?path=/private/rules']) {
    const output = path.join(f.root, `rejected-${Buffer.from(arg).toString('hex')}.json`);
    await assert.rejects(captureGateBundle({ repo: f.repo, head: f.parent,
      gates: [{ argv: ['scanner', arg], timeoutMs: 5000 }], output }), /private absolute host path/);
    assert.throws(() => readFileSync(output), { code: 'ENOENT' });
  }
  await assert.rejects(captureGateBundle({ repo: f.repo, head: f.parent,
    gates: [{ argv: ['node', '-e', "import('file:///private/x')"], timeoutMs: 5000 }],
    output: path.join(f.root, 'rejected-inline-file-url.json') }), /private absolute host path/);
  for (const selector of ['C:outside', '//server/share', 'tests/../../outside']) {
    const output = path.join(f.root, 'invalid-generated.json');
    await assert.rejects(captureGateBundle({ repo: f.repo, head: f.parent, gates: [spec('process.exit(0)')],
      generated: [selector], output }), /repository-relative/);
    assert.throws(() => readFileSync(output), { code: 'ENOENT' });
  }
  const outside = path.join(f.root, 'outside'); mkdirSync(outside);
  const checkout = path.join(f.root, 'checkout'); mkdirSync(checkout);
  const type = process.platform === 'win32' ? 'junction' : 'dir';
  symlinkSync(outside, path.join(checkout, 'generated'), type);
  const output = path.join(f.root, 'linked-generated.json');
  await assert.rejects(captureGates({ implementation: f.repo, checkout, generated: ['generated/report.json'], output }),
    /unsafe link/);
  assert.throws(() => readFileSync(output), { code: 'ENOENT' });
  f.write('.gitignore', 'generated/\n');
  const head = f.commit('ignore developer output');
  symlinkSync(outside, path.join(f.repo, 'generated'), type);
  const gate = { argv: ['node', '-e', "const value = '\\n'; // inline comment\nprocess.stdout.write(value);",
    '--', '--registry=https://registry.example'], timeoutMs: 5000 };
  const captured = await captureGateBundle({ repo: f.repo, head, gates: [gate], generated: ['generated/report.json'],
    output: path.join(f.root, 'isolated-generated.json') });
  assert.equal(captured.ok, true);
});

test('sequential fallback runs the complete inventory in fresh snapshots', async t => {
  const f = fixture(t);
  const gates = [spec("console.log('one')"), spec("console.log('two')")];
  const result = await captureGateBundle({ repo: f.repo, head: f.parent, gates, output: path.join(f.root, 'seq.json') }, { prepareSnapshot: () => { throw new Error('isolation unavailable'); } });
  assert.equal(result.ok, true); assert.equal(result.execution, 'sequential');
  const bundle = read(result.output);
  assert.equal(bundle.results.length, 2);
  assert.notEqual(bundle.results[0].checkout, bundle.results[1].checkout);
  assert.equal(verifyGateBundle(bundle, { head: f.parent, gates }).passed, true);
});

test('Windows gate capture resolves Git Bash environment names and seals the original command', { skip: process.platform !== 'win32' }, async t => {
  const f = fixture(t);
  writeFileSync(path.join(f.root, 'npm.cmd'), '@echo captured\r\n');
  const command = { argv: ['npm', 'run', 'fixture'], cwd: f.repo, revision: f.parent,
    scope: 'gate', environmentScope: 'isolated-snapshot', timeoutMs: 5000 };
  const env = { pAtH: f.root, SYSTEMROOT: process.env.SystemRoot };
  const record = await captureCommand({ ...command, env });
  assert.equal(record.complete, true);
  assert.equal(record.exitStatus, 0);
  assert.equal(record.cwd, f.repo);
  assert.deepEqual(record.argv, command.argv);
  assert.equal(verifyCapture(record), true);
  assert.match(verifyRepresentation(record.stdout).toString(), /^captured\r?\n$/);
  await assert.rejects(captureCommand({ ...command, env: { ...env, SystemRoot: env.SYSTEMROOT } }),
    /Ambiguous Windows gate environment variable: SYSTEMROOT/);
});

test('security baseline disposition verifies captured reports and controls', async t => {
  const f = fixture(t);
  const bin = path.join(f.root, 'bin'); mkdirSync(bin);
  const windows = process.platform === 'win32';
  const npm = path.join(bin, windows ? 'npm.cmd' : 'npm');
  const script = path.join(bin, 'npm-fixture.cjs');
  const previous = process.env.PATH; process.env.PATH = `${bin}${path.delimiter}${previous}`;
  t.after(() => { process.env.PATH = previous; });
  const gates = [{ argv: ['npm', 'run', 'test:security'], timeoutMs: 5000 }];
  const hash = bytes => createHash('sha256').update(bytes).digest('hex');
  const scanner = 'b'.repeat(64);
  const finding = { pattern_id: 'p', severity: 'medium', category: 'test', file: 'x', match: 'm' };
  const report = findings => JSON.stringify({ scanner_version: 'skills-guard-v16', scanner_sha256: scanner,
    packages: [{ name: 'sample', findings }], ok: false }, null, 2) + '\n';
  const install = (output, count = 5, result = 'OK', exitCode = 1) => {
    const stderr = `Ran ${count} tests in 0.1s\n\n${result}\n`;
    if (windows) {
      writeFileSync(npm, `@"${process.execPath}" "%~dp0npm-fixture.cjs"\r\n`);
      writeFileSync(script, `process.stdout.write(${JSON.stringify('build\n' + output)}); process.stderr.write(${JSON.stringify(stderr)}); process.exitCode = ${exitCode};\n`);
    } else {
      writeFileSync(npm, `#!/bin/sh\nprintf 'build\n'\nprintf '%s' '${output}'\nprintf '%s' '${stderr}' >&2\nexit ${exitCode}\n`);
      chmodSync(npm, 0o755);
    }
  };
  const capture = async (name, disposition) => captureGateBundle({ repo: f.repo, head: f.parent, gates,
    output: path.join(f.root, name), ...(disposition ? { securityBaselineDisposition: disposition } : {}) });
  install(JSON.stringify({ mode: "strict", ok: true, packages: [] }), 5, 'OK', 0);
  const strictOk = await capture('strict-ok.json');
  assert.equal(strictOk.ok, true);
  assert.equal(verifyGateBundle(read(strictOk.output), { head: f.parent, gates }).passed, true);
  install('not-a-json-report', 5, 'OK', 0);
  const noReport = await capture('no-report.json');
  assert.equal(noReport.ok, false);
  assert.throws(() => verifyGateBundle(read(noReport.output), { head: f.parent, gates }), /Strict security gate returned no parseable report/);
  install('{invalid json}', 5, 'OK', 0);
  const badJson = await capture('bad-json.json');
  assert.equal(badJson.ok, false);
  assert.throws(() => verifyGateBundle(read(badJson.output), { head: f.parent, gates }), /Strict security gate returned unparseable report/);
  install(JSON.stringify({ ok: true, packages: [] }), 5, 'OK', 0);
  const missingMode = await capture('missing-mode.json');
  assert.equal(missingMode.ok, false);
  assert.throws(() => verifyGateBundle(read(missingMode.output), { head: f.parent, gates }), /Strict security gate must report strict mode/);
  install(JSON.stringify({ mode: "parity", ok: true, addedFindings: 0 }), 5, 'OK', 0);
  const parity = await capture('parity-as-strict.json');
  assert.equal(parity.ok, false);
  assert.throws(() => verifyGateBundle(read(parity.output), { head: f.parent, gates }), /Strict security gate returned a parity report/);
  install(report([finding]), 3);
  const baseline = await capture('baseline.json');
  const baselineRecord = read(baseline.output).results[0].record;
  const disposition = { verified: true, authorityReference: 'operator-decision/test', baselineSha: f.parent,
    scannerSha256: scanner, baselineReportSha256: hash(report([finding])), candidateReportSha256: hash(report([finding])),
    negativeControlsPassed: 5, addedFindings: 0, baselineRecord };
  const minimum = await capture('minimum-controls.json', { ...disposition, negativeControlsPassed: 3 });
  assert.equal(minimum.ok, true);
  assert.equal(verifyGateBundle(read(minimum.output), { head: f.parent, gates }).passed, true);
  install(report([finding]));
  const valid = await capture('valid.json', disposition);
  assert.equal(valid.ok, true);
  assert.equal(verifyGateBundle(read(valid.output), { head: f.parent, gates }).passed, true);
  const misstated = await capture('misstated-controls.json', { ...disposition, negativeControlsPassed: 6 });
  assert.equal(misstated.ok, false);
  assert.throws(() => verifyGateBundle(read(misstated.output), { head: f.parent, gates }), /mismatched security negative controls/);
  install(report([finding, finding]));
  const added = await capture('added.json', { ...disposition, candidateReportSha256: hash(report([finding, finding])) });
  assert.equal(added.ok, false);
  assert.throws(() => verifyGateBundle(read(added.output), { head: f.parent, gates }), /added findings/);
  install(report([finding]), 2);
  const fake = await capture('fake.json', disposition);
  assert.equal(fake.ok, false);
  assert.throws(() => verifyGateBundle(read(fake.output), { head: f.parent, gates }), /negative controls/);
  install(report([finding]), 5, 'FAILED (failures=1)');
  const failingControls = await capture('failed-controls.json', disposition);
  assert.equal(failingControls.ok, false);
  assert.throws(() => verifyGateBundle(read(failingControls.output), { head: f.parent, gates }), /negative controls/);
});

test('checkbox inheritance requires a direct eligible child and matching passing parent', async t => {
  const f = fixture(t);
  const bin = path.join(f.root, 'bin'); mkdirSync(bin);
  for (const name of ['openspec', 'npm']) {
    const windows = process.platform === 'win32';
    const file = path.join(bin, windows ? name + '.cmd' : name);
    writeFileSync(file, windows ? '@exit /b 0\r\n' : '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  }
  const previous = process.env.PATH; process.env.PATH = `${bin}${path.delimiter}${previous}`; t.after(() => { process.env.PATH = previous; });
  const parentGates = [spec('process.exit(0)')];
  const childGates = [{ argv: ['openspec', 'validate', '--all', '--strict'], timeoutMs: 5000 },
    { argv: ['npm', 'run', 'validate:openspec', '--', '--require-issue'], timeoutMs: 5000 }];
  const parent = await captureGateBundle({ repo: f.repo, head: f.parent, gates: parentGates, output: path.join(f.root, 'parent.json') });
  f.write(`${f.dir}/tasks.md`, '# Tasks\n\n- [x] 1.1 Result\n');
  const child = f.commit('checkbox');
  const childCapture = await captureGateBundle({ repo: f.repo, head: child, gates: childGates, output: path.join(f.root, 'child.json') });
  const planDigest = policyContext({ repo: f.repo, change: 'sample', plan: f.plan, target: f.base }).planDigest;
  const candidate = { repo: f.repo, change: 'sample', base: f.base, target: f.base, plan: f.plan, head: child, 'expect-plan': planDigest };
  const input = { parentBundle: read(parent.output), expectedParent: f.parent, parentGates, childBundle: read(childCapture.output), childGates, candidate, acceptedTaskIds: ['1.1'] };
  assert.equal(verifyCheckboxInheritance(input).ok, true);
  assert.throws(() => verifyCheckboxInheritance({ ...input, expectedParent: f.plan }), /identity/);
  f.git('reset', '--hard', f.parent);
  f.write(`${f.dir}/tasks.md`, '# Tasks\n\n- [x] 1.1 Result\n');
  f.write('extra.txt', 'extra'); const bad = f.commit('other change');
  const badCapture = await captureGateBundle({ repo: f.repo, head: bad, gates: childGates, output: path.join(f.root, 'bad.json') });
  assert.throws(() => verifyCheckboxInheritance({ ...input, candidate: { ...candidate, head: bad }, childBundle: read(badCapture.output) }), /direct parent|only the native/);
});

test('bound bundles pass candidate admission and checkbox-child finish proof', async t => {
  const f = fixture(t, { privateRoot: true });
  const gates = [spec('process.exit(0)')];
  const planDigest = policyContext({ repo: f.repo, change: 'sample', plan: f.plan, target: f.base }).planDigest;
  const identity = { repo: f.repo, change: 'sample', base: f.base, target: f.base, plan: f.plan, planDigest,
    mode: 'task-guided', cacheRoot: path.join(f.root, 'cache') };
  const parent = await captureGateBundle({ ...identity, head: f.parent, gates, output: path.join(f.root, 'bound-parent.json') });
  const parentBundle = read(parent.output);
  assert.equal(verifyGateRun(parentBundle, { implementation: f.repo, change: 'sample', plan: f.plan, planDigest, mode: 'task-guided', head: f.parent, tree: parentBundle.tree, gates: gates.map(g => g.argv) }).passed, true);
  assert.throws(() => verifyGateRun(parentBundle, { implementation: f.repo, change: 'wrong', head: f.parent }), /identity/);
  f.write(`${f.dir}/tasks.md`, '# Tasks\n\n- [x] 1.1 Result\n');
  const head = f.commit('accepted task');
  const child = await captureGateBundle({ ...identity, head, gates, output: path.join(f.root, 'bound-child.json') });
  const input = { ...identity, head, 'expect-plan': planDigest, 'gate-run': child.output, 'gate-run-sha256': child.fileSha256 };
  const decision = { action: 'accept-result', head: f.parent, acceptedTaskIds: ['1.1'], independentZeroWaiver: true };
  const result = finishReadiness(input, decision, { reviewedParent: f.parent });
  assert.notEqual(result.predicate, 'CANDIDATE_UNVERIFIED', JSON.stringify(result));
  assert.deepEqual(result.taskCompletion, { reviewedParent: f.parent, acceptanceChild: head, taskIds: ['1.1'] });
  assert.equal(finishReadiness({ ...input, 'gate-run': parent.output, 'gate-run-sha256': parent.fileSha256 }, decision, { reviewedParent: f.parent }).predicate, 'CANDIDATE_UNVERIFIED');
});
