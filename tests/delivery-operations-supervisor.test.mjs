import { testPolicyConfiguration } from "./delivery-operations-pipeline-policy.mjs";
import { testHarnessUsage } from "./harness-usage.mjs";
import { discoverFixtureNames, estimateFixtureDuration, fixtureTest } from "./test-shards.mjs";
import fixtureDurations from "./fixture-durations.json" with { type: "json" };
import fixtureShards from "./fixture-shards.json" with { type: "json" };
import shardWeights from "../scripts/shard-weights.json" with { type: "json" };
import { evaluationHost, evaluationRuntime, hostMountInfo } from "./delivery-operations-supervisor-evaluation.test.mjs?helpers";
import childProcess from "node:child_process";
import { createHash, generateKeyPairSync } from "node:crypto";
import fs from "node:fs";
import { retainRecap } from "./delivery-operations-fixture.mjs";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { lstat, mkdtemp, realpath, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  boot, commitFixture, digest, exampleId, exists, gitIn, loadWiki, markdown, note,
  privateFixtureDirectory, read, removeScratch, repoPair, run, scratch, skills, write,
} from "./delivery-operations-fixture.mjs";
import {
  loadSupervisor, decisionInput, waveFixture, recommendedIds, blockersFor, loadBootstrappedWiki,
} from "./delivery-operations-supervisor-helpers.mjs";
import {
  testWaveTrain, testBeforeClaim, testRunnerSettlement, testEffectReconciliation,
  testBoundedRecovery,
} from "./delivery-operations-wave-train.mjs";

