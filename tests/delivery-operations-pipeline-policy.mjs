import assert from "node:assert/strict";
import fs from "node:fs";
import { generateKeyPairSync } from "node:crypto";
import { syncBuiltinESMExports } from "node:module";
import childProcess, { spawnSync } from "node:child_process";
import path from "node:path";
import { digest, gitIn, loadWiki, privateFixtureDirectory, scratch } from "./delivery-operations-fixture.mjs";
import { runnerTools } from "./delivery-operations-wave-train.mjs";

const { runnerFixture, load } = runnerTools(loadWiki);
const save = (file, value) => fs.writeFileSync(file, JSON.stringify(value), { mode: 0o600 });
const read = file => JSON.parse(fs.readFileSync(file));
const policy = global => ({ schema_version: 1, min_runner_version: "1.31.22", global });
const gate = { id: "policy_test", stage: "verify_and_review", role: "gate", adapter: "shell",
  timeout: 5000, depends_on: [], readOnly: true };

async function policyFixture(t) {
  const api = await load("pipeline-resolve");
  const { pipeline, step } = await runnerFixture(t);
  const local = { schema_version: 1, project: "alpha", extends: "base" };
  const resolve = (rules = {}, operations = [], template = pipeline) =>
    api.resolvePipeline({ project: "alpha", local: { ...local, operations }, template, policy: policy(rules) });
  const dir = async () => privateFixtureDirectory(await scratch(t));
  const env = ["XDG_CONFIG_HOME", "OPENSPEC_DELIVERY_CONFIG_ROOT", "OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT"];
  for (const name of env) {
    const old = process.env[name];
    delete process.env[name];
    t.after(() => {
      if (old === undefined) delete process.env[name];
      else process.env[name] = old;
    });
  }
  process.env.XDG_CONFIG_HOME = await dir();

  async function setup(label, rules = {}, graph = pipeline) {
    const { scenario, live } = await runnerFixture(t);
    const fixture = await scenario(label, graph);
    const { site, directory } = fixture;
    fs.chmodSync(path.join(directory, "pipeline.json"), 0o600);
    const root = await dir();
    const policyFile = path.join(root, "policy.json");
    if (rules) save(policyFile, policy(rules));
    else save(path.join(root, "templates.json"), { schema_version: 1, templates: {} });
    Object.assign(site, { global_config_root: root, policy_required: Boolean(rules), pipelines: [] });
    const explain = () => api.explain(directory, site);
    const update = (id = explain().pipeline_sha256, revoke = false) => {
      const options = { selections: ["alpha=" + id], revoke };
      const preview = api.approve(directory, site, options);
      assert.equal(preview.authoritative, false);
      return api.approve(directory, site, { ...options, apply: preview.preview_sha256 });
    };
    return { ...fixture, live, root, policyFile, explain, update };
  }
  return { api, pipeline, step, dir, resolve, local, setup };
}

