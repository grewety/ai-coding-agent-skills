import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { isDeepStrictEqual as equal } from "node:util";
import { boundedTurn, execute, processIdentity, scrub, checkDiff } from "./agent-adapters.mjs";
import { candidate as approvedCandidate, inspectRoot, id, count, oid, scopes, inSlotScope, lockObservation, resolveBrief, gitObservation, readCheckpoint,
  writeCheckpoint, validateWave, validateSlot, requireEvidence as check } from "./runner-custody.mjs";
import { inspectMember } from "./runner-derivation.mjs";
import { assertDecisionAllowsWave, assertTickAllowed, createSlotHold, inspectDecisionCard } from "./decision-gate-bridge.mjs";
import { grantDigest } from "./wave-train-lifecycle.mjs";
import { hash } from "./wave-recap-proof.mjs";
import { effectiveBounds, verifyTimeAndPause } from "./wave-train-extensions.mjs";
import { sameNode, readBytes, parseRecordJson, withPrivateRecordUpdate } from "./record-io.mjs";
import { closeWave, finishRebase, ownedLock, reconcileMember, settlement, untrusted, tickPosition, legacyEvidence } from "./runner-integration.mjs";
import { loadGrant, loadTickGrant, observe, enrolledHost, reapHost, hostBytes, wavePolicy, selection }
  from "./wave-train-runner.mjs";
import { containment, validCore, machine, mono, shell, python, record, save, detach, launchDir, claimLaunch, terminate } from "./runner-wrapper.mjs";

const exists = file => fs.lstatSync(file, { throwIfNoEntry: false });
const stamp = ms => new Date(ms).toISOString();
const local = (owner, here) => owner.host_id === here.host_id && owner.boot_id === here.boot_id;
const bytes = file => readBytes(file, 8192, { ownerOnly: true, missing: true });
const windows = process.platform === "win32";

// The helper owns both advisory exclusion and compare-and-publish. An
// interrupted parent cannot accidentally perform an unguarded transition.
const posix = String.raw`
import sys, os, fcntl, json, ctypes, base64, signal
r=json.load(sys.stdin)
def fault(name):
  if r["fault"]==name:
    os.kill(os.getpid(),signal.SIGKILL)
def transition():
  guard=os.open(r["guard"],os.O_RDWR|os.O_NOFOLLOW)
  try:
    fcntl.flock(guard,fcntl.LOCK_EX|fcntl.LOCK_NB)
  except BlockingIOError:
    return "busy"
  fault("guard")
  probe=os.open(r["guard"],os.O_RDWR|os.O_NOFOLLOW)
  try:
    fcntl.flock(probe,fcntl.LOCK_EX|fcntl.LOCK_NB)
    raise RuntimeError("no exclusion")
  except BlockingIOError:
    os.close(probe)
  target=r["target"]
  try:
    fd=os.open(target,os.O_RDONLY|os.O_NOFOLLOW)
    with os.fdopen(fd,"rb") as f:
      stat=os.fstat(fd)
      if stat.st_nlink!=1 or stat.st_ino!=os.lstat(target).st_ino:
        return "busy"
      actual=base64.b64encode(f.read(8193)).decode()
  except FileNotFoundError:
    actual=None
  if actual!=r["expected"]:
    return "busy"
  if actual:
    os.unlink(target)
    fault("removed")
  if r["stage"]:
    libc=ctypes.CDLL(None,use_errno=True)
    src,dst=os.fsencode(r["stage"]),os.fsencode(target)
    rc=libc.renamex_np(src,dst,4) if sys.platform=="darwin" else libc.renameat2(-100,src,-100,dst,1)
    if rc!=0:
      raise OSError(ctypes.get_errno(),"exclusive rename")
    fault("published")
  os.fsync(os.open(".",os.O_RDONLY))
  return "ok"
print(transition())
`;

export function windowsLockOptions(tool, input) {
  const PSModulePath = path.win32.join(path.win32.dirname(tool), "Modules");
  return { timeout: 30000, env: { PSModulePath, TICK_TRANSITION: input } };
}

const nt = String.raw`
$ErrorActionPreference='Stop'
$r=$env:TICK_TRANSITION | ConvertFrom-Json
$guard=[IO.File]::Open($r.guard,'Open','ReadWrite','ReadWrite')
try {
  try { $guard.Lock(0,1) } catch [IO.IOException] { 'busy'; return }
  if ($r.fault -eq 'guard') { Stop-Process -Id $PID -Force }
  $actual=$null
  if ([IO.File]::Exists($r.target)) {
    $actual=[Convert]::ToBase64String([IO.File]::ReadAllBytes($r.target))
  }
  if ($actual -cne $r.expected) { 'busy'; return }
  if ($actual) {
    [IO.File]::Delete($r.target)
    if ($r.fault -eq 'removed') { Stop-Process -Id $PID -Force }
  }
  if ($r.stage) {
    [IO.File]::Move($r.stage,$r.target)
    if ($r.fault -eq 'published') { Stop-Process -Id $PID -Force }
  }
  'ok'
} finally { $guard.Dispose() }
`;

function turnover(error) {
  return error.code === "ENOENT" || /^Record identity changed/.test(error.message);
}

