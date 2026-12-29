import assert from "node:assert/strict";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import childProcess, { spawnSync } from "node:child_process";
import path from "node:path";
import { digest, loadWiki, privateFixtureDirectory, scratch } from "./delivery-operations-fixture.mjs";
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
    const { runSite, readState, site, directory } = await scenario("legacy-default");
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
    assert.equal((await runSite()).reason, "exhausted");
    assert.equal((await readState()).pin.strict, false);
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

export async function testPolicyCorrection(t) {
  const { dir, setup } = await policyFixture(t);
  await t.test("pinned root, mandatory checks and correction survive a policy edit", async () => {
    const { site, root, runSite, readState, update, policyFile } = await setup("locked", {
      mandatory_steps: [gate], effort_max: "medium", max_concurrent_by_stage: { verify_and_review: 1 },
    });
    update();
    const ambient = await dir();
    process.env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT = ambient;
    const runtime = site.runtime;
    let round = 0;
    const passes = [];
    site.runtime = (step, binding) => ({ async invoke(request) {
      if (step.role === "driver") {
        assert.equal(request.effort, "medium");
        round++;
      }
      if (step.id === "primary" && round === 1) {
        save(policyFile, policy({ max_review_rounds: 1 }));
        return { ok: true, exitCode: 0, output: '{"verdict":"REQUEST_CHANGES","blocking":["redo"],"minor":[]}' };
      }
      if (step.id === gate.id) passes.push(round);
      return runtime(step, binding).invoke(request);
    } });
    try { assert.equal((await runSite()).reason, "exhausted"); }
    finally { delete process.env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT; }
    const state = await readState();
    assert.equal(state.global_config_root, root);
    assert.deepEqual(passes, [2]);
    assert.ok(Object.values(state.efforts).some(profile => profile.reason === "policy_clamped"));
    assert.equal(state.recap_disposition, "complete");
  });
}

export async function testPolicyTimeout(t) {
  const { setup } = await policyFixture(t);
  await t.test("a timed out mandatory gate cannot publish even with a passing payload", async () => {
    const { site, runSite, readState, update } = await setup("mandatory-timeout", { mandatory_steps: [gate] });
    update();
    const runtime = site.runtime;
    site.runtime = (step, binding) => step.id === gate.id ? { invoke: () => ({
      timedOut: true, ok: true, exitCode: 0, output: '{"passed":true}',
    }) } : runtime(step, binding);
    assert.equal((await runSite()).reason, "failed");
    const state = await readState();
    assert.equal(state.terminalReason, "gate failed");
    assert.equal(state.reviewed, undefined);
  });
}

export async function testPolicySettlement(t) {
  const { pipeline, setup } = await policyFixture(t);
  await t.test("templates alone keep failed review settlement", async () => {
    const { site, runSite, readState, update } = await setup("template-exhaust", null,
      { ...pipeline, max_review_rounds: 1 });
    update();
    const runtime = site.runtime;
    site.runtime = (step, binding) => step.id === "primary" ? { invoke: () => ({ ok: true, exitCode: 0,
      output: '{"verdict":"REQUEST_CHANGES","blocking":["redo"],"minor":[]}' }) } : runtime(step, binding);
    assert.equal((await runSite()).reason, "failed");
    assert.equal((await readState()).recap_disposition, "complete");
  });
}

export async function testPolicyExhaustion(t) {
  const { setup } = await policyFixture(t);
  await t.test("policy exhaustion retains claim until explicit failed settlement", async () => {
    const { site, runSite, readState, update, policyFile, folder } = await setup("holding", { max_review_rounds: 1 });
    update();
    const runtime = site.runtime;
    site.runtime = (step, binding) => step.id === "primary" ? { invoke: () => ({ ok: true, exitCode: 0,
      output: '{"verdict":"REQUEST_CHANGES","blocking":["redo"],"minor":[]}' }) } : runtime(step, binding);
    await assert.rejects(runSite(), /Review rounds exhausted/);
    const state = await readState();
    assert.ok(state.policyHold && state.claim && !fs.existsSync(folder + ".settled.json"));
    save(policyFile, policy({ max_review_rounds: 3 }));
    await assert.rejects(runSite(), /Operator settlement/);
    site.settlePolicyHold = state.pin_sha256 + ":" + state.claim.claim_id;
    const action = site.action;
    site.action = request => request.name === "decision-card" ? { emitted: true, number: 1 } : action(request);
    assert.equal((await runSite()).reason, "failed");
    assert.equal((await readState()).recap_disposition, "complete");
    assert.equal((await readState()).pin_sha256, state.pin_sha256);
  });
}