export async function testPolicyConfiguration(t) {
  const { api, pipeline, step, dir, resolve } = await policyFixture(t);
  const { stepEffort } = await load("effort-profiles");
  const { triageProfile, secondOpinion } = await load("triage-recovery");
  await t.test("legacy IDs, digest and structured step prompts survive standalone configuration", async () => {
    const { configure } = await load("wave-train-pipeline");
    const graph = structuredClone(pipeline);
    graph.stages[0].steps[0].id = "policy_legacy";
    const directory = await dir();
    save(path.join(directory, "pipeline.json"), graph);
    const expected = digest(JSON.stringify(graph) + "\n");
    const { pin } = api.startPipeline(directory, { project: "alpha", pipelines: [expected] });
    assert.equal(pin.pipeline_sha256, expected);
    assert.deepEqual(api.executionPipeline(graph, pin), graph);
    assert.deepEqual(api.executionPipeline(graph), graph);
    assert.throws(() => resolve({}, [], graph), /Reserved/);
    const extra = { ...step("extra", "review", "claude"), prompt: "Read policy.json ".padEnd(5000, "x") };
    const prompt = "add verify_and_review " + JSON.stringify(extra);
    assert.deepEqual(configure(directory, { prompt }).after.stages[2].steps.at(-1), extra);
    assert.throws(() => api.editTarget(prompt, true), /Invalid operator prompt/);
  });

  await t.test("only configured stalls and agent timeouts participate in readiness", () => {
    assert.equal(resolve().runnerOptions.stall_timeout_ms, undefined);
    const graph = { ...structuredClone(pipeline), stall_timeout_ms: 4000 };
    graph.stages[0].steps[0].timeout = 1;
    assert.equal(resolve({}, [], graph).runnerOptions.stall_timeout_ms, 4000);
    graph.stages[1].steps[0].timeout = 3000;
    const result = resolve({}, [], graph);
    assert.equal(result.runnerOptions.stall_timeout_ms, 2999);
    assert.deepEqual(result.policy_clamped, [{ field: "stall_timeout_ms", requested: 4000,
      effective: 2999, source: "runner", rule_id: "below_agent_timeout" }]);
  });

  await t.test("host identity and typed ceilings govern materialization and runtime", () => {
    const base = policy({ mandatory_steps: [gate, { ...gate, id: "policy_old" }],
      max_review_rounds: 2, max_triage_attempts: 2, allowed_adapters: ["shell"] });
    base.projects = { alpha: { max_review_rounds: 1, max_concurrent_by_stage: { verify_and_review: 1 },
      allowed_adapters: ["shell", "codex", "claude", "agy"], mandatory_steps: [{ ...gate, timeout: 2000 }],
      remove_steps: ["policy_old"], stall_timeout_ms: 10000 }, later: { future: true } };
    const result = api.resolvePipeline({ project: "alpha", local: { ...pipeline, project: "later" }, policy: base });
    assert.equal(result.matched, "alpha");
    assert.equal(result.pipeline.project, "alpha");
    assert.match(result.warnings[0], /later/);
    assert.equal(result.pipeline.max_review_rounds, 1);
    assert.equal(result.pipeline.max_concurrent_by_stage.verify_and_review, 3);
    assert.equal(result.runnerOptions.max_concurrent_by_stage.verify_and_review, 1);
    assert.equal(result.runnerOptions.stall_timeout_ms, 4999);
    assert.equal(result.runnerOptions.max_triage_attempts, 2);
    assert.equal(result.effectivePolicy.mandatory_steps.length, 1);
    assert.ok(result.policy_clamped.every(row => row.requested > row.effective && row.source && row.rule_id));
    for (const value of [0, -1, 0.1, "1", null, NaN, Infinity]) {
      for (const field of ["max_review_rounds", "max_triage_attempts", "timeout", "stall_timeout_ms"]) {
        assert.throws(() => resolve({ [field]: value }));
      }
      assert.throws(() => resolve({ max_concurrent_by_stage: { fix: value } }));
    }
    for (const rules of [{ readOnly: false }, { cancel_gates_on_reject: false }, { allowed_adapters: ["shell"] },
      { metadata: { description: "x".repeat(1025) } }, { effort_max: "low" }, { timeout: 1 }]) {
      assert.throws(() => resolve(rules));
    }
    assert.throws(() => api.resolvePolicy({ ...base, projects: { alpha: {}, Alpha: {} } }, "alpha"));
    assert.throws(() => api.resolvePolicy({ ...base, projects: { alpha: { unknown: true } } }, "alpha"));
    assert.throws(() => api.resolvePolicy({ ...base, min_runner_version: "2.0.0" }, "alpha"));
    assert.throws(() => api.resolvePolicy({ ...base, $schema: "https://example.invalid" }, "alpha"));
    assert.throws(() => api.resolvePolicy(base, "../alpha"));
  });

  await t.test("templates patch by ID and policy alone owns final review checks", () => {
    const patch = { op: "patch", id: "driver", fields: { timeout: 6000 } };
    const add = { op: "add", stage: "verify_and_review", step: step("extra", "gate", "shell") };
    const disable = id => ({ op: "disable", id });
    const result = resolve({ mandatory_steps: [gate], timeout: 5500 }, [patch, add, disable("second")]);
    assert.deepEqual(result.pipeline.stages[2].steps.flatMap(job => job.parallel ?? [job]).map(item => item.id),
      ["e2e", "primary", "extra", "policy_test"]);
    assert.equal(result.provenance["steps.driver.timeout"], "policy.json");
    assert.equal(result.provenance["steps.extra.timeout"], "pipeline.json");
    assert.equal(result.provenance["steps.primary.model"], "templates.json");
    for (const operations of [[add, add], [disable("primary")], [disable("policy_test")], [disable("absent")],
      [{ ...add, step: { ...add.step, id: "policy_spoof" } }], [{ ...patch, id: "missing" }],
      [{ ...patch, id: "policy_test" }], ...["role", "id", "readOnly", "stage"].map(field =>
        [{ ...patch, fields: { [field]: "changed" } }])]) {
      assert.throws(() => resolve({ mandatory_steps: [gate] }, operations));
    }
    for (const stage of ["implement", "fix", "recap"]) {
      const id = pipeline.stages.find(item => item.name === stage).steps[0].id;
      assert.throws(() => resolve({}, [disable(id)]));
      assert.throws(() => resolve({}, [{ ...add, stage }]));
      assert.doesNotThrow(() => resolve({}, [{ ...patch, id }]));
    }
    for (const stage of ["preflight", "implement", "fix", "integrate", "archive", "recap", "relay"]) {
      assert.throws(() => resolve({ mandatory_steps: [{ ...gate, stage }] }));
    }
    assert.throws(() => resolve({ mandatory_steps: [{ ...gate, depends_on: ["primary"] }] }));
    assert.throws(() => resolve({}, [], { ...pipeline, extends: "other" }));
    assert.throws(() => resolve({}, [], { ...pipeline, future: true }));
    assert.throws(() => resolve({}, [], { ...pipeline, cancel_gates_on_reject: false }));
    const locked = { ...step("policy_review", "review", "claude"), stage: gate.stage, effort: "high" };
    assert.throws(() => resolve({ mandatory_steps: [locked], effort_max: "medium" }), /conflict/);
  });

  await t.test("usable effort rungs, correction and triage obey role and timeout ceilings", async () => {
    const rules = { effort_max: "medium" };
    const reviewer = step("check", "review", "agy");
    assert.equal(stepEffort(reviewer, 1, { effort_max: "xhigh" }).effort, "high");
    assert.throws(() => stepEffort(reviewer, 0, { effort_max: "low" }));
    assert.equal(stepEffort(reviewer, 1, rules).timeoutMs, 300000);
    const profile = triageProfile(pipeline, "driver", 2, rules);
    assert.equal(profile.reason, "policy_clamped");
    assert.equal(profile.timeoutMs, 5000);
    assert.equal(profile.secondOpinion, true);
    let held;
    const ctx = { host: {}, policyEnabled: true, save: change => { held = change.policyHold; },
      effect: (name, turn) => turn({ name }) };
    await assert.rejects(secondOpinion(ctx, "retry", profile), /unavailable/);
    assert.ok(held);
    let calls = 0;
    ctx.host.secondOpinion = request => {
      calls++;
      assert.equal(request.profile.effort, "medium");
      return { independent: true, approved: true };
    };
    await secondOpinion(ctx, "retry", profile);
    assert.equal(calls, 1);
  });
}