export async function acquireTick(root, name = "tick", fault = "") {
  inspectRoot(root);
  check(["tick", "portfolio"].includes(name));
  const guard = path.join(root, name + ".guard");
  const target = path.join(root, name + ".lock");
  if (!exists(guard)) {
    try { save(guard, { version: 1 }); }
    catch (error) { if (error.code !== "EEXIST") throw error; }
  }
  try {
    check(record(guard).version === 1);
  } catch (error) {
    if (turnover(error) || windows && error.code === "EBUSY") return null;
    throw error;
  }
  const lockNode = () => fs.lstatSync(target, { bigint: true, throwIfNoEntry: false });
  const beforeRead = lockNode();
  let old;
  try { old = beforeRead ? bytes(target) : null; }
  catch (error) {
    // A Windows ACL probe can fail after another owner removed or replaced the lock.
    const afterRead = lockNode();
    if (!afterRead || turnover(error)) return null;
    if (beforeRead.ino !== 0n && afterRead.ino !== 0n && !sameNode(beforeRead, afterRead)) return null;
    throw error;
  }
  if (beforeRead && !old) return null;
  const here = machine();
  if (old) {
    // The guard compares these exact bytes again before removing anything.
    const owner = parseRecordJson(old);
    check(owner.machine_id === here.machine_id && owner.boot_id && id(owner.nonce) &&
      owner.host_id === hash(owner.machine_id + ":" + owner.boot_id) && /^[a-f0-9]{64}$/.test(owner.start_token));
    const processOwner = processIdentity(owner.pid);
    if (processOwner?.start === owner.start_token) return null;
    if (processOwner) check(!local(owner, here));
  }
  const owner = { ...here, pid: process.pid, start_token: processIdentity(process.pid).start, nonce: randomUUID() };
  const staged = path.join(root, owner.nonce + ".lock-stage");
  const transition = async (before, stage) => {
    const input = JSON.stringify({ guard, target, expected: before?.toString("base64") ?? null, stage, fault });
    const output = await execute(windows ? shell() : python(), windows ?
      ["-NoProfile", "-NonInteractive", "-InputFormat", "None", "-Command", nt] : ["-I", "-c", posix],
    { cwd: root, ...windows ? windowsLockOptions(shell(), input) : { input, timeout: 5000 } });
    check(["ok", "busy"].includes(output.trim()));
    return output.trim() === "ok";
  };
  save(staged, owner);
  const expected = bytes(staged);
  if (!await transition(old, staged)) {
    if (equal(bytes(staged), expected)) fs.unlinkSync(staged);
    return null;
  }
  const verifyOwner = () => check(equal(bytes(target), expected));
  verifyOwner();
  return { here, verifyOwner, release: async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      verifyOwner();
      if (await transition(expected, null)) return;
      await wait(25 * (attempt + 1));
    }
    throw new Error("Tick guard remained busy during release");
  } };
}

function persist(root, value) {
  check(writeCheckpoint(root, value) !== "hold");
}

export { assertLegacy, tickOwned, tickPosition, statusPosition } from "./runner-integration.mjs";

export function newSlot(wave, m) {
  return validateSlot({ schema_version: 1, change_id: m.change_id, wave_id: wave.wave_id,
    stage: m.stage, head: m.initial_head, host_id: null, boot_id: null, pid: null, start_token: null,
    launch_id: null, state: "new", launched_at: null, deadline_at: null, last_tick_at: stamp(Date.now()),
    attempts: 0, spend: 0, planCommit: null, planDigest: null, gates: null, review: null });
}

export function intent(slot, operation, cost, timeout, here, recovery, now = Date.now(), kind = "subreaper") {
  check(count(cost) && cost > 0 && count(timeout) && timeout > 0 && timeout <= 86400000);
  check(!recovery || !slot.tick?.recovery_consumed);
  return validateSlot({ ...slot, host_id: here.host_id, boot_id: here.boot_id, schema_version: 2, state: "launching", launch_id: randomUUID(),
    launched_at: stamp(now), deadline_at: stamp(now + timeout), last_tick_at: stamp(now),
    pid: null, start_token: null, attempts: slot.attempts + 1, spend: slot.spend + cost,
    tick: { operation, containment: kind, cost, timeout_ms: timeout, elapsed: mono(),
      recovery_consumed: recovery || Boolean(slot.tick?.recovery_consumed), recovery_launch: recovery,
      grace: false, hold: null, card: null, consumed: false } });
}

export function sample(slot, now, elapsed) {
  const previous = Date.parse(slot.last_tick_at);
  const wall = now - previous;
  const delta = elapsed - slot.tick.elapsed;
  check(delta >= 0);
  const rollback = wall < -5000 || delta - wall > 5000;
  let deadline = Date.parse(slot.deadline_at);
  if (!rollback && wall - delta > 60000 && !slot.tick.grace) {
    deadline += 30000;
    slot.tick.grace = true;
  }
  const effective = Math.max(previous + delta, now);
  slot.deadline_at = stamp(deadline);
  slot.last_tick_at = stamp(effective);
  slot.tick.elapsed = elapsed;
  return { rollback, overdue: effective >= deadline, startupExpired: effective - Date.parse(slot.launched_at) >= 15000 };
}

export function requestHold(root, project, slot, reason) {
  slot.tick.hold = reason;
  persist(root, slot);
  if (!slot.tick.card && project) {
    try {
      const card = createSlotHold({ recordsRoot: root, project }, slot.change_id);
      slot.tick.card = card.cardId;
      persist(root, slot);
    } catch { /* A pending project decision leaves durable, retryable custody. */ }
  }
}

