#!/usr/bin/env node
import { tickOwned } from "./runner-tick.mjs";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { lstatSync, mkdirSync, readdirSync, realpathSync, rmdirSync, unlinkSync } from "node:fs";
import { createServer } from "node:http";
import { hostname } from "node:os";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { assertDecisionAllowsWave, waveProjectKey } from "./decision-gate-bridge.mjs";
import { requireValid as need } from "./pipeline-schema.mjs";
import { privateRecordsRoot, readBytes, parseRecordJson, readPrivateJson,
  verifyPrivateDirectory, publishBytes, sameNode } from "./record-io.mjs";
import { grantDigest } from "./wave-train-lifecycle.mjs";
import { verifyTimeAndPause } from "./wave-train-extensions.mjs";
import { hash } from "./wave-recap-proof.mjs";
import { boundedTurn, hostTurn, withProgress, groupAbsent, processIdentity, processStartMs, uuidPattern, cancelWindowsTree } from "./agent-adapters.mjs";
import { childWaves, recoveryOwner, createLease, reconcileChildren, loadGrant, locate, observe, put, verifiedHost } from "./wave-train-runner.mjs";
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

function controls(row, reconciliation = false) {
  const { root, project, vault, bus } = row;
  need(privateRecordsRoot(root) === root && canonical(vault) && (!bus || canonical(bus)), "Root drift");
  const grant = loadGrant(root);
  need(grant.project === project && grantDigest(grant) === row.grant_sha256 &&
    hash(readBytes(path.join(root, "runner-host.mjs"), 262144, { ownerOnly: true })) === row.host_sha256,
  "Approval mismatch");
  verifyTimeAndPause(root, grant, row.grant_sha256, Date.now);
  const next = locate(root, grant);
  if (next.state) {
    const { state, folder } = next;
    need(state.schema_version === 1 && Number.isSafeInteger(state.generation) && state.generation > 0 &&
      sha(state.handover) && sha(state.pipeline) && state.effects && typeof state.effects === "object" &&
      hash(readBytes(path.join(folder, "handover.json"), 2097152)) === state.handover &&
      hash(readBytes(path.join(folder, "pipeline.json"), 262144)) === state.pipeline, "Invalid checkpoint");
    verifyTimeAndPause(root, grant, row.grant_sha256, Date.now, state.extension);
  }
  if (next.exhausted || next.stopped) {
    need(reconciliation && (next.state?.stage === "SETTLE" ||
      (next.state?.stage === "LOOP" && exists(path.join(root, "runner.lock")))), "Inactive train");
  }
  need(!next.state ||
    (next.state.grant === row.grant_sha256 && next.state.wave === next.wave && next.state.change), "Inactive wave");
  assertDecisionAllowsWave(root, project, Date.now(), next.state?.change);
  return { grant, ...next };
}

