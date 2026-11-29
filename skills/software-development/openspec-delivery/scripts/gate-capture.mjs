import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { captureCommand } from './evidence-cli.mjs';
import { candidate, checkoutObservation, proveTaskCompletion } from './change-guard.mjs';
import { gitEnvironment } from './git-environment.mjs';
import { maxCommands, scopedPath, separate, sha256, stableJson, verifyGateBundle } from './evidence-retention.mjs';
export { verifyGateBundle } from './evidence-retention.mjs';

const need = (condition, message) => { if (!condition) throw new Error(message); };
const sha = value => typeof value === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value);
const hash = value => sha256(stableJson(value));
const git = (cwd, ...args) => execFileSync('git', args, { cwd, env: gitEnvironment(process.env), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const seal = payload => ({ ...payload, wrapperSha256: hash(payload) });

// Every command gets its own clone and scratch home. This isolates filesystem
// output; it is not an OS sandbox or evidence of network/process containment.
function snapshot(repo, head, root, index) {
  const dir = path.join(root, `gate-${index}`);
  const home = path.join(root, `home-${index}`);
  mkdirSync(home, { mode: 0o700 });
  git(root, 'clone', '--quiet', '--no-hardlinks', '--no-local', '--', repo, dir);
  git(dir, 'checkout', '--quiet', '--detach', head);
  const initial = checkoutObservation(dir, head, { detached: true });
  return { dir, home, initial };
}

export async function captureGateBundle(request, { prepareSnapshot = snapshot } = {}) {
  const { repo, head, gates, output, generated = [], execution = 'parallel' } = request;
  scopedPath(repo); scopedPath(output, true);
  need(separate(repo, output) && sha(head) && ['parallel', 'sequential'].includes(execution) &&
    Array.isArray(gates) && gates.length > 0 && gates.length <= maxCommands &&
    gates.every(g => Array.isArray(g.argv) && g.argv.length && g.argv.every(a => typeof a === 'string' && !a.includes('\0')) &&
      Number.isSafeInteger(g.timeoutMs) && g.timeoutMs > 0 && g.timeoutMs <= 3600000), 'Invalid gate capture request');
  const tree = git(repo, 'rev-parse', `${head}^{tree}`);
  let identity = null;
  if (request.plan !== undefined) {
    const checked = candidate({ ...request, 'expect-plan': request.planDigest }, false);
    need(checked.tree === tree, 'Candidate tree mismatch');
    identity = { implementation: repo, change: request.change, plan: request.plan, planDigest: checked.planDigest, mode: request.mode ?? 'task-guided' };
  }
  need(git(repo, 'rev-parse', `${head}^{commit}`) === head, 'Revision must be an exact commit SHA');
  const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'delivery-gates-')));
  let mode = execution;
  let snapshots = [];
  try {
    if (mode === 'parallel') {
      try { snapshots = gates.map((_, i) => prepareSnapshot(repo, head, root, i)); }
      catch {
        // Discard every prepared tree before attempting the complete sequential route.
        rmSync(root, { recursive: true, force: true });
        mkdirSync(root, { mode: 0o700 });
        mode = 'sequential'; snapshots = [];
      }
    }
    const run = async (spec, i) => {
      let snap;
      try {
        snap = snapshots[i] ?? snapshot(repo, head, root, i);
        need(snap.initial.tree === tree, 'Snapshot tree mismatch');
        const env = { ...process.env, HOME: snap.home, TMPDIR: snap.home, TMP: snap.home, TEMP: snap.home,
          XDG_CACHE_HOME: path.join(snap.home, 'cache'), XDG_CONFIG_HOME: path.join(snap.home, 'config') };
        const record = await captureCommand({ ...spec, cwd: snap.dir, revision: head, scope: 'gate', environmentScope: 'isolated-snapshot', env });
        const final = checkoutObservation(snap.dir, head, { detached: true, generated });
        return { checkout: snap.dir, initial: snap.initial, final, record };
      } catch (error) { return { checkout: snap?.dir ?? null, initial: snap?.initial ?? null, final: null, record: null, error: error.message }; }
    };
    const results = mode === 'parallel' ? await Promise.all(gates.map(run)) : [];
    if (mode === 'sequential') for (let i = 0; i < gates.length; i++) results.push(await run(gates[i], i));
    // Recheck every tree after all parallel commands settle, not only on each exit.
    if (mode === 'parallel') for (let i = 0; i < results.length; i++) {
      try { results[i].final = checkoutObservation(snapshots[i].dir, head, { detached: true, generated }); }
      catch (error) { results[i].final = null; results[i].error = error.message; }
    }
    const bundle = seal({ schemaVersion: 1, kind: 'exact-gate-bundle', head, tree, identity, generated, execution: mode, gates, results });
    let passed = false;
    try { passed = verifyGateBundle(bundle, { head, tree, gates }).passed; } catch { /* Retain incomplete results as failure. */ }
    const bytes = Buffer.from(`${JSON.stringify(bundle)}\n`);
    writeFileSync(output, bytes, { flag: 'wx', mode: 0o600 });
    return { ok: passed, head, execution: mode, output, fileSha256: sha256(bytes), wrapperSha256: bundle.wrapperSha256 };
  } finally { rmSync(root, { recursive: true, force: true }); }
}

// Proof remains governed by the existing candidate/plan and native task guard.
export function verifyCheckboxInheritance({ parentBundle, expectedParent, parentGates, childBundle, childGates, candidate, acceptedTaskIds }) {
  need(expectedParent !== candidate.head, 'Parent and child must differ');
  const parent = verifyGateBundle(parentBundle, { head: expectedParent, gates: parentGates, tree: git(candidate.repo, 'rev-parse', `${expectedParent}^{tree}`) });
  need(parent.passed, 'Parent full gates did not pass');
  const required = [['openspec', 'validate', '--all', '--strict'], ['npm', 'run', 'validate:openspec', '--', '--require-issue']];
  need(stableJson(childGates.map(g => g.argv)) === stableJson(required), 'Incorrect checkbox-child gate inventory');
  const child = verifyGateBundle(childBundle, { head: candidate.head, gates: childGates, tree: git(candidate.repo, 'rev-parse', `${candidate.head}^{tree}`) });
  need(child.passed, 'Child gates did not pass');
  const proof = proveTaskCompletion(candidate, expectedParent, acceptedTaskIds);
  return { ok: true, ...proof, parentGate: parent.reference, childGate: child.reference };
}