export async function testPolicyTriage(t) {
  const { setup } = await policyFixture(t);
  await t.test("triage repeats at the ceiling and holds on exhaustion", async () => {
    const { site, runSite, readState, live, update } = await setup("limited", {
      effort_max: "medium", max_triage_attempts: 2, timeout: 4500,
    });
    update();
    site.observe = request => ({ ...live(request), triage_authorized: true, recovery_authorized: true });
    const runtime = site.runtime;
    const levels = [];
    let opinions = 0;
    site.secondOpinion = () => {
      opinions++;
      return { independent: true, approved: true };
    };
    site.runtime = (step, binding) => step.id === "driver" ? { invoke: request => {
      levels.push([request.effort, request.timeout]);
      return { ok: false, exitCode: 17 };
    } } : runtime(step, binding);
    site.gitStatus = () => "clean";
    site.triage = ({ profile, actions, diagnostic }) => {
      assert.equal(profile.effort, "medium");
      assert.equal(profile.timeoutMs, 4500);
      return JSON.stringify({ diagnosis: "Stale cache", classification: "project",
        recovery_action: actions[diagnostic.priorActions.length], retry_stage: true });
    };
    site.recover = ({ scope }) => ({ scope, gates_unchanged: true, tests_unchanged: true, isolated: true, recovered: true });
    await assert.rejects(runSite(), /Triage exhausted/);
    assert.equal((await readState()).policyHold, "Triage exhausted");
    assert.deepEqual(levels, Array(3).fill(["medium", 4500]));
    assert.equal(opinions, 1);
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
  const { dir, setup } = await policyFixture(t);
  await t.test("runner and patrol check live approvals and pinned evidence on recovery", async () => {
    const { site, directory, folder, root, readState, update, live, explain, policyFile } = await setup("patrol");
    const { runTrain } = await load("wave-train-runner");
    const { enroll, patrol } = await load("wave-train-watchdog");
    const id = explain().pipeline_sha256;
    update(id);
    const store = path.join(root, "approvals.json");
    const module = `import fs from "node:fs";
      export default { ...${JSON.stringify(site)}, workspace: () => true,
        observe(request) {
          if (request.operation === "IMPLEMENT") {
            fs.writeFileSync(${JSON.stringify(store)}, JSON.stringify({ schema_version: 1, projects: {} }));
          }
          return { ...${JSON.stringify(live({}))}, ...request, observed_at: Date.now() };
        }
      }`;
    const hostFile = path.join(directory, "runner-host.mjs");
    fs.writeFileSync(hostFile, module, { mode: 0o600 });
    fs.mkdirSync(path.join(site.vault, "projects", "alpha", "briefs", "next"), { recursive: true });
    const registry = path.join(await dir(), "registry.json");
    const binding = { project: "alpha", root: directory, vault: site.vault, host_sha256: digest(module),
      grant_sha256: site.grant, global_config_root: root };
    await enroll(registry, binding);
    assert.equal(read(registry)[0].global_config_root, root);
    let revoked = false;
    site.checkpoint = state => {
      if (state.stage === "IMPLEMENT" && !revoked) {
        revoked = true;
        update(id, true);
      }
    };
    const run = () => runTrain(directory, site, undefined, digest(module));
    await assert.rejects(run(), /revoked/);
    assert.equal((await readState()).stage, "IMPLEMENT");
    let argv;
    const pass = async global_config_root => (await patrol(registry, { global_config_root,
      launch: args => { argv = args; } }))[0].status;
    assert.equal(await pass(), "held");
    update();
    save(policyFile, policy({ max_review_rounds: 1 }));
    const other = await dir();
    assert.equal(await pass(other), "held");
    process.env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT = other;
    try {
      assert.equal(await pass(), "held");
      assert.equal(await pass(root), "started");
    } finally {
      delete process.env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT;
    }
    assert.equal(argv[argv.indexOf("--global-config-root") + 1], root);
    const resumed = spawnSync(process.execPath, argv, { encoding: "utf8", timeout: 90000 });
    assert.equal(resumed.status, 1, resumed.stderr);
    assert.deepEqual(read(store).projects, {});
    assert.equal((await readState()).stage, "IMPLEMENT");
    assert.equal(await pass(), "held");
    save(policyFile, policy({}));
    update();
    fs.unlinkSync(policyFile);
    assert.equal(await pass(), "held");
    save(policyFile, policy({}));
    const original = await readState();
    const checkpoint = path.join(folder, "state.json");
    save(checkpoint, { ...original, global_config_root: directory });
    assert.equal(await pass(), "held");
    save(checkpoint, original);
    original.pin.fingerprints.local = "a".repeat(64);
    save(checkpoint, original);
    assert.equal(await pass(), "held");
    await assert.rejects(run(), /evidence drift/);
  });
}
