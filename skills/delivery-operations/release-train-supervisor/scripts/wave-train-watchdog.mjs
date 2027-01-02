#!/usr/bin/env node
import { readCheckpoint } from "./runner-custody.mjs";
import { coreRecoveryPane } from "./herdr-core-launch.mjs";
import { orcaRecoveryPane } from "./orca-driver-adapter.mjs";
import { acquireTick, statusPosition } from "./runner-tick.mjs";
import { randomUUID } from "node:crypto";
import { lstatSync, mkdirSync, readdirSync, realpathSync, rmdirSync, unlinkSync } from "node:fs";
import { createServer } from "node:http";
import { hostname } from "node:os";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { prepareTickPush, finishTickPush, reconcileAttention, assertTickAllowed, assertDecisionAllowsWave, waveProjectKey } from "./decision-gate-bridge.mjs";
import { requireValid as need } from "./pipeline-schema.mjs";
import { privateRecordsRoot, readBytes, parseRecordJson, readPrivateJson,
  verifyPrivateDirectory, publishBytes, sameNode } from "./record-io.mjs";
import { grantDigest } from "./wave-train-lifecycle.mjs";
import { effectiveBounds, verifyTimeAndPause } from "./wave-train-extensions.mjs";
import { hash } from "./wave-recap-proof.mjs";
import { diagnosticLaunch, boundedTurn, execute, internalEnvironment, withProgress, processStartMs, uuidPattern } from "./agent-adapters.mjs";
import { hostBytes, loadTickGrant, observe, put, verifiedHost, wavePolicy } from "./wave-train-runner.mjs";
import { checkPipeline, configuration, globalRoot } from "./pipeline-resolve.mjs";
import { watchIssue, watchPull } from "./pr-watch-snapshot.mjs";

const bounded = action => boundedTurn(AbortSignal.timeout(10000), action);
const script = fileURLToPath(import.meta.url);
const runner = fileURLToPath(new URL("./wave-train-runner.mjs", import.meta.url));
const exists = file => lstatSync(file, { throwIfNoEntry: false });
const sha = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const statuses = ["idle", "live", "held", "started", "backoff", "suspect"];
const canonical = directory => path.isAbsolute(directory) && realpathSync.native(directory) === directory &&
  lstatSync(directory).isDirectory();

async function exclusive(directory, action) {
  mkdirSync(directory, { mode: 0o700 });
  const identity = verifyPrivateDirectory(directory);
  try { return await action(); }
  finally {
    need(sameNode(identity, verifyPrivateDirectory(directory)), "Changed patrol guard");
    rmdirSync(directory);
  }
}

function validate(entries) {
  need(Array.isArray(entries) && entries.length <= 128, "Invalid registry");
  const projects = new Set();
  const roots = new Set();
  for (const row of entries) {
    need(row && typeof row.project === "string" && waveProjectKey.test(row.project) && row.project !== "wiki" &&
      !projects.has(row.project) && !roots.has(row.root) && sha(row.host_sha256) && sha(row.grant_sha256) &&
      (row.global_config_root === undefined || (typeof row.global_config_root === "string" &&
        (row.explicit_root === false ? path.resolve(row.global_config_root) : globalRoot(row.global_config_root)) === row.global_config_root)) &&
      (row.explicit_root === undefined || typeof row.explicit_root === "boolean") &&
      [row.root, row.vault, ...(row.bus === undefined ? [] : [row.bus])].every(value =>
        typeof value === "string" && path.isAbsolute(value) && path.resolve(value) === value) &&
      statuses.includes(row.status) && Array.isArray(row.restarts) && row.restarts.length <= 3 &&
      row.restarts.every(time => Number.isSafeInteger(time) && time > 0) &&
      (row.suspect === undefined || sha(row.suspect)) &&
      Object.keys(row).every(key => ["project", "root", "vault", "bus", "host_sha256", "grant_sha256",
        "status", "restarts", "suspect", "global_config_root", "explicit_root"].includes(key)), "Invalid enrollment");
    projects.add(row.project);
    roots.add(row.root);
  }
  return entries;
}

function registryRoot(file) {
  need(path.basename(file) === "registry.json" && path.resolve(file) === file, "Expected private registry.json");
  const root = privateRecordsRoot(path.dirname(file));
  if (process.platform !== "win32") need((lstatSync(root).mode & 0o777) === 0o700, "Expected mode 0700");
  return root;
}

export function readRegistry(file, missing = false) {
  registryRoot(file);
  const bytes = readBytes(file, 2097152, { missing, ownerOnly: true });
  return validate(bytes ? parseRecordJson(bytes) : []);
}