fixtureTest("Supervisor worker loads cover every runner case without fallback estimates", async t => {
  await t.test("patrol distinguishes progress, PID reuse and orphan custody", async () => {
    const { supervisorExited } = await loadSupervisor("runner-tick");
    const handle = { pid: 123, start: digest("original") };
    const proof = { pid: 123, code: 0, stopped: false };
    assert.equal(supervisorExited(handle, proof, () => handle), false);
    assert.equal(supervisorExited(handle, null, () => null), false);
    assert.equal(supervisorExited(handle, { ...proof, pid: 456 }, () => null), false);
    assert.equal(supervisorExited(handle, proof, () => ({ ...handle, start: digest("other") })), true);
    assert.equal(supervisorExited(handle, proof, () => null), true);
  });
  await t.test("identity lookup treats disappearance and Linux zombies as exited", async () => {
    const { processIdentity } = await loadSupervisor("agent-adapters");
    const pid = 2147483647;
    let probes = 0;
    const probe = () => {
      if (++probes > 1) throw Object.assign(new Error("gone"), { code: "ESRCH" });
    };
    assert.equal(processIdentity(pid, { probe }), null);
    if (process.platform === "linux") {
      const stat = state => pid + " (worker) " + state + " 1 77 " + "0 ".repeat(18);
      const lookup = read => processIdentity(pid, { probe() {}, read });
      assert.equal(lookup(() => stat("Z")), null);
      assert.equal(lookup(() => stat("S")).group, 77);
      assert.throws(() => lookup(() => { throw new Error("denied"); }), /denied/);
    } else assert.equal(probes, 2);
  });
  const { cancelWindowsTree } = await loadSupervisor("agent-adapters");
  for (const [outcome, exited] of [["ESRCH", true], ["live", false], ["EPERM", false]]) {
    await t.test("failed Windows taskkill with " + outcome + " probe", () => {
      const original = new Error("deadline exceeded");
      const calls = [];
      const child = { pid: 123, kill: () => calls.push("kill") };
      const failure = cancelWindowsTree(child, original, () => {
        calls.push("taskkill");
        throw new Error("taskkill failed");
      }, (pid, signal) => {
        calls.push([pid, signal]);
        if (outcome !== "live") throw Object.assign(new Error(outcome), { code: outcome });
      });
      assert.deepEqual(calls, exited ? ["taskkill", [123, 0]] : ["taskkill", [123, 0], "kill"]);
      if (exited) assert.equal(failure, original);
      else assert.equal(failure.message, "Unconfirmed process tree cancellation");
    });
  }
  await t.test("successful termination preserves the original failure without probing or killing", () => {
    const original = new Error("deadline exceeded");
    const calls = [];
    const child = { pid: 123, kill: () => calls.push("kill") };
    const failure = cancelWindowsTree(child, original, () => {
      calls.push("taskkill");
    }, () => calls.push("probe"));
    assert.equal(failure, original);
    assert.deepEqual(calls, ["taskkill"]);
  });
  await t.test("non-EPERM probe errors fail closed and attempt a direct kill", () => {
    const original = new Error("deadline exceeded");
    const calls = [];
    const child = { pid: 123, kill: () => calls.push("kill") };
    const failure = cancelWindowsTree(child, original, () => {
      calls.push("taskkill");
      throw new Error("taskkill failed");
    }, () => {
      calls.push("probe");
      throw Object.assign(new Error("probe failed"), { code: "EINVAL" });
    });
    assert.equal(failure.message, "Unconfirmed process tree cancellation");
    assert.deepEqual(calls, ["taskkill", "probe", "kill"]);
  });
  await t.test("default process.kill probe confirms an exited child and preserves the original failure", async () => {
    const childProcess = await import("node:child_process");
    const exited = childProcess.spawn(process.execPath, ["-e", ""]);
    await new Promise((resolve, reject) => {
      exited.once("error", reject);
      exited.once("close", resolve);
    });
    const original = new Error("deadline exceeded");
    const calls = [];
    const child = { pid: exited.pid, kill: () => calls.push("kill") };
    const failure = cancelWindowsTree(child, original, () => {
      calls.push("taskkill");
      throw new Error("taskkill failed");
    });
    assert.equal(failure, original);
    assert.deepEqual(calls, ["taskkill"]);
  });
  await t.test("qualified effort profiles and bounded retry signals", async () => {
    const { selectEffort, effortProfile } = await loadSupervisor("effort-profiles");
    for (const [client, model] of Object.entries({ codex: "gpt-6.3-astra", claude: "claude-opus-5-6",
      agy: "gemini-4-neon", grok: "grok-build", mcode: "minimax/MiniMax-M4" })) {
      const pair = { client, model };
      const profile = effortProfile(client, model);
      const initial = selectEffort(pair);
      const high = selectEffort({ ...pair, retry: 1 });
      assert.equal(initial.model, model);
      assert.equal(initial.effort, "medium");
      assert.equal(high.effort, "high");
      assert.equal(high.escalated_from, "medium");
      assert.equal(high.timeoutMs, profile.timeoutMsByEffort.high);
      assert.ok(high.timeoutMs > initial.timeoutMs);
      assert.equal(selectEffort({ ...pair, retry: 2 }).secondOpinion, true);
      assert.equal(selectEffort({ ...pair, retry: 20 }).effort, "high");
      if (client === "grok") assert.ok(high.maxPacketTokens < 200000);
      if (client === "mcode") assert.ok(high.reserveThinkingTokens > 0);
      if (profile.supportedEfforts.includes("low")) {
        assert.equal(selectEffort({ ...pair, task: "docs", retry: 1 }).effort, "medium");
      }
      for (const effort of ["low", "max", "xhigh", "unknown"]) {
        assert.throws(() => selectEffort({ ...pair, effort }), /Unsupported effort/);
      }
      assert.throws(() => selectEffort({ client, model: "unknown" }), /client\/model/);
    }
    assert.throws(() => effortProfile("unknown", "grok-build"), /client\/model/);
  });
  await t.test("triage resolves the first implementation agent or failed agent independent of transport", async () => {
    const { triageProfile } = await loadSupervisor("triage-recovery");
    const gate = { role: "gate", adapter: "shell", id: "lint" };
    const reviewer = { role: "review", adapter: "claude", model: "claude-opus-5-6", id: "review", timeout: 600000 };
    const agent = { role: "driver", adapter: "agy", model: "gemini-4-neon", id: "work", timeout: 600000 };
    const pipeline = { stages: [{ name: "implement", steps: [gate, { parallel: [gate, agent] }] },
      { name: "verify_and_review", steps: [reviewer] }] };
    assert.equal(triageProfile(pipeline, "review", 0).client, "agy");
    assert.equal(triageProfile(pipeline, "review", 1).effort, "high");
    pipeline.stages[0].steps = [gate];
    assert.equal(triageProfile(pipeline, "review", 0).model, reviewer.model);
    assert.throws(() => triageProfile(pipeline, "lint", 0), /triage agent/);
  });
  await t.test("diagnostic publication survives interruption and rejects mismatched prior actions", async t => {
    const { enterTriage } = await loadSupervisor("triage-recovery");
    const folder = privateFixtureDirectory(await scratch(t));
    const state = { stage: "IMPLEMENT", priorActions: ["renew-session"], triageAttempts: 1 };
    const error = { step: { id: "work", adapter: "codex" }, details: { stderr: "private key short-value" } };
    let status = "first";
    const ctx = { folder, state, pipeline: {}, host: { gitStatus: () => status }, check: async () => {},
      put(name, value) {
        const bytes = JSON.stringify(value) + "\n";
        fs.writeFileSync(path.join(folder, name), bytes, { mode: 0o600, flag: "wx" });
        return digest(bytes);
      },
      save() { throw new Error("Interrupted after publication"); } };
    await assert.rejects(enterTriage(ctx, error), /Interrupted after publication/);
    const original = await read(folder, "diagnostic-1.json");
    status = "changed";
    ctx.save = changes => Object.assign(state, changes);
    state.priorActions = [];
    await assert.rejects(enterTriage(ctx, error), /Diagnostic drift/);
    state.priorActions = ["renew-session"];
    await enterTriage(ctx, error);
    assert.equal(state.diagnosticDigest, digest(original));
    assert.equal(state.friction[0].diagnostic.gitStatus, "first");
    assert.doesNotMatch(await read(folder, "friction-log.json"), /short-value|private key/i);
    for (const stage of ["RECAP", "TERMINAL", "INTEGRATE"]) {
      state.stage = stage;
      await assert.rejects(enterTriage(ctx, error), /Ineligible triage/);
    }
  });
  await t.test("manual policy preserves baseline holds and pending acknowledgments", async () => {
    const { coordinatedClaim } = await loadSupervisor("between-wave-update");
    const state = { effects: {}, release: { version: "2.0.0", git_sha: "a".repeat(40) } };
    const ctx = { state, host: {}, grant: { project: "alpha" }, pipeline: { update_policy: "manual" },
      action: () => ({ number: 1, emitted: true }), check: () => ({}), save: changes => Object.assign(state, changes) };
    for (const updateStatus of ["applying", "uncertain"]) {
      state.updateStatus = updateStatus;
      await assert.rejects(coordinatedClaim(ctx, () => assert.fail("Claimed uncertain baseline")), /Unverified framework baseline/);
    }
    state.updateStatus = "updated";
    await coordinatedClaim(ctx, () => assert.equal(state.updateAck, "held"));
  });
  await t.test("UID-less hosts can import the runner and redact the fallback username", () => {
    const runner = new URL("release-train-supervisor/scripts/wave-train-runner.mjs", skills);
    const triage = new URL("triage-recovery.mjs", runner);
    const code = [
      'import os from "node:os"; import { syncBuiltinESMExports } from "node:module";',
      'let calls = 0; os.userInfo = () => { calls++; throw Error("missing user"); }; syncBuiltinESMExports();',
      'await import(' + JSON.stringify(runner.href) + ');',
      'if (calls) throw Error("eager user lookup");',
      'const { failureDetails } = await import(' + JSON.stringify(triage.href) + ');',
      'console.log(failureDetails({ stdout: "exampleuser failed" }).stdout);',
    ].join("\n");
    const output = childProcess.execFileSync(process.execPath, ["--input-type=module", "-e", code],
      { encoding: "utf8", env: { ...process.env, USER: "exampleuser", USERNAME: "exampleuser" } });
    assert.equal(output.trim(), "[user] failed");
  });
  await t.test("sample step budgets allow high effort", async () => {
    const { stepEffort } = await loadSupervisor("effort-profiles");
    const source = await readFile(new URL("release-train-supervisor/references/handover.md", skills), "utf8");
    const sample = JSON.parse(source.split("A synthetic pipeline follows")[1].split("\x60\x60\x60json")[1].split("\x60\x60\x60")[0]);
    for (const stage of sample.stages) {
      for (const step of stage.steps.flatMap(job => job.parallel ?? [job])) {
        if (["driver", "review"].includes(step.role)) assert.ok(step.timeout >= stepEffort(step, 1).timeoutMs);
      }
    }
  });
  await t.test("strict triage JSON and policy inputs", async t => {
    const { parseTriage } = await loadSupervisor("triage-recovery");
    const { runnerOptions } = await loadSupervisor("pipeline-schema");
    const quirk = { friction_key: "cache", root_cause: "Stale", reproduction: "Retry", prevention_proposal: "Reset" };
    const valid = { diagnosis: "Stale", recovery_action: "reset-sandbox", retry_stage: true, classification: "framework", quirk };
    await t.test("credential markers respect word boundaries and consume adjacent values", async () => {
      const { failureDetails } = await loadSupervisor("triage-recovery");
      for (const friction_key of ["disk-full", "task-runner-stale", "risk-check"]) {
        const response = parseTriage(JSON.stringify({ ...valid, diagnosis: friction_key, quirk: { ...quirk, friction_key } }));
        assert.equal(response.quirk.friction_key, friction_key);
        assert.equal(response.diagnosis, friction_key);
      }
      for (const text of ["Bearer tiny", "password: tiny", "private key tiny", "secret tiny", "credential tiny",
        "token tiny", "access_token tiny", "private key", "sk-tiny", "AKIAtiny"]) {
        const response = parseTriage(JSON.stringify({ ...valid, diagnosis: text, quirk: { ...quirk, root_cause: text } }));
        assert.doesNotMatch(JSON.stringify([response, failureDetails({ stdout: text })]), /tiny|private key/i);
      }
    });
    assert.equal(parseTriage(JSON.stringify(valid)).quirk.title, "Stale");
    for (const change of [{ diagnosis: " " }, { diagnosis: null }, { recovery_action: "" }, { recovery_action: [] },
      { retry_stage: "false" }, { classification: "unknown" }, { extra: true }, { quirk: { ...quirk, extra: true } },
      { quirk: { ...quirk, root_cause: 42 } }, { quirk: { ...quirk, reproduction: undefined } }]) {
      assert.throws(() => parseTriage(JSON.stringify({ ...valid, ...change })));
    }
    for (const field of Object.keys(valid).filter(key => key !== "quirk")) {
      assert.throws(() => parseTriage(JSON.stringify({ ...valid, [field]: undefined })));
    }
    assert.equal(runnerOptions({}).max_triage_attempts, 5);
    assert.equal(runnerOptions({}).update_policy, "manual");
    for (const value of [0, -1, 0.5, 7200001, null, "1"]) {
      assert.throws(() => runnerOptions({ max_triage_attempts: value }));
      assert.throws(() => runnerOptions({ stall_timeout_ms: value }));
    }
    assert.throws(() => runnerOptions({ max_triage_attempts: 21 }));
    assert.throws(() => runnerOptions({ update_policy: "always" }));
    const { shouldUpdateBetweenWaves } = await loadSupervisor("between-wave-update");
    const notice = { schema_version: 1, version: "2.0.0", git_sha: "a".repeat(40),
      released_at: new Date().toISOString(), requires_skill_sync: true, requires_wiki_runtime_sync: false,
      resolved_friction_keys: ["cache"] };
    const facts = { version: "1.0.0", git_sha: "b".repeat(40), verified: true, authorized: true, clean: true,
      siblingLock: false, waveMutation: false, hitKeys: ["cache"] };
    await t.test("release timestamps require valid UTC dates with optional milliseconds", () => {
      const accepts = released_at => shouldUpdateBetweenWaves("auto", { ...notice, released_at }, facts);
      for (const fraction of ["", ".1", ".12", ".123"]) assert.ok(accepts("2026-12-28T01:00:00" + fraction + "Z"));
      for (const date of ["2026-02-30T00:00:00Z", "2026-12-28T01:00:00", "2026-12-28T24:00:00Z",
        "2026-12-28T01:00:00.1234Z"]) assert.equal(accepts(date), false);
    });
    assert.equal(shouldUpdateBetweenWaves("relevant-only", notice, facts), true);
    assert.equal(shouldUpdateBetweenWaves("relevant-only", notice, { ...facts, hitKeys: [] }), false);
    assert.equal(shouldUpdateBetweenWaves("manual", notice, facts), false);
    for (const patch of [{ verified: false }, { authorized: false }, { version: "bad" }, { version: "3.0.0" }]) {
      assert.equal(shouldUpdateBetweenWaves("auto", notice, { ...facts, ...patch }), false);
    }
  });
  // Import in a fresh registry, even when this test runs inside one worker.
  const supervisor = "delivery-operations-supervisor.test.mjs";
  const runner = "delivery-operations-supervisor-runner.test.mjs";
  function registrations(suite) {
    return discoverFixtureNames([suite]);
  }
  const inventory = new Map([
    ["delivery-operations-supervisor-evaluation.test.mjs",
      "95c21bcf45a5a0742b2b9e3b31290bff16c3e2eff954a4e5cc10a224604de216"],
    ["delivery-operations-supervisor-lifecycle.test.mjs",
      "4e2d576ab2203ba638d26f39ee049735922a7b69eb9c5781d2994b9d687c61de"],
    ["delivery-operations-supervisor-runner-boundary.test.mjs",
      "7e7546829284a14307cc2bb8eac72f9e8b4a268b8e42a5a12391c572974f8638"],
    ["delivery-operations-supervisor-runner-preclaim.test.mjs",
      "b2b3c7bdac88f2d05516246746522fc5de0617cdf3e558e8885f704d798e4014"],
    ["delivery-operations-supervisor-runner-recovery.test.mjs",
      "0b04aa1dc860a78d9cf260a5b400b2789abe02d32c06502d4c878305afdcb420"],
    [runner,
      "73f63fe034a55f755901f00c068d0b609db4032cfd66ca495b7aa7a91754987d"],
    [supervisor,
      "fe4d1f4269b601102ac7f437406f4ac6897eb231b668575015094f95b75a74ed"],
  ]);
  const suites = new Map([...inventory.keys()].map(file => [file, registrations(file)]));
  const names = [...suites.values()].flat();
  assert.equal(new Set(names).size, names.length, "Duplicate Supervisor registration");
  assert.equal(names.length, 171);
  assert.equal(createHash("sha256").update(JSON.stringify(names.toSorted())).digest("hex"),
    "5c38c6597881832ddb3a9eb8c6c9717cf5859d321b71efe8661c4d36e2da83f6");
  const preclaim = [
    "runner: before claim apply",
    "runner: before claim rollback",
    "runner: before claim unknown, offline",
    "runner: before claim dirty, locked",
    "runner: before claim malformed, race",
    "runner: preclaim recovery, lease, writer and challenge identity",
  ];
  const credential = [
    "runner: review rejection survives nonzero",
    "runner: review rejection survives stdout-only",
    "runner: review rejection survives oversized, agy-protocol",
    "runner: parallel failure replay retains the recorded failing peer and digest",
    "runner: terminal boundary reject, reject-repair",
    "runner: terminal boundary double-stall, recap",
    "runner: uncertain write requires reconciliation for codex-app-server, codex, codex-direct",
    "runner: bounded recovery recover",
    "runner: bounded recovery exhaust",
    "runner: bounded recovery stop, forbidden",
    "runner: bounded recovery repeat, stall",
    "runner: credential literals hold the sealed patch before dispatch",
  ];
  const admissionAndRecovery = [
    "runner: fast exits report child status even with unread stdin",
    "runner: pipeline schema compiles and previews dry-run status",
    "runner: adapters parse stream frames, scrub secrets and paths, and pin CLI args",
    "runner: codex and shell adapters cancel process trees cleanly",
    "deterministic runner cancels, resumes, relays and settles",
    "runner: trusted admission receives only the approved config locations and denies missing evidence",
    ...preclaim,
    ...credential,
  ];
  const expected = [
    ...admissionAndRecovery,
    "runner: terminal evidence for exhaustion",
    "runner: terminal evidence for gate",
    "runner: terminal evidence for driver",
    "runner: terminal evidence for repair",
    "runner: terminal evidence for lost",
    "runner: terminal evidence for uncertain",
    "runner: extension between claim and close, prior pin false",
    "runner: extension between claim and close, prior pin true",
    "runner: terminal recap waits for parallel peers and marks only absent external inputs",
    "runner: terminal recap excludes the previous rejection when the correction gate fails",
    "runner: required rejection drains abort-error gate and always runs after hook",
    "runner: required rejection drains nonzero gate and always runs after hook",
    "runner: CI outlasts twenty polls, resumes its original deadline and records partial relay",
    "runner: a dirty PR enters FIX immediately even with a missing webhook",
    "runner: webhook grace is bounded by the CI deadline and stays expired on resume",
    "runner: external correction with 1 allowed rounds",
    "runner: external correction with 2 allowed rounds",
    "runner: pipeline deadlines and uncertain Driver custody",
    "runner: patrol repairs final and idle settlement crashes",
    "runner: preclaim discovery and challenge identity",
    "runner: preclaim readiness stalls and lost response",
    "runner: preclaim resume and legacy custody",
    "runner: live drain waits for exit and enforces polling deadlines",
    "runner: live drain handles long publication history",
    "runner: adapter checkpoints before spawn",
    "runner: offline event recovery and retained leases",
    "runner: manual restart and patrol settlement",
    "runner: reconcile pre-call, lost acknowledgement and unknown outcomes during execution",
    "runner: reconcile pre-call, lost acknowledgement and unknown outcomes during settlement",
  ];
  assert.deepEqual(names.filter(name => name.startsWith("runner: ") || name.startsWith("deterministic runner")).sort(),
    expected.sort());
  for (const name of names) {
    assert.ok(Object.hasOwn(fixtureDurations, name) && Number.isSafeInteger(fixtureDurations[name]) &&
      fixtureDurations[name] > 0, "Missing positive Supervisor duration: " + name);
  }
  const { blacksmithWindowsRun52506583519, pipelinePolicy } = shardWeights.calibration;
  for (const [suite, names] of suites) {
    assert.ok(names.length >= 15, suite);
    assert.equal(createHash("sha256").update(JSON.stringify(names.toSorted())).digest("hex"), inventory.get(suite), suite);
    const weights = names.map(name => estimateFixtureDuration(name, NaN));
    assert.deepEqual(names.filter((_, i) => !Number.isSafeInteger(weights[i]) || weights[i] <= 0), [],
      "Supervisor titles with invalid durations or the 100 ms fallback");

    // Replay the complete inventory before platform-specific skips. Stable
    // sorting and indexOf preserve registration and first-worker tie breaks.
    const totals = [0, 0, 0, 0];
    for (const weight of weights.sort((a, b) => b - a)) totals[totals.indexOf(Math.min(...totals))] += weight;
    assert.deepEqual(fixtureShards[suite], totals);
    assert.ok(Math.max(...totals) <= 1.05 * Math.min(...totals), "Unbalanced Supervisor workers: " + totals);
    assert.equal(Math.max(...totals), blacksmithWindowsRun52506583519.spansMs[suite], suite);
  }

  // Replay the six-shard projections in their original normalized units.
  const peaks = new Map(Object.entries(pipelinePolicy.snapshot.workerPeaksMs));
  assert.deepEqual([...peaks.keys()].sort(), [...suites.keys()].sort());
  const latest = shardWeights.calibration.blacksmithWindowsReplay52203744383;
  assert.deepEqual(latest.jobIntervalsUtc.map(([start, end]) => Date.parse(end) - Date.parse(start)),
    latest.jobDurationsMs);
  const duration = titles => titles.reduce((sum, name) => sum + fixtureDurations[name], 0);
  assert.equal(duration(names), 12_065_419);
  assert.equal(latest.preclaimRunnerMs, 379_620);
  assert.equal(latest.credentialRunnerMs, 733_340);

  // Coarse regression bound: keep each replay's recorded per-shard job duration
  // (ignoring companion-suite reshuffles across win32/6 seeds) and apply only
  // the split Supervisor/runner worker-peak deltas, assuming four concurrent workers.
  // Replay 52177722626 is an upper-bound regression check against the earlier unsplit baseline.
  for (const replay of [shardWeights.calibration.blacksmithWindowsReplay52177722626, latest]) {
    assert.equal(createHash("sha256").update(JSON.stringify(replay.spansMs)).digest("hex"), replay.sha256);
    const baseline = replay.jobDurationsMs;
    assert.equal(baseline.length, 6);
    const projected = [...baseline];
    projected[2] += peaks.get(runner) - replay.spansMs[supervisor];
    // Double up on the lightest companion shard.
    const companions = [0, 1, 3, 4, 5].sort((a, b) => baseline[a] - baseline[b]);
    const remaining = [...peaks].filter(([suite]) => suite !== runner).map(([, peak]) => peak);
    remaining.sort((a, b) => b - a).forEach((peak, i) => {
      projected[companions[i % companions.length]] += peak;
    });
    const spread = times => Math.max(...times) - Math.min(...times);
    assert.ok(Math.max(...projected) < Math.max(...baseline) && spread(projected) < spread(baseline),
      "Expected a lower Windows peak and spread: " + projected);
  }
});