async function bind(row, reconciliation = false) {
  const context = controls(row, reconciliation);
  const host = await bounded(() => verifiedHost(row.root, row.host_sha256));
  need(["herdr", "orca", "antigravity"].includes(host.adapter) && Array.isArray(host.pipelines) &&
    host.pipelines.every(sha) && host.project === row.project && host.vault === row.vault && host.watch?.bus === row.bus &&
    host.grant === row.grant_sha256, "Project binding changed");
  const global_config_root = row.explicit_root === false ? undefined : row.global_config_root;
  const enrolledRoot = row.global_config_root;
  const config = configuration(global_config_root, host.policy_required, enrolledRoot);
  need(!row.global_config_root || row.global_config_root === config.root, "Enrolled root drift");
  const ctx = { ...context, root: row.root, config, host: { ...host, global_config_root, enrolledRoot, host_sha256: row.host_sha256 } };
  checkPipeline(ctx);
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

function queued(directory, suffix) {
  need(canonical(directory), "Missing queue");
  const files = readdirSync(directory, { withFileTypes: true }).filter(entry =>
    entry.name.endsWith(suffix) && !entry.name.startsWith("."));
  need(files.every(entry => entry.isFile()), "Unsafe queue");
  return files.length > 0;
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

async function permit(row, ctx, operation) {
  const reply = await observe(ctx, { operation, project: row.project, nonce: randomUUID(),
    grant_sha256: row.grant_sha256, wave: ctx.wave, change_id: ctx.state?.change ?? null });
  const fresh = controls(row, operation === "watchdog-recover");
  need(fresh.stopped === ctx.stopped && fresh.exhausted === ctx.exhausted && fresh.wave === ctx.wave &&
    fresh.state?.generation === ctx.state?.generation && reply.evidence_verified === true, "Stale patrol evidence");
  checkPipeline({ ...ctx, ...fresh });
}

function live(identity, inspect) {
  need(identity && sha(identity.start) && Number.isSafeInteger(identity.pid) && identity.pid > 1 &&
    identity.pid !== process.pid && Number.isSafeInteger(identity.group) && identity.group > 0, "Unknown identity");
  const current = inspect(identity.pid);
  if (current === null) return false;
  need(current?.start === identity.start && current.group === identity.group && current.pid === identity.pid, "PID reuse");
  return true;
}

function terminate(identity, tree) {
  if (tree && process.platform === "win32") {
    const marker = new Error("terminated");
    need(cancelWindowsTree({ pid: identity.pid, kill() {} }, marker) === marker, "Tree termination uncertain");
    return;
  }
  try { process.kill(tree ? -identity.group : identity.pid, "SIGKILL"); }
  catch (error) { if (error.code !== "ESRCH") throw error; }
}

async function stop(identity, tree, check, runtime) {
  const { inspect = processIdentity, kill = terminate, absent = groupAbsent } = runtime;
  if (tree) need(identity.group === identity.pid, "Shared process group");
  const remaining = () => live(identity, inspect) ||
    (tree && process.platform !== "win32" && !absent(identity.group));
  if (remaining()) {
    await check();
    if (remaining()) kill(identity, tree);
  }
  for (let count = 0; count < 25; count++) {
    if (!live(identity, inspect) && (!tree || absent(identity.group))) return;
    await wait(100);
  }
  throw new Error("Unconfirmed exit");
}

async function core(child, watch, check) {
  need(/^[a-f0-9-]{36}$/.test(child.attempt) && path.isAbsolute(child.cwd), "Unknown attempt");
  const read = async () => {
    const rows = await bounded(() => watch.terminals(child.attempt));
    const matches = rows.filter(row => row.labels?.attempt === child.attempt);
    const row = matches[0];
    need(matches.length === 1 && row.cwd === child.cwd && row.labels["herdr.space"] && row.id && row.address &&
      (!child.id || (row.id === child.id && row.address === child.address && row.labels["herdr.space"] === child.space)),
    "Unknown terminal custody");
    return row;
  };
  const initial = await read();
  const same = async () => {
    const row = await read();
    need(row.id === initial.id && row.address === initial.address &&
      row.labels["herdr.space"] === initial.labels["herdr.space"], "Terminal drift");
    return row;
  };
  if (initial.state === "live") {
    await check();
    need((await same()).state === "live" && await bounded(() => watch.terminateTerminal({ attempt: child.attempt,
      id: initial.id, address: initial.address, space: initial.labels["herdr.space"] })) === true, "Cleanup failed");
  }
  need(["finished", "exited", "failed", "killed"].includes((await same()).state), "Unverified terminal exit");
}

export async function recover(owner, row, host, check, runtime = {}) {
  const now = (runtime.clock ?? Date.now)();
  need(owner.machine === hash(hostname()) && Number.isSafeInteger(owner.progress_at) && owner.progress_at <= now &&
    Number.isSafeInteger(owner.sequence) && owner.sequence >= 0 && Number.isSafeInteger(owner.deadline) &&
    owner.deadline <= owner.progress_at + 86430000 && Object.hasOwn(owner, "child"), "Unknown lease");
  if (live(owner, runtime.inspect ?? processIdentity)) {
    const proof = hash(JSON.stringify(owner));
    if (owner.deadline >= now) {
      delete row.suspect;
      return "live";
    }
    if (row.suspect !== proof) {
      row.suspect = proof;
      return "suspect";
    }
    await stop(owner, false, check, runtime);
  }
  const child = owner.child;
  if (child !== null) {
    need(child && (!child.pending || (child.adapter === "codex" && child.attempt && child.cwd)), "Unknown child custody");
    if (child.adapter === "codex") await core(child, host.watch, check);
    else {
      need(["codex-direct", "codex-app-server"].includes(child.adapter), "Unknown Driver");
      await stop(child, true, check, runtime);
      if (process.platform === "win32" && !runtime.absent) {
        need(await bounded(() => host.watch.treeExited(child)) === true, "Unverified Windows tree exit");
      }
    }
  }
  delete row.suspect;
  return "recovered";
}

function launch(args, root) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd: root, detached: true, windowsHide: true, stdio: "ignore" });
    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolve();
    });
  });
}