async function transaction(file, create, action) {
  const root = registryRoot(file);
  const identity = verifyPrivateDirectory(root);
  return exclusive(file + ".update", async () => {
    const rows = readRegistry(file, create);
    const save = () => {
      need(sameNode(identity, verifyPrivateDirectory(root)), "State directory changed");
      put(file, validate(rows), true);
    };
    return action(rows, save);
  });
}

function projectControls(row) {
  const { root, project, vault, bus } = row;
  need(privateRecordsRoot(root) === root && canonical(vault) && (!bus || canonical(bus)), "Root drift");
  const grant = loadTickGrant(root);
  need(grant.project === project && grantDigest(grant) === row.grant_sha256, "Approval mismatch");
  hostBytes(root, row.host_sha256, grant);
  verifyTimeAndPause(root, grant, row.grant_sha256, Date.now);
  const position = statusPosition(root, grant, effectiveBounds(root, grant, row.grant_sha256).max_waves);
  need(!position?.exhausted && !exists(path.join(root, "runner.lock")) &&
    !exists(path.join(root, "watchdog.pending.json")), "Outstanding or inactive custody");
  return { grant, wave: position?.wave ?? 1, current: position?.current };
}

function controls(row) {
  const context = projectControls(row);
  assertDecisionAllowsWave(row.root, row.project, Date.now());
  return context;
}

function checkPolicy(ctx) {
  if (ctx.current) wavePolicy(ctx.root, ctx.current, ctx.host);
  else checkPipeline(ctx);
}

async function bind(row, reconciliation = false, patrolMode = false) {
  const context = patrolMode ? projectControls(row) : controls(row);
  const host = await bounded(() => verifiedHost(row.root, row.host_sha256,
    row.explicit_root === false ? undefined : row.global_config_root, row.global_config_root));
  need(["herdr", "orca", "antigravity"].includes(host.adapter) && Array.isArray(host.pipelines) &&
    host.pipelines.every(sha) && host.project === row.project && host.vault === row.vault && host.watch?.bus === row.bus &&
    host.grant === row.grant_sha256, "Project binding changed");
  const global_config_root = row.explicit_root === false ? undefined : row.global_config_root;
  const enrolledRoot = row.global_config_root;
  const config = configuration(global_config_root, host.policy_required, enrolledRoot);
  need(!row.global_config_root || row.global_config_root === config.root, "Enrolled root drift");
  const ctx = { ...context, root: row.root, config, host: { ...host, global_config_root, enrolledRoot, host_sha256: row.host_sha256 } };
  if (patrolMode && host.stallGuard === undefined) controls(row);
  checkPolicy(ctx);
  return ctx;
}

export async function enroll(file, binding, remove = false, automatic = false) {
  return transaction(file, !remove, async (rows, save) => {
    const index = rows.findIndex(row => row.project === binding.project);
    const previous = rows[index];
    if (remove) {
      need(previous && previous.root === binding.root, "Unknown enrollment");
      rows.splice(index, 1);
    } else {
      const row = { ...binding, global_config_root: configuration(binding.global_config_root).root,
        explicit_root: binding.global_config_root !== undefined || Boolean(process.env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT),
        restarts: previous?.restarts ?? [], status: "idle" };
      validate([row]);
      if (previous) {
        need(previous.root === row.root && previous.vault === row.vault && previous.bus === row.bus &&
          (!automatic || (previous.host_sha256 === row.host_sha256 && previous.grant_sha256 === row.grant_sha256 &&
            (previous.global_config_root ?? globalRoot()) === row.global_config_root)),
        "Explicit re-enrollment required");
        if (automatic && exists(path.join(row.root, "runner.lock"))) {
          await bind(previous, true);
          return { project: binding.project, enrolled: true };
        }
        need(!exists(path.join(row.root, "runner.lock")) && !exists(path.join(row.root, "watchdog.pending.json")),
          "Outstanding custody");
      }
      await bind(row, automatic);
      rows.splice(index < 0 ? rows.length : index, previous ? 1 : 0, row);
    }
    save();
    return { project: binding.project, enrolled: !remove };
  });
}

function currentAdmission(target, comments) {
  const decisions = [];
  for (const row of comments) {
    if (!target.trusted_approvers.some(pin =>
      pin.login === row.user?.login?.toLowerCase() && pin.id === row.user?.id)) continue;
    const tuple = /^\/(wave-admit|hold) evidence=[a-f0-9]{64} brief=[a-f0-9]{64} policy=[a-f0-9]{64} rev=([1-9]\d*)(?: security-ack=[a-f0-9]{64})?$/.exec(row.body);
    const time = Date.parse(row.created_at);
    need(tuple && Number.isSafeInteger(Number(tuple[2])) && row.created_at === row.updated_at &&
      Number.isFinite(time) && ["OWNER", "MEMBER", "COLLABORATOR"].includes(row.author_association) &&
      Number.isSafeInteger(row.id) && row.id > 0, "Issue admission hold");
    decisions.push({ id: row.id, admit: tuple[1] === "wave-admit", revision: Number(tuple[2]), time });
  }
  if (!decisions.length) return;
  decisions.sort((a, b) => b.revision - a.revision || b.time - a.time);
  const [current, ...previous] = decisions;
  need(current.admit && previous.every(row => current.revision > row.revision &&
    (row.admit ? current.time >= row.time : current.time > row.time)), "Issue admission hold");
  return current.id;
}

