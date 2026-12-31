import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { syncBuiltinESMExports } from "node:module";
import { promisify } from "node:util";
import childProcess, { execFile, execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { intent, newSlot, runTick } from "../skills/delivery-operations/release-train-supervisor/scripts/runner-tick.mjs";
import { machine, save } from "../skills/delivery-operations/release-train-supervisor/scripts/runner-wrapper.mjs";
import { writeCheckpoint } from "../skills/delivery-operations/release-train-supervisor/scripts/runner-custody.mjs";
import { grantDigest } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-lifecycle.mjs";
import { hash } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-recap-proof.mjs";
import { generateKeyPairSync, sign } from "node:crypto";
import { enroll, patrol } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-watchdog.mjs";
import { approve, explain, migrate } from "../skills/delivery-operations/release-train-supervisor/scripts/pipeline-resolve.mjs";
import { emptyRecap } from "./delivery-operations-fixture.mjs";

// A separate process per case isolates spawnSync mocks and host globals, and
// lets synchronous Git and Windows ACL probes run on different CPUs.
export function tickCases(nodeTest, suiteUrl) {
  const isChild = process.argv[2] === "--tick-case";
  const childCase = isChild ? process.argv[3] : null;
  const isolatedCases = new Map();
  function isolated(name, run) {
    assert.ok(!isolatedCases.has(name), name);
    isolatedCases.set(name, run);
  }

  function test(...args) {
    if (!isChild) return nodeTest(...args);
  }

  function runIsolated() {
    if (isChild) {
      assert.ok(childCase && isolatedCases.has(childCase), "Missing or unknown tick case " + JSON.stringify(childCase));
      nodeTest(childCase, isolatedCases.get(childCase));
    } else {
      nodeTest("isolated wave-train ticks", { concurrency: Math.min(4, os.availableParallelism()) }, async t => {
        const run = promisify(execFile);
        const env = { ...process.env };
        // Only the parent speaks the test runner's reporter protocol.
        delete env.NODE_TEST_CONTEXT;
        await Promise.all(Array.from(isolatedCases.keys(), name => t.test(name, async () => {
          try {
            await run(process.execPath, [fileURLToPath(suiteUrl), "--tick-case", name], { env });
          } catch (error) {
            throw new Error(error.stdout || error.message, { cause: error });
          }
        })));
      });
    }
  }
  return { test, isolated, runIsolated };
}

export const scripts = new URL("../skills/delivery-operations/release-train-supervisor/scripts/", import.meta.url);
export const cli = fileURLToPath(new URL("wave-train-runner.mjs", scripts));
export const native = { skip: process.platform !== "linux" && "Linux subreaper fixture" };
export const head = "b".repeat(40);
export const wave = { wave_id: "demo-wave-1", grant_id: "demo" };
export const mkdir = folder => fs.mkdirSync(folder, { mode: 0o700 });
export const initial = key => newSlot(wave, { change_id: key, initial_head: head, stage: "brief" });

function removeTree(root) {
  fs.rmSync(root, { force: true, recursive: true, maxRetries: 5 });
}

export async function removeScratch(root, windows = process.platform === "win32", remove = removeTree, pause = wait) {
  for (let attempt = 0; ; attempt++) {
    try {
      return remove(root);
    } catch (error) {
      if (!windows || attempt === 3 || !["EBUSY", "EPERM", "ENOTEMPTY"].includes(error.code)) throw error;
      await pause(100 * (attempt + 1));
    }
  }
}

export function scratch(t, beforeRemove) {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "tick-"));
  t.after(async () => {
    try { await beforeRemove?.(root); }
    finally { await removeScratch(root); }
  });
  if (process.platform === "win32") execFileSync("icacls", [root, "/inheritance:r", "/grant:r", process.env.USERNAME + ":(OI)(CI)F"]);
  return root;
}

// Avoid recently recycled Windows PIDs. Accept only a confirmed missing process.
export function deadPid() {
  for (let attempt = 0; attempt < 32; attempt++) {
    let candidate;
    if (process.platform === "win32") {
      candidate = 2_147_483_645 - 4 * attempt;
    } else {
      const dead = childProcess.spawnSync(process.execPath, ["-e", ""]);
      if (dead.error) throw dead.error;
      assert.equal(dead.status, 0);
      assert.ok(dead.pid > 0);
      candidate = dead.pid;
    }
    try {
      process.kill(candidate, 0);
    } catch (error) {
      if (error.code === "ESRCH") return candidate;
      if (error.code !== "EPERM") throw error;
    }
  }
  throw Error("Could not verify an unused PID");
}