function eventLedger(root, grant, events) {
  const file = path.join(root, "watchdog.events.json");
  const prior = readPrivateJson(file, 262144);
  need(prior === undefined || (sha(prior?.grant) && Array.isArray(prior.done) && prior.done.every(sha)),
    "Invalid observation ledger");
  const key = event => hash(JSON.stringify(event));
  const observed = new Set(events.map(key));
  const done = prior?.grant === grant ? prior.done.filter(id => observed.has(id)) : [];
  const save = () => put(file, { grant, done }, true);
  return { fresh: events.filter(event => !done.includes(key(event))), save,
    acknowledge(event) {
      done.push(key(event));
      save();
    } };
}

async function projectPass(row, save, runtime) {
  const { root, project } = row;
  need(privateRecordsRoot(root) === root, "Root drift");
  let ctx;
  const lock = path.join(root, "runner.lock");
  const pending = path.join(root, "watchdog.pending.json");
  const guard = path.join(root, "runner.acquire");
  const ownerFile = path.join(lock, "owner.json");
  const ticket = randomUUID();
  const result = await exclusive(guard, async () => {
    if (exists(path.join(root, "tick.lock")) || tickOwned(root, loadGrant(root))) return "tick-owned";
    const envRoot = process.env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT || undefined;
    const selected = runtime.global_config_root ?? envRoot;
    need(!selected || !row.global_config_root || globalRoot(selected) === row.global_config_root, "Patrol root drift");
    ctx = await bind({ ...row, global_config_root: row.global_config_root ?? selected,
      explicit_root: selected !== undefined ? true : row.explicit_root }, true);
    need(!ctx.state?.policyHold, "Operator settlement required");
    const terminal = ctx.exhausted || ctx.stopped;
    need(!exists(pending), "Outstanding launch");
    const now = Date.now();
    need(row.restarts.every(time => time <= now), "Clock drift");
    row.restarts = row.restarts.filter(time => now - time < 900000);
    const recovering = Boolean(exists(lock));
    if (!recovering && childWaves(root, ctx.grant).length) {
      await permit(row, ctx, "watchdog-recover");
      createLease(lock, ctx.host, row.host_sha256);
    }
    if (exists(lock)) {
      const identity = verifyPrivateDirectory(lock);
      let bytes = readBytes(ownerFile, 65536, { ownerOnly: true });
      const verify = () => {
        need(sameNode(identity, verifyPrivateDirectory(lock)) && readBytes(ownerFile, 65536, { ownerOnly: true }).equals(bytes),
          "Runner advanced");
      };
      const check = async () => {
        await permit(row, ctx, "watchdog-recover");
        verify();
      };
      const owner = parseRecordJson(bytes);
      need(owner.machine === hash(hostname()) && owner.project === project &&
        owner.host_sha256 === row.host_sha256 && owner.grant === row.grant_sha256, "Unbound lease");
      const waves = childWaves(root, ctx.grant, owner);
      for (const wave of waves) if (wave.wave === ctx.wave) ctx.state = wave.state;
      if (recovering) {
        if (terminal && live(owner, runtime.inspect ?? processIdentity)) return "live";
        const state = await recover(recoveryOwner(owner, waves), row, ctx.host, check, runtime);
        if (state !== "recovered") return state;
      } else need(owner.pid === process.pid && owner.child === null, "Lease changed");
      await check();
      await reconcileChildren(waves, ctx.host, identity, undefined, verify);
      await check();
      if (owner.child) {
        const released = { ...owner, child: null };
        put(ownerFile, released, true);
        bytes = Buffer.from(JSON.stringify(released) + "\n");
      }
      const repaired = locate(root, ctx.grant, identity);
      if (terminal) {
        need((repaired.stopped || repaired.exhausted) && repaired.state.stage === "LOOP" &&
          repaired.state.recap_disposition === "complete", "Incomplete terminal settlement");
      }
      verify();
      unlinkSync(ownerFile);
      rmdirSync(lock);
    }
    childWaves(root, ctx.grant);
    if (terminal) return "held";
    if (row.restarts.length >= 3) return "backoff";
    if (ctx.host.watch?.issues?.length || ctx.host.watch?.pulls?.length) await permit(row, ctx, "watchdog-poll");
    const events = await observations(ctx.host, runtime.transport);
    const briefs = queued(path.join(row.vault, "projects", project, "briefs", "next"), "");
    const bus = row.bus && queued(path.join(row.bus, "inbox", "incoming"), ".json");
    const ledger = eventLedger(root, row.grant_sha256, events);
    if (ctx.host.watch?.pulls || ctx.host.watch?.issues) ledger.save();
    if (!ctx.state && !briefs && !bus && !ledger.fresh.length) return "idle";
    if (ledger.fresh.length || bus) need(typeof ctx.host.watch?.lifecycle === "function", "Missing lifecycle binding");
    await permit(row, ctx, "watchdog-spawn");
    if (tickOwned(root, ctx.grant)) return "tick-owned";
    row.restarts.push(Date.now());
    row.status = "held";
    save();
    put(pending, { ticket, global_config_root: ctx.config.root, strict: ctx.config.strict, host: row.host_sha256, grant: row.grant_sha256, wave: ctx.wave,
      events: hash(JSON.stringify(events)), bus: Boolean(bus) });
    return "ready";
  });
  if (result !== "ready") return result;
  controls(row);
  await (runtime.launch ?? launch)([runner, "resume", "--records-root", root, "--host-sha256", row.host_sha256,
    ...(ctx.config.strict ? ["--global-config-root", ctx.config.root] : []),
    "--grant-sha256", row.grant_sha256, "--ticket", ticket, "--json"], root);
  return "started";
}