export async function observations(host, transport, ctx = {}) {
  const watch = host.watch ?? {};
  const events = [];
  need([watch.issues, watch.pulls].every(list => list === undefined || (Array.isArray(list) && list.length <= 20)),
    "Unbounded watch targets");
  for (const target of watch.issues ?? []) {
    need(Array.isArray(target.trusted_approvers) && target.trusted_approvers.length &&
      target.trusted_approvers.every(pin => typeof pin.login === "string" && /^[a-z0-9-]+$/.test(pin.login) &&
        Number.isSafeInteger(pin.id) && pin.id > 0), "Unverified approvers");
    const comments = await withProgress(ctx, "watch:issue", 45000, () => watchIssue(target, transport));
    const comment = currentAdmission(target, comments);
    if (comment) {
      need(await withProgress(ctx, "watch:admission", 10000,
        () => bounded(() => watch.admission(target, comment))) === true, "Issue admission hold");
      events.push({ action: "resume", repository: target.repository, number: target.number, comment });
    }
  }
  for (const target of watch.pulls ?? []) {
    const action = await withProgress(ctx, "watch:pull", 45000, () => watchPull(target, transport));
    if (action) events.push({ action, repository: target.repository, number: target.number, head: target.head });
  }
  return events;
}

// Do not hold registry.update while a tick acquires portfolio custody.
const opaque = value => typeof value === "string" && /^[a-z0-9._:-]{1,128}$/i.test(value);
const instant = value => Number.isSafeInteger(value) && value >= 0;
const inactive = ["idle", "done", "exited"];

function guardState(file, now) {
  const bytes = readBytes(file, 8192, { missing: true, ownerOnly: true });
  const state = bytes ? parseRecordJson(bytes) :
    { version: 1, reservations: [], sample: null, attempt: null, last: 0 };
  const exact = (record, keys) => record && Object.keys(record).sort().join(" ") === keys;
  const { sample, attempt, reservations } = state;
  need(exact(state, "attempt last reservations sample version") && state.version === 1 &&
    instant(state.last) && state.last <= now && Array.isArray(reservations) && reservations.length <= 3 &&
    reservations.every(time => instant(time) && time <= state.last) &&
    (sample === null || (exact(sample, "binding first nonce") && sha(sample.binding) &&
      instant(sample.first) && sample.first <= state.last && uuidPattern.test(sample.nonce))) &&
    (attempt === null || (sample && reservations.length && exact(attempt, "analyzer id stage successor") && uuidPattern.test(attempt.id) &&
      ["reserved", "analyzing", "analyzer-started", "starting", "acquiring", "enabling", "retiring"].includes(attempt.stage) &&
      (attempt.stage === "reserved" ? attempt.analyzer === null : opaque(attempt.analyzer)) &&
      (["reserved", "analyzing", "analyzer-started", "starting"].includes(attempt.stage) ? attempt.successor === null :
        opaque(attempt.successor) && attempt.successor !== attempt.analyzer))),
  "Unverified stall history");
  return state;
}

function recoveryMembers(row, ctx) {
  const live = projectControls(row);
  need(live.current && JSON.stringify(live.current) === JSON.stringify(ctx.current), "Frozen wave changed");
  checkPolicy(ctx);
  const members = live.current.members.map(member => member.change_id);
  const eligible = [];
  for (const key of members) {
    const file = path.join(row.root, key, "runner-slot.json");
    if (exists(file)) {
      const slot = readCheckpoint(row.root, "slot", key);
      need(slot.wave_id === live.current.wave_id, "Foreign slot");
      need(!["launching", "running"].includes(slot.state), "Driver in flight");
      if (slot.tick?.hold) continue;
    }
    try { assertTickAllowed(row.root, row.project, key, members); }
    catch (error) {
      if (["pending-decision-card", "decision-does-not-permit-continuation"].includes(error.decisionGateCode)) continue;
      throw error;
    }
    eligible.push(key);
  }
  need(eligible.length, "No eligible recovery peer");
  return eligible;
}

