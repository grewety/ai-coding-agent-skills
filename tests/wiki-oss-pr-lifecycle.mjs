import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { rm, symlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { boot, digest, gitIn, loadWiki, privateFixtureDirectory, read, scratch, write } from "./delivery-operations-fixture.mjs";

const author = { id: 1, login: "writer" };
const maintainer = { id: 2, login: "Reviewer" };
const bot = { id: 41898282, login: "github-actions[bot]" };
const other = { id: 4, login: "reader" };
const config = { trustedApprovers: ["reviewer:2"], trustedLifecycleActors: ["GitHub-Actions[bot]:41898282"] };
const pr = "example/demo#4";
const base = { pr, complete: true, external: true };
const issue = "https://github.com/example/demo/issues/4";
const at = days => new Date(Date.UTC(2026, 0, 1) + days * 86_400_000).toISOString();
const event = (id, actor, days, body) => ({ id, pr, type: "comment", actor, createdAt: at(days), body });
const review = (id, days, state = "CHANGES_REQUESTED") =>
  ({ id, pr, actor: maintainer, type: "review", createdAt: at(days), state });
const push = { pr, id: 1, type: "push", actor: author, pushedAt: at(0) };
const start = review(2, 0);
const snapshot = { ...base, author, config, reviewState: start.state, now: at(14), events: [push, start] };
const reminder = "<!-- delivery-wiki:stale-pr:day-7 -->";
const warning = "<!-- delivery-wiki:stale-pr:day-10 -->";
const warned = event(3, bot, 10, warning);

async function readiness(t, { evaluateReadiness, checkReadinessAdmission }) {
  const { checkIssueIntakeAdmission } = await loadWiki("wiki-issue-intake");
  const spec = "ready-to-spec";
  const implement = "ready-to-implement";
  const mocks = "needs-mocks";
  const reserved = "reserved-internal";
  const application = (label, id) => ({ id: id + 1, actor: maintainer, type: "labeled", label });
  const history = (...labels) => ({ issue, config, labels, complete: true, events: labels.map(application) });
  const decide = (...labels) => evaluateReadiness(history(...labels), config);
  assert.equal(decide(spec).action, "shape");
  assert.equal(decide(implement).action, "check_admission");
  assert.equal(decide(mocks, spec, implement).reason, "needs_mocks");
  assert.equal(decide(implement, mocks, reserved).reason, "reserved_internal");
  assert.equal(decide(spec, implement).reason, "conflicting_readiness");
  assert.equal(decide().reason, "missing_readiness");
  assert.equal(evaluateReadiness(history(" GO "), { ...config, readinessLabels: { implement: "go" } }).action,
    "check_admission");
  for (const implement of [" ", " READY-to-spec ", null]) {
    assert.throws(() => evaluateReadiness(history(), { ...config, readinessLabels: { implement } }));
  }
  assert.throws(() => evaluateReadiness(history(spec), { trustedApprovers: config.trustedLifecycleActors }));
  const current = history(implement);
  for (const [label, reason] of [[reserved, "reserved_internal"], [mocks, "needs_mocks"]]) {
    const mixed = history(implement, label);
    mixed.events[0].actor = other;
    assert.equal(evaluateReadiness(mixed, config).reason, reason);
    mixed.events.pop();
    assert.equal(evaluateReadiness(mixed, config).reason, "invalid_label_history");
  }
  const added = current.events[0];
  const removed = { ...added, id: 2, type: "unlabeled" };
  const again = { ...added, id: 3 };
  for (const events of [[], [added, removed], [added, again], [added, removed, added]]) {
    assert.equal(evaluateReadiness({ ...current, events }, config).action, "hold");
  }
  assert.equal(evaluateReadiness({ ...current, complete: false }, config).action, "hold");
  for (const actor of [author, { ...maintainer, id: 9 }, { ...maintainer, login: "reader" }]) {
    const replay = events => evaluateReadiness({ ...current, events }, config);
    assert.equal(replay([added, removed, { ...again, actor }]).reason, "untrusted_label");
    assert.equal(replay([{ ...added, actor }, removed, again]).action, "check_admission");
  }
  const root = await scratch(t);
  const brief = { slug: "github-issue-4", github_issue: issue };
  const args = [root, "demo", brief, {}];
  assert.equal(checkReadinessAdmission(...args), checkIssueIntakeAdmission(...args));
  assert.equal(checkReadinessAdmission(...args, history(spec)), "spec_only");
  assert.equal(checkReadinessAdmission(...args, current), "issue-approval-missing-pin");
  assert.equal(checkReadinessAdmission(...args, { ...current, issue: "other" }), "issue-mismatch");
  for (const pin of [undefined, null, "", "   ", 42]) {
    brief.source_issue_sha256 = pin;
    assert.equal(checkReadinessAdmission(...args, current), "issue-approval-missing-pin");
  }
  brief.source_issue_sha256 = "a".repeat(64);
  assert.ok(checkIssueIntakeAdmission(...args));
  assert.equal(checkReadinessAdmission(...args, current), checkIssueIntakeAdmission(...args));
}

function triggers({ evaluateReReview, evaluateStalePr, parseTrustedActors }) {
  const trigger = (id, actor = maintainer) => ({ pr, id, actor, command: "/agent-review" });
  const check = (events, overrides) => evaluateReReview({ ...base, events }, { ...config, ...overrides });
  const events = [1, 2, 3, 4].map(id => trigger(id));
  for (const count of [2, 3, 4]) {
    const result = check(events.slice(0, count));
    assert.equal(result.count, count);
    assert.equal(result.action, count < 3 ? "check_authority" : "escalate");
  }
  assert.equal(check(events, { reReviewCap: 5 }).action, "check_authority");
  for (const reReviewCap of [0, -1, 1.5, "3", null]) assert.throws(() => check([], { reReviewCap }));
  for (const override of [{ pr: "" }, { external: false }, { reviewState: "APPROVED" }]) {
    assert.throws(() => evaluateStalePr({ ...snapshot, ...override, config: {} }), /Missing actor pins/);
    assert.throws(() => evaluateStalePr({ ...snapshot, ...override, config: { trustedLifecycleActors: "x:0" } }),
      /Expected unique/);
  }
  const actors = { trustedTriggerActors: config.trustedLifecycleActors };
  const result = check([trigger(1, bot), trigger(1, bot), trigger(2, { ...bot, id: 5 }), trigger(3, other)], actors);
  assert.equal(result.count, 1);
  assert.equal(result.ignoredUntrustedCount, 2);
  assert.equal(result.ignored[0].reason, "untrusted_actor");
  assert.equal(result.action, "check_authority");
  for (const invalid of [trigger(0), trigger("0"), { ...trigger(1), createdAt: at(1) }, trigger(1, other), trigger(2, { ...bot, id: "5" }),
    { ...trigger(2), pr: "other/demo#4" }, null, trigger("")]) {
    assert.equal(check([trigger(1), invalid]).reason, "malformed_trigger_history");
  }
  assert.equal(evaluateReReview({ ...base, complete: false, events }, config).action, "escalate");
  assert.equal(parseTrustedActors("Bot[bot]:1,user:2").get(1), "bot[bot]");
  for (const pins of [[], ["A:1", "a:2"], "x:1,y:1", "x:1,x:1", "x:0", "x:-2", "x:01",
    "x:9007199254740992", "x[BOT]:1", "x[bot]extra:1", "x--y:1", "-x:1", "x:1,", "x:1.5"]) {
    assert.throws(() => check([], { trustedTriggerActors: pins }));
    assert.throws(() => evaluateStalePr({ ...snapshot, config: { trustedLifecycleActors: pins } }));
  }
}

function lifecycle({ evaluateStalePr }) {
  const plan = (days, events = [], mode = "full") =>
    evaluateStalePr({ ...snapshot, now: at(days), events: [push, start, ...events] }, mode);
  for (const override of [{ external: false }, { reviewState: "APPROVED" }, { complete: false },
    { now: "invalid" }, { events: [push] }, { events: [start] }]) {
    assert.equal(evaluateStalePr({ ...snapshot, ...override }, "full").action, "none");
  }
  assert.equal(plan(6.99).action, "none");
  assert.equal(plan(7).marker, reminder);
  assert.equal(plan(10).marker, warning);
  assert.equal(plan(14).action, "day-10");
  assert.equal(plan(8, [event(3, bot, 7, reminder)]).action, "none");
  assert.equal(plan(10, [event(3, bot, 7, reminder)]).action, "day-10");
  assert.equal(plan(14, [review(3, 12)]).action, "day-10");
  assert.equal(plan(14, [review(3, 5, "CLEARED"), review(4, 13)]).action, "none");
  assert.equal(plan(14, [warned, event(4, maintainer, 12, "hello"), event(5, bot, 13, "ping"),
    event(6, other, 14, "ok")]).action, "day-14-close");
  assert.equal(plan(13.99, [warned]).action, "none");
  assert.equal(plan(14, [event(3, bot, 13, warning)]).action, "none");
  assert.equal(plan(17, [event(3, bot, 13, warning)]).action, "day-14-close");
  assert.equal(plan(14, [event(3, bot, 0, warning)]).action, "day-10");
  assert.equal(plan(14, [event(3, bot, 10, warning.replace("10", "100"))]).action, "day-10");
  assert.equal(plan(14, [event(3, { ...bot, id: 7 }, 10, warning)]).action, "day-10");
  assert.equal(plan(24, [event(3, author, 10, warning)]).action, "day-10");
  assert.equal(plan(18, [warned, event(4, author, 11, "updated")]).action, "day-7");
  assert.equal(plan(14, [warned, { ...push, id: 4, pushedAt: at(11), authorDate: at(0),
    committerDate: at(100) }]).action, "none");
  const reply = { ...review(4, 11, "COMMENTED"), actor: author };
  assert.equal(plan(14, [warned, reply]).reason, "recent_activity");
  assert.equal(plan(18, [warned, reply]).action, "day-7");
  for (const state of ["CHANGES_REQUESTED", "CLEARED"]) {
    assert.equal(plan(14, [warned, { ...reply, state }]).reason, "invalid_history");
  }
  for (const pushedAt of [undefined, "2026-02-30T00:00:00Z", "bad", at(15)]) {
    const bad = { ...push, id: 4, pushedAt, authorDate: at(0), committerDate: at(100) };
    assert.equal(plan(14, [warned, bad]).reason, "invalid_history");
  }
  for (const mode of ["dry-run", "reminder-only"]) {
    assert.equal(plan(14, [warned], mode).action, "none");
    assert.equal(plan(14, [], mode).action, "day-10");
  }
  assert.throws(() => plan(14, [], "auto"));
}

async function cli(t) {
  const script = fileURLToPath(new URL("../skills/delivery-operations/wiki-delivery-sync/scripts/wiki-oss-pr-lifecycle.mjs", import.meta.url));
  const root = await scratch(t);
  const input = JSON.stringify({ ...snapshot, mode: "full", events: [push, start, warned] });
  const run = (...args) => spawnSync(process.execPath, [script, "--json", ...args], { input, encoding: "utf8" });
  await write(root, "pr.json", input);
  assert.equal(JSON.parse(run().stdout).mode, "dry-run");
  assert.equal(JSON.parse(run("--mode", "full", "--input", path.join(root, "pr.json")).stdout).action, "day-14-close");
  assert.equal(JSON.parse(run("--mode", "reminder-only").stdout).action, "none");
  assert.notEqual(run("--mode", "other").status, 0);
  assert.equal(await read(root, "pr.json"), input);
  await t.test("symlinked CLI", async t => {
    const link = path.join(root, "lifecycle.mjs");
    try {
      await symlink(script, link);
    } catch (error) {
      if (error.code === "EPERM") return t.skip("Symlink creation denied");
      throw error;
    }
    const result = spawnSync(process.execPath, [link, "--json"], { input, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), { mode: "dry-run", action: "none", reason: "warning_sent" });
  });
}

async function runtime(t, version = "1.40.0") {
  const { parseRuntimeOwnership, runtimePreWave, runtimePreRecap, bootstrapPath, runtimePreOssLifecycle,
    runtimePreFleet, runtimePreLocalConfig, runtimePreContext, runtimePrePitfalls, runtimePreControl, runtimeNames, ownershipPath } = await loadWiki("wiki-runtime");
  const lifecycle = "scripts/wiki-oss-pr-lifecycle.mjs";
  const doctor = "scripts/wiki-skill-doctor.mjs";
  const fleet = "scripts/wiki-fleet-status.mjs";
  assert.deepEqual(runtimePreFleet, [...runtimePreOssLifecycle, lifecycle]);
  const local = "scripts/local-config.mjs";
  assert.deepEqual(runtimePreLocalConfig, [...runtimePreFleet, fleet]);
  const context = "scripts/wiki-context.mjs";
  assert.deepEqual(runtimePreContext, [...runtimePreLocalConfig, local]);
  const pitfalls = "scripts/wiki-pitfalls.mjs";
  assert.deepEqual(runtimePrePitfalls, [...runtimePreContext, context]);
  const control = "scripts/wiki-train-control.mjs";
  assert.deepEqual(runtimePreControl, [...runtimePrePitfalls, pitfalls]);
  assert.deepEqual(runtimeNames, [...runtimePreControl, control]);
  assert.ok(runtimePreOssLifecycle.includes(doctor));
  for (const legacy of [runtimePreWave, runtimePreRecap]) {
    for (const retained of [[doctor], [lifecycle], [doctor, lifecycle]]) {
      const paths = [...legacy, bootstrapPath, ...retained];
      const bytes = Buffer.from(JSON.stringify(Object.fromEntries(paths.map(file => [file, digest(file)]))));
      const manifest = paths.map(path => ({ path, sha256: digest(path) }));
      assert.deepEqual(parseRuntimeOwnership(bytes, { manifest }).owned, paths.sort());
      manifest.at(-1).sha256 = digest("wrong");
      assert.throws(() => parseRuntimeOwnership(bytes, { manifest }), /Ambiguous/);
    }
  }
  const { initVault, canonicalBaseline, upgradeVault } = await loadWiki("scaffold");
  const root = privateFixtureDirectory(await scratch(t));
  gitIn(root, "init", "-qb", "main");
  boot(initVault, root);
  const baseline = "_meta/baseline/1.json";
  const current = JSON.parse(await read(root, baseline));
  const owned = JSON.parse(await read(root, ownershipPath));
  const missing = version === "1.40.0" ? [lifecycle, fleet, local] : version === "1.41.0" ? [fleet, local] : version === "1.42.4" ? [local] : [];
  if (!["1.49.0", "1.50.0", "1.51.0"].includes(version)) missing.push(context);
  if (version !== "1.51.0") missing.push(pitfalls);
  missing.push(control);
  assert.equal(runtimeNames.length, 40);
  assert.equal(runtimePreControl.length, 39);
  assert.equal(runtimePrePitfalls.length, 38);
  if (version === "1.51.0") {
    const file = "scripts/local-config.mjs";
    const previous = "// Synthetic predecessor\n" + await read(root, file);
    await write(root, file, previous);
    owned[file] = digest(previous);
    current.manifest.find(entry => entry.path === file).sha256 = owned[file];
  }
  for (const file of missing) delete owned[file];
  await write(root, ownershipPath, JSON.stringify(owned));
  const old = canonicalBaseline(current.manifest.filter(entry => !missing.includes(entry.path)));
  await write(root, baseline, JSON.stringify({ ...current, ...old, skill_version: version }, null, 2) + "\n");
  const preview = () => upgradeVault(root, { dryRun: true, replaceRuntime: true });
  if (missing.length) assert.throws(preview, /Unowned runtime path/);
  for (const file of missing) await rm(path.join(root, file));
  const result = preview();
  assert.equal(result.baseline.recorded.skill_version, version);
  for (const file of missing) assert.ok(result.changes.some(change => change.action === "create" && change.path === file));
  const upgraded = upgradeVault(root, { confirm: true, replaceRuntime: true, previewId: result.previewId });
  assert.equal(upgraded.recorded.skill_version, "1.52.1");
  const next = JSON.parse(await read(root, ownershipPath));
  for (const file of [doctor, lifecycle, fleet, local, context, pitfalls, control]) assert.equal(next[file], digest(await read(root, file)));
  assert.deepEqual(preview().changes, []);
  if (version === "1.51.0") {
    const directory = privateFixtureDirectory(await scratch(t));
    for (const [command, action] of [["train-pause", "paused"], ["train-resume", "resumed"]]) {
      const directoryArgs = ["--vault", root, "--project", "wiki", "--records-root", directory];
      const result = spawnSync(process.execPath, [path.join(root, "scripts/wiki.mjs"), command, ...directoryArgs], { encoding: "utf8" });
      assert.deepEqual([result.status, result.stdout, result.stderr], [0, "wiki: " + action + "\n", ""]);
    }
    await write(root, control, "// Local customization");
    assert.throws(preview, /Locally modified runtime/);
  }
}

export async function testOssLifecycle(t) {
  await t.test("intact 1.51.0 runtime upgrade", t => runtime(t, "1.51.0"));
  await t.test("intact 1.50.0 runtime upgrade", t => runtime(t, "1.50.0"));
  await t.test("pre-pitfalls runtime upgrade", t => runtime(t, "1.49.0"));
  await t.test("pre-context runtime upgrade", t => runtime(t, "1.43.0"));
  await t.test("pre-local-config runtime upgrade", t => runtime(t, "1.42.4"));
  await t.test("pre-fleet runtime upgrade", t => runtime(t, "1.41.0"));
  const api = await loadWiki("wiki-contribution-intake");
  await t.test("readiness and legacy admission", t => readiness(t, api));
  await t.test("actor pins and re-review escalation", () => triggers(api));
  await t.test("episode clock and authenticated warnings", () => lifecycle(api));
  await t.test("standalone read-only plans", cli);
  await t.test("retained ownership and 1.40.0 upgrade", runtime);
}