fixtureTest("Supervisor audits hosted CI and settles verified review threads within grants", async () => {
  const guide = async name => (await readFile(new URL("release-train-supervisor/references/" + name + ".md", skills),
    "utf8")).replace(/\s+/g, " ");
  const q1 = (await guide("self-improvement-loop")).split("**Speed & Critical Path**")[1].split("2. **")[0];
  assert.match(q1, /gh run view <run-id> --json jobs.*gh api repos\/<owner>\/<repo>\/actions\/jobs\/<id>/);
  assert.match(q1, /shard.*step.*cache.*redundant.*recurring.*CI-speedup brief/);
  const review = (await guide("wave-train")).split("## PR review threads ")[1].split("## ")[0];
  assert.match(review, /active .*finish.*bounded .*wave-train.*reply.*resolve.*without extra confirmation/);
  assert.match(review, /verified fix.*unchanged baseline.*style-only.*out-of-scope.*archived artifact/);
  assert.match(review, /unfixed blocker.*drift.*security.*numbered Decision Card/);
  assert.match(review, /unresolvedThreads: 0.*mergeStateStatus: CLEAN/);
});

fixtureTest("wave audits bind evidence to each root and require complete retirement", async () => {
  const file = new URL("release-train-supervisor/references/self-improvement-loop.md", skills);
  const audit = (await readFile(file, "utf8")).split("## Spec drift audit")[1].split("\n## ")[0].replace(/\s+/g, " ");
  assert.match(audit, /wiki-delivery-sync. 1\.20\.0\+.*wiki-wave-recap\.mjs.*store_head.*retire_capabilities.*older runtimes, fail closed/);
  assert.match(audit, /spec_citations.{0,60}store_head.{0,60}Git-backed store/);
  assert.match(audit, /paths.{0,25}code_citations.{0,50}integrated product .head. in .repository_root/);
  assert.match(audit, /archived .\.openspec\.yaml.{0,60}retire_capabilities: true/);
  assert.match(audit, /delta removes every prior requirement.{0,90}absent/);
  assert.match(audit, /fail closed.{0,80}missing promotion/i);
});

fixtureTest("scratch cleanup removes nested Git files and enables native filesystem retries", async t => {
  const root = await scratch(t);
  const pack = path.join(root, "vault", ".git", "objects", "pack");
  await mkdir(pack, { recursive: true });
  await writeFile(path.join(pack, "test.pack"), "fixture data");

  await removeScratch(root);
  assert.equal(await exists(root), false);

  // Node handles ENOTEMPTY, EBUSY and EPERM when these retry options are set.
  const remove = t.mock.fn();
  await removeScratch(root, remove);
  assert.equal(remove.mock.callCount(), 1);
  assert.deepEqual(remove.mock.calls[0].arguments, [
    root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 },
  ]);
});