async function interactivePatrol(file, row, ctx, result) {
  const { stallGuard, adapter, localAlert } = ctx.host;
  need(ctx.current && stallGuard?.adapter === adapter, "Unbound interactive recovery");
  const lease = await acquireTick(row.root);
  need(lease, "Active tick");
  try {
    const verify = () => {
      lease.verifyOwner();
      need(!exists(file + ".update") && readRegistry(file).some(item =>
        JSON.stringify(item) === JSON.stringify(row)), "Enrollment changed");
      return recoveryMembers(row, ctx);
    };
    const route = localAlert?.adapter === adapter ? localAlert : undefined;
    Object.assign(result, reconcileAttention({ recordsRoot: row.root, project: row.project }, route));
    return await guardSupervisor(row, ctx.current.wave_id, stallGuard, verify,
      request => observe(ctx, request), Date.now, result.localAlertError);
  } finally { await lease.release(); }
}

function invalidateSample(root) {
  return withGuardState(root, Date.now, false, (state, save) => {
    if (state.sample && !state.attempt) {
      state.sample = null;
      save();
    }
  });
}

function withGuardState(root, clock, create, action) {
  need(privateRecordsRoot(root) === root, "Unsafe stall root");
  const dir = path.join(root, "stall-guard");
  if (!create && !exists(dir)) return;
  if (!exists(dir)) mkdirSync(dir, { mode: 0o700 });
  const directory = verifyPrivateDirectory(dir);
  need(process.platform === "win32" || (directory.mode & 0o7777n) === 0o700n, "Unsafe stall directory");
  return exclusive(path.join(dir, "patrol.lock"), async () => {
    const file = path.join(dir, "guard.json");
    const state = guardState(file, clock());
    const save = () => {
      need(sameNode(directory, verifyPrivateDirectory(dir)), "Stall directory changed");
      state.last = clock();
      put(file, state, true);
    };
    return action(state, save, dir);
  });
}