export async function testPolicyRoots(t) {
  const { api, pipeline, dir } = await policyFixture(t);
  await t.test("root precedence, custody and unused legacy default", async () => {
    assert.equal(api.globalRoot("/a", { OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT: "/b" }, "linux"), "/a");
    assert.equal(api.globalRoot(undefined, { OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT: "/b" }, "darwin"), "/b");
    assert.equal(api.globalRoot(undefined, { HOME: "/fixture/demo" }, "linux"), "/fixture/demo/.config/openspec-delivery");
    assert.equal(api.globalRoot(undefined, { XDG_CONFIG_HOME: "/config" }, "darwin"), "/config/openspec-delivery");
    const profile = path.win32.join(["C", ":"].join(""), "fixture");
    const localData = path.win32.join(profile, "AppData", "Local");
    for (const input of [{ LOCALAPPDATA: localData }, { USERPROFILE: profile }]) {
      assert.equal(api.globalRoot(undefined, input, "win32"), path.win32.join(localData, "openspec-delivery", "config"));
    }
    assert.doesNotThrow(() => api.globalRoot(undefined, {}, "win32"));
    assert.throws(() => api.globalRoot("relative"));
    assert.throws(() => api.globalRoot(path.posix.join("/", "mnt", "c", "shared"), {}, "linux"));
    const root = await dir();
    for (const operation of ["claim-wave", "close-wave"]) {
      assert.deepEqual(api.lifecycleArguments([operation, "--global-config-root", root], {}), [operation]);
      assert.throws(() => api.lifecycleArguments([operation, "--global-config-root", root],
        { OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT: path.dirname(root) }), /mismatch/);
    }
    if (process.platform === "win32") return;
    const defaultRoot = api.globalRoot();
    assert.equal(api.configuration().strict, false);
    fs.mkdirSync(defaultRoot, { mode: 0o755 });
    fs.chmodSync(defaultRoot, 0o755);
    assert.throws(() => api.configuration(defaultRoot), /owner-private directory/);
    const link = path.join(root, "alias");
    fs.symlinkSync(defaultRoot, link);
    assert.throws(() => api.configuration(link));
    const { scenario } = await runnerFixture(t);
    const { site, directory } = await scenario("legacy-default");
    const previous = process.env.XDG_CONFIG_HOME;
    const home = process.env.HOME;
    try {
      process.env.OPENSPEC_DELIVERY_CONFIG_ROOT = "";
      process.env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT = "";
      process.env.HOME = path.join("/", "mnt", "c", path.basename(root));
      for (const xdg of ["", path.relative(process.cwd(), root)]) {
        process.env.XDG_CONFIG_HOME = xdg;
        assert.equal(api.explain(directory, site).pipeline_sha256, site.pipelines[0]);
        assert.throws(() => api.configuration(undefined, true), /Noncanonical/);
      }
    } finally {
      if (home === undefined) delete process.env.HOME;
      else process.env.HOME = home;
      process.env.XDG_CONFIG_HOME = previous;
      delete process.env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT;
    }
    process.env.OPENSPEC_DELIVERY_CONFIG_ROOT = root + path.sep;
    assert.equal(api.explain(directory, site).pipeline_sha256, site.pipelines[0]);
    assert.equal(api.startPipeline(directory, site).pin.strict, false);
    save(path.join(root, "pipeline.json"), pipeline);
    assert.throws(() => api.explain(directory, site), /migration/);
    delete process.env.OPENSPEC_DELIVERY_CONFIG_ROOT;
  });
}