function ingest(slot, result, owner) {
  check(result && Object.keys(owner).every(k => result[k] === owner[k]) &&
    ["change_id", "head", "wave_id", "planCommit", "planDigest"].every(k => slot[k] === result[k]) &&
    result.operation === slot.tick.operation && Number.isInteger(result.code) && typeof result.stopped === "boolean");
  const next = structuredClone(slot);
  next.state = "exited";
  next.tick.consumed = true;
  if (result.code === 0 && !result.stopped) {
    const data = result.result;
    check(data && oid(data.head));
    if (result.operation === "run-gates") {
      check(data.head === slot.head && Array.isArray(data.gates));
      next.gates = data.gates;
      next.review = "awaiting";
    } else if (result.operation === "dispatch-review") {
      check(data.head === slot.head && data.review?.identity);
      next.review = data.review;
    } else {
      next.head = data.head;
      if (result.operation === "phase1-propose") {
        check(data.planCommit === data.head);
        next.planCommit = data.planCommit;
        next.planDigest = data.planDigest;
      }
      next.gates = "awaiting";
      next.review = null;
    }
  } else check(result.result === null);
  return validateSlot(next);
}

function reconcileCard(root, project, slot) {
  if (!project || !slot.tick.hold) return;
  if (!slot.tick.card) return requestHold(root, project, slot, slot.tick.hold);
  let card;
  try { card = inspectDecisionCard({ recordsRoot: root, project }, slot.tick.card); }
  catch { return; }
  if (card.status === "resolved" && card.changeId === slot.change_id && card.scope === "slot" &&
      card.options.find(o => o.code === card.selectedOption)?.outcome === "proceed") {
    slot.tick.hold = null;
    slot.tick.card = null;
    persist(root, slot);
  }
}

function consume(root, slot) {
  slot.state = "exited";
  slot.tick.consumed = true;
  persist(root, slot);
}

export function supervisorExited(handle, proof, inspect = processIdentity) {
  return Boolean(proof && proof.pid === handle.pid && Number.isInteger(proof.code) &&
    typeof proof.stopped === "boolean" && inspect(handle.pid)?.start !== handle.start);
}

export async function reap(root, slot, here, project, getHost, signal = AbortSignal.timeout(observationMs)) {
  if (!slot.tick) {
    check(["new", "exited"].includes(slot.state));
    if (slot.state === "new") {
      slot.last_tick_at = stamp(Date.now());
      persist(root, slot);
    }
    return;
  }
  const hold = reason => requestHold(root, project, slot, reason);
  if (slot.tick.consumed) {
    reconcileCard(root, project, slot);
    return;
  }
  try {
    signal.throwIfAborted();
    const directory = inspectRoot(launchDir(root, slot));
    let result;
    try { result = record(path.join(directory, "result.json")); }
    catch { hold("invalid-result"); }
    if (!local(slot, here)) return hold("foreign-owner");
    const timing = sample(slot, Date.now(), mono());
    if (timing.rollback) hold("clock-rollback");
    if (!timing.rollback) reconcileCard(root, project, slot);
    persist(root, slot);
    let owner = record(path.join(directory, "claim.json"));
    if (!owner && slot.state === "launching" && !timing.startupExpired) return;
    if (!owner && slot.state === "launching") {
      try { claimLaunch(directory, { revoked: true, launch_id: slot.launch_id }); }
      catch (error) { if (error.code !== "EEXIST") throw error; }
      owner = record(path.join(directory, "claim.json"));
    }
    if (owner?.revoked) {
      check(slot.state === "launching" && equal(owner, { revoked: true, launch_id: slot.launch_id }) &&
        !result && !exists(path.join(directory, "containment.json")) && !exists(path.join(directory, "go.json")));
      return consume(root, slot);
    }
    check(owner && !owner.revoked && owner.launch_id === slot.launch_id && local(owner, here) &&
      count(owner.pid) && owner.pid > 0 && /^[a-f0-9]{64}$/.test(owner.start_token));
    if (slot.state === "launching") {
      Object.assign(slot, { state: "running", pid: owner.pid, start_token: owner.start_token });
      persist(root, slot);
    }
    check(slot.pid === owner.pid && slot.start_token === owner.start_token);
    const current = processIdentity(slot.pid);
    check(!current || current.start === slot.start_token);
    const handle = record(path.join(directory, "containment.json"));
    if (!handle && current && Date.parse(slot.last_tick_at) - Date.parse(slot.launched_at) < 120000) return;
    if (!handle && !current) {
      const aborted = result ?? record(path.join(directory, "result.json"));
      check(aborted?.started === false && aborted.stopped === true && !exists(path.join(directory, "go.json")));
      return persist(root, ingest(slot, aborted, owner));
    }
    check(handle && handle.kind === slot.tick.containment);
    let empty;
    const native = ["subreaper", "job"].includes(handle.kind);
    if (native) {
      const proof = record(path.join(directory, "empty.json"));
      empty = supervisorExited(handle, proof);
      if (empty && result) check(proof.code === result.code && proof.stopped === result.stopped);
    } else {
      const host = await getHost();
      check(handle.kind === "windows" || validCore(handle, owner.launch_id));
      check(await boundedTurn(signal, () => host.verifyContainment(handle, owner)) === true);
      empty = await boundedTurn(signal, () => host.treeEmpty(handle)) === true;
    }
    signal.throwIfAborted();
    if (!empty && result?.started === false && !timing.overdue) return;
    const teardown = path.join(directory, "teardown.json");
    const accepted = timing.overdue && record(teardown);
    if (accepted) {
      check(accepted.launch_id === slot.launch_id && count(accepted.elapsed) && accepted.elapsed <= mono());
      if (!empty || current) {
        if (mono() - accepted.elapsed >= observationMs) hold(empty ? "wrapper-overdue" : "exit-unconfirmed");
        return;
      }
    }
    if (!empty && timing.overdue) {
      const host = native ? null : await getHost();
      await boundedTurn(signal, () => terminate(directory, handle, host, owner, signal));
      signal.throwIfAborted();
      save(teardown, { launch_id: slot.launch_id, elapsed: mono() });
      return;
    }
    if (current) {
      if (timing.overdue && empty) hold("wrapper-overdue");
      return;
    }
    check(empty);
    const final = result ?? record(path.join(directory, "result.json"));
    if (!final && native) {
      // No credit for the missing result. A proven empty workload with
      // surviving edits can still enter the single recovery path.
      const wave = readCheckpoint(root, "wave", slot.wave_id);
      const m = wave.members.find(item => item.change_id === slot.change_id);
      const observation = gitObservation(m);
      check(!observation.busy && observation.head === slot.head);
      consume(root, slot);
    } else persist(root, ingest(slot, final, owner));
  } catch {
    if (!signal.aborted) hold("unverified-exit");
  }
}