// Called with an authenticated host and frozen membership proof. A failed
// launch remains reserved until the host proves the entire attempt absent.
export async function guardSupervisor(row, wave, route, verify, observeLive, clock = Date.now, localAlertError) {
  const { root, project, host_sha256, grant_sha256 } = row;
  need(privateRecordsRoot(root) === root && ["herdr", "orca"].includes(route.adapter), "Unknown recovery route");
  return withGuardState(root, clock, true, async (state, save, dir) => {
    const reset = () => {
      if (!state.attempt) {
        state.sample = null;
        save();
      }
      return "held";
    };
    const adapter = route.adapter;
    const validPane = adapter === "herdr" ? coreRecoveryPane : orcaRecoveryPane;
    let frozen;
    const check = () => {
      const members = verify();
      need(Array.isArray(members) && members.length > 0, "No verified members");
      frozen ??= JSON.stringify(members);
      need(JSON.stringify(members) === frozen, "Eligible peers changed");
      return members;
    };
    const request = async stage => {
      const members = check();
      const challenge = { operation: "supervisor-recovery", stage, project, wave, host_sha256, grant_sha256,
        nonce: randomUUID(), attempt: state.attempt?.id ?? "", analyzer_pane: state.attempt?.analyzer ?? "",
        successor_pane: state.attempt?.successor ?? "", members_sha256: hash(JSON.stringify(members)) };
      const start = clock();
      const reply = await bounded(() => observeLive(challenge));
      need(Object.entries(challenge).every(([key, value]) => reply[key] === value) &&
        reply.evidence_verified === true && (stage === "observe" || reply.trigger_authorized === true) &&
        instant(reply.observed_at) && reply.observed_at >= start &&
        reply.observed_at <= clock() && start >= state.last &&
        challenge.members_sha256 === hash(JSON.stringify(check())), "Stale recovery evidence");
      const owner = reply.supervisor;
      need(owner?.verified === true && owner.caller === false && owner.role === "supervisor" && owner.agent === "agy" &&
        [owner.pane, owner.boot, owner.start, owner.progress].every(opaque) &&
        typeof owner.placement === "string" && owner.placement.length > 0 && owner.placement.length <= 256 &&
        Number.isSafeInteger(owner.pid) && owner.pid > 0 && owner.waitsVerified === true &&
        owner.driverActive === false && instant(owner.monitorUntil) && owner.monitorUntil <= start &&
        owner.resumed === false && owner.terminationFailed === false && inactive.includes(owner.status),
      "Unconfirmed stall");
      const binding = hash(JSON.stringify([project, wave, host_sha256, grant_sha256, members, adapter,
        owner.pane, owner.placement, owner.pid, owner.boot, owner.start, owner.progress]));
      return { reply, owner, binding, members };
    };
    try {
      const { reply, owner, binding, members } = await request("observe");
      const now = reply.observed_at;
      if (state.attempt) {
        if (reply.attemptAbsent === true && reply.noEffects === true && reply.custodyClear === true) {
          state.attempt = null;
          return reset();
        }
        need(state.sample.binding === binding && ["analyzing", "analyzer-started"].includes(state.attempt.stage),
          "Reconcile interrupted recovery");
      } else {
        const previous = state.sample;
        need(!previous || (previous.nonce !== reply.nonce && now > state.last), "Repeated observation");
        // An alert failure invalidates earlier evidence. Stable delivery outages
        // still permit independent confirmation for the same eligible peers.
        const observation = hash(JSON.stringify([binding, owner.status, localAlertError]));
        const first = previous?.binding === observation && now - state.last <= 420000 ? previous.first : now;
        state.sample = { binding: observation, first, nonce: reply.nonce };
        save();
        if (now - first < 360000) return "observed";
        const reserve = await request("reserve");
        need(reserve.binding === binding && reserve.owner.status === owner.status, "Supervisor changed");
        const time = clock();
        state.reservations = state.reservations.filter(t => time - t < 900000);
        need(row.restarts.every(t => t <= time) &&
          row.restarts.filter(t => time - t < 900000).length + state.reservations.length < 3, "Restart cap");
        const id = randomUUID();
        const snapshot = id + ".json";
        diagnosticLaunch(route.sandbox, id, snapshot);
        state.sample.binding = binding;
        state.reservations.push(time);
        state.attempt = { id, stage: "reserved", analyzer: null, successor: null };
        save();
        const evidence = { version: 1, adapter, status: owner.status, first, observed: now,
          eligible: members.length, identity: binding, attempts: state.reservations.length };
        need(Buffer.byteLength(JSON.stringify(evidence)) < 8192, "Oversized diagnostic");
        const snapshotHash = put(path.join(dir, snapshot), evidence);
        const live = await request("diagnose");
        need(live.binding === binding && live.owner.status === owner.status, "Changed launch evidence");
        need(hash(readBytes(path.join(dir, snapshot), 8192, { ownerOnly: true })) === snapshotHash, "Changed snapshot");
        const launch = diagnosticLaunch(route.sandbox, id, snapshot);
        const launched = await bounded(() => route.launch({ ...launch,
          placement: owner.placement, outliveParent: adapter === "herdr" }));
        need(launched.attempt === id && opaque(launched.pane) && launched.pane !== owner.pane, "Unverified analyzer");
        state.attempt.analyzer = launched.pane;
        state.attempt.stage = "analyzing";
        save();
      }
      const attempt = state.attempt;
      const inspect = async (stage, successor = false, exclusive = false) => {
        const live = await request(stage);
        const { analyzer, successor: next } = live.reply;
        const prior = live.owner;
        const owned = (pane, expected) => pane?.pane === expected && pane.visible === true &&
          pane.owned === true && pane.agent === "agy" && validPane(pane, owner.placement);
        need(binding === live.binding && owned(analyzer, attempt.analyzer) &&
          analyzer.contained === true && analyzer.violations === 0,
        "Unverified diagnostic result");
        if (attempt.stage === "analyzing") {
          need(analyzer.activeTurn === true, "Unverified diagnostic startup");
          attempt.stage = "analyzer-started";
          save();
        }
        if (stage === "replace" && analyzer.complete === false) return false;
        need(analyzer.complete === true, "Unverified diagnostic completion");
        need(prior.exited === true && prior.treeEmpty === true && ["released", "fenced"].includes(prior.custody) &&
          prior.gitVerified === true && prior.githubVerified === true, "Unverified predecessor exit or reconciliation");
        if (successor) need(owned(next, attempt.successor) && next.activeTurn === true && (!exclusive || next.exclusive === true),
          "Unverified successor");
        return true;
      };
      if (!await inspect("replace")) return "held";
      attempt.stage = "starting";
      save();
      check();
      const launched = await bounded(() => route.launch({ role: "successor", visible: true,
        placement: owner.placement, outliveParent: adapter === "herdr", attempt: attempt.id, dispatch: false, readOnly: true }));
      need(launched.attempt === attempt.id && opaque(launched.pane) &&
        ![owner.pane, attempt.analyzer].includes(launched.pane), "Ambiguous successor");
      attempt.successor = launched.pane;
      attempt.stage = "acquiring";
      save();
      await inspect("acquire", true);
      const target = { attempt: attempt.id, pane: attempt.successor };
      check();
      const lease = await bounded(() => route.acquire({ ...target }));
      need(lease?.exclusive === true && lease.attempt === attempt.id && lease.pane === target.pane,
        "No exclusive successor custody");
      attempt.stage = "enabling";
      save();
      await inspect("enable", true, true);
      need(await bounded(() => route.enable({ ...target, members: check() })) === true, "Activation unverified");
      attempt.stage = "retiring";
      save();
      await inspect("retire", true, true);
      check();
      need(await bounded(() => route.retire({ attempt: attempt.id, pane: owner.pane, pid: owner.pid,
        start: owner.start, boot: owner.boot, placement: owner.placement })) === true, "Retirement unverified");
      state.attempt = null;
      state.sample = null;
      save();
      return "recovered";
    } catch (error) {
      reset();
      throw error;
    }
  });
}