export async function testPolicyMigration(t) {
  const { api, pipeline, setup } = await policyFixture(t);
  await t.test("migration, composite approval, fingerprints and guarded rollback", async () => {
    const { directory, site, root, policyFile, explain, update } = await setup("adopt");
    const legacy = path.join(directory, "pipeline.json");
    const store = path.join(root, "approvals.json");
    const hostFile = path.join(directory, "runner-host.mjs");
    fs.writeFileSync(hostFile, "export default {};", { mode: 0o600 });
    const hostDigest = digest(fs.readFileSync(hostFile));
    assert.throws(() => api.startPipeline(directory, site));
    assert.throws(() => api.migrate(directory, { ...site, pipelines: ["a".repeat(64)] }));
    const preview = api.migrate(directory, site);
    api.migrate(directory, site, preview.preview_sha256, () => {});
    assert.ok(!fs.existsSync(legacy));
    const preferred = preview.preferred;
    const first = explain();
    assert.equal(api.preflightConfig(root, "alpha").policy_sha256, first.policy_sha256);
    for (const option of [{ max_triage_attempts: 2 }, { stall_timeout_ms: 4000 }, { update_policy: "auto" }]) {
      save(preferred, { ...pipeline, ...option });
      assert.notEqual(explain().pipeline_sha256, first.pipeline_sha256);
    }
    save(preferred, pipeline);
    save(legacy, pipeline);
    assert.throws(explain, /migration/);
    fs.unlinkSync(legacy);
    save(preferred, {});
    assert.throws(explain);
    save(preferred, pipeline);
    process.env.OPENSPEC_DELIVERY_CONFIG_ROOT = directory;
    assert.throws(explain, /migration/);
    delete process.env.OPENSPEC_DELIVERY_CONFIG_ROOT;
    const metadata = { description: "untrusted", opaque: { future: true } };
    save(policyFile, { ...policy({}), metadata });
    assert.equal(explain().pipeline_sha256, first.pipeline_sha256);
    assert.notEqual(explain().fingerprints.policy, first.fingerprints.policy);
    assert.equal(api.editTarget("make this faster", true), "pipeline.json");
    assert.throws(() => api.editTarget("change policy.json", false));
    const edit = (options, hook) => api.patchConfig(directory, site,
      { interactive: true, prompt: "update policy.json", ...options }, hook);
    const patch = [{ path: ["global", "max_review_rounds"], value: 1 }];
    assert.throws(() => edit({ patch: [{ path: ["..", "policy.json"], value: {} }] }));
    const plan = edit({ patch });
    assert.throws(() => edit({ patch, apply: plan.preview_sha256 }, () => fs.appendFileSync(policyFile, " ")), /changed/);
    assert.ok(fs.readFileSync(policyFile, "utf8").endsWith(" "));
    const fresh = edit({ patch });
    edit({ patch, apply: fresh.preview_sha256 });
    assert.deepEqual(read(policyFile).metadata, metadata);
    const rollback = fresh.snapshot;
    edit({ rollback, apply: edit({ rollback }).preview_sha256 });
    assert.equal(explain().pipeline_sha256, first.pipeline_sha256);
    assert.ok(!fs.existsSync(store));
    const batch = { selections: ["alpha=" + first.pipeline_sha256] };
    const approval = api.approve(directory, site, batch);
    const concurrent = { schema_version: 1, projects: { later: [] } };
    assert.throws(() => api.approve(directory, site, { ...batch, apply: approval.preview_sha256 },
      () => save(store, concurrent)), /changed/);
    assert.deepEqual(read(store), concurrent);
    update();
    assert.equal(api.startPipeline(directory, site).pin.pipeline_sha256, first.pipeline_sha256);
    update(first.pipeline_sha256, true);
    assert.throws(() => api.startPipeline(directory, site), /revoked/);
    assert.equal(digest(fs.readFileSync(hostFile)), hostDigest);
    fs.unlinkSync(policyFile);
    assert.throws(explain, /required policy/);
  });
}