function slotKeys(root) {
  return fs.readdirSync(root).filter(key => id(key) && exists(path.join(root, key))?.isDirectory() &&
    exists(path.join(root, key, "runner-slot.json")));
}

const folded = s => s.normalize("NFC").toLowerCase();
export function overlaps(a, b) {
  if (folded(a.repository) !== folded(b.repository)) return false;
  return scopes(a.scope_paths).map(folded).some(x => scopes(b.scope_paths).map(folded).some(y =>
    x === y || x.startsWith(y + "/") || y.startsWith(x + "/")));
}

function reservation(m) {
  const { brief } = resolveBrief(m);
  check(brief.scope_paths.every(p => p !== "none"));
  return { change_id: m.change_id, repository: m.repository, scope_paths: brief.scope_paths };
}

export function inspectDiff(m, slot, directory, recover = false) {
  const { git, head, busy, dirty } = gitObservation(m);
  check(!busy && head === slot.head && (recover || !dirty.length));
  const scope = reservation(m).scope_paths;
  const args = ["diff", "--no-ext-diff", "--no-textconv", "--no-renames"];
  const base = slot.planCommit && exists(path.join(directory, "supervisor-decision.json")) ?
    approvedCandidate(path.dirname(directory), slot, git).base ?? m.initial_head : m.initial_head;
  const files = git(...args, "--name-only", "-z", base, head, "--").split("\0").filter(Boolean);
  for (const file of [...files, ...dirty]) {
    scopes([file]);
    check(inSlotScope(file, m.change_id, scope));
  }
  if (slot.planCommit && files.length && !recover) checkDiff(git(...args, base, head, "--"));
  if (!recover || recover === "verify") return;
  check(dirty.length && !slot.tick?.recovery_consumed);
  const snapshot = () => {
    const status = git("status", "--porcelain=v1", "--no-renames", "-z", "--untracked-files=all");
    const untracked = status.split("\0").filter(line => line.startsWith("?? ")).map(line => {
      const file = line.slice(3);
      check(dirty.includes(file));
      const target = path.join(m.worktree, file);
      check(fs.realpathSync.native(target) === target);
      return [file, readBytes(target, 1048576).toString("base64")];
    });
    return { status, staged: git(...args, "--cached", "--binary"), unstaged: git(...args, "--binary"), untracked };
  };
  const data = snapshot();
  save(path.join(directory, "recovery-" + randomUUID() + ".json"), data);
  const after = gitObservation(m);
  check(!after.busy && after.head === head && equal(dirty, after.dirty) && equal(data, snapshot()));
}

const observerCount = 4;
const observationMs = windows ? 45000 : 15000;
const observationBudget = windows ? 180000 : 60000;

export async function observeSlots(slots, observe, timeout = observationMs) {
  const started = mono();
  const due = slot => slot.tick?.consumed ? Infinity : Date.parse(slot.deadline_at) || Infinity;
  const queue = [...slots].sort((a, b) => due(a) - due(b) ||
    Date.parse(a.last_tick_at) - Date.parse(b.last_tick_at));
  let failed = false;
  async function worker() {
    while (queue.length) {
      const remaining = observationBudget - (mono() - started);
      if (remaining <= 0) { failed = true; break; }
      const slot = queue.shift();
      const signal = AbortSignal.timeout(Math.min(timeout, remaining));
      try {
        await boundedTurn(signal, () => observe(slot, signal));
        if (signal.aborted || slot.tick?.hold === "clock-rollback") failed = true;
      } catch { failed = true; }
    }
  }
  await Promise.all(Array.from({ length: Math.min(queue.length, observerCount) }, worker));
  return !failed;
}

class PatrolBusy extends Error {}

function checkPatrolGuard(file) {
  if (exists(file)) throw new PatrolBusy("Patrol guard is busy");
}