async function pushAfterPatrol(file, row, runtime) {
  try {
    const grant = loadTickGrant(row.root);
    need(readRegistry(file).some(live => JSON.stringify(live) === JSON.stringify(row)) &&
      grant.project === row.project && grantDigest(grant) === row.grant_sha256, "Patrol custody changed");
    const context = await prepareTickPush(row.root, grant, row.host_sha256, row.vault);
    return await finishTickPush(context, runtime);
  } catch { return { pushAlertError: "unverified-push-custody" }; }
}

export async function patrol(file, runtime = {}) {
  const rows = readRegistry(file);
  const results = [];
  for (const row of rows) {
    let status = "held";
    const attention = {};
    try {
      const now = Date.now();
      const selected = runtime.global_config_root ?? process.env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT;
      need(!selected || !row.global_config_root || globalRoot(selected) === row.global_config_root, "Root drift");
      need(!["held", "suspect", "backoff"].includes(row.status) &&
        row.restarts.every(time => time <= now) && row.restarts.filter(time => now - time < 900000).length < 3,
      "Recovery hold");
      const ctx = await bind(row, false, true);
      if (ctx.host.stallGuard !== undefined) {
        status = await interactivePatrol(file, row, ctx, attention);
        continue;
      }
      const events = await observations(ctx.host, runtime.transport, ctx);
      const reply = await observe(ctx, { operation: "watchdog-tick", project: row.project, nonce: randomUUID(),
        grant_sha256: row.grant_sha256, wave: ctx.wave, observations_sha256: hash(JSON.stringify(events)) });
      need(reply.evidence_verified === true && controls(row).wave === ctx.wave &&
        JSON.stringify(readRegistry(file)) === JSON.stringify(rows), "Changed patrol evidence");
      checkPolicy(ctx);
      const args = [runner, "tick", "--once", "--json", "--records-root", row.root,
        "--host-sha256", row.host_sha256, "--global-config-root", ctx.config.root];
      const env = { ...internalEnvironment(row.root), STATE_ROOT: path.dirname(file),
        OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT: ctx.config.root };
      const data = await (runtime.execute ?? execute)(process.execPath, args, { cwd: row.root, env, timeout: process.platform === "win32" ? 290000 : 110000 });
      const result = parseRecordJson(Buffer.from(data));
      if (["idle", "observed", "busy", "exhausted", "settled"].includes(result.status)) status = result.status;
      if (["local-alert-failed", "local-alert-clear-failed", "card-expired"].includes(result.localAlertError)) {
        attention.localAlertError = result.localAlertError;
      }
    } catch {
      try { await invalidateSample(row.root); }
      catch { /* Unsafe or busy history remains held. */ }
    } finally {
      Object.assign(attention, await pushAfterPatrol(file, row, runtime));
      results.push({ project: row.project, status, ...attention });
    }
  }
  return summary(results);
}

function summary(rows) {
  return rows.map(({ project, status, localAlertError, pushAlertError }) => ({
    ...(pushAlertError && { pushAlertError }),
    ...(localAlertError && { localAlertError }),
    project: /(?:^sk-|token|password|secret|credential|[a-f0-9]{32})/i.test(project) ?
      "project-" + hash(project).slice(0, 12) : project, status,
  }));
}

function discoveryPaths(file, id, create = false) {
  need(typeof id === "string" && uuidPattern.test(id), "Invalid instance");
  const root = registryRoot(file);
  const directory = path.join(root, "discovery");
  if (create && !exists(directory)) mkdirSync(directory, { mode: 0o700, recursive: true });
  const stat = verifyPrivateDirectory(directory);
  if (process.platform !== "win32") need((stat.mode & 0o7777n) === 0o700n, "Unsafe discovery directory");
  return { target: path.join(directory, id + ".json"), anchor: path.join(root, id + ".boot") };
}