export async function testPolicyTemplates(t) {
  const { api, pipeline, local, setup } = await policyFixture(t);
  await t.test("templates-only preferred file and preservation of unused future fields", async () => {
    const { directory, root, site, explain } = await setup("templates", null);
    const future = { future: true };
    const file = path.join(root, "templates.json");
    save(file, { schema_version: 1, templates: { base: pipeline, future } });
    const preferred = path.join(root, "alpha", "pipeline.json");
    fs.mkdirSync(path.dirname(preferred), { mode: 0o700 });
    save(preferred, local);
    assert.throws(explain, /migration/);
    fs.unlinkSync(path.join(directory, "pipeline.json"));
    assert.ok(explain().fingerprints.template);
    const options = { interactive: true, prompt: "edit templates.json",
      patch: [{ path: ["templates", "base", "max_review_rounds"], value: 1 }] };
    const preview = api.patchConfig(directory, site, options);
    api.patchConfig(directory, site, { ...options, apply: preview.preview_sha256 });
    assert.deepEqual(read(file).templates.future, future);
    save(preferred, { ...local, extends: "future" });
    assert.throws(explain);
  });
}

async function pinned(setup, label, rules) {
  const { wavePolicy, selection } = await load("wave-train-runner");
  const fixture = await setup(label, rules);
  const { directory, site, update } = fixture;
  update();
  fs.mkdirSync(path.join(directory, "waves"), { mode: 0o700 });
  const wave = { wave_id: label + "-wave-1", closeout: {} };
  const initial = wavePolicy(directory, wave, site, true);
  wave.closeout.policy = initial.handover;
  const current = () => wavePolicy(directory, wave, site);
  return { ...fixture, initial, current, selection, wave };
}