export async function until(predicate) {
  const deadline = Date.now() + 30000;
  while (!predicate()) {
    assert.ok(Date.now() < deadline, "fixture did not reach barrier");
    await wait(25);
  }
}

export function repository(root, key) {
  const worktree = path.join(root, key + "-git");
  mkdir(worktree);
  const git = (...args) => execFileSync("git", ["-C", worktree, ...args], { encoding: "utf8" }).trim();
  git("init", "-q", "-b", "change/" + key);
  git("remote", "add", "origin", "https://github.com/example/app.git");
  fs.writeFileSync(path.join(worktree, key), "base");
  git("add", key);
  git("-c", "user.email=fixture@example.invalid", "-c", "user.name=Fixture", "commit", "-qm", "base");
  const brief = path.join(root, "projects", "demo", "briefs", "next", key + ".md");
  fs.mkdirSync(path.dirname(brief), { recursive: true });
  fs.writeFileSync(brief, "---\nchange_id: " + key + "\nlane: next\nstage: brief\nscope_paths: " + key + "\n---\n");
  return { change_id: key, worktree, brief, lane: "next", stage: "brief", repository: "example/app",
    base: "main", initial_head: git("rev-parse", "HEAD"), max_attempts: 2, max_spend: 10,
    checks: ["unit"], reviewer: "auditor" };
}

export function tickPipeline(root, grant) {
  for (const field of ["closeout_public_key", "recovery_public_key"]) {
    grant[field] ??= generateKeyPairSync("ed25519").publicKey.export({ type: "spki", format: "der" }).toString("base64");
  }
  const script = fileURLToPath(new URL("wave-train-pipeline.mjs", scripts));
  const preview = JSON.parse(execFileSync(process.execPath, [script, "scaffold", "--records-root", root, "--dry-run"]));
  const source = preview.files["pipeline.json"].replaceAll("replace-project", grant.project);
  fs.writeFileSync(path.join(root, "pipeline.json"), source, { mode: 0o600 });
  grant.pipeline_sha256 = hash(source);
}