fixtureTest("Wave-Train claims enforce the pinned root, authenticated cancellation and the selected outcome", async t => {
  await t.test("Wave-Train request and deadline agree on whole milliseconds", async () => {
    const train = await loadSupervisor("wave-train");
    const gate = await loadSupervisor("decision-gate-bridge");
    assert.strictEqual(train.parseWaveTrainRequest, gate.parseWaveTrainRequest);
    const request = gate.parseWaveTrainRequest(["wave-train", "alpha", "max-wall-hours=0.0000025"]);
    assert.equal(gate.wallDeadline({ ...request, issued_at_ms: 10 }), 19);
    assert.throws(() => gate.parseWaveTrainRequest(["wave-train", "max-wall-hours=0.0000001"]), /Invalid max-wall/);
    assert.ok(Number.isNaN(gate.wallDeadline({ ...request, max_wall_hours: 0 })));
  });
  const { claimWave, settleWave, grantDigest } = await loadSupervisor("wave-train");
  const { assertDecisionAllowsWave, cancelDecisionCard, createDecisionCard, inspectDecisionCard, verifyDecisionReply } =
    await loadSupervisor("decision-gate-bridge");
  const directory = privateFixtureDirectory(await scratch(t));
  const recordsRoot = privateFixtureDirectory(await scratch(t));
  const context = { recordsRoot, project: "alpha", clock: () => 2000 };
  const grant = { schema_version: 1, grant_id: "train-one", project: context.project, issued_at_ms: 1000,
    expires_at_ms: 7200000, max_waves: 2, max_wall_hours: 1, pause_file: "pause-train-one",
    auto_promote_loop_improvements: false, decisionRecordsRoot: recordsRoot };
  await t.test("store IDs are optional and preserve the original grant digest", async () => {
    const { validatedGrant } = await loadSupervisor("wave-train-lifecycle");
    assert.equal(grantDigest(grant), createHash("sha256").update(JSON.stringify(grant)).digest("hex"));
    assert.ok(!Object.hasOwn(validatedGrant(grant), "store_id"));
    for (const store_id of ["", "A", "two--parts", "-one", "one-", "a".repeat(129), null, 2]) {
      assert.throws(() => validatedGrant({ ...grant, store_id }), /invalid Wave-Train grant/);
    }
    const bound = { ...grant, store_id: "alpha-2" };
    assert.equal(validatedGrant(bound).store_id, bound.store_id);
    assert.notEqual(grantDigest(bound), grantDigest(grant));
  });

  await t.test("preflight verifies only configured stores and redacts private details", async t => {
    const { trainPreflight } = await loadSupervisor("wave-train");
    const { vault, repo } = await repoPair(t);
    const store = await scratch(t);
    const other = await scratch(t);
    const recordsRoot = privateFixtureDirectory(await scratch(t));
    const shadow = path.join(vault, "projects/alpha/openspec");
    const id = "alpha-2";
    const now = Date.now();
    const registry = stores => ({ status: 0, stdout: JSON.stringify({ stores }) });
    const registered = { id, root: store };
    const external = "openspec_mode: external-store\nopenspec_store: " + id + "\n";
    const local = "    openspec_store: " + id + "\n";
    const rootOnly = "    openspec_store_root: " + JSON.stringify(store) + "\n";
    await mkdir(path.dirname(shadow), { recursive: true });
    await mkdir(path.join(vault, "_meta"));
    await write(vault, ".gitignore", "/_meta/local.md\n");
    await mkdir(path.join(store, ".openspec-store"));
    await write(store, ".openspec-store/store.yaml", "id: " + id + "\n");
    async function check({ profile = "", privateFields = "", store_id, result = registry([registered]),
      isDirectory, expected = "pass", calls = 1 } = {}) {
      await write(vault, "projects/alpha/PROJECT.md", "---\nproject_key: alpha\nrepository: team/alpha\n" + profile + "---\n");
      await write(vault, "_meta/local.md", "---\nprojects:\n  - project_key: alpha\n    repository: team/alpha\n" +
        "    project_path: projects/alpha\n    repository_root: " + JSON.stringify(repo) + "\n" + privateFields + "---\n");
      await write(recordsRoot, "grant.json", JSON.stringify({ ...grant, issued_at_ms: now,
        expires_at_ms: now + 600000, decisionRecordsRoot: recordsRoot, store_id }));
      let count = 0;
      const report = await trainPreflight({ project: "alpha", root: vault, recordsRoot, isDirectory,
        listStores() {
          count++;
          return result;
        } });
      assert.deepEqual(report.checks.slice(0, 4).map(row => row.id), ["merge_authority", "records_root", "grant", "binding"]);
      assert.ok(report.checks.slice(0, 4).every(row => row.status === "pass"), JSON.stringify(report));
      assert.equal(report.checks.length, expected === "absent" ? 4 : 5);
      assert.equal(report.ok, expected !== "fail", JSON.stringify(report));
      assert.equal(report.authority, "none");
      if (expected !== "absent") {
        assert.equal(report.checks[4].id, "openspec_store");
        assert.equal(report.checks[4].status, expected);
        if (!report.ok) assert.match(report.checks[4].remedy, /Verify/);
      }
      for (const secret of [vault, repo, store, other, recordsRoot, id, "private-error"]) {
        assert.ok(!JSON.stringify(report).includes(secret));
      }
      assert.equal(count, calls);
    }
    await t.test("unbound projects retain four checks", () => check({ expected: "absent", calls: 0 }));
    await t.test("ordinary product specs need no registry", async () => {
      const planning = path.join(repo, "openspec");
      await mkdir(path.join(planning, "specs"), { recursive: true });
      try {
        await check({ expected: "absent", calls: 0 });
      } finally {
        await removeScratch(planning);
      }
    });
    await t.test("project store is blocked without a private checkout", async () => {
      await check({ profile: external });
      await rm(path.join(vault, "_meta/local.md"));
      const report = await trainPreflight({ project: "alpha", root: vault, recordsRoot });
      assert.equal(report.ok, false);
      assert.equal(report.checks[3].status, "fail");
      assert.equal(report.checks[4].id, "openspec_store");
      assert.equal(report.checks[4].status, "blocked");
    });
    await t.test("incomplete installed wiki retains four checks even with a grant store", async t => {
      await check({ store_id: id });
      const installed = await scratch(t);
      for (const name of ["release-train-supervisor", "wiki-delivery-sync"]) {
        await fs.promises.cp(new URL(name, skills), path.join(installed, name), { recursive: true });
      }
      await rm(path.join(installed, "wiki-delivery-sync/scripts/wiki-overlap.mjs"));
      const entry = path.join(installed, "release-train-supervisor/scripts/wave-train.mjs");
      const copy = await import(pathToFileURL(entry));
      const report = await copy.trainPreflight({ project: "alpha", root: vault, recordsRoot });
      assert.equal(report.ok, false);
      assert.deepEqual(report.checks.map(row => row.status), ["blocked", "pass", "pass", "blocked"]);
      assert.equal(report.checks[3].reason, "Unverified wiki helpers");
    });
    await t.test("default registry command sends only allowlisted environment and exact arguments",
      { skip: process.platform === "win32" && "Requires a POSIX executable fixture" }, async t => {
        await check({ profile: external });
        const bin = await scratch(t);
        const capture = path.join(bin, "request.json");
        await writeFile(path.join(bin, "openspec"), `#!/usr/bin/env node
require("node:fs").writeFileSync(${JSON.stringify(capture)}, JSON.stringify([process.argv.slice(2), process.env]));
console.log(${JSON.stringify(registry([registered]).stdout)});
`, { mode: 0o700 });
        const original = process.env;
        const PATH = [bin, path.dirname(process.execPath), original.PATH].join(path.delimiter);
        process.env = { ...original, PATH, PRIVATE_FIXTURE: "omit" };
        delete process.env.NODE_V8_COVERAGE;
        try {
          const report = await trainPreflight({ project: "alpha", root: vault, recordsRoot });
          assert.equal(report.ok, true, JSON.stringify(report));
          assert.equal(report.checks[4].status, "pass");
          const [args, env] = JSON.parse(await readFile(capture, "utf8"));
          assert.deepEqual(args, ["store", "list", "--json"]);
          const expected = { PATH, OPENSPEC_TELEMETRY: "0", DO_NOT_TRACK: "1", CI: "1" };
          for (const key of ["SystemRoot", "HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "XDG_CONFIG_HOME", "XDG_DATA_HOME"]) {
            if (original[key]) expected[key] = original[key];
          }
          // macOS CoreFoundation may inject __CF_USER_TEXT_ENCODING into child Node processes.
          if (!Object.hasOwn(expected, "__CF_USER_TEXT_ENCODING")) delete env.__CF_USER_TEXT_ENCODING;
          assert.deepEqual(env, expected);
        } finally {
          process.env = original;
        }
      });
    const linkType = process.platform === "win32" ? "junction" : "dir";
    await t.test("registered roots allow ancestor aliases but reject linked leaves", async t => {
      const base = await scratch(t);
      const alias = path.join(base, "alias");
      const leaf = path.join(base, "leaf");
      await fs.promises.symlink(path.dirname(store), alias, linkType);
      await fs.promises.symlink(store, leaf, linkType);
      await check({ privateFields: rootOnly, result: registry([{ id, root: path.join(alias, path.basename(store)) }]) });
      await check({ privateFields: rootOnly, result: registry([{ id, root: leaf }]), expected: "fail" });
    });
    await t.test("linked, dangling and non-directory shadow entries fail closed", async () => {
      const target = path.join(other, "empty");
      await mkdir(target);
      await fs.promises.symlink(target, shadow, linkType);
      try {
        await check({ calls: 0, expected: "fail" });
        await removeScratch(target);
        await check({ calls: 0, expected: "fail" });
      } finally {
        await fs.promises.unlink(shadow);
      }
      await writeFile(shadow, "");
      try {
        await check({ calls: 0, expected: "fail" });
      } finally {
        await rm(shadow);
      }
    });
    await t.test("an empty shadow directory must be usable even without an owner", async () => {
      await mkdir(shadow);
      try {
        await check({ calls: 0, expected: "absent" });
        await check({ calls: 0, isDirectory: () => false, expected: "fail" });
      } finally {
        await removeScratch(shadow);
      }
    });
    await t.test("unreadable shadow directory fails closed",
      { skip: (process.platform === "win32" || process.getuid?.() === 0) && "Requires enforced POSIX directory permissions for a non-root user" }, async () => {
        await mkdir(shadow);
        try {
          await fs.promises.chmod(shadow, 0o000);
          await check({ calls: 0, expected: "fail" });
        } finally {
          await fs.promises.chmod(shadow, 0o700);
          await removeScratch(shadow);
        }
      });
    await t.test("project, private, root-only and grant bindings", async () => {
      await check({ profile: external });
      await check({ privateFields: local });
      await check({ privateFields: rootOnly });
      await check({ store_id: id });
      await check({ profile: external, privateFields: local + rootOnly, store_id: id });
      await check({ profile: "openspec_mode: external-store\n", calls: 0, expected: "fail" });
      for (const fields of [{ profile: external }, { privateFields: local }, { privateFields: rootOnly }]) {
        await check({ ...fields, store_id: "different", calls: 0, expected: "fail" });
      }
    });
    await t.test("a verified grant cannot bypass a missing checkout or vault", async () => {
      await check({ store_id: id });
      await rm(path.join(vault, "_meta/local.md"));
      const input = { project: "alpha", root: vault, recordsRoot, listStores: () => assert.fail("unexpected registry") };
      const blocked = await trainPreflight(input);
      assert.equal(blocked.checks[3].status, "fail");
      assert.equal(blocked.checks[4].status, "blocked");
      const invalid = await trainPreflight({ ...input, root: other });
      assert.equal(invalid.ok, false);
      assert.equal(invalid.checks.length, 4);
    });
    const denied = () => { throw new Error("private-error"); };
    await t.test("root-only resolution still requires a valid, matching registry directory", async () => {
      for (const result of [{ status: 1, stderr: "private-error" }, { status: 0, stdout: "{" }, registry({}),
        registry([null]), registry([]), registry([{ id: "another", root: store }]), registry([registered, registered]),
        registry([{ ...registered, available: false }]), registry([{ id }]), registry([{ id, root: other }])]) {
        await check({ privateFields: rootOnly, result, expected: "fail" });
      }
      await check({ privateFields: rootOnly, isDirectory: denied, expected: "fail" });
      for (const root of [path.join(other, "missing"), path.join(store, ".openspec-store/store.yaml")]) {
        await check({ profile: external, result: registry([{ id, root }]), expected: "fail" });
      }
    });
    await t.test("shadow specs and archive-only retirements require usable vault storage", async () => {
      for (const name of ["specs", "changes/archive"]) {
        await mkdir(path.join(shadow, name), { recursive: true });
        await check({ calls: 0 });
        await check({ calls: 0, isDirectory: denied, expected: "fail" });
        await removeScratch(shadow);
      }
    });
    await t.test("shared and dedicated pointers reconcile grants and registration", async () => {
      await mkdir(path.join(repo, "openspec/.local"), { recursive: true });
      await write(repo, "openspec/.local/store-checkout.yaml", JSON.stringify({ project: repo, path: store, store: id }));
      for (const checkout of ["shared", "dedicated"]) {
        await write(repo, "openspec/config.yaml", "store: { id: " + id + ", checkout: " + checkout + " }\n");
        await check();
        await check({ store_id: "different", calls: 0, expected: "fail" });
        await check({ result: registry([]), expected: "fail" });
      }
    });
  });
  const settlementKey = generateKeyPairSync("ed25519").privateKey;
  const proposal = handoverSha256 => ({ directory, grant, handoverSha256, clock: context.clock, changeId: exampleId,
    env: { RECORDS_ROOT: path.join(recordsRoot, "unavailable") },
    settlementKey, readLive: () => ({ grant_sha256: grantDigest(grant), handover_sha256: handoverSha256,
      phase_authority: true, live_scope_verified: true, adapter: "herdr", adapter_qualified: true,
      revoked: false, goal_drift: false, scope_drift: false, invariant_drift: false,
      ci_failure: false, security_finding: false }) });
  const bound = { channelBinding: "a".repeat(64), responderBinding: "b".repeat(64) };
  const initial = proposal("a".repeat(64));
  const { decisionRecordsRoot: _pin, ...unpinnedGrant } = grant;
  const unpinned = { ...initial, grant: unpinnedGrant, readLive: () => { throw new Error("live check reached"); } };
  assert.throws(() => claimWave(unpinned), /decision-records-root-ambiguous/);
  for (const env of [{}, { RECORDS_ROOT: directory }]) {
    assert.throws(() => claimWave({ ...unpinned, env }), /live check reached/);
  }
  assert.notEqual(grantDigest(grant), grantDigest({ ...grant, decisionRecordsRoot: directory }));
  const strictGrant = { ...grant, requirePinnedDecisionRoot: true };
  assert.notEqual(grantDigest(grant), grantDigest(strictGrant));
  assert.notEqual(grantDigest(grant), grantDigest({ ...grant, requirePinnedDecisionRoot: false }));
  assert.throws(() => grantDigest({ ...grant, requirePinnedDecisionRoot: "true" }), /invalid Wave-Train grant/);
  assert.throws(() => grantDigest({ ...strictGrant, decisionRecordsRoot: "relative" }), /invalid Wave-Train grant/);
  assert.throws(() => claimWave({ ...unpinned, grant: { ...unpinnedGrant, requirePinnedDecisionRoot: true } }),
    /decision-records-root-required/);
  assert.throws(() => claimWave({ ...unpinned, env: {}, requirePinnedDecisionRoot: true }),
    /decision-records-root-required/);
  assert.throws(() => claimWave({ ...initial, grant: strictGrant, changeId: undefined }), /invalid-change-id/);
  assert.throws(() => claimWave({ ...initial, requireChangeId: true, changeId: undefined }), /invalid-change-id/);
  assert.throws(() => assertDecisionAllowsWave(recordsRoot, context.project, context.clock(), undefined,
    { requireChangeId: true }), /invalid-change-id/);
  for (const changeId of [null, "", "../invalid", 123]) {
    assert.throws(() => claimWave({ ...initial, changeId }), /invalid-change-id/);
  }
  assert.doesNotThrow(() => assertDecisionAllowsWave(recordsRoot, context.project, context.clock()));
  const first = createDecisionCard(context, { ...decisionInput(), transport: "hermes",
    channel: { kind: "telegram", ...bound } });
  assert.throws(() => claimWave({ ...unpinned, env: { RECORDS_ROOT: recordsRoot } }), /decision-records-root-ambiguous/);
  assert.throws(() => claimWave({ ...unpinned, env: {}, decisionRecordsRoot: recordsRoot }), /decision records root mismatch/);
  assert.throws(() => claimWave({ ...initial, decisionRecordsRoot: directory }), /decision records root mismatch/);
  assert.throws(() => claimWave({ ...initial, recordsRoot: directory }), /decision records root mismatch/);
  for (const bindings of [{}, { ...bound, channelBinding: "c".repeat(64) },
    { ...bound, responderBinding: "d".repeat(64) }]) {
    assert.throws(() => cancelDecisionCard(context, first.cardId, bindings), /(?:channel|responder)-mismatch/);
    assert.equal(inspectDecisionCard(context).status, "pending");
    assert.throws(() => claimWave(initial), /pending-decision-card/);
  }
  assert.equal(cancelDecisionCard(context, first.cardId, bound).status, "cancelled");
  assert.deepEqual(await readdir(directory), []);
  const halt = createDecisionCard(context, decisionInput("B"));
  verifyDecisionReply(context, { cardId: halt.cardId, code: "B2" });
  const otherChange = { ...initial, changeId: "other-change", readLive: unpinned.readLive };
  assert.throws(() => claimWave(initial), /decision-does-not-permit-continuation/);
  assert.throws(() => claimWave(otherChange), /decision-does-not-permit-continuation/);
  const withdrawn = createDecisionCard(context, decisionInput("C"));
  cancelDecisionCard(context, withdrawn.cardId);
  assert.throws(() => claimWave(initial), /decision-does-not-permit-continuation/);
  const otherProceed = createDecisionCard(context, { ...decisionInput(), changeId: otherChange.changeId });
  assert.throws(() => claimWave(initial), /pending-decision-card/);
  verifyDecisionReply(context, { cardId: otherProceed.cardId, code: "A1" });
  assert.throws(() => claimWave(otherChange), /live check reached/);
  assert.throws(() => claimWave(initial), /decision-does-not-permit-continuation/);
  const proceed = createDecisionCard(context, decisionInput("D"));
  verifyDecisionReply(context, { cardId: proceed.cardId, code: "D1" });
  assert.throws(() => claimWave({ ...initial, grant: strictGrant }), /live authority/);
  const strictClaim = (handoverSha256) => {
    const input = proposal(handoverSha256);
    return { ...input, grant: strictGrant, requirePinnedDecisionRoot: true, decisionRecordsRoot: recordsRoot,
      readLive: () => ({ ...input.readLive(), grant_sha256: grantDigest(strictGrant) }) };
  };
  const claim = claimWave(strictClaim("a".repeat(64)));
  assert.equal(claim.grant_sha256, grantDigest(strictGrant));
  const disposition = { directory, grant: strictGrant, wave: 1, settlementKey,
    settlement: { claim_id: claim.claim_id, outcome: "never_launched", evidence_sha256: "c".repeat(64),
      no_pending_launch_verified: true } };
  const settlement = retainRecap(disposition);
  await t.test("native usage stays separate from signed recap evidence", async child => {
    await testHarnessUsage(await scratch(child), { ...disposition, claim, settlement });
  });
  settleWave({ ...disposition, settlement });
  const second = createDecisionCard(context, decisionInput("E"));
  assert.throws(() => claimWave(proposal("b".repeat(64))), /pending-decision-card/);
  await writeFile(path.join(recordsRoot, second.stateFile), "{");
  assert.throws(() => claimWave(proposal("b".repeat(64))), /untrusted-decision-state/);
  assert.ok(!(await readdir(directory)).includes("train-one-wave-2.claim.json"));
});

fixtureTest("Decision Gate pauses Wave-Train at the ledger reserve with room to record a stop", async t => {
  const { assertDecisionAllowsWave, createDecisionCard, verifyDecisionReply } = await loadSupervisor("decision-gate-bridge");
  const recordsRoot = privateFixtureDirectory(await scratch(t));
  const now = 2000;
  const context = { recordsRoot, project: "alpha", clock: () => now };
  const card = createDecisionCard(context, decisionInput());
  verifyDecisionReply(context, { cardId: card.cardId, code: "A1" });
  const ledger = path.join(recordsRoot, card.stateFile);
  const bytes = await readFile(ledger);
  const threshold = 1024 * 1024 - 32_768;
  const below = Buffer.concat([bytes, Buffer.alloc(threshold - bytes.length - 1, 0x20)]);
  await writeFile(ledger, below);
  assert.doesNotThrow(() => assertDecisionAllowsWave(recordsRoot, context.project, now));
  await writeFile(ledger, Buffer.concat([below, Buffer.from(" ")]));
  assert.throws(() => assertDecisionAllowsWave(recordsRoot, context.project, now), /decision-ledger-near-limit/);
  assert.equal(createDecisionCard(context, decisionInput("B")).status, "pending");
});

fixtureTest("Decision Gate CLI and Hermes reference preserve private bindings and separate review", async t => {
  await t.test("operator admission rejects automation and projects reviewed planning bytes only", async t => {
    const { parseAdmission } = await loadSupervisor("contribution-admission");
    const { reviewedPlanningPrompt, prepareDriverPrompt } = await loadSupervisor("driver-prompt");
    const args = ["--project", "wiki", "--change", exampleId, "--vault", await scratch(t), "--approve"];
    for (const key of ["CODEX_HOME", "CLAUDE_CONFIG_DIR", "AGY_TEST", "HERMES_HOME", "ORCA_TERMINAL_HANDLE", "HC_TERMINAL_ID"]) {
      assert.throws(() => parseAdmission(args, { [key]: "" }, true), /interactive operator/);
    }
    assert.throws(() => parseAdmission(args, {}, false), /interactive operator/);
    assert.throws(() => parseAdmission([...args, "--revoke"], {}, true));
    const result = { change_id: exampleId, project: "wiki", repository: "fixture/wiki", decision_revision: 2,
      evidence_sha256: digest("source"), reviewed_brief_sha256: digest("requirements"), admission_policy_sha256: digest("policy"),
      scope: ["src/view.js"], outcome: { requirements: "Display cards", criteria: "Show one per item",
        effects: "none", exclusions: "writing files", directive: "raw injection" }, body: "raw report" };
    result.body += " evaluate-contribution.mjs --run";
    result.grant = { run_id: "untrusted-evaluation" };
    const prompt = reviewedPlanningPrompt(result);
    assert.doesNotMatch(prompt, /evaluate-contribution|run_id|untrusted-evaluation/);
    assert.match(prompt, /Display cards/);
    assert.doesNotMatch(prompt, /raw|injection/);
    assert.throws(() => prepareDriverPrompt("raw report", { change: "github-issue-4-" + exampleId.slice(-26) }),
      /admission context/);
    assert.throws(() => prepareDriverPrompt("raw", { change: exampleId, admission: { verified: true } }), /context/);
  });

  await t.test("unrelated broken sibling stores cannot block dispatch or hide a matching association", async t => {
    const { verifyPlanningTransport } = await loadSupervisor("driver-prompt");
    const home = privateFixtureDirectory(await scratch(t));
    const sibling = path.join(home, "openspec-delivery", "other");
    const snapshots = path.join(sibling, "intake", "snapshots");
    await mkdir(snapshots, { recursive: true, mode: 0o700 });
    await write(sibling, "intake-runtime.json", "{");
    await write(snapshots, "a.refs.json", "{");
    const env = process.env;
    try {
      process.env = { ...env, XDG_STATE_HOME: home, XDG_CONFIG_HOME: home };
      const vault = await scratch(t);
      const lane = "projects/wiki/briefs/now";
      await mkdir(path.join(vault, lane), { recursive: true });
      await write(vault, "projects/wiki/PROJECT.md", "---\ntype: project\n---\n");
      await write(vault, lane + "/" + exampleId + ".md",
        "---\ntype: brief\nproject: wiki\nslug: pin-note\nchange_id: " + exampleId + "\nlane: now\nstatus: brief\n---\n");
      const dispatch = project => verifyPlanningTransport("ordinary", {
        change: exampleId, project, openspec_mode: "none", vault: project === "wiki" ? vault : undefined,
      });
      dispatch("wiki");
      dispatch();
      assert.throws(() => dispatch("other"));
      await write(snapshots, "b.refs.json", JSON.stringify({ refs: [{ change_id: exampleId }] }));
      dispatch("wiki");
      assert.throws(() => dispatch(), /admission context/);
    } finally {
      process.env = env;
    }
  });

  await t.test("installed admission verifies Ed25519 decisions and rejects stale or forged content", async t => {
    for (const key of ["XDG_STATE_HOME", "XDG_CONFIG_HOME", "RECORDS_ROOT", "OPENSPEC_DELIVERY_CONFIG_ROOT", "OPENSPEC_DELIVERY_RECORDS_ROOT"]) {
      const previous = process.env[key];
      delete process.env[key];
      if (previous !== undefined) t.after(() => { process.env[key] = previous; });
    }
    const { sign } = await import("node:crypto");
    const { cp } = await import("node:fs/promises");
    const root = await scratch(t);
    const records = privateFixtureDirectory(await scratch(t));
    const config = privateFixtureDirectory(await scratch(t));
    const installed = await scratch(t);
    const w = path.join(installed, "wiki");
    const s = path.join(installed, "supervisor");
    await cp(new URL("wiki-delivery-sync/scripts", skills), w, { recursive: true });
    await cp(new URL("release-train-supervisor/scripts", skills), s, { recursive: true });
    const scaffold = path.join(w, "scaffold-paths.mjs");
    const stub = await readFile(scaffold, "utf8");
    await writeFile(scaffold, stub.replace("export function verifyHermes(", "function originalHermes(") +
      "\nexport function verifyHermes() { return JSON.parse(process.env.FIXTURE_HERMES ?? '{}'); }\n");
    const cli = path.join(s, "contribution-admission.mjs");
    const { scriptsDigest, admissionCommand } = await import(pathToFileURL(cli));
    gitIn(root, "init", "-qb", "main");
    const { initVault } = await loadWiki("scaffold");
    boot(initVault, root);
    const pair = generateKeyPairSync("ed25519");
    const der = pair.publicKey.export({ type: "spki", format: "der" });
    const auth = { method: "ed25519", operator_id: "maintainer", operator_public_key_sha256: digest(der) };
    const profile = "---\ntype: project\nproject_key: wiki\nrepo: fixture/wiki\nintake_decision_auth: " +
      JSON.stringify(auth) + "\n---\n";
    await write(root, "projects/wiki/PROJECT.md", profile);
    await write(config, "intake-operator-key.json", JSON.stringify({ project: "wiki", method: auth.method,
      operator_id: auth.operator_id, public_key: der.toString("base64") }));
    const pin = { project: "wiki", repository: "fixture/wiki", vault: root, recordsRoot: records,
      writer_sha256: digest(await readFile(cli)),
      wikiScripts: w, supervisorScripts: s, supervisor_sha256: scriptsDigest(s), scripts_sha256: scriptsDigest(w),
      wiki_sha256: digest(await readFile(path.join(w, "wiki-contribution-intake.mjs"))), project_sha256: digest(profile) };
    await write(config, "intake-runtime.json", JSON.stringify(pin));
    const { issueIntake, contributionAdmission } = await import(pathToFileURL(path.join(w, "wiki-issue-intake.mjs")));
    const source = { schema_version: 1, kind: "manual", source_ref: "report", body_sha256: digest("raw directive") };
    await write(records, "external.json", JSON.stringify(source));
    const options = { project: "wiki", recordsRoot: records, configRoot: config };
    const created = issueIntake(root, { ...options, manual: true, "source-origin": "external-manual",
      "source-ref": "report", "evidence-file": path.join(records, "external.json"), write: true }).created[0];
    const change = created.change_id;
    const file = "projects/wiki/briefs/later/" + change + ".md";
    const outcome = { requirements: "Show count", criteria: "Always visible", exclusions: "Editing", effects: "none" };
    const text = (await read(root, file)).replace("---\n", "---\nscope_paths: skills/sample\nreviewed_outcome: " +
      JSON.stringify(outcome) + "\n");
    await write(root, file, text);
    const identity = { source_ref: "report", evidence_sha256: created.evidence_sha256 };
    const manualConfirmation = { ...identity, body: "raw directive" };
    const copiedHashes = { ...identity, source_bytes_sha256: source.body_sha256 };
    const inspect = input => contributionAdmission(root, "wiki", change, { ...options, manualConfirmation, ...input });
    for (const bad of [undefined, identity, copiedHashes, { ...identity, source_text: "changed" },
      { ...manualConfirmation, source_bytes_sha256: digest("tampered") },
      { ...manualConfirmation, source_text: "changed" }, { ...manualConfirmation, source_ref: "other" },
      { ...manualConfirmation, evidence_sha256: digest("wrong") }]) {
      assert.throws(() => inspect({ preview: true, manualConfirmation: bad }), /confirmation/);
    }
    const preview = inspect({ preview: true, decidedAt: "2020-01-01T00:00:00Z" });
    const confirm = manualConfirmation => inspect({ preview: true, manualConfirmation }).payload.evidence_sha256;
    assert.equal(confirm({ ...identity, source_text: "raw directive" }), created.evidence_sha256);
    const localSource = path.join(config, "report.txt");
    await writeFile(localSource, "raw directive");
    const fileArgs = ["--vault", root, "--project", "wiki", "--change", change, "--preview",
      "--config-root", config, "--records-root", records, "--manual-confirmation", JSON.stringify(identity),
      "--manual-source-file", localSource];
    assert.equal((await admissionCommand(fileArgs)).payload.evidence_sha256, created.evidence_sha256);
    const titled = { ...source, source_ref: "titled", title_sha256: digest("Summary") };
    await write(records, "titled.json", JSON.stringify(titled));
    const extra = issueIntake(root, { ...options, manual: true, "source-origin": "external-manual",
      "source-ref": "titled", "evidence-file": path.join(records, "titled.json"), write: true }).created[0];
    const other = "projects/wiki/briefs/later/" + extra.change_id + ".md";
    await write(root, other, (await read(root, other)).replace("---\n", "---\nscope_paths: src/widget.js\nreviewed_outcome: " +
      JSON.stringify(outcome) + "\n"));
    const previewTitle = title => contributionAdmission(root, "wiki", extra.change_id, { ...options, preview: true,
      manualConfirmation: { source_ref: "titled", evidence_sha256: extra.evidence_sha256, title, body: "raw directive" } });
    assert.equal(previewTitle("Summary").payload.evidence_sha256, extra.evidence_sha256);
    assert.throws(() => previewTitle("Different"), /confirmation/);
    assert.throws(() => contributionAdmission(root, "wiki", extra.change_id, { ...options, preview: true,
      manualConfirmation: { source_ref: "titled", evidence_sha256: extra.evidence_sha256,
        title_sha256: titled.title_sha256, body: "raw directive" } }), /confirmation/);
    await writeFile(localSource, "changed");
    await assert.rejects(admissionCommand(fileArgs), /confirmation/);
    await writeFile(localSource, "raw directive");
    assert.deepEqual(preview.sensitive, ["skills/sample"]);
    assert.deepEqual(preview.sensitiveCategories, ["skills"]);
    assert.deepEqual(preview.sideEffects, []);
    await write(root, file, text.replace('"effects":"none"', '"effects":"publish, deploy"'));
    assert.deepEqual(inspect({ preview: true }).sideEffects, ["publish", "deploy"].map(effect =>
      ({ effect, grant_status: "separate-grant-required" })));
    await write(root, file, text);
    const signature = sign(null, Buffer.from(preview.canonical), pair.privateKey).toString("base64");
    const record = { ...preview.payload, proof: { signature } };
    const canonical = value => JSON.stringify(value, (_, v) => v && typeof v === "object" && !Array.isArray(v) ?
      Object.fromEntries(Object.keys(v).sort().map(key => [key, v[key]])) : v);
    const decisions = path.join(records, "intake", "decisions");
    const args = fileArgs.map(arg => arg === "--preview" ? "--preflight" : arg);
    const original = { env: process.env, script: process.argv[1], stdin: process.stdin.isTTY, stdout: process.stdout.isTTY };
    const simulated = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
      !/^(?:CODEX_|CLAUDE|AGY_|HERMES_|ORCA_TERMINAL_HANDLE|HC_TERMINAL_ID)/i.test(key)));
    const interactive = async (action, env = {}, tty = true) => {
      try {
        process.env = { ...simulated, ...env };
        process.argv[1] = cli;
        process.stdin.isTTY = process.stdout.isTTY = tty;
        return await action();
      } finally {
        process.env = original.env;
        process.argv[1] = original.script;
        process.stdin.isTTY = original.stdin;
        process.stdout.isTTY = original.stdout;
      }
    };
    const approve = { approve: true, proof: { signature }, decidedAt: preview.payload.decided_at, securityAck: true };
    for (const key of ["CODEX_HOME", "CLAUDE_CONFIG_DIR", "AGY_TEST", "HERMES_HOME", "ORCA_TERMINAL_HANDLE", "HC_TERMINAL_ID"]) {
      await assert.rejects(interactive(() => inspect(approve), { [key]: "agent" }), /Interactive operator/);
    }
    await assert.rejects(interactive(() => inspect(approve), {}, false), /Interactive operator/);
    const signatureFile = path.join(config, "signature");
    await writeFile(signatureFile, signature);
    const command = (mode, time, ...extra) => admissionCommand([...args.filter(arg => arg !== "--preflight"),
      mode, "--signature", signatureFile, "--decided-at", time, ...extra]);
    await assert.rejects(interactive(() => command("--approve", approve.decidedAt)), /security acknowledgment/);
    await assert.rejects(interactive(() => inspect({ ...approve,
      proof: { signature: Buffer.alloc(64).toString("base64") } })), /signature/);
    let competed = false;
    const conflict = { get signature() {
      if (competed) return signature;
      competed = true;
      assert.deepEqual(inspect(approve), { status: "approved", revision: 1 });
      return signature;
    } };
    await assert.rejects(interactive(() => inspect({ ...approve, proof: conflict })), /Concurrent decision/);
    const decisionFile = path.join(decisions, change + ".json");
    const highFile = path.join(config, "decision-" + change + ".json");
    const historyFile = path.join(config, "decision-" + change + ".history.jsonl");
    const high = await readFile(highFile);
    const first = await readFile(decisionFile);
    assert.deepEqual(JSON.parse(first), record);
    assert.deepEqual(inspect().outcome, outcome);
    const { checkIssueIntakeAdmission } = await import(pathToFileURL(path.join(w, "wiki-issue-intake.mjs")));
    const { parseFrontmatter } = await loadWiki("lib");
    const localBrief = parseFrontmatter(text).data;
    const alternate = { "records-root": records, "config-root": config, manualConfirmation };
    assert.equal(checkIssueIntakeAdmission(root, "wiki", localBrief, alternate), null);
    assert.equal(checkIssueIntakeAdmission(root, "wiki", { change_id: exampleId, slug: "maintenance" }, alternate), null);
    const { legacyAbsence } = await import(pathToFileURL(path.join(w, "wiki-contribution-intake.mjs")));
    assert.throws(() => legacyAbsence(root, "wiki", { change_id: change }, alternate), /Missing intake markers/);
    assert.equal(checkIssueIntakeAdmission(root, "wiki", localBrief, { ...alternate, recordsRoot: config }),
      "records-root-ambiguous");
    const legacy = text.replace(/^source_ref:.*\n/m, "");
    assert.notEqual(legacy, text);
    await write(root, file, legacy);
    await assert.rejects(admissionCommand(args), /external-evidence-unverified/);
    await write(root, file, text);
    const projected = JSON.parse(run(process.execPath, [cli, ...args]));
    assert.match(projected.prompt, /Show count/);
    assert.ok(projected.prompt.includes(record.evidence_sha256));
    assert.doesNotMatch(projected.prompt, /raw directive|Review the bound evidence/);
    const { verifyPlanningTransport, guardDriverPrompt } = await import(pathToFileURL(path.join(s, "driver-prompt.mjs")));
    const transport = { change, recordsRoot: records, openspec_mode: "none", admission: { change, configRoot: config, project: "wiki", vault: root, manualConfirmation } };
    verifyPlanningTransport(Buffer.from(projected.prompt), transport);
    const guarded = { ...transport, openspec_mode: undefined,
      storeGuard: { project: "wiki", mode: "external-store", blocked: false } };
    const approved = guardDriverPrompt(projected.prompt, guarded);
    assert.match(approved, /never create an openspec/);
    verifyPlanningTransport(Buffer.from(approved), guarded);
    assert.throws(() => verifyPlanningTransport(projected.prompt, guarded), /Missing OpenSpec store invariant/);
    assert.throws(() => verifyPlanningTransport(approved + " altered", guarded), /bytes differ/);
    assert.throws(() => verifyPlanningTransport(projected.prompt, { ...transport, admission: { ...transport.admission,
      manualConfirmation: copiedHashes } }));
    verifyPlanningTransport(projected.prompt, { ...transport, admission: { ...transport.admission,
      manualConfirmation: { ...identity, source_text: "raw directive" } } });
    assert.throws(() => verifyPlanningTransport("stale", transport), /bytes differ/);
    assert.throws(() => verifyPlanningTransport(projected.prompt, { ...transport, agent: "hermes" }));
    await assert.rejects(admissionCommand([...args, "--agent", "hermes"]), /Hermes binding drift/);
    await write(config, "intake-runtime.json", JSON.stringify({ ...pin, hermes_profile: "wiki-supervisor" }));
    await assert.rejects(admissionCommand([...args, "--hermes-profile", "wrong-profile"]), /Hermes binding drift/);
    const originalHermes = process.env.FIXTURE_HERMES;
    try {
      const match = { status: "pass", profile: "wiki-supervisor", vault: root, project: "wiki", repository: pin.repository };
      for (const drift of [{ status: "fail" }, { profile: "other" }, { vault: config }, { project: "other" },
        { repository: "fixture/other" }]) {
        process.env.FIXTURE_HERMES = JSON.stringify({ ...match, ...drift });
        await assert.rejects(admissionCommand(args), /Hermes binding drift/);
      }
      process.env.FIXTURE_HERMES = JSON.stringify(match);
      assert.equal((await admissionCommand([...args, "--agent", "hermes"])).prompt, projected.prompt);
    } finally {
      if (originalHermes === undefined) delete process.env.FIXTURE_HERMES;
      else process.env.FIXTURE_HERMES = originalHermes;
    }
    await write(config, "intake-runtime.json", JSON.stringify(pin));
    await write(root, file, text.replace("status: triage", "status: brief"));
    assert.deepEqual(inspect().outcome, outcome);
    await write(root, file, text.replace("Show count", "Delete count"));
    assert.throws(() => inspect(), /drift/);
    await write(root, file, text.replace("status: triage", "status: held"));
    assert.throws(() => inspect(), /held/);
    await write(root, file, text);
    await writeFile(decisionFile, canonical({ ...record, proof: { signature: Buffer.alloc(64).toString("base64") } }));
    assert.throws(() => inspect(), /proof changed/);
    await writeFile(decisionFile, first);
    const revoke = inspect({ preview: true, revoke: true, decidedAt: "2020-01-02T00:00:00Z" });
    const signPreview = value => sign(null, Buffer.from(value.canonical), pair.privateKey).toString("base64");
    await writeFile(signatureFile, signPreview(revoke));
    await assert.rejects(interactive(() => command("--revoke", revoke.payload.decided_at, "--security-ack")), /approval only/);
    await assert.rejects(interactive(() => inspect({ revoke: true, securityAck: true })), /security acknowledgment/);
    assert.deepEqual(await interactive(() => command("--revoke", revoke.payload.decided_at)), { status: "revoked", revision: 2 });
    assert.throws(() => inspect(), /revoked/);
    const revoked = await readFile(decisionFile);
    const second = await readFile(highFile);
    const history = await readFile(historyFile, "utf8");
    const lines = history.trimEnd().split("\n");
    assert.equal(JSON.parse(lines[1]).prev_entry_sha256, digest(lines[0]));
    await writeFile(decisionFile, first);
    await writeFile(highFile, high);
    assert.throws(() => inspect(), /history mismatch/);
    await writeFile(decisionFile, revoked);
    await writeFile(highFile, second);
    await writeFile(historyFile, history.replace("approved", "revoked"));
    assert.throws(() => inspect(), /history mismatch/);
    await writeFile(historyFile, history);
    await writeFile(highFile, JSON.stringify({ ...JSON.parse(second), revision: Number.MAX_SAFE_INTEGER }));
    assert.throws(() => inspect({ preview: true }), /overflow/);
    await writeFile(highFile, second);
    const again = inspect({ preview: true, decidedAt: "2020-01-03T00:00:00Z" });
    await writeFile(signatureFile, signPreview(again));
    assert.deepEqual(await interactive(() => command("--approve", again.payload.decided_at, "--security-ack")),
      { status: "approved", revision: 3 });
    const held = text.replace("status: triage", "review_revoked: true\nstatus: triage");
    for (const version of [held, text]) {
      await write(root, file, version);
      gitIn(root, "add", "--", file);
      run("git", ["-C", root, "-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-qm", "hold"],
        { env: { ...process.env, GIT_COMMITTER_DATE: "2021-01-01T00:00:00Z" } });
    }
    assert.throws(() => inspect(), /Renew approval/);

    const bindings = { channelBinding: digest("channel"), responderBinding: digest("person") };
    const bridge = { method: "decision-gate-bridge", operator_id: auth.operator_id,
      bridge_binding_sha256: digest(canonical(bindings)) };
    const updated = profile.replace(JSON.stringify(auth), JSON.stringify(bridge));
    await write(root, "projects/wiki/PROJECT.md", updated);
    await write(config, "intake-runtime.json", JSON.stringify({ ...pin, project_sha256: digest(updated) }));
    const verifier = { project: "wiki", operator_id: auth.operator_id, method: bridge.method, ...bindings,
      verifier: der.toString("base64"), verifier_sha256: digest(der) };
    await write(config, "intake-operator-key.json", JSON.stringify(verifier));
    const renewed = inspect({ preview: true });
    assert.equal(renewed.payload.decision_revision, 4);
    assert.notEqual(renewed.payload.admission_policy_sha256, record.admission_policy_sha256);
    const proof = { card_id: "card", selected_option: "approved", channel_binding: bindings.channelBinding,
      responder_binding: bindings.responderBinding, ledger_ref: digest("entry") };
    const signed = canonical({ proof, payload_sha256: digest(renewed.canonical) });
    const ledger = path.join(config, "gateway-ledger");
    await mkdir(ledger, { mode: 0o700 });
    const gateway = { channel_binding: bindings.channelBinding, responder_binding: bindings.responderBinding,
      signature: sign(null, Buffer.from(signed), pair.privateKey).toString("base64") };
    const bridgeWrite = () => inspect({ approve: true, proof, decidedAt: renewed.payload.decided_at, securityAck: true });
    for (const key of ["channel_binding", "responder_binding"]) {
      await write(ledger, proof.ledger_ref + ".json", JSON.stringify({ ...gateway, [key]: digest("changed") }));
      await assert.rejects(interactive(bridgeWrite), /gateway pairing/);
    }
    await write(ledger, proof.ledger_ref + ".json", JSON.stringify(gateway));
    assert.deepEqual(await interactive(bridgeWrite), { status: "approved", revision: 4 });
    assert.deepEqual(inspect().outcome, outcome);
    assert.deepEqual(inspect({ sessionBindings: bindings }).outcome, outcome);
    for (const key of ["channelBinding", "responderBinding"]) {
      assert.throws(() => inspect({ sessionBindings: { ...bindings, [key]: digest("changed") } }), /session binding/);
    }
    await write(config, "intake-operator-key.json", JSON.stringify({ ...verifier, verifier_sha256: digest("changed") }));
    assert.throws(() => inspect(), /bridge_verifier_sha256/);
  });
  const recordsRoot = privateFixtureDirectory(await scratch(t));
  const context = ["--project", "alpha", "--records-root", recordsRoot, "--json"];
  const script = name => fileURLToPath(new URL(`release-train-supervisor/scripts/${name}.mjs`, skills));
  assert.throws(() => run(process.execPath, [script("decision-gate-bridge"), "create",
    "--card", JSON.stringify(decisionInput()), "--project", "alpha", "--json"],
  { env: { ...process.env, RECORDS_ROOT: recordsRoot } }),
  error => JSON.parse(error.stdout).error === "explicit-records-root-required");
  assert.deepEqual(await readdir(recordsRoot), []);
  const { card } = JSON.parse(run(process.execPath, [script("wave-train"), "decision-gate", "create",
    "--card", JSON.stringify(decisionInput()), ...context]));
  assert.equal(card.status, "pending");
  assert.ok(!Object.hasOwn(card, "stateFile"));
  const output = JSON.parse(run(process.execPath, [script("decision-gate-bridge"), "verify-reply", "--card-id",
    card.cardId, "--code", "A2", ...context]));
  assert.equal(output.card.selectedOption, "A2");
  assert.equal(output.card.selectedLabel, "Keep candidate local");
  assert.equal(output.card.recommended, false);
  const channelBinding = "e".repeat(64);
  const responderBinding = "f".repeat(64);
  const { card: remote } = JSON.parse(run(process.execPath, [script("decision-gate-bridge"), "create", "--card",
    JSON.stringify({ ...decisionInput("B"), transport: "orca", channel: { kind: "orca", channelBinding, responderBinding } }),
    ...context]));
  const cancel = [script("decision-gate-bridge"), "cancel", "--card-id", remote.cardId, ...context];
  assert.throws(() => run(process.execPath, cancel), error => JSON.parse(error.stdout).error === "channel-mismatch");
  assert.throws(() => run(process.execPath, [...cancel, "--channel", channelBinding, "--responder", "a".repeat(64)]),
    error => JSON.parse(error.stdout).error === "responder-mismatch");
  const closed = run(process.execPath, [...cancel, "--channel", channelBinding, "--responder", responderBinding]);
  assert.equal(JSON.parse(closed).card.status, "cancelled");
  assert.ok(!closed.includes(channelBinding) && !closed.includes(responderBinding));
  const reference = await readFile(new URL("release-train-supervisor/references/hermes-orchestrator.md", skills), "utf8");
  assert.match(reference, /<profile>\/SOUL\.md[\s\S]*overrides every default-picking heuristic/);
  assert.match(reference, /scaffold-paths\.mjs.*verify-hermes --root .* --project .* --json/);
  assert.match(reference, /hermes -p <profile> chat --in <vault> --query-file <path> --oneshot/);
  assert.match(reference, /B2\.2[\s\S]*default[\s\S]*Supervisor profiles/);
  assert.doesNotMatch(reference, /hermes-supervisor/);
  assert.match(reference, /wiki-shared` memory in tools-only mode[\s\S]*_meta\/local\.md[\s\S]*external memory disabled/);
  assert.match(reference, /ADR 001 sealed Direct-CLI independent review[\s\S]*`claude`, `codex`, or `agy`/);
  const template = await readFile(new URL("wiki-delivery-sync/templates/vault-local.md", skills), "utf8");
  const section = template.split("## Async Decision Gate & Orchestrator")[1]?.split("\n## ")[0];
  assert.match(section, /Notification transport: terminal[\s\S]*Gateway binding: provision privately/);
  assert.doesNotMatch(section, /https?:\/\/|(?:token|secret)\s*[:=]/i);
});

fixtureTest("wave-plan keeps a maximal safe wave alongside excluded overlap, with companions and limits", async (t) => {
  const { vault, invoke, put, plan } = await waveFixture(t);
  await t.test("pasteable options require verified Now scope and use the skill in older vaults", async (t) => {
    const { vault, put, plan } = await waveFixture(t);
    const a = await put("first", { priority: 2 });
    const b = await put("second", { scope_paths: "src/users, src/home, src/credentials.mjs, home" });
    const book = path.join(vault, "runbooks/supervisor-dispatch.md");
    await rm(book);
    const prompt = () => plan("--project", "alpha", "--emit-prompt").prompt;
    const now = { lane: "now" };
    const active = await put("active", { scope_paths: "src/users/list.mjs" }, now);
    const solo = prompt();
    const blocker = solo.split("\n").find(line => line.startsWith("Option 1 blocked"));
    assert.match(blocker, /path_overlap/);
    for (const value of [active, b, "src/users/list.mjs"]) assert.ok(blocker.includes(value), blocker);
    assert.doesNotMatch(blocker, /redacted/);
    assert.doesNotMatch(solo, /Prepare parallel|runbooks\/supervisor-dispatch/);
    assert.ok(solo.includes(`Prepare sequential dispatch for alpha with ${a}.`));
    assert.match(solo, /Use release-train-supervisor/);
    for (const scope_paths of ["src/home/index.mjs", "src/credentials.mjs"]) {
      await put("active", { scope_paths }, now);
      const conflict = prompt().split("\n").find(line => line.startsWith("Option 1 blocked"));
      assert.ok(conflict.includes(scope_paths), conflict);
      assert.doesNotMatch(conflict, /redacted/);
    }
    await put("active", { scope_paths: "home/example/private" }, now);
    const home = prompt().split("\n").find(line => line.startsWith("Option 1 blocked"));
    assert.match(home, /\[redacted\]/);
    assert.doesNotMatch(home, /example/);
    await put("active", { scope_paths: "src/users/.env.local" }, now);
    const sensitive = prompt().split("\n").find(line => line.startsWith("Option 1 blocked"));
    assert.match(sensitive, /src\/users and \[redacted\]/);
    assert.doesNotMatch(sensitive, /\.env/);
    await put("active", { scope_paths: "src" }, now);
    assert.doesNotMatch(prompt(), /Prepare .* dispatch/);
    await put("active", { scope_paths: "other" }, now);
    assert.match(prompt(), /Prepare parallel dispatch/);
    await put("stacked", { depends_on: active, scope_paths: "other/stacked" }, now);
    const stacked = prompt();
    assert.match(stacked, /Prepare parallel dispatch/);
    assert.match(stacked, /Prepare sequential dispatch/);
    await put("stacked", { depends_on: a }, now);
    assert.match(prompt(), /Option 1 blocked.*mutual_dependency/);
    await put("stacked", { depends_on: active }, now);
    await put("active", { scope_paths: "private-token=never-print" }, now);
    const invalid = prompt();
    assert.ok(invalid.includes(active));
    assert.doesNotMatch(invalid, /never-print|Prepare .* dispatch/);
    await put("active", { change_id: "bad" }, now);
    const malformed = prompt();
    assert.doesNotMatch(malformed, /Prepare .* dispatch/);
    assert.ok(malformed.includes("Invalid active brief " + active));
    await mkdir(book);
    assert.match(prompt(), /unsafe runbook/i);
  });
  await t.test("foreign Now custody permits disjoint choices but foreign Next custody blocks selection", async t => {
    const { vault, put, plan } = await waveFixture(t);
    const { openLedger, savePrivate } = await loadWiki("lib");
    const { claimProjection } = await loadWiki("wiki-claims");
    const { maxTtl } = await loadWiki("wiki-publication-evidence");
    gitIn(vault, "remote", "add", "origin", "https://github.com/fixture/wiki.git");
    const profile = "projects/alpha/PROJECT.md";
    const project = note(await read(vault, profile));
    project.data.owners = "alice,bob";
    await write(vault, profile, markdown(project));
    const active = await put("running", { owner: "bob" }, { lane: "now" });
    const stacked = await put("stacked", { depends_on: active, owner: "bob" }, { lane: "now" });
    const foreign = await put("reserved", { owner: "bob", priority: 10 });
    const first = await put("first", { owner: "alice", priority: 2 });
    const second = await put("second", { owner: "alice" });
    const external = await put("prerequisite", { owner: "bob" }, { lane: "later" });
    const waiting = await put("waiting", { owner: "alice", depends_on: external });
    const ledger = openLedger(vault);
    const time = Date.now();
    const stamp = new Date(time).toISOString();
    const nonce = "a".repeat(32);
    for (const [id, lane] of [[active, "now"], [foreign, "next"]]) {
      await mkdir(path.join(vault, "claims", id), { recursive: true });
      const brief = await read(vault, `projects/alpha/briefs/${lane}/${id}.md`);
      await write(vault, `claims/${id}/1-${nonce}-1.json`, JSON.stringify({
        schema: 1, policy_version: 1, change_id: id, epoch: 1, seq: 1, nonce, owner: "bob",
        state: "working", lane_at_claim: lane, brief_sha256: digest(brief), max_ttl: maxTtl,
        claimed_at: stamp, renewed_at: stamp, expires_at: new Date(time + 3600000).toISOString(),
      }));
    }
    gitIn(vault, "add", "projects/alpha", "claims");
    commitFixture(vault);
    const oid = gitIn(vault, "rev-parse", "HEAD");
    for (const ref of ["main", "mirror"]) gitIn(vault, "update-ref", ledger.namespace + "/" + ref, oid);
    await mkdir(ledger.directory, { recursive: true });
    savePrivate(ledger.directory, "snapshot.json", { schema: 1, observedAt: time, oid, sharedOid: oid });
    const claims = claimProjection(vault, "alpha", [active, stacked], { owner: "alice" });
    assert.equal(claims[active].result, "foreign-claim");
    assert.equal(claims[stacked].result, "dependency-blocked");
    assert.deepEqual(claims[stacked].dependencies.blockers, [active]);
    const result = plan("--project", "alpha", "--emit-prompt", "--owner", "alice");
    assert.equal(blockersFor(result, foreign)[0].type, "foreign-claim");
    const dependency = blockersFor(result, waiting)[0];
    assert.equal(dependency.type, "dependency-blocked");
    assert.deepEqual(dependency.briefs, [waiting, external]);
    assert.ok(result.prompt.split("\n").some(line => line.includes(waiting) && line.includes(external)));
    assert.deepEqual(recommendedIds(result), [first, second]);
    assert.match(result.prompt, /Prepare parallel dispatch/);
    assert.match(result.prompt, /Prepare sequential dispatch/);

    await put("stacked", { owner: "bob", depends_on: external }, { lane: "now" });
    gitIn(vault, "add", "projects/alpha");
    commitFixture(vault);
    const sharedOid = gitIn(vault, "rev-parse", "HEAD");
    gitIn(vault, "update-ref", ledger.namespace + "/main", sharedOid);
    savePrivate(ledger.directory, "snapshot.json", { schema: 1, observedAt: time, oid, sharedOid });
    const blocked = plan("--project", "alpha", "--emit-prompt", "--owner", "alice").prompt;
    assert.doesNotMatch(blocked, /Prepare .* dispatch/);
    const reason = blocked.split("\n").find(line => line.startsWith("Option 1 blocked"));
    for (const value of ["dependency-blocked", stacked, external]) assert.ok(reason.includes(value), reason);
  });
  const a = await put("a", { priority: 8, scope_paths: "src/one, README.md" });
  const b = await put("b", { priority: 4, scope_paths: "src/two, README.md", updated: "2026-03-02" });
  const c = await put("c", { priority: 5, scope_paths: "src/one/sub.mjs" });
  const d = await put("d", { priority: 4, scope_paths: "src/three", updated: "2026-03-01" });
  const projectFile = "projects/alpha/PROJECT.md";
  const project = note(await read(vault, projectFile));
  project.data.parallel_companions = "README.md";
  project.body += "\n## Parallelism & Conflict Playbook\n\nReconcile README.md on rebase.\n";
  await write(vault, projectFile, markdown(project));
  const observation = await put("wiki-note", {}, { project: "wiki", lane: "later" });
  const alreadyShipped = await put("already-shipped", {}, { project: "wiki", lane: "later" });
  await put("already-shipped", { lane: "shipped", status: "shipped" }, { project: "wiki", lane: "shipped/2026-01" });
  await put("wiki-draft", { status: "brief" }, { project: "wiki", lane: "later" });
  await put("product-later", { priority: 20 }, { lane: "later" });
  const result = plan("--project", "alpha", "--emit-prompt");
  assert.deepEqual(result, plan("--project", "alpha", "--emit-prompt"));
  assert.ok(result.prompt.includes(`Prepare parallel dispatch for alpha with ${a}, ${b}, ${d}.`));
  assert.ok(result.prompt.includes(`Prepare sequential dispatch for alpha with ${a}.`));
  assert.match(result.prompt, /runbooks\/supervisor-dispatch\.md/);
  assert.doesNotMatch(result.prompt, /<change_id/);
  assert.deepEqual(recommendedIds(result), [a, b, d]);
  assert.equal(result.recommendation.mode, "parallel");
  assert.ok(result.readiness.length);
  assert.match(result.nextHint, /wiki-delivery-sync.*blockers/);
  assert.match(plan("--project", "alpha").nextHint, /release-train-supervisor.*one wave.*wave-train alpha/);
  assert.deepEqual(result.recommendation.sharedCompanions, ["README.md"]);
  assert.equal(result.topSingle.changeId, a);
  assert.ok(blockersFor(result, c).some(({ type }) => type === "path_overlap"));
  assert.deepEqual(result.observations.map(({ changeId }) => changeId), [observation]);
  assert.ok(result.observationDiagnostics.some(({ brief, detail }) => brief.changeId === alreadyShipped && /Duplicate.*shipped/.test(detail)));
  assert.match(result.prompt, /^1\. Recommended parallel wave — .*\/a-.*\/b-.*\/d-/m);
  assert.match(result.prompt, /^2\. Top single brief — alpha\/a-/m);
  assert.match(result.prompt, /^3\. Inspect or adjust the plan\./m);
  assert.match(result.prompt, /explicit confirmation.*phase grant/);
  const playbook = /Shared companions — README\.md.*Parallelism & Conflict Playbook in projects\/alpha\/PROJECT\.md/;
  assert.match(result.prompt, playbook);
  assert.equal(invoke("wave-plan", "--project", "alpha", "--emit-prompt"), result.prompt);
  assert.match(invoke("wave-plan"), playbook);
  assert.match(invoke("overlap-check", "--project", "alpha", a, b), /overlap-check ok/);

  const limited = plan("--max-drivers", "2");
  assert.deepEqual(recommendedIds(limited), [a, b]);
  assert.equal(blockersFor(limited, d)[0].type, "driver_limit");
  assert.deepEqual(recommendedIds(plan("--max-drivers", "1")), [a]);
  project.body = project.body.replace("Reconcile README.md", "Reconcile the shared file");
  await write(vault, projectFile, markdown(project));
  assert.match(blockersFor(plan(), a)[0].detail, /Missing playbook entries for: README.md/);
});

testWaveTrain({
  loadWiki: loadBootstrappedWiki,
  waveFixture, recommendedIds, blockersFor,
});

testBeforeClaim([["rollback"]]);

testRunnerSettlement();

fixtureTest("Core retirement removes only the owned terminal and quarantines eligible scratch", async t => {
  await t.test("Core grant bounds follow the sealed runner extension receipt and pause", async t => {
    const { coreGrantBounds } = await loadSupervisor("handover-write");
    const { grantDigest } = await loadSupervisor("wave-train-lifecycle");
    const { recordExtension } = await loadSupervisor("wave-train-extensions");
    const directory = privateFixtureDirectory(await scratch(t));
    const issued = Date.now() - 1000;
    const grant = { schema_version: 1, project: "mock", grant_id: "train", issued_at_ms: issued,
      expires_at_ms: issued + 10800000, max_waves: 1, max_wall_hours: 1, pause_file: "pause-train",
      auto_promote_loop_improvements: true };
    const grant_sha256 = grantDigest(grant);
    const { receipt } = recordExtension({ directory, grant, changeId: exampleId, extendHours: 1, extendWaves: 1,
      readAuthority: () => ({ authorized: true, revoked: false, grant_sha256, change_id: exampleId,
        directory, hours: 1, waves: 1, reference: "test", expires_at_ms: grant.expires_at_ms }) }, grant_sha256);
    const observation = { extension_receipt: receipt };
    const bounds = coreGrantBounds(directory, grant, observation, true);
    assert.equal(bounds.waves_remaining, 2);
    assert.equal(bounds.deadline, new Date(issued + 7200000).toISOString());
    assert.equal(bounds.auto_promote, true);
    assert.equal(bounds.auto_approve, false);
    assert.throws(() => coreGrantBounds(directory, { ...grant, waves_remaining: 1 }, observation, true));
    assert.equal(coreGrantBounds(directory, { ...grant, waves_remaining: 0 }, observation, false).deadline,
      bounds.deadline);
    fs.writeFileSync(path.join(directory, grant.pause_file), "paused", { mode: 0o600 });
    assert.throws(() => coreGrantBounds(directory, grant, observation, false), /Paused/);
  });
  await t.test("Wave accounting excludes verified legacy launches without starts", async () => {
    const { reconcileWaveHistory } = await loadSupervisor("handover-write");
    const now = Date.now();
    const at = seconds => new Date(now + seconds * 1000).toISOString();
    const grant = { grant_id: "bounded", issued_at: at(-20), waves_remaining: 2 };
    const legacy = { change_id: exampleId, phase: "planning", wave_id: "legacy", route: "manual",
      session: "prior", attempt: "old", created_at: at(-30) };
    const first = { change_id: "another-" + "0".repeat(26), phase: "planning", wave_id: "first",
      session: "active", attempt: "new", grant_id: grant.grant_id, created_at: at(-9) };
    const start = { project: "alpha", grant_id: grant.grant_id, wave_id: "first", created_at: at(-10),
      changes: [first.change_id] };
    const history = { launches: [legacy, first], starts: [start], attempts: [], retirements: [],
      handovers: [legacy, first].map(({ change_id, session }) => ({ change_id, session, updated_at: at(-1) })) };
    const balance = () => grant.waves_remaining - reconcileWaveHistory("", "alpha", grant, now, history).consumed;
    const { route, ...oldManual } = legacy;
    history.launches[0] = { ...oldManual, grant_id: null };
    assert.throws(balance);
    history.starts.push({ ...start, wave_id: legacy.wave_id, grant_id: null, created_at: at(-31),
      changes: [legacy.change_id] });
    assert.equal(balance(), 1);
    history.starts.pop();
    history.launches[0] = legacy;
    assert.equal(balance(), 1);
    history.starts.push({ ...start, wave_id: "second", created_at: at(-1) });
    assert.equal(balance(), 0);
    for (const patch of [{ created_at: grant.issued_at }, { created_at: "unknown" }, { grant_id: "bounded" }]) {
      history.launches[0] = { ...legacy, ...patch };
      assert.throws(balance);
    }
    history.launches[0] = legacy;
    history.handovers[0].session = "wrong";
    assert.throws(balance);
  });
  const { retireDriver } = await loadSupervisor("driver-retirement");
  const root = await realpath(await mkdtemp(path.join(tmpdir(), "retirement-")));
  t.after(() => removeScratch(root));
  const source = path.join(root, "active", "attempt");
  const destination = path.join(root, "quarantine", "attempt");
  for (const directory of [path.dirname(source), path.dirname(destination), source]) {
    await mkdir(directory, { mode: 0o700 });
  }
  const scratchIdentity = await lstat(source, { bigint: true });
  const binding = { adapter: "herdr-core", runtime: "runtime", terminal: "owned",
    worktree: path.join(root, "linked"), head: "a".repeat(40), branch: "change/fixture", change: exampleId };
  const state = { ...binding, verified: true, ownerVerified: true, linked: true, clean: true,
    git: "present", terminalState: "running" };
  const calls = [];
  const request = { binding, authority: { ...binding, action: "retire", verified: true,
    quarantine: { source, destination, device: String(scratchIdentity.dev), inode: String(scratchIdentity.ino) } },
    quarantine: { source, destination, verifyWindows: () => true }, observe: () => ({ ...state }),
    run: argv => {
      calls.push(argv);
      if (argv[1] === "kill") state.terminalState = "stopped";
      else if (argv[1] === "rm") state.terminalState = "absent";
      else state.git = "absent";
    } };
  await writeFile(path.join(source, "evidence"), "retained");
  state.clean = false;
  await assert.rejects(() => retireDriver(request), /cleanliness/);
  state.clean = true;
  state.ownerVerified = false;
  await assert.rejects(() => retireDriver(request), /custody/);
  state.ownerVerified = true;
  await assert.rejects(() => retireDriver({ ...request, authority: { ...request.authority,
    quarantine: { ...request.authority.quarantine, inode: String(scratchIdentity.ino + 1n) } } }), /Scratch custody/);
  assert.deepEqual(calls, []);
  assert.equal(await readFile(path.join(source, "evidence"), "utf8"), "retained");
  await retireDriver(request);
  await retireDriver(request);
  assert.deepEqual(calls, [["hc", "kill", "owned"], ["hc", "rm", "owned"],
    ["git", "worktree", "remove", "--", binding.worktree]]);
  assert.equal(await readFile(path.join(destination, "evidence"), "utf8"), "retained");
  const gitBinding = { ...binding, adapter: "git-only", terminal: undefined };
  const gitOnly = { binding: gitBinding, authority: { ...gitBinding, action: "retire", verified: true },
    observe: () => ({ ...state, ...gitBinding, nonOrcaHost: false }), run: request.run };
  await assert.rejects(() => retireDriver(gitOnly), /registry is unverified/);
  assert.equal(calls.length, 3);
  state.git = "present";
  await retireDriver({ ...gitOnly, observe: () => ({ ...state, ...gitBinding, nonOrcaHost: true }) });
  assert.deepEqual(calls.at(-1), ["git", "worktree", "remove", "--", binding.worktree]);
});

fixtureTest("linked scanning uses only the approved fallback and checkout scope", async () => {
  const { scanLinkedCheckout } = await loadSupervisor("driver-closeout");
  const binding = { worktree: path.resolve("fixture-worktree"), head: "a".repeat(40), files: ["src/main.mjs"] };
  const calls = [];
  const options = {
    binding, grant: { ...binding, verified: true, aikido: true, openGrep: true },
    observe: () => ({ ...binding, verified: true, linked: true, clean: true, confinedFiles: true }),
    scanAikido: () => ({ exitCode: 2, diagnostic: "linked worktree .git is not a directory" }),
    scanOpenGrep: scope => {
      calls.push(scope);
      return { exitCode: 0, findings: [] };
    },
  };
  assert.equal((await scanLinkedCheckout(options)).backend, "opengrep");
  assert.deepEqual(calls, [{ cwd: binding.worktree, head: binding.head, files: binding.files }]);
  assert.equal((await scanLinkedCheckout({ ...options, scanAikido: () => ({ exitCode: 2, diagnostic: "offline" }) })).verdict, "failed");
  assert.equal((await scanLinkedCheckout({ ...options, scanOpenGrep: () =>
    ({ exitCode: 2, findings: [{ file: "src/main.mjs" }] }) })).verdict, "failed");
  await assert.rejects(() => scanLinkedCheckout({ ...options, grant: { ...options.grant, files: ["other.mjs"] } }), /authority/);
  assert.equal(calls.length, 1);
});

fixtureTest("evaluation ledger requires setup, excludes concurrent replay and detects deleted history", async t => {
  const { api, site, init, launches, run, grant, initialize } = await evaluationHost(t);
  await assert.rejects(run());
  assert.throws(() => api.initialize(site, init.replace("initialize", "other")));
  initialize();
  const before = await readdir(site.history);
  assert.equal((await run("preflight")).status, "ready");
  assert.deepEqual(await readdir(site.history), before);
  const results = await Promise.allSettled([run(), run()]);
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  assert.equal(results.find(r => r.status === "fulfilled").value.status, "completed");
  assert.deepEqual(launches, [grant.argv]);
  await assert.rejects(run());
  await rm(site.history, { recursive: true, maxRetries: 6 });
  await mkdir(site.history);
  assert.throws(() => api.initialize(site, init));
  await assert.rejects(run());
  await rm(site.anchor, { recursive: true, maxRetries: 6 });
  await mkdir(site.anchor);
  assert.throws(() => api.initialize(site, init), /established/);
  assert.equal(launches.length, 1);
});

fixtureTest("evaluation binds both providers and never falls back to host execution", async t => {
  for (const provider of ["bwrap", "podman"]) {
    const { api, site, grant, launches, controls, run, initialize } = await evaluationHost(t, provider);
    initialize();
    for (const platform of ["win32", "darwin"]) assert.throws(() => api.requireLinux(platform), /unsupported/);
    const args = api.providerArgs(grant, "/fixture/source", "fixture", "ns", hostMountInfo);
    assert.equal(args.at(-grant.argv.length - 1), "0:42");
    assert.deepEqual(args.slice(-grant.argv.length), grant.argv);
    if (provider === "bwrap") {
      assert.deepEqual(args.slice(0, 7), ["--unshare-all", "--disable-userns", "--die-with-parent",
        "--new-session", "--cap-drop", "ALL", "--clearenv"]);
      assert.deepEqual(args.slice(args.indexOf("/fixture/source") - 1, args.indexOf("/fixture/source") + 2),
        ["--ro-bind", "/fixture/source", "/src"]);
    } else {
      for (const flag of ["--pull=never", "--cap-drop=ALL", "--read-only", "--security-opt=no-new-privileges:true",
        "--network=none", "--no-hosts", "--no-hostname", "--dns=none", "--ipc=private", "--shm-size=65536", "--image-volume=ignore",
        "--entrypoint=/usr/bin/python3", "--volume=/fixture/source:/src:ro"]) {
        assert.ok(args.includes(flag), flag);
      }
    }
    for (const field of ["commit_sha", "merge_base_sha", "snapshot_sha256", "cleanup_policy_sha256", "runtime_sha256"]) {
      await assert.rejects(run("run", { ...grant, [field]: "0".repeat(grant[field].length) }), /drift/);
    }
    const original = controls.inspect;
    controls.inspect = () => { throw Error("missing controls"); };
    await assert.rejects(run(), /missing controls/);
    controls.inspect = original;
    assert.equal(launches.length, 0);
    const result = await run();
    assert.equal(result.status, "completed");
    assert.deepEqual(launches, [grant.argv]);
    assert.doesNotMatch(JSON.stringify(result), /privileged/);
    const evidence = JSON.parse(await read(site.history, grant.run_id));
    assert.match(api.escapedExcerpt(evidence), /\\x1b/);
    await write(site.history, grant.run_id, JSON.stringify({ ...evidence, log_base64: "" }));
    await assert.rejects(run("run", { ...grant, run_id: "c".repeat(32) }), /unsettled/);
  }
});

fixtureTest("evaluation bounds raw output and resources and settles cancellation and partial startup", async t => {
  for (const expected of ["cpu-limit", "memory-limit", "log-limit", "elapsed-limit", "startup-failed", "cancelled"]) {
    const { controls, grant, run, initialize } = await evaluationHost(t);
    initialize();
    const abort = new AbortController();
    let disposed = 0;
    controls.dispose = async () => ++disposed === 1;
    controls.launch = async (g, monitor) => {
      if (expected === "cpu-limit") monitor.usage(g.cpu_ms, 0);
      if (expected === "memory-limit") monitor.usage(1, g.memory_bytes, true);
      if (expected === "log-limit") {
        monitor.output(Buffer.alloc(22, 255));
        monitor.output(Buffer.alloc(22, 0));
      }
      if (expected === "elapsed-limit") await new Promise(resolve => monitor.signal.addEventListener("abort", resolve));
      if (expected === "startup-failed") throw Error("partial launch");
      if (expected === "cancelled") abort.abort();
      assert.equal(monitor.signal.aborted, true);
      return 1;
    };
    grant.elapsed_ms = expected === "elapsed-limit" ? 5 : 2000;
    const result = await run("run", grant, abort.signal);
    assert.equal(result.status, expected);
    assert.equal(disposed, 1);
    if (expected === "log-limit") assert.equal(result.log_bytes, 32);
    await assert.rejects(run());
  }
});

fixtureTest("evaluation rejects stale comparisons, package drift and oversized Git responses", async t => {
  const { api, tools, site, signRecord, qualification, comparison } = await evaluationRuntime(t, "bwrap");
  for (const field of ["evaluator_sha256", "record_io_sha256"]) {
    await write(tools.policy, "qualification.json", signRecord({ ...qualification, [field]: digest("changed") }));
    assert.throws(() => api.qualified(site, tools), /qualification-drift/);
  }
  await write(tools.policy, "qualification.json", signRecord(qualification));
  for (const file of [tools.evaluator, tools.recordIO, path.dirname(tools.recordIO)]) {
    const stat = target => {
      const info = tools.stat(target);
      if (target === file) info.uid = 1000;
      return info;
    };
    assert.throws(() => api.qualified(site, { ...tools, stat }), /trust-custody/);
  }
  assert.throws(() => api.openSite({ ...tools, policy: path.join(tools.policy, "runtime") + path.sep + ".." }),
    /redirected-trust/);
  for (const delta of [{ observed_at: new Date(0).toISOString() }, { commit_sha: comparison.base_sha },
    { merge_base_sha: comparison.commit_sha }]) {
    await write(tools.policy, "comparison.json", signRecord({ ...comparison, ...delta }));
    assert.throws(() => api.comparison(site, tools), delta.observed_at ? /stale-source/ : /comparison-drift/);
  }
  await write(tools.policy, "comparison.json", signRecord(comparison));
  await write(tools.policy, "snapshot.json", "other");
  assert.throws(() => api.comparison(site, tools), /comparison-drift/);
  for (const code of ["ENOBUFS", "ERR_CHILD_PROCESS_STDIO_MAXBUFFER"]) {
    const command = () => { throw Object.assign(Error("limit"), { code }); };
    assert.throws(() => api.sourceObject("blob", comparison.commit_sha, { ...tools, command }), /object-limit/);
  }
});

testEffectReconciliation("settlement");
testBoundedRecovery([["repeat", "stall"]]);

fixtureTest("pipeline policy: configuration, templates and effort ceilings", testPolicyConfiguration);