// Run only under portfolio exclusion. Reaping never spends a reservation.
// A mismatched launch is removable only when its exact predecessor survived.
export async function reconcileReservations(state, guard) {
  const { readRegistry } = await import("./wave-train-watchdog.mjs");
  const registry = path.join(state, "registry.json");
  const ledger = path.join(state, "driver-reservations.json");
  checkPatrolGuard(registry + ".update");
  const rows = readRegistry(registry);
  const data = record(ledger);
  check(data?.schema_version === 1 && Array.isArray(data.reservations) && Object.keys(data).length === 2);
  const keep = [];
  for (const entry of data.reservations) {
    const row = rows.find(item => item.project === entry.project);
    check(row && id(entry.launch_id));
    const folder = inspectRoot(row.root);
    const slot = readCheckpoint(folder, "slot", entry.change_id);
    const wave = readCheckpoint(folder, "wave", entry.wave_id);
    const member = wave.members.find(m => m.change_id === slot.change_id);
    check(member && slot.wave_id === wave.wave_id && wave.grant_id === entry.grant_id &&
      member.repository === entry.repository && equal(member.scope_paths, entry.scope_paths));
    if (slot.launch_id !== entry.launch_id) {
      check(entry.previous_launch_id === slot.launch_id && (slot.state === "new" || slot.tick?.consumed));
    } else if (!slot.tick?.consumed) keep.push(entry);
  }
  if (keep.length !== data.reservations.length) {
    guard.verifyOwner();
    checkPatrolGuard(registry + ".update");
    check(equal(rows, readRegistry(registry)) && equal(data, record(ledger)));
    save(ledger, { schema_version: 1, reservations: keep }, true);
  }
}

async function portfolio(root, state, grant, pin, guard) {
  inspectRoot(state);
  await reconcileReservations(state, guard);
  const { readRegistry } = await import("./wave-train-watchdog.mjs");
  const registry = path.join(state, "registry.json");
  const policy = path.join(state, "portfolio.json");
  const ledger = path.join(state, "driver-reservations.json");
  const config = record(policy);
  checkPatrolGuard(registry + ".update");
  const rows = readRegistry(registry);
  const binding = rows.find(row => row.root === root);
  check(binding?.project === grant.project && binding.host_sha256 === pin &&
    binding.grant_sha256 === grantDigest(grant) && !["held", "suspect", "backoff"].includes(binding.status));
  check(config?.schema_version === 1 && count(config.max_drivers) && config.max_drivers > 0 &&
    Math.ceil(config.max_drivers / observerCount) * observationMs <= observationBudget &&
    config.registry === registry && Object.keys(config).length === 3);
  const data = record(ledger);
  check(data?.schema_version === 1 && Array.isArray(data.reservations) && Object.keys(data).length === 2);
  const active = [];
  const matches = ({ previous_launch_id, ...row }, entry) => equal(row, entry);
  for (const row of rows) {
    const folder = inspectRoot(row.root);
    const value = loadGrant(folder);
    check(value.project === row.project && grantDigest(value) === row.grant_sha256 &&
      !exists(path.join(folder, "runner.lock")));
    const keys = slotKeys(folder);
    const position = tickPosition(folder, value, effectiveBounds(folder, value, row.grant_sha256).max_waves);
    for (const m of position?.current?.members ?? []) {
      if (keys.includes(m.change_id)) continue;
      const frozen = reservation(m);
      check(equal(frozen.scope_paths, m.scope_paths));
      active.push({ entry: { ...frozen, project: row.project, wave_id: position.current.wave_id } });
    }
    for (const key of keys) {
      const slot = readCheckpoint(folder, "slot", key);
      const wave = readCheckpoint(folder, "wave", slot.wave_id);
      const m = wave.members.find(item => item.change_id === key);
      check(m);
      if (["new", "exited"].includes(slot.state) && wave.closeout.terminal) {
        tickPosition(folder, value, effectiveBounds(folder, value, row.grant_sha256).max_waves);
        continue;
      }
      const entry = { ...reservation(m), project: row.project, grant_id: wave.grant_id, wave_id: wave.wave_id,
        launch_id: slot.launch_id };
      if (slot.state === "running" || slot.state === "launching") {
        check(data.reservations.some(r => matches(r, entry)));
      }
      active.push({ entry, slot });
    }
  }
  check(data.reservations.length <= config.max_drivers &&
    new Set(data.reservations.map(r => r.launch_id)).size === data.reservations.length);
  for (const row of data.reservations) {
    check(active.some(({ entry }) => matches(row, entry)));
  }
  const unchanged = () => {
    checkPatrolGuard(registry + ".update");
    check(equal(rows, readRegistry(registry)) && equal(config, record(policy)) && equal(data, record(ledger)));
    checkPatrolGuard(registry + ".update");
  };
  unchanged();
  return { binding, active, config, unchanged, data, ledger };
}

function controls(ctx, wave, key) {
  const { root, grant, host, pin, port, lease } = ctx;
  ctx.signal?.throwIfAborted();
  ctx.guard?.verifyOwner();
  lease?.verifyOwner();
  port.unchanged();
  checkPatrolGuard(path.join(root, "runner.acquire"));
  check(!exists(path.join(root, "runner.lock")) &&
    !exists(path.join(root, "watchdog.pending.json")) && !legacyEvidence(root, grant));
  hostBytes(root, pin, grant);
  if (exists(path.join(root, "waves", wave.wave_id + ".json"))) ctx.policy = wavePolicy(root, wave, ctx.policyHost);
  check(
    host.grant === grantDigest(loadTickGrant(root)) && host.project === grant.project &&
    host.vault === port.binding.vault && host.grant === grantDigest(grant));
  verifyTimeAndPause(root, grant, host.grant, Date.now, ctx.receipt);
  if (key) assertTickAllowed(root, grant.project, key, wave.members.map(m => m.change_id));
  else assertDecisionAllowsWave(root, grant.project, Date.now());
}