export async function testPolicyCorrection(t) {
  const { setup } = await policyFixture(t);
  await t.test("pinned root, mandatory checks and correction survive a policy edit", async () => {
    const { current, initial, root, selection, policyFile } = await pinned(setup, "locked",
      { mandatory_steps: [gate], effort_max: "medium", max_concurrent_by_stage: { verify_and_review: 1 } });
    save(policyFile, policy({ max_review_rounds: 1 }));
    assert.deepEqual(current(), initial);
    assert.equal(current().pin.global_config_root, root);
    const result = selection(current(), "review-fix", 1, false, 9000);
    assert.equal(result.profiles[0].profile.reason, "policy_clamped");
    assert.ok(selection(current(), "run-gates", 0, false, 9000).profiles.some(step => step.id === gate.id));
  });
}

export async function testPolicyTimeout(t) {
  const { setup } = await policyFixture(t);
  await t.test("a timed out mandatory gate cannot publish even with a passing payload", async () => {
    const { current, selection } = await pinned(setup, "deadline", { mandatory_steps: [{ ...gate, timeout: 1234 }] });
    assert.equal(selection(current(), "run-gates", 0, false, 60000).timeout_ms, 1234);
    assert.equal(selection(current(), "run-gates", 0, false, 500).timeout_ms, 500);
  });
}

export async function testPolicySettlement(t) {
  const { setup } = await policyFixture(t);
  await t.test("templates alone keep failed review settlement", async () => {
    const { initial, current, selection } = await pinned(setup, "templates", null);
    assert.throws(() => selection(current(), "review-fix", 2, false, 5000), /Review rounds exhausted/);
    assert.deepEqual(current(), initial);
    const { closeWave } = await load("runner-integration");
    assert.equal(await closeWave({}, { members: [{ change_id: "one" }], closeout: {} }), false);
  });
}