// Called only after the runner has atomically exchanged its launch ticket for
// the lease. A qualified host rechecks admission and the bound lane transition.
export async function reconcileEvents(ctx, ticket) {
  const { host, grant, root } = ctx;
  assertDecisionAllowsWave(root, grant.project, Date.now(), ctx.state?.change);
  checkPipeline(ctx);
  need(!ctx.stopped && !ctx.exhausted && grantDigest(grant) === ticket.grant &&
    hash(readBytes(path.join(root, "runner-host.mjs"), 262144, { ownerOnly: true })) === ticket.host,
  "Patrol authority changed");
  const events = await observations(host, undefined, ctx);
  need(ticket.wave === ctx.wave && hash(JSON.stringify(events)) === ticket.events, "Observation changed");
  const ledger = eventLedger(root, ticket.grant, events);
  if (ticket.bus) {
    need(queued(path.join(host.watch.bus, "inbox", "incoming"), ".json"), "Bus changed");
    ledger.fresh.push({ action: "intake" });
  }
  for (const event of ledger.fresh) {
    const request = { operation: "watchdog-" + event.action, project: grant.project,
      nonce: randomUUID(), wave: ctx.wave, grant_sha256: ticket.grant, event_sha256: hash(JSON.stringify(event)) };
    const reply = await withProgress(ctx, "watch:observe", 4400, () => observe(ctx, request));
    assertDecisionAllowsWave(root, grant.project, Date.now(), ctx.state?.change);
    checkPipeline(ctx);
    need(reply.wiki_write_authority === true && reply.evidence_verified === true &&
      await hostTurn(ctx, "watch:lifecycle", signal => host.watch.lifecycle(event, request, signal)) === true,
    "Unverified lifecycle");
    if (event.action !== "intake") ledger.acknowledge(event);
  }
}

export async function patrol(file, runtime = {}) {
  return transaction(file, false, async (rows, save) => {
    for (const row of rows) {
      try {
        const original = row.restarts;
        const status = await projectPass(row, save, runtime);
        if (status === "tick-owned") {
          row.restarts = original;
          continue;
        }
        row.status = status;
      }
      catch { row.status = "held"; }
      save();
    }
    return summary(rows);
  });
}

function summary(rows) {
  return rows.map(({ project, status }) => ({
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
      "Replace every REPLACE path before separately authorizing installation.",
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