function bindPolicy(ctx) {
  const { binding } = ctx.port;
  check(!ctx.selected || binding.global_config_root === ctx.selected);
  ctx.policyHost = { ...ctx.host, host_sha256: ctx.pin, enrolledRoot: binding.global_config_root,
    global_config_root: binding.explicit_root === false ? undefined : binding.global_config_root };
}

async function authorize(ctx, wave, operation, key, effect_id) {
  controls(ctx, wave, key);
  const reply = await observe(ctx, { operation, project: ctx.grant.project, nonce: randomUUID(),
    ...(effect_id && { effect_id }), wave: wave.wave_ordinal, grant_sha256: ctx.host.grant, ...(key && { change_id: key }) });
  controls(ctx, wave, key);
  return reply;
}

export async function wrapperContext(root, slot, pin, state) {
  const host = await enrolledHost(root, pin, state);
  const grant = loadGrant(root);
  let wave = readCheckpoint(root, "wave", slot.wave_id);
  const member = wave.members.find(m => m.change_id === slot.change_id);
  let prepared;
  const authorizeWork = async () => {
    const until = mono() + 90000;
    while (mono() < until) {
      const guard = await acquireTick(state, "portfolio");
      if (guard) {
        try {
          check(mono() < until);
          await revalidate(guard);
          return;
        } catch (error) {
          if (!(error instanceof PatrolBusy)) throw error;
        } finally { await guard.release(); }
      }
      await wait(Math.min(100, Math.max(0, until - mono())));
    }
    throw new Error("Portfolio authorization wait expired");
  };
  const revalidate = async guard => {
    const port = await portfolio(root, state, grant, pin, guard);
    const current = readCheckpoint(root, "wave", slot.wave_id);
    check(!current.closeout.terminal && equal({ ...current, closeout: wave.closeout }, wave) &&
      Object.entries(wave.closeout).every(([key, value]) => current.closeout[key] === value));
    wave = current;
    const ctx = { host, grant, port, pin, root, guard };
    bindPolicy(ctx);
    const reply = await authorize(ctx, wave, slot.tick.operation, slot.change_id);
    const options = runtimeSelection(ctx, wave, slot, slot.tick.operation, reply, slot.tick.recovery_launch);
    prepared = options;
    check(reply.cost === slot.tick.cost && reply.timeout_ms === slot.tick.timeout_ms);
    const live = readCheckpoint(root, "slot", slot.change_id);
    check(live.launch_id === slot.launch_id && !live.tick.hold && live.state !== "exited" &&
      Date.now() < Date.parse(live.deadline_at) && equal(wave, readCheckpoint(root, "wave", slot.wave_id)));
    inspectDiff(member, live, path.join(root, slot.change_id), live.tick.recovery_launch && "verify");
    check(equal(reservation(member).scope_paths, member.scope_paths));
    if (host.jsonHost) host.verifyCommand(slot.tick.operation);
    controls(ctx, wave, slot.change_id);
  };
  await authorizeWork();
  return { host, member, authorize: authorizeWork, prepared };
}

function disjoint(candidate, rows) {
  return rows.every(row => row.change_id !== candidate.change_id && !overlaps(candidate, row));
}

async function admit(ctx, position) {
  const { root, grant, host, port } = ctx;
  const wave = { schema_version: 1, grant_id: grant.grant_id, wave_ordinal: position.wave,
    wave_id: grant.grant_id + "-wave-" + position.wave, started_at: stamp(Date.now()), members: [], closeout: {} };
  const proposal = await authorize(ctx, wave, "tick-select");
  const occupied = port.active.map(item => item.entry);
  const remaining = port.config.max_drivers - port.data.reservations.length;
  check(Array.isArray(proposal.members) && proposal.members.length <= 128);
  for (const m of proposal.members) {
    if (wave.members.length >= remaining) break;
    validateWave({ ...wave, members: [m] });
    check(m.lane === "next" && m.brief === path.join(host.vault, "projects", grant.project, "briefs", "next", m.change_id + ".md"));
    const entry = reservation(m);
    if (!disjoint(entry, occupied)) continue;
    check(resolveBrief(m).brief.stage === m.stage);
    wave.members.push({ ...m, scope_paths: entry.scope_paths });
    occupied.push(entry);
  }
  if (!wave.members.length) return null;
  validateWave(wave);
  await authorize(ctx, wave, "tick-claim");
  const directory = path.join(root, "waves");
  if (!exists(directory)) fs.mkdirSync(directory, { mode: 0o700 });
  withPrivateRecordUpdate(path.join(root, "engine-" + grant.grant_id), () => {
    controls(ctx, wave);
    check(!exists(path.join(directory, wave.wave_id + ".json")));
    wave.closeout.policy = wavePolicy(root, wave, ctx.policyHost, true).handover;
    persist(root, wave);
  });
  return wave;
}