// Exercise policy ceilings through restart, not just the selection function.
// The completed attempt is already charged. Neither retry may create a launch.
async function exhaustedSlot(t, setup, recovery) {
  const operation = recovery ? "phase2-apply" : "review-fix";
  const label = recovery ? "triage" : "correction";
  const { directory, site, root, selected, update, live, policyFile } = await setup(label,
    recovery ? { max_triage_attempts: 1 } : { max_review_rounds: 1 });
  const { grantDigest } = await load("wave-train-lifecycle");
  const { wavePolicy } = await load("wave-train-runner");
  const { newSlot, intent, runTick } = await load("runner-tick");
  const { machine } = await load("runner-wrapper");
  const { readCheckpoint, writeCheckpoint } = await load("runner-custody");
  const id = "topic-01maw39fv09gq6szyxb4tv5mg7";
  const state = privateFixtureDirectory(await scratch(t));
  const worktree = await scratch(t);
  const brief = path.join(directory, "brief.md");
  fs.writeFileSync(brief, "---\nchange_id: " + id + "\nlane: now\nstage: reviewing\nscope_paths: src\n---\n");
  gitIn(worktree, "init", "-qb", "change/" + id);
  gitIn(worktree, "remote", "add", "origin", "https://github.com/team/app.git");
  fs.writeFileSync(path.join(worktree, "src"), "base");
  gitIn(worktree, "add", "src");
  gitIn(worktree, "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "base");
  const head = gitIn(worktree, "rev-parse", "HEAD");
  if (recovery) fs.appendFileSync(path.join(worktree, "src"), "dirty");
  const source = "export default globalThis[" + JSON.stringify(directory) + "];";
  fs.writeFileSync(path.join(directory, "runner-host.mjs"), source, { mode: 0o600 });
  const input = path.join(directory, "pipeline.json");
  const grant = { ...selected, host_sha256: digest(source), pipeline_sha256: digest(fs.readFileSync(input)) };
  for (const field of ["closeout_public_key", "recovery_public_key"]) {
    grant[field] = generateKeyPairSync("ed25519").publicKey.export({ type: "spki", format: "der" }).toString("base64");
  }
  save(path.join(directory, "grant.json"), grant);
  let observations = 0;
  Object.assign(site, { grant: grantDigest(grant), host_sha256: grant.host_sha256, observe(request) {
    if (request.operation === operation) observations++;
    return { ...live(request), cost: 1, timeout_ms: 5000 };
  } });
  globalThis[directory] = site;
  t.after(() => { delete globalThis[directory]; });
  update();
  const registry = path.join(state, "registry.json");
  save(registry, [{ root: directory, project: site.project, vault: site.vault, global_config_root: root,
    host_sha256: site.host_sha256, grant_sha256: site.grant, status: "idle", restarts: [] }]);
  save(path.join(state, "portfolio.json"), { schema_version: 1, registry, max_drivers: 2 });
  save(path.join(state, "driver-reservations.json"), { schema_version: 1, reservations: [] });
  const member = { change_id: id, worktree, brief, lane: "now", stage: "reviewing", repository: "team/app",
    initial_head: head, base: "main", max_attempts: 5, max_spend: 10, scope_paths: ["src"], checks: ["unit"], reviewer: "audit" };
  const wave = { schema_version: 1, wave_id: label + "-wave-1", grant_id: label, wave_ordinal: 1,
    started_at: new Date().toISOString(), members: [member], closeout: {} };
  const slot = intent(newSlot(wave, member), operation, 1, 5000, machine(), false);
  slot.tick.consumed = true;
  slot.state = "exited";
  fs.mkdirSync(path.join(directory, id), { mode: 0o700 });
  fs.mkdirSync(path.join(directory, "waves"), { mode: 0o700 });
  wave.closeout.policy = wavePolicy(directory, wave, site, true).handover;
  wave.closeout["turn-" + digest(id + operation) + "-1"] = digest(slot.launch_id);
  writeCheckpoint(directory, wave);
  writeCheckpoint(directory, slot);
  const original = childProcess.spawnSync;
  childProcess.spawnSync = (tool, args, options) => {
    if (tool !== "gh") return original(tool, args, options);
    const query = args.at(-1);
    const connection = nodes => ({ nodes, totalCount: nodes.length, pageInfo: { hasNextPage: false } });
    const repository = { nameWithOwner: member.repository };
    const pr = { id: "p", number: 7, headRefOid: head, headRefName: "change/" + id, state: "OPEN",
      headRepository: { nameWithOwner: member.repository }, baseRefName: "main", baseRefOid: head, merged: false,
      mergedAt: null, isDraft: false, mergeable: "MERGEABLE", mergeStateStatus: "BLOCKED", reviewDecision: "CHANGES_REQUESTED" };
    if (query.includes("pullRequests(")) repository.pullRequests = connection(recovery ? [] : [pr]);
    else if (query.includes("object(")) repository.object = { oid: head, statusCheckRollup: null };
    else repository.pullRequest = { ...pr, reviewThreads: connection([]) };
    return { status: 0, stdout: Buffer.from(JSON.stringify({ data: { repository } })) };
  };
  syncBuiltinESMExports();
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const result = await runTick(directory, site.host_sha256, state, root);
      assert.equal(result.status, "held");
      const held = readCheckpoint(directory, "slot", id);
      assert.equal(held.tick.hold, "policy");
      assert.equal(held.spend, 1);
      assert.equal(held.attempts, 1);
      assert.equal(held.launch_id, slot.launch_id);
      assert.deepEqual(readCheckpoint(directory, "wave", wave.wave_id), wave);
      assert.deepEqual(read(path.join(state, "driver-reservations.json")).reservations, []);
      save(policyFile, policy({ max_review_rounds: 3, max_triage_attempts: 3 }));
    }
    assert.equal(observations, 1);
    if (recovery) assert.equal(fs.readFileSync(path.join(worktree, "src"), "utf8"), "basedirty");
  } finally {
    childProcess.spawnSync = original;
    syncBuiltinESMExports();
  }
}