function discoveryRecord(file, id) {
  const { target, anchor } = discoveryPaths(file, id);
  const stat = lstatSync(target, { bigint: true });
  const bytes = readBytes(target, 1024, { ownerOnly: true });
  need(sameNode(stat, lstatSync(target, { bigint: true })) &&
    (process.platform === "win32" || (stat.mode & 0o7777n) === 0o600n), "Unsafe discovery file");
  const row = parseRecordJson(bytes);
  const port = typeof row?.address === "string" &&
    /^http:\/\/(?:127\.0\.0\.1|\[::1\]|localhost):([1-9]\d{0,4})$/.exec(row.address);
  need(Object.keys(row).length === 5 && row.instance_id === id && row.protocol_version === 1 &&
    Number.isInteger(row.pid) && row.pid > 0 && row.pid <= 2147483647 &&
    Number.isSafeInteger(row.process_start_ms) && row.process_start_ms > 0 &&
    row.process_start_ms <= Date.now() && port && Number(port[1]) <= 65535, "Invalid discovery record");
  return { row, target, anchor, stat, bytes };
}

function removeDiscovery(file, original) {
  const current = discoveryRecord(file, original.row.instance_id);
  need(sameNode(current.stat, original.stat) && current.bytes.equals(original.bytes), "Discovery changed");
  unlinkSync(current.target);
  if (original.boot && exists(current.anchor) &&
      readBytes(current.anchor, 64, { ownerOnly: true }).equals(original.boot)) unlinkSync(current.anchor);
}

export function readDiscovery(file, id, { prune = false, inspect = processStartMs } = {}) {
  const record = discoveryRecord(file, id);
  const classify = () => {
    try {
      const current = inspect(record.row.pid);
      if (current === null) {
        if (exists(record.anchor)) record.boot = readBytes(record.anchor, 64, { ownerOnly: true });
        return "stale";
      }
      const { process_start_ms: start, tolerance, anchor } = current;
      if (!Number.isSafeInteger(start) || start <= 0 || start > Date.now() ||
          !Number.isSafeInteger(tolerance) || tolerance <= 0) return "held";
      if (Math.abs(start - record.row.process_start_ms) <= tolerance) return "live";
      if (anchor !== undefined) {
        record.boot = readBytes(record.anchor, 64, { ownerOnly: true });
        if (!sha(anchor) || !record.boot.equals(Buffer.from(anchor))) return "held";
      }
      return "stale";
    } catch { return "held"; }
  };
  const status = classify();
  if (status === "live") return { status, ...record.row };
  if (prune && status === "stale") {
    if (classify() !== "stale") return { status: "held" };
    removeDiscovery(file, record);
  }
  return { status };
}

function advertise(server, file, address) {
  const id = randomUUID();
  const { target, anchor } = discoveryPaths(file, id, true);
  const { process_start_ms, anchor: stamp } = processStartMs(process.pid);
  const origin = address === "::1" ? "[::1]" : address;
  const bytes = Buffer.from(JSON.stringify({ instance_id: id, pid: process.pid, process_start_ms,
    protocol_version: 1, address: "http://" + origin + ":" + server.address().port }));
  const boot = stamp && Buffer.from(stamp);
  if (boot) publishBytes(anchor, boot);
  publishBytes(target, bytes);
  const record = discoveryRecord(file, id);
  need(record.bytes.equals(bytes), "Publication changed");
  server.once("close", () => {
    try { removeDiscovery(file, { ...record, boot }); }
    catch { /* Leave unverifiable records for private inspection. */ }
  });
}

export function statusServer(file, address, port = 0) {
  need(["127.0.0.1", "::1"].includes(address) && Number.isInteger(port) && port >= 0 && port <= 65535,
    "Loopback only");
  registryRoot(file);
  const server = createServer((request, response) => {
    response.setHeader("Cache-Control", "no-store");
    if (request.method !== "GET") return response.writeHead(405).end();
    if (request.url !== "/api/v1/state") return response.writeHead(404).end();
    try {
      const body = JSON.stringify(summary(readRegistry(file)));
      response.writeHead(200, { "Content-Type": "application/json" }).end(body);
    } catch { response.writeHead(503).end(); }
  });
  server.once("listening", () => {
    try { advertise(server, file, address); }
    catch (error) {
      server.close();
      server.emit("error", error);
    }
  });
  return server.listen(port, address);
}