export function integrationFixture(t, external = false, mixed = false) {
  const root = scratch(t);
  const keys = generateKeyPairSync("ed25519");
  const operator = generateKeyPairSync("ed25519");
  const grant = { schema_version: 1, project: "demo", grant_id: "demo", issued_at_ms: Date.now() - 1000,
    expires_at_ms: Date.now() + 3600000, max_wall_hours: 1, max_waves: 3,
    pause_file: "wave-train.pause", auto_promote_loop_improvements: false,
    closeout_public_key: keys.publicKey.export({ type: "spki", format: "der" }).toString("base64"),
    recovery_public_key: operator.publicKey.export({ type: "spki", format: "der" }).toString("base64") };
  const id = "topic-01maw39fv09gq6szyxb4tv5mg7";
  const member = { ...repository(root, id), scope_paths: [id], max_attempts: 20,
    ...(external && { merge_authority: "external", upstream_repository: "example/upstream" }) };
  const cwd = member.worktree;
  const git = (...args) => execFileSync("git", ["-C", cwd, "-c", "user.name=Fixture",
    "-c", "user.email=fixture@example.invalid", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" }).trim();
  const location = path.join(cwd, "openspec", "changes", id);
  fs.mkdirSync(location, { recursive: true });
  const task = path.join(location, "tasks.md");
  fs.writeFileSync(task, "- [ ] 1.1 Complete fixture\n");
  git("add", ".");
  git("commit", "-qm", "plan");
  const planCommit = git("rev-parse", "HEAD");
  fs.writeFileSync(task, "- [x] 1.1 Complete fixture\n");
  git("add", ".");
  git("commit", "-qm", "apply");
  const head = git("rev-parse", "HEAD");
  const base = member.initial_head;
  const commit = git("commit-tree", "HEAD^{tree}", "-p", base, "-m", "squash");
  const dir = path.join(root, id);
  mkdir(dir);
  mkdir(path.join(root, "waves"));
  const plan = { planCommit, planDigest: hash("goal"), change_id: id };
  save(path.join(dir, "supervisor-decision.json"), { ...plan, schema_version: 1, decision_id: "approved",
    action: "approve-and-run", issued_at: new Date().toISOString() });
  const wave = { schema_version: 1, grant_id: grant.grant_id, wave_id: "demo-wave-1", wave_ordinal: 1,
    started_at: new Date().toISOString(), members: [member], closeout: {} };
  if (mixed) {
    const peer = repository(root, "peer");
    peer.scope_paths = ["peer"];
    wave.members.push(peer);
    const parked = path.resolve(path.dirname(peer.brief), "../parked/peer.md");
    mkdir(path.dirname(parked));
    fs.renameSync(peer.brief, parked);
    fs.writeFileSync(parked, fs.readFileSync(parked, "utf8").replace("lane: next", "lane: parked"));
    mkdir(path.join(root, "peer"));
    writeCheckpoint(root, newSlot(wave, peer));
  }
  const receipt = { ...plan, head, evidence: hash("receipt") };
  const slot = intent(newSlot(wave, member), "dispatch-review", 1, 20000, machine(), false);
  Object.assign(slot, plan, { state: "exited", head, gates: [{ ...receipt, identity: "unit", verdict: "pass" }],
    review: { ...receipt, identity: member.reviewer, verdict: "approved" } });
  slot.tick.consumed = true;
  writeCheckpoint(root, wave);
  writeCheckpoint(root, slot);
  let file = member.brief;
  function move(lane) {
    const folder = path.resolve(path.dirname(member.brief), "..", lane, ...(lane === "shipped" ? ["2026-12"] : []));
    fs.mkdirSync(folder, { recursive: true });
    const target = path.join(folder, id + ".md");
    fs.renameSync(file, target);
    file = target;
    const metadata = lane === "contributed" ?
      "contributed_commit: " + head + "\nupstream_pr: https://github.com/example/upstream/pull/42\n" : "";
    fs.writeFileSync(file, "---\nchange_id: " + id + "\nlane: " + lane + "\nstatus: " + lane +
      "\nstage: reviewing\nscope_paths: " + id + "\n" + metadata +
      (lane === "shipped" ? "shipped_commit: " + commit + "\nreceipt_sha256: " + hash("ship") + "\n" : "") + "---\n");
  }
  move("now");
  const actions = [];
  const outputs = new Map();
  const crash = new Set();
  const before = new Set();
  const remote = { tip: null, pr: null, main: base };
  const original = childProcess.spawnSync;
  childProcess.spawnSync = (command, args, options) => {
    if (command !== "gh") return original(command, args, options);
    const query = args.at(-1);
    const connection = nodes => ({ nodes, totalCount: nodes.length, pageInfo: { hasNextPage: false } });
    const repository = { nameWithOwner: query.includes('name:"upstream"') ? "example/upstream" : member.repository };
    if (query.includes("pullRequests(")) {
      assert.match(query, /states:\[OPEN,CLOSED,MERGED\]/);
      repository.pullRequests = connection(remote.pr ? [remote.pr] : []);
    } else if (query.includes("ref(qualifiedName")) {
      const tip = query.includes("refs/heads/main") ? remote.main : remote.tip;
      repository.ref = tip && { target: { oid: tip } };
    } else if (query.includes("object(")) {
      repository.object = { oid: remote.pr.headRefOid, statusCheckRollup: { contexts: connection([
        { id: "check", status: "COMPLETED", conclusion: "SUCCESS", name: "unit" }]) } };
    } else repository.pullRequest = { ...remote.pr, reviewThreads: connection([]) };
    return { status: 0, stdout: Buffer.from(JSON.stringify({ data: { repository } })) };
  };
  syncBuiltinESMExports();
  t.after(() => { childProcess.spawnSync = original; syncBuiltinESMExports(); });
  const ctx = { root, grant, signal: AbortSignal.timeout(120000),
    authorize: () => ({ status: "green", evidence_verified: true, head: commit, reference: "verified" }),
    host: { effect({ mode, operation, id: key, payload, message }) {
      if (mode === "sign") return { signature: sign(null, Buffer.from(message), keys.privateKey).toString("base64") };
      if (mode === "refresh") {
        git("update-ref", "refs/remotes/origin/main", remote.main);
        fs.writeFileSync(path.join(cwd, ".git", "FETCH_HEAD"), remote.main + "\t\tfixture\n");
        return;
      }
      if (mode === "lookup") return outputs.get(key) ?? { id: key, status: "absent", retry_safe: true };
      assert.equal(mode, "apply");
      if (before.delete(operation)) throw Error("before effect");
      assert.ok(!outputs.has(key));
      actions.push(operation);
      let artifact = payload;
      if (operation === "push") {
        assert.equal(remote.tip, null);
        assert.equal(remote.pr, null);
        remote.tip = head;
      }
      if (operation === "create-pr") {
        assert.equal(remote.tip, head);
        remote.pr = { id: "one", number: 42, headRefOid: head, headRefName: "change/" + id, state: "OPEN",
          headRepository: { nameWithOwner: member.repository }, baseRefName: "main", baseRefOid: base, merged: false,
          mergedAt: null, isDraft: false, mergeable: "MERGEABLE", mergeStateStatus: "CLEAN", reviewDecision: "APPROVED" };
        artifact = { number: 42 };
      }
      if (operation === "merge") {
        assert.equal(external, false);
        assert.deepEqual(payload.argv.slice(-2), ["--match-head-commit", head]);
        remote.main = commit;
        Object.assign(remote.pr, { state: "MERGED", merged: true, mergedAt: new Date().toISOString(), mergeCommit: { oid: commit } });
        artifact = { commit };
      }
      if (operation === "brief-ship") move("shipped");
      if (operation === "contribute") move("contributed");
      if (operation === "wave-recap") {
        artifact = emptyRecap({ wave: 1, claim_id: wave.wave_id, grant_sha256: grantDigest(grant),
          handover_sha256: payload.handover_sha256 }, { evidence_sha256: payload.evidence_sha256, outcome: "launched" });
        artifact.answers["1"] = "Hosted CI took 60 seconds.";
        if (mixed) Object.assign(artifact, { framework_relay_status: "relayed", relay_evidence: hash(JSON.stringify(["timing"])) });
        if (!external) {
          Object.assign(artifact, { shipped_ids: [id], shipment_count: 1, shipment_receipts: [payload.members[0].receipt] });
          artifact.drift.status = "complete";
        }
      }
      if (operation === "pitfalls") artifact = { audited: true, pitfalls: payload.recap.pitfalls, keys: mixed ? ["timing", "timing"] : [] };
      outputs.set(key, { id: key, status: "verified", artifact });
      if (crash.delete(operation)) throw Error("lost acknowledgement");
    } } };
  return { ctx, root, wave, member, slot, actions, crash, before, remote, git, task, commit, grant, operator };
}

export async function migratedPilot(t) {
  const state = scratch(t);
  const root = scratch(t);
  const config = scratch(t);
  const registry = path.join(state, "registry.json");
  const offline = { project: "demo", vault: root, policy_required: true, pipelines: [] };
  const source = "export default globalThis[" + JSON.stringify(root) + "] ?? " + JSON.stringify(offline) + ";";
  const pin = hash(source);
  const grant = { schema_version: 1, project: "demo", grant_id: "demo", issued_at_ms: Date.now() - 1000,
    expires_at_ms: Date.now() + 600000, max_wall_hours: 1, max_waves: 2, pause_file: "wave-train.pause",
    auto_promote_loop_improvements: false, host_sha256: pin };
  tickPipeline(root, grant);
  const host = { vault: root, adapter: "herdr", project: grant.project, policy_required: true, pipelines: [],
    members: [], moves: [], challenges: [], allow: true,
    observe(request) {
      this.challenges.push(request);
      return { ...request, members: this.members, observed_at: Date.now(), revoked: !this.allow,
        phase_authority: true, live_scope_verified: true, adapter_qualified: true, adapter: this.adapter,
        custody_verified: true, budget_available: true, run_state: "active", goal_drift: false, scope_drift: false,
        invariant_drift: false, ci_failure: false, security_finding: false, evidence_verified: true };
    },
    moveTick(request) {
      this.moves.push(request.change_id);
      throw Error("stop before move");
    } };
  globalThis[root] = host;
  t.after(() => { delete globalThis[root]; });
  fs.writeFileSync(path.join(root, "runner-host.mjs"), source, { mode: 0o600 });
  save(path.join(root, "grant.json"), grant);
  save(path.join(config, "policy.json"), { schema_version: 1, min_runner_version: "1.31.22", global: {} });
  const binding = { project: grant.project, root, vault: root, grant_sha256: grantDigest(grant),
    host_sha256: pin, global_config_root: config };
  const site = { ...host, ...binding };
  const preview = migrate(root, site);
  migrate(root, site, preview.preview_sha256, () => assert.equal(fs.existsSync(path.join(root, "waves")), false));
  assert.equal(fs.existsSync(preview.legacy), false);
  const digest = explain(root, site).pipeline_sha256;
  const approval = revoke => {
    const options = { selections: ["demo=" + digest], revoke };
    approve(root, site, { ...options, apply: approve(root, site, options).preview_sha256 });
  };
  approval(false);
  await enroll(registry, binding);
  save(path.join(state, "portfolio.json"), { schema_version: 1, registry, max_drivers: 2 });
  save(path.join(state, "driver-reservations.json"), { schema_version: 1, reservations: [] });
  const tick = () => runTick(root, pin, state, config);
  let dispatches = 0;
  const once = async () => (await patrol(registry, { execute: async (file, args, options) => {
    assert.equal(file, process.execPath);
    assert.equal(args.at(-1), config);
    assert.equal(options.env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT, config);
    dispatches++;
    return JSON.stringify(await tick());
  } }))[0].status;
  return { root, state, registry, config, grant, host, tick, once, approval, binding,
    calls: () => dispatches, pipeline: preview.preferred };
}