async function move(ctx, wave, member) {
  const { root, host } = ctx;
  const key = member.change_id;
  const before = resolveBrief(member);
  if (before.brief.lane === "next") {
    await authorize(ctx, wave, "tick-move", key);
    check(equal(before, resolveBrief(member)));
    await boundedTurn(ctx.signal, () => host.moveTick({
      wave_id: wave.wave_id, change_id: key, digest: before.digest,
    }, ctx.signal));
  }
  const { brief } = resolveBrief(member);
  check(brief.lane === "now" && equal(member.scope_paths, brief.scope_paths));
  const folder = path.join(root, key);
  if (!exists(folder)) {
    await authorize(ctx, wave, "tick-initialize", key);
    fs.mkdirSync(folder, { mode: 0o700 });
  }
  if (!exists(path.join(folder, "runner-slot.json"))) {
    await authorize(ctx, wave, "tick-initialize", key);
    check(brief.stage === member.stage);
    persist(root, newSlot(wave, member));
  }
  const slot = readCheckpoint(root, "slot", key);
  check(slot.wave_id === wave.wave_id);
  return slot;
}

function updateLedger(ctx, wave, key, reservations) {
  controls(ctx, wave, key);
  save(ctx.port.ledger, { schema_version: 1, reservations }, true);
  ctx.port.data.reservations = reservations;
}

function runtimeSelection(ctx, wave, slot, operation, reply, recovery) {
  if (operation === "dispatch-review") check(reply.independent === true);
  if (operation === "review-fix") check(reply.repair_authorized === true);
  const key = "turn-" + hash(slot.change_id + operation) + "-";
  const turns = Object.keys(wave.closeout).filter(k => k.startsWith(key));
  const current = key + slot.attempts;
  const reserved = slot.state === "launching" || slot.state === "running";
  const rounds = turns.length - Number(reserved && turns.includes(current));
  const runtime = ctx.policy ? selection(ctx.policy, operation, rounds, recovery, reply.timeout_ms) : {};
  if (runtime.timeout_ms) reply.timeout_ms = runtime.timeout_ms;
  if (reserved && ctx.policy && !turns.includes(current)) {
    check(ctx.lease);
    wave.closeout[current] = hash(slot.launch_id);
    persist(ctx.root, wave);
  }
  return { runtime, ...(operation === "review-fix" && { feedback: untrusted(scrub(reply.feedback)) }) };
}

async function dispatch(ctx, wave, m) {
  const { root, grant, port, lease } = ctx;
  const key = m.change_id;
  const candidate = reservation(m);
  const other = port.active.filter(({ entry }) => entry.project !== grant.project ||
    entry.wave_id !== wave.wave_id || entry.change_id !== key);
  check(equal(candidate.scope_paths, m.scope_paths) && disjoint(candidate, other.map(a => a.entry)));
  const prior = settlement(root, wave, m);
  if (prior) return prior.outcome;
  const lane = resolveBrief(m).brief.lane;
  const slot = ["parked", "shipped", "contributed"].includes(lane) ?
    readCheckpoint(root, "slot", key) : await move(ctx, wave, m);
  check(slot.wave_id === wave.wave_id);
  if (["new", "exited"].includes(slot.state) && lane === "parked") return reconcileMember(ctx, wave, m, slot);
  if (slot.state === "exited" && !slot.tick?.hold) {
    const result = await finishRebase(ctx, wave, m, slot);
    if (result) return result;
    if (["shipped", "contributed"].includes(lane)) return reconcileMember(ctx, wave, m, slot, "closeout");
  }
  if (slot.tick?.hold || ["running", "launching"].includes(slot.state)) return slot.tick?.hold ? "held" : "running";

  const rows = port.data.reservations;

  const derived = inspectMember(root, wave, m, { grant_id: grant.grant_id, ordinal: wave.wave_ordinal,
    active: true, digest: grantDigest(grant) }, {
    lock: () => {
      if (m.merge_authority === "external") return "clear";
      if (wave.closeout["acquiring-" + hash(key)] && !wave.closeout["claim-" + hash(key)]) return "clear";
      if (wave.closeout["claim-" + hash(key)] && ownedLock(ctx, wave, m)) return "clear";
      return lockObservation(root, m, wave);
    },
  });
  if (["push-and-pr", "merge-ready", "update-branch", "closeout"].includes(derived.action)) {
    if (derived.action === "update-branch" && m.merge_authority === "external") return "held";
    if (["merge-ready", "update-branch"].includes(derived.action) && !slot.tick?.hold) {
      if (slot.gates === "awaiting") derived.action = "run-gates";
      else if (slot.review === "awaiting") derived.action = "dispatch-review";
      else if (slot.review?.verdict === "findings") derived.action = "review-fix";
    }
    if (["push-and-pr", "merge-ready", "update-branch", "closeout"].includes(derived.action)) {
      return reconcileMember(ctx, wave, m, slot, derived.action);
    }
  }
  check(rows.length < port.config.max_drivers);
  const recovery = derived.action === "inspect-and-recover";
  const operation = recovery ? slot.tick?.operation : derived.action;
  if (!["phase1-propose", "phase2-apply", "run-gates", "dispatch-review", "review-fix"].includes(operation)) {
    if (derived.state === "hold" && slot.tick && !slot.tick.hold) requestHold(root, grant.project, slot, "inspection");
    return "held";
  }
  const reply = await authorize(ctx, wave, operation, key);
  try { runtimeSelection(ctx, wave, slot, operation, reply, recovery); }
  catch {
    if (slot.tick) requestHold(root, grant.project, slot, "policy");
    return "held";
  }
  check(slot.attempts < m.max_attempts && slot.spend + reply.cost <= m.max_spend);
  try { inspectDiff(m, slot, path.join(root, key), recovery); }
  catch {
    if (slot.tick) requestHold(root, grant.project, slot, "scope");
    return "held";
  }
  ctx.capability ??= containment(ctx.host, root);
  const kind = await ctx.capability;
  if (!kind) return "containment-unsupported";
  const launched = intent(slot, operation, reply.cost, reply.timeout_ms, lease.here, recovery, Date.now(), kind);
  const entry = { ...reservation(m), project: grant.project, grant_id: grant.grant_id, wave_id: wave.wave_id,
    launch_id: launched.launch_id, previous_launch_id: slot.launch_id };
  await authorize(ctx, wave, "tick-reserve", key);
  fs.mkdirSync(launchDir(root, launched), { mode: 0o700 });
  updateLedger(ctx, wave, key, [...rows, entry]);
  await authorize(ctx, wave, "tick-intent", key);
  check(equal(slot, readCheckpoint(root, "slot", key)));
  persist(root, launched);
  port.active.push({ entry, slot: launched });
  const final = await authorize(ctx, wave, operation, key);
  runtimeSelection(ctx, wave, launched, operation, final, recovery);
  check(final.cost === reply.cost && final.timeout_ms === reply.timeout_ms);
  check(equal(launched, readCheckpoint(root, "slot", key)));
  await detach(root, launched, ctx.pin, ctx.state);
  return "launched";
}