export function templates(registry, node = process.execPath, watchdogPath = script) {
  const windows = path.win32.isAbsolute(node) && !path.posix.isAbsolute(node);
  const native = windows ? path.win32 : path.posix;
  const drive = windows ? native.parse(node).root : "C:";
  const windowsRegistry = path.win32.join(drive, "REPLACE_STATE_ROOT", "registry.json");
  const example = windows ? windowsRegistry : "/REPLACE_STATE_ROOT/registry.json";
  const file = registry ?? (process.env.STATE_ROOT ? native.join(process.env.STATE_ROOT, "registry.json") : example);
  for (const value of [node, watchdogPath, file]) {
    need(native.isAbsolute(value) && !/[\x00-\x1f]/.test(value), "Expected absolute timer paths");
  }
  need(native.basename(file) === "registry.json", "Expected registry.json");
  const args = [node, watchdogPath, "--registry", file, "--once", "--json"];
  const unix = windows ? ["/REPLACE/node", "/REPLACE/wave-train-watchdog.mjs", "--registry",
    "/REPLACE_STATE_ROOT/registry.json", "--once", "--json"] : args;
  const task = windows ? args : [path.win32.join(drive, "REPLACE", "node.exe"),
    path.win32.join(drive, "REPLACE", "wave-train-watchdog.mjs"), "--registry", windowsRegistry, "--once", "--json"];
  const shell = value => "'" + value.replaceAll("'", "'\\''") + "'";
  const systemd = (value, index) => {
    // ExecStart expands environment variables only after the executable word.
    const escaped = value.replace(/["\\]/g, "\\$&").replaceAll("%", "%%");
    return '"' + (index === 0 ? escaped : escaped.replaceAll("$", "$&$&")) + '"';
  };
  const xml = value => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&apos;");
  const label = "com.openspec-delivery.wave-train-watchdog";
  const relative = "Library/LaunchAgents/" + label + ".plist";
  const domain = '"gui/$(id -u)" "$HOME/' + relative + '"';
  const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${label}</string>
  <key>ProgramArguments</key>
  <array>
${unix.map(value => "    <string>" + xml(value) + "</string>").join("\n")}
  </array>
  <key>StartInterval</key>
  <integer>60</integer>
  <key>RunAtLoad</key>
  <true/>
  <key>AbandonProcessGroup</key>
  <true/>
</dict>
</plist>
`;
  const winArg = value => '"' + value.replace(/(\\*)"/g, '$1$1\\"').replace(/\\+$/, "$&$&") + '"';
  return {
    instructions: "Preview only. Regenerate on the target OS with --registry and review absolute paths. " +
      "Replace every REPLACE path before separately authorizing installation. For systemd --user review loginctl enable-linger. " +
      "Use Job Object containment on Windows. Wake WSL2 from Task Scheduler before the Linux timer.",
    launchd: { path: "~/" + relative, plist, bootstrap: "launchctl bootstrap " + domain, bootout: "launchctl bootout " + domain },
    systemdUser: { service: "[Service]\nType=oneshot\nKillMode=process\nExecStart=" + unix.map(systemd).join(" "),
      timer: "[Timer]\nOnStartupSec=1min\nOnUnitInactiveSec=1min\nUnit=wave-train.service\n[Install]\nWantedBy=timers.target" },
    cron: "* * * * * " + unix.map(shell).join(" ").replaceAll("%", "\\%"),
    taskScheduler: { trigger: "Repeat every minute as the enrolled user, skip overlapping instances (IgnoreNew)",
      program: task[0], arguments: task.slice(1).map(winArg).join(" ") },
    herdrOrOrca: "In the qualified Supervisor session schedule one pass per minute under separate authority: " +
      (windows ? "& " + args.map(value => "'" + value.replaceAll("'", "''") + "'").join(" ") : args.map(shell).join(" ")),
  };
}

export async function watchdog(args) {
  const string = { type: "string" };
  const flag = { type: "boolean" };
  const { values, tokens } = parseArgs({ args, tokens: true, options: {
    "global-config-root": string, registry: string, enroll: flag, unenroll: flag, once: flag, json: flag, "install-service": flag,
    project: string, vault: string, "records-root": string, bus: string, "host-sha256": string,
    "grant-sha256": string, listen: string, port: string,
  } });
  need(tokens.length === Object.keys(values).length &&
    [values.once, values.enroll, values.unenroll, values["install-service"], values.listen].filter(Boolean).length === 1,
  "Choose one watchdog operation");
  if (values["install-service"]) return templates(values.registry);
  const file = values.registry ?? path.join(process.env.STATE_ROOT, "registry.json");
  if (values.once) return patrol(file, { global_config_root: values["global-config-root"] });
  if (values.listen) {
    const server = statusServer(file, values.listen, Number(values.port ?? 8787));
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.once("listening", resolve);
    });
    const close = () => server.close();
    for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, close);
    return { listening: values.listen };
  }
  return enroll(file, { global_config_root: values["global-config-root"], project: values.project, root: values["records-root"], vault: values.vault,
    bus: values.bus, host_sha256: values["host-sha256"], grant_sha256: values["grant-sha256"] }, values.unenroll);
}

if (process.argv[1] && path.resolve(process.argv[1]) === script) {
  watchdog(process.argv.slice(2)).then(result => console.log(JSON.stringify(result))).catch(() => {
    console.error("Watchdog held. Verify private bindings, authority, custody and pending updates.");
    process.exitCode = 1;
  });
}