export async function testPolicyExhaustion(t) {
  const { setup } = await policyFixture(t);
  await t.test("policy exhaustion retains claim until explicit failed settlement", async () => {
    const { current, initial, policyFile, selection } = await pinned(setup, "holding", { max_review_rounds: 1 });
    await exhaustedSlot(t, setup, false);
    const blocked = () => selection(current(), "review-fix", 1, false, 5000);
    assert.throws(blocked, /Review rounds exhausted/);
    save(policyFile, policy({ max_review_rounds: 3 }));
    assert.throws(blocked, /Review rounds exhausted/);
    assert.deepEqual(current(), initial);
  });
}

export async function testPolicyTriage(t) {
  const { setup } = await policyFixture(t);
  await t.test("triage repeats at the ceiling and holds on exhaustion", async () => {
    const { current, selection } = await pinned(setup, "limited", { max_triage_attempts: 1, timeout: 3000 });
    await exhaustedSlot(t, setup, true);
    assert.throws(() => selection(current(), "phase2-apply", 1, true, 60000), /Triage exhausted/);
    assert.equal(selection(current(), "phase2-apply", 0, true, 60000).timeout_ms, 3000);
  });
}

export async function testPolicyCustody(t) {
  const { api, setup } = await policyFixture(t);
  await t.test("Windows custody tolerates sibling writes and rechecks replaced approvals", async () => {
    const { site, directory, root, update } = await setup("batch");
    update();
    const ctx = { host: site, root: directory };
    const store = path.join(root, "approvals.json");
    const replace = projects => {
      const pending = store + ".pending";
      save(pending, { schema_version: 1, projects });
      fs.renameSync(pending, store);
    };
    const platform = Object.getOwnPropertyDescriptor(process, "platform");
    const { SystemRoot, APPDATA } = process.env;
    const { execFileSync } = childProcess;
    const { win32 } = path;
    let inspections = 0;
    let inspect;
    try {
      // Exercise the Windows batch with native fixture paths and a synchronous ACL probe.
      Object.defineProperty(process, "platform", { value: "win32" });
      path.win32 = path;
      process.env.SystemRoot = directory;
      process.env.APPDATA = directory;
      childProcess.execFileSync = (command, args, { env }) => {
        assert.equal(path.basename(command), "powershell.exe");
        const items = JSON.parse(env.SUPERVISOR_CUSTODY_PATHS);
        assert.ok(items.some(item => item.path === root && item.directory));
        inspect(++inspections);
      };
      syncBuiltinESMExports();
      inspect = count => {
        save(path.join(root, "sibling-" + count), {});
        if (count === 1) replace({ ...read(store).projects, beta: ["b".repeat(64)] });
      };
      assert.equal(api.checkPipeline(ctx).pin.pipeline_sha256, read(store).projects.alpha[0]);
      assert.equal(inspections, 2);
      inspect = () => replace(read(store).projects);
      assert.throws(() => api.checkPipeline(ctx), /Custody changed/);
      assert.equal(inspections, 5);
      inspect = () => replace({ beta: read(store).projects.beta });
      assert.throws(() => api.checkPipeline(ctx), /revoked/);
      assert.equal(inspections, 6);
    } finally {
      Object.defineProperty(process, "platform", platform);
      path.win32 = win32;
      childProcess.execFileSync = execFileSync;
      syncBuiltinESMExports();
      for (const [name, value] of Object.entries({ SystemRoot, APPDATA })) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  });
}

export async function testPolicyRecovery(t) {
  const { setup } = await policyFixture(t);
  await t.test("runner and patrol check live approvals and pinned evidence on recovery", async () => {
    const { site, directory, current, initial, update, wave, policyFile } = await pinned(setup, "patrol", {});
    const { checkPipeline } = await load("pipeline-resolve");
    const sha = initial.pin.pipeline_sha256;
    update(sha, true);
    assert.throws(current, /revoked/);
    assert.throws(() => checkPipeline({ root: directory, host: site }), /revoked/);
    update(sha);
    assert.deepEqual(current(), initial);
    wave.closeout.policy = digest("changed");
    assert.throws(current, /binding/);
    wave.closeout.policy = initial.handover;
    fs.unlinkSync(policyFile);
    assert.throws(current, /required policy/i);
  });
}