async function act(ctx) {
  const { root, state, grant, pin, signal } = ctx;
  const guard = await acquireTick(state, "portfolio");
  if (!guard) return { status: "busy" };
  try {
    ctx.port = await portfolio(root, state, grant, pin, guard);
    ctx.guard = guard;
    bindPolicy(ctx);
    const { max_waves, receipt } = effectiveBounds(root, grant, grantDigest(grant));
    ctx.receipt = receipt;
    const position = tickPosition(root, grant, max_waves) ?? { wave: 1 };
    if (position.exhausted) return { status: "exhausted" };
    const wave = position.current ?? await admit(ctx, position);
    if (!wave) return { status: "idle" };
    ctx.policy = wavePolicy(root, wave, ctx.policyHost);
    ctx.authorize = async (operation, member, id) => {
      const reply = await authorize(ctx, wave, operation, member?.change_id, id);
      if (["brief-ship", "contribute", "relay"].includes(operation)) check(reply.wiki_write_authority === true);
      check(reply.evidence_verified === true && reply.trigger_authorized === true &&
        equal(wave, readCheckpoint(root, "wave", wave.wave_id)));
      return reply;
    };
    const slots = [];
    const peers = [];
    for (const member of wave.members) {
      const row = reservation(member);
      check(equal(row.scope_paths, member.scope_paths) && disjoint(row, peers));
      peers.push(row);
    }
    for (const member of wave.members) {
      signal.throwIfAborted();
      let status;
      try { status = await dispatch(ctx, wave, member); }
      catch { status = "held"; }
      slots.push(status === "containment-unsupported" ?
        { change_id: member.change_id, status: "held", reason: status } : { change_id: member.change_id, status });
    }
    if (await closeWave(ctx, wave)) return { status: "settled", slots };
    return { status: slots.every(s => s.status === "held") ? "held" : "observed", slots };
  } finally { await guard.release(); }
}

export async function runTick(root, pin, state, selected) {
  const lease = await acquireTick(root);
  if (!lease) return { status: "busy" };
  const signal = AbortSignal.timeout(windows ? 270000 : 90000);
  try {
    let grant;
    try { grant = loadGrant(root); } catch { /* Reap even without a readable grant. */ }
    let reaper;
    const getReaper = () => reaper ??= boundedTurn(AbortSignal.timeout(windows ? observationMs : 5000),
      () => reapHost(root, pin, state, selected, grant));
    let failed = false;
    const slots = [];
    for (const key of slotKeys(root)) {
      try { slots.push(readCheckpoint(root, "slot", key)); }
      catch { failed = true; }
    }
    const observed = await observeSlots(slots, (slot, deadline) => {
      lease.verifyOwner();
      const timedOut = () => {
        if (slot.tick && !slot.tick.consumed) {
          try { requestHold(root, grant?.project, slot, "observation-timeout"); }
          catch { failed = true; }
        }
      };
      deadline.addEventListener("abort", timedOut, { once: true });
      return reap(root, slot, lease.here, grant?.project, getReaper, deadline)
        .finally(() => deadline.removeEventListener("abort", timedOut));
    });
    const guard = await acquireTick(state, "portfolio");
    if (!guard) return { status: "busy" };
    try { await reconcileReservations(state, guard); }
    finally { await guard.release(); }
    check(!failed && observed && grant);
    verifyTimeAndPause(root, grant, grantDigest(grant), Date.now);
    const host = await boundedTurn(AbortSignal.timeout(windows ? 30000 : 5000),
      () => enrolledHost(root, pin, state, selected));
    check(host.grant === grantDigest(grant));
    return await act({ root, grant, host, lease, state, pin, signal, selected });
  } catch {
    return { status: "held" };
  } finally { await lease.release(); }
}
