import fs from "node:fs";
import path from "node:path";
import { randomUUID, createPublicKey, verify } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { isDeepStrictEqual as equal } from "node:util";
import { boundedTurn, execute, processIdentity } from "./agent-adapters.mjs";
import { inspectRoot, id, count, oid, scopes, resolveBrief, gitObservation, readCheckpoint,
  writeCheckpoint, validateWave, validateSlot, requireEvidence as check } from "./runner-custody.mjs";
import { inspectMember } from "./runner-derivation.mjs";
import { assertDecisionAllowsWave, assertTickAllowed, createSlotHold, inspectDecisionCard } from "./decision-gate-bridge.mjs";
import { grantDigest } from "./wave-train-lifecycle.mjs";
import { hash } from "./wave-recap-proof.mjs";
import { effectiveBounds, verifyTimeAndPause } from "./wave-train-extensions.mjs";
import { readBytes, withPrivateRecordUpdate } from "./record-io.mjs";
import { loadGrant, observe, verifiedHost } from "./wave-train-runner.mjs";
import { machine, mono, shell, python, record, save, detach, launchDir, claimLaunch, terminate } from "./runner-wrapper.mjs";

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

const nt = String.raw`
$ErrorActionPreference='Stop'
$r=[Console]::In.ReadToEnd() | ConvertFrom-Json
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

export async function acquireTick(root, name = "tick", fault = "") {
  inspectRoot(root);
  check(["tick", "portfolio"].includes(name));
  const guard = path.join(root, name + ".guard");
  const target = path.join(root, name + ".lock");
  if (!exists(guard)) {
    try { save(guard, { version: 1 }); }
    catch (error) { if (error.code !== "EEXIST") throw error; }
  }
  check(record(guard).version === 1);
  const old = bytes(target);
  const here = machine();
  if (old) {
    const owner = record(target);
    if (!owner || !equal(bytes(target), old)) return null;
    check(local(owner, here) && id(owner.nonce) && /^[a-f0-9]{64}$/.test(owner.start_token));
    const processOwner = processIdentity(owner.pid);
    if (processOwner) {
      check(processOwner.start === owner.start_token);
      return null;
    }
  }
  const owner = { ...here, pid: process.pid, start_token: processIdentity(process.pid).start, nonce: randomUUID() };
  const staged = path.join(root, owner.nonce + ".lock-stage");
  const transition = async (before, stage) => {
    const input = JSON.stringify({ guard, target, expected: before?.toString("base64") ?? null, stage, fault });
    const output = await execute(windows ? shell() : python(), windows ?
      ["-NoProfile", "-NonInteractive", "-Command", nt] : ["-I", "-c", posix],
    { input, cwd: root, timeout: 5000 });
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
    verifyOwner();
    check(await transition(expected, null));
  } };
}

function persist(root, value) {
  check(writeCheckpoint(root, value) !== "hold");
}

function history(root, grant) {
  const folder = path.join(root, "waves");
  if (!exists(folder)) return [];
  inspectRoot(folder);
  return fs.readdirSync(folder).filter(name => name.endsWith(".json")).map(name => {
    const wave = readCheckpoint(root, "wave", name.slice(0, -5));
    check(wave.wave_id === wave.grant_id + "-wave-" + wave.wave_ordinal);
    return wave;
  }).filter(w => w.grant_id === grant.grant_id).sort((a, b) => a.wave_ordinal - b.wave_ordinal);
}

export function assertLegacy(root, grant) {
  check(!exists(path.join(root, "tick.lock")) && !history(root, grant).length);
}

function legacyEvidence(root, grant) {
  const prefix = grant.grant_id + "-wave-";
  return fs.readdirSync(root).some(name => name.startsWith(prefix) &&
    (/^\d+\.(?:claim|settled)\.json$/.test(name.slice(prefix.length)) ||
      /^\d+$/.test(name.slice(prefix.length)) && exists(path.join(root, name, "state.json"))));
}

export function tickPosition(root, grant, max) {
  const waves = history(root, grant);
  if (!waves.length) return null;
  check(waves.length <= max);
  for (const [index, wave] of waves.entries()) {
    check(wave.wave_ordinal === index + 1);
    if (!wave.closeout.terminal) {
      check(index === waves.length - 1);
      return { wave: index + 1, current: wave };
    }
    const proof = record(path.join(root, wave.wave_id + ".terminal.json"));
    const { terminal, ...checklist } = wave.closeout;
    const message = JSON.stringify(["tick-closeout-v1", grantDigest(grant), { ...wave, closeout: checklist }]);
    check(proof && hash(message) === terminal && verify(null, Buffer.from(message),
      createPublicKey({ key: Buffer.from(grant.recovery_public_key, "base64"), type: "spki", format: "der" }),
      Buffer.from(proof.signature, "base64")));
  }
  return waves.length === max ? { exhausted: true } : { wave: waves.length + 1, unpublished: true };
}

export function statusPosition(root, grant, max) {
  return legacyEvidence(root, grant) ? null : tickPosition(root, grant, max);
}

export function newSlot(wave, m) {
  return validateSlot({ schema_version: 1, change_id: m.change_id, wave_id: wave.wave_id,
    stage: m.stage, head: m.initial_head, host_id: null, boot_id: null, pid: null, start_token: null,
    launch_id: null, state: "new", launched_at: null, deadline_at: null, last_tick_at: stamp(Date.now()),
    attempts: 0, spend: 0, planCommit: null, planDigest: null, gates: null, review: null });
}

export function intent(slot, operation, cost, timeout, here, recovery, now = Date.now()) {
  check(count(cost) && cost > 0 && count(timeout) && timeout > 0 && timeout <= 86400000);
  check(!recovery || !slot.tick?.recovered);
  return validateSlot({ ...slot, ...here, schema_version: 2, state: "launching", launch_id: randomUUID(),
    launched_at: stamp(now), deadline_at: stamp(now + timeout), last_tick_at: stamp(now),
    pid: null, start_token: null, attempts: slot.attempts + 1, spend: slot.spend + cost,
    tick: { operation, cost, timeout_ms: timeout, recovered: recovery || Boolean(slot.tick?.recovered), elapsed: mono(),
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

export async function reap(root, slot, here, project, getHost) {
  if (!slot.tick) {
    check(["new", "exited"].includes(slot.state));
    if (slot.state === "new") {
      slot.last_tick_at = stamp(Date.now());
      persist(root, slot);
    }
    return;
  }
  const hold = reason => requestHold(root, project, slot, reason);
  try {
    const directory = inspectRoot(launchDir(root, slot));
    let result;
    try { result = record(path.join(directory, "result.json")); }
    catch { hold("invalid-result"); }
    if (!local(slot, here)) return hold("foreign-owner");
    const timing = sample(slot, Date.now(), mono());
    if (timing.rollback) hold("clock-rollback");
    if (slot.tick.hold && !slot.tick.card) hold(slot.tick.hold);
    if (!timing.rollback && slot.tick.card && project) {
      try {
        const card = inspectDecisionCard({ recordsRoot: root, project }, slot.tick.card);
        if (card.status === "resolved" && card.changeId === slot.change_id && card.scope === "slot" &&
            card.options.find(o => o.code === card.selectedOption)?.outcome === "proceed") {
          slot.tick.hold = null;
          slot.tick.card = null;
        }
      } catch { /* Decision evidence cannot prevent deadline enforcement. */ }
    }
    persist(root, slot);
    if (slot.state === "exited") return;
    const owner = record(path.join(directory, "claim.json"));
    if (!owner && slot.state === "launching" && !timing.startupExpired) return;
    if (!owner && slot.state === "launching") {
      claimLaunch(directory, { revoked: true, launch_id: slot.launch_id });
      return hold("startup-expired");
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
    if (!handle && !timing.startupExpired && !timing.overdue && current) return;
    check(handle);
    let empty;
    if (handle.kind === "subreaper") {
      const proof = record(path.join(directory, "empty.json"));
      empty = proof && proof.pid === handle.pid && !processIdentity(handle.pid);
      if (empty && result) check(proof.code === result.code && proof.stopped === result.stopped);
    } else {
      const host = await getHost();
      check(["core", "windows"].includes(handle.kind));
      check(await boundedTurn(AbortSignal.timeout(5000), () => host.verifyContainment(handle, owner)) === true);
      empty = await boundedTurn(AbortSignal.timeout(5000), () => host.treeEmpty(handle)) === true;
    }
    if (!empty && timing.overdue) {
      const host = handle.kind === "subreaper" ? null : await getHost();
      await boundedTurn(AbortSignal.timeout(8000), () => terminate(directory, handle, host));
      if (Date.now() - Date.parse(slot.deadline_at) > 15000) hold("exit-unconfirmed");
      return;
    }
    if (current) {
      if (timing.overdue && empty) hold("wrapper-overdue");
      return;
    }
    check(empty);
    const final = result ?? record(path.join(directory, "result.json"));
    if (!final && handle.kind === "subreaper") {
      // No credit for the missing result. A proven empty workload with
      // surviving edits can still enter the single recovery path.
      const wave = readCheckpoint(root, "wave", slot.wave_id);
      const m = wave.members.find(item => item.change_id === slot.change_id);
      const observation = gitObservation(m);
      check(observation.dirty.length && !observation.busy && observation.head === slot.head);
      slot.state = "exited";
      slot.tick.consumed = true;
      persist(root, slot);
    } else persist(root, ingest(slot, final, owner));
  } catch {
    hold("unverified-exit");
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
  const files = git(...args, "--name-only", "-z", m.initial_head, head, "--").split("\0").filter(Boolean);
  for (const file of [...files, ...dirty]) {
    scopes([file]);
    check(scope.some(p => file === p || file.startsWith(p + "/")));
  }
  if (!recover || recover === "verify") return;
  check(dirty.length && !slot.tick?.recovered);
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

async function portfolio(root, state, grant, pin) {
  inspectRoot(state);
  const { readRegistry } = await import("./wave-train-watchdog.mjs");
  const registry = path.join(state, "registry.json");
  const policy = path.join(state, "portfolio.json");
  const ledger = path.join(state, "driver-reservations.json");
  const config = record(policy);
  const rows = readRegistry(registry);
  const binding = rows.find(row => row.root === root);
  check(binding?.project === grant.project && binding.host_sha256 === pin &&
    binding.grant_sha256 === grantDigest(grant) && !["held", "suspect", "backoff"].includes(binding.status));
  check(config?.schema_version === 1 && count(config.max_drivers) && config.max_drivers > 0 &&
    config.registry === registry && Object.keys(config).length === 3);
  const data = record(ledger);
  check(data?.schema_version === 1 && Array.isArray(data.reservations) && Object.keys(data).length === 2);
  const active = [];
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
      if (slot.state === "exited" && wave.closeout.terminal) {
        tickPosition(folder, value, effectiveBounds(folder, value, row.grant_sha256).max_waves);
        continue;
      }
      const entry = { ...reservation(m), project: row.project, grant_id: wave.grant_id, wave_id: wave.wave_id,
        launch_id: slot.launch_id };
      if (slot.state === "running" || slot.state === "launching") {
        check(data.reservations.some(r => equal(r, entry)));
      }
      active.push({ entry, slot });
    }
  }
  check(data.reservations.length <= config.max_drivers &&
    new Set(data.reservations.map(r => r.launch_id)).size === data.reservations.length);
  for (const row of data.reservations) {
    check(active.some(({ entry }) => equal(entry, row)));
  }
  const unchanged = () => check(equal(rows, readRegistry(registry)) && equal(config, record(policy)) &&
    equal(data, record(ledger)) && !exists(registry + ".update"));
  unchanged();
  return { binding, active, config, unchanged, data, ledger };
}

function controls(ctx, wave, key) {
  const { root, grant, host, pin, port, lease } = ctx;
  ctx.signal?.throwIfAborted();
  ctx.guard?.verifyOwner();
  lease?.verifyOwner();
  port.unchanged();
  check(!exists(path.join(root, "runner.acquire")) && !exists(path.join(root, "runner.lock")) &&
    !exists(path.join(root, "watchdog.pending.json")) && !legacyEvidence(root, grant));
  check(hash(readBytes(path.join(root, "runner-host.mjs"), 262144, { ownerOnly: true })) === pin &&
    host.grant === grantDigest(loadGrant(root)) && host.project === grant.project &&
    host.vault === port.binding.vault && host.grant === grantDigest(grant));
  verifyTimeAndPause(root, grant, host.grant, Date.now, ctx.receipt);
  if (key) assertTickAllowed(root, grant.project, key, wave.members.map(m => m.change_id));
  else assertDecisionAllowsWave(root, grant.project, Date.now());
}

async function authorize(ctx, wave, operation, key) {
  controls(ctx, wave, key);
  const reply = await observe(ctx, { operation, project: ctx.grant.project, nonce: randomUUID(),
    wave: wave.wave_ordinal, grant_sha256: ctx.host.grant, ...(key && { change_id: key }) });
  controls(ctx, wave, key);
  return reply;
}

export async function wrapperContext(root, slot, pin, state) {
  const host = await verifiedHost(root, pin);
  const grant = loadGrant(root);
  const wave = readCheckpoint(root, "wave", slot.wave_id);
  const member = wave.members.find(m => m.change_id === slot.change_id);
  const authorizeWork = async () => {
    const until = mono() + 90000;
    let guard;
    while (!(guard = await acquireTick(state, "portfolio"))) {
      check(mono() < until);
      await wait(100);
    }
    try {
      await revalidate(guard);
    } finally { await guard.release(); }
  };
  const revalidate = async guard => {
    const port = await portfolio(root, state, grant, pin);
    const ctx = { host, grant, port, pin, root, guard };
    const reply = await authorize(ctx, wave, slot.tick.operation, slot.change_id);
    check(reply.cost === slot.tick.cost && reply.timeout_ms === slot.tick.timeout_ms);
    const live = readCheckpoint(root, "slot", slot.change_id);
    check(live.launch_id === slot.launch_id && !live.tick.hold && live.state !== "exited" &&
      Date.now() < Date.parse(live.deadline_at) && equal(wave, readCheckpoint(root, "wave", slot.wave_id)));
    inspectDiff(member, live, path.join(root, slot.change_id), live.tick.recovered && "verify");
    check(equal(reservation(member).scope_paths, member.scope_paths));
    controls(ctx, wave, slot.change_id);
  };
  await authorizeWork();
  return { host, member, authorize: authorizeWork };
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

async function dispatch(ctx, wave, m) {
  const { root, grant, port, lease } = ctx;
  const key = m.change_id;
  const candidate = reservation(m);
  const other = port.active.filter(({ entry }) => entry.project !== grant.project ||
    entry.wave_id !== wave.wave_id || entry.change_id !== key);
  check(equal(candidate.scope_paths, m.scope_paths) && disjoint(candidate, other.map(a => a.entry)));
  const slot = await move(ctx, wave, m);
  if (slot.tick?.hold || ["running", "launching"].includes(slot.state)) return slot.tick?.hold ? "held" : "running";

  const rows = port.data.reservations.filter(row => row.launch_id !== slot.launch_id);
  if (rows.length !== port.data.reservations.length) {
    check(slot.tick.consumed);
    await authorize(ctx, wave, "tick-release", key);
    updateLedger(ctx, wave, key, rows);
  }
  check(rows.length < port.config.max_drivers);
  const derived = inspectMember(root, wave, m, { grant_id: grant.grant_id, ordinal: wave.wave_ordinal,
    active: true, digest: grantDigest(grant) });
  const recovery = derived.action === "inspect-and-recover";
  const operation = recovery ? slot.tick?.operation : derived.action;
  if (!["phase1-propose", "phase2-apply", "run-gates", "dispatch-review", "review-fix"].includes(operation)) {
    if (derived.state === "hold" && slot.tick && !slot.tick.hold) requestHold(root, grant.project, slot, "inspection");
    return "held";
  }
  const reply = await authorize(ctx, wave, operation, key);
  check(slot.attempts < m.max_attempts && slot.spend + reply.cost <= m.max_spend);
  try { inspectDiff(m, slot, path.join(root, key), recovery); }
  catch {
    if (slot.tick) requestHold(root, grant.project, slot, "scope");
    return "held";
  }
  const launched = intent(slot, operation, reply.cost, reply.timeout_ms, lease.here, recovery);
  const entry = { ...reservation(m), project: grant.project, grant_id: grant.grant_id, wave_id: wave.wave_id,
    launch_id: launched.launch_id };
  await authorize(ctx, wave, "tick-reserve", key);
  fs.mkdirSync(launchDir(root, launched), { mode: 0o700 });
  controls(ctx, wave, key);
  persist(root, launched);
  updateLedger(ctx, wave, key, [...rows, entry]);
  port.active.push({ entry, slot: launched });
  const final = await authorize(ctx, wave, operation, key);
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
    ctx.port = await portfolio(root, state, grant, pin);
    ctx.guard = guard;
    const { max_waves, receipt } = effectiveBounds(root, grant, grantDigest(grant));
    ctx.receipt = receipt;
    const position = tickPosition(root, grant, max_waves) ?? { wave: 1 };
    if (position.exhausted) return { status: "exhausted" };
    const wave = position.current ?? await admit(ctx, position);
    if (!wave) return { status: "idle" };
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
      slots.push({ change_id: member.change_id, status });
    }
    return { status: slots.every(s => s.status === "held") ? "held" : "observed", slots };
  } finally { await guard.release(); }
}

export async function runTick(root, pin, state) {
  const lease = await acquireTick(root);
  if (!lease) return { status: "busy" };
  const signal = AbortSignal.timeout(90000);
  try {
    let grant;
    try { grant = loadGrant(root); } catch { /* Reap even without a readable grant. */ }
    const getHost = async () => {
      const host = await boundedTurn(AbortSignal.timeout(5000), () => verifiedHost(root, pin));
      check(grant && host.grant === grantDigest(grant) && host.project === grant.project);
      return host;
    };
    let failed = false;
    for (const key of slotKeys(root)) {
      lease.verifyOwner();
      try {
        const slot = readCheckpoint(root, "slot", key);
        await reap(root, slot, lease.here, grant?.project, getHost);
        if (slot.tick?.hold === "clock-rollback") failed = true;
      } catch { failed = true; }
    }
    check(!failed && grant);
    verifyTimeAndPause(root, grant, grantDigest(grant), Date.now);
    const host = await getHost();
    return await act({ root, grant, host, lease, state, pin, signal });
  } catch {
    return { status: "held" };
  } finally { await lease.release(); }
}
