import { test } from "node:test";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdirSync, rmdirSync, chmodSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync,
  symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compilePipeline } from "../skills/delivery-operations/release-train-supervisor/scripts/pipeline-schema.mjs";
import { decisionGateCli, createDecisionCard, inspectDecisionCard, discoverExternalPush, createSlotHold, dispatchDecisionCard,
  reconcileExternalPush, cancelDecisionCard, verifyDecisionReply }
  from "../skills/delivery-operations/release-train-supervisor/scripts/decision-gate-bridge.mjs";
import { grantDigest, validatedGrant } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-lifecycle.mjs";
import { hash } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-recap-proof.mjs";
import { patrol, templates, watchdog } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-watchdog.mjs";
import { intent, reap, requestHold, runTick } from "../skills/delivery-operations/release-train-supervisor/scripts/runner-tick.mjs";
import { save, machine } from "../skills/delivery-operations/release-train-supervisor/scripts/runner-wrapper.mjs";
import { migratedPilot, repository, tickCases, tickPipeline, mkdir, initial } from "./wave-train-runner-tick-helpers.mjs";

const { test: watchdogTest, isolated, runIsolated } = tickCases(test, import.meta.url);
const scripts = fileURLToPath(new URL("../skills/delivery-operations/release-train-supervisor/scripts/", import.meta.url));
function fixture(t) {
  const root = mkdtempSync(path.join(realpathSync(tmpdir()), "private & runner's "));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5 }));
  if (process.platform === "win32") {
    const acl = spawnSync("icacls", [root, "/inheritance:r", "/grant:r", process.env.USERNAME + ":(OI)(CI)F"]);
    assert.equal(acl.status, 0);
  }
  return root;
}

function scaffold(root, ...args) {
  const result = spawnSync(process.execPath, [path.join(scripts, "wave-train-pipeline.mjs"),
    "scaffold", "--records-root", root, ...args], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(result.stderr);
  return JSON.parse(result.stdout);
}

watchdogTest("scaffold previews an inert pipeline and exclusively applies reviewed bytes", async t => {
  const root = fixture(t);
  const preview = scaffold(root);
  assert.deepEqual(scaffold(root, "--dry-run"), preview);
  const { files, preview_sha256: digest, commands } = preview;
  assert.match(digest, /^[a-f0-9]{64}$/);
  assert.deepEqual(Object.keys(files).sort(), ["grant.json", "pipeline.json", "runner-host.mjs"]);
  const pipeline = compilePipeline(Buffer.from(files["pipeline.json"]));
  const grant = validatedGrant(JSON.parse(files["grant.json"]));
  assert.equal(grant.project, pipeline.project);
  for (const [field, file] of [["host_sha256", "runner-host.mjs"], ["pipeline_sha256", "pipeline.json"]]) {
    assert.equal(grant[field], createHash("sha256").update(files[file]).digest("hex"));
  }
  assert.ok(grant.expires_at_ms < Date.now());
  const host = (await import("data:text/javascript," + encodeURIComponent(files["runner-host.mjs"]))).default;
  assert.deepEqual(host.pipelines, []);
  assert.notEqual(host.grant, grantDigest(grant));
  assert.throws(() => host.observe(), /qualif/i);
  assert.match(commands.grant, /grantDigest/);
  assert.match(commands.enroll, /--grant-sha256.*--global-config-root/);
  assert.throws(() => scaffold(root, "--apply", digest, "--dry-run"));
  assert.throws(() => scaffold(root, "--apply", "0".repeat(64)), /preview/i);
  assert.throws(() => scaffold(fixture(t), "--apply", digest), /preview/i);
  assert.deepEqual(readdirSync(root), []);
  scaffold(root, "--apply", digest);
  assert.deepEqual(readdirSync(root).sort(), Object.keys(files).sort());
  for (const [name, data] of Object.entries(files)) {
    const file = path.join(root, name);
    assert.equal(readFileSync(file, "utf8"), data);
    if (process.platform !== "win32") assert.equal(statSync(file).mode & 0o777, 0o600);
  }
  if (process.platform !== "win32") {
    const run = (command, env = {}) => {
      const result = spawnSync("/bin/sh", ["-c", command], { encoding: "utf8", env: { ...process.env, ...env } });
      assert.equal(result.status, 0, result.stderr);
      return result.stdout.trim();
    };
    assert.equal(run(commands.grant), grantDigest(grant));
    const pin = run(commands.host);
    assert.equal(pin, createHash("sha256").update(files["runner-host.mjs"]).digest("hex"));
    const env = { CONFIG_ROOT: fixture(t), HOST_PIN: pin, OPENSPEC_DELIVERY_CONFIG_ROOT: "" };
    assert.equal(JSON.parse(run(commands.dryRun, env)).project, pipeline.project);
    assert.equal(JSON.parse(run(commands.status, env)).stage, "idle");
  }
  assert.throws(() => scaffold(root, "--apply", digest), /exists/);
});

watchdogTest("scaffold refuses collisions and unsafe custody without loading host code", t => {
  const root = fixture(t);
  const host = path.join(root, "runner-host.mjs");
  const apply = ["--apply", scaffold(root).preview_sha256];
  writeFileSync(host, "throw Error('must never import')");
  assert.throws(() => scaffold(root, ...apply), /exists/);
  assert.equal(readFileSync(host, "utf8"), "throw Error('must never import')");
  assert.deepEqual(readdirSync(root), ["runner-host.mjs"]);
  assert.throws(() => scaffold(path.join(root, "missing"), ...apply));
  if (process.platform !== "win32") {
    rmSync(host);
    symlinkSync("absent", host);
    assert.throws(() => scaffold(root, ...apply), /exists/);
    assert.deepEqual(readdirSync(root), ["runner-host.mjs"]);
    chmodSync(root, 0o755);
    assert.throws(() => scaffold(root, ...apply), /owner-private directory/);
  }
});

watchdogTest("interrupted scaffold rolls back only its own files and reports foreign entries", t => {
  const root = fixture(t);
  const { files, preview_sha256 } = scaffold(root);
  writeFileSync(path.join(root, "existing"), "keep");
  // Intercept only this child process, immediately before the third exclusive link.
  const interrupt = `
    import fs from "node:fs";
    import path from "node:path";
    import { syncBuiltinESMExports } from "node:module";
    const link = fs.linkSync;
    fs.linkSync = (stage, target) => {
      if (path.basename(target) === "runner-host.mjs") {
        const pipeline = path.join(path.dirname(target), "pipeline.json");
        // Keep the original inode alive while replacing it with identical bytes.
        fs.renameSync(pipeline, pipeline + ".original");
        fs.writeFileSync(pipeline, fs.readFileSync(pipeline + ".original"), { flag: "wx", mode: 0o600 });
        fs.writeFileSync(target, "foreign host", { flag: "wx", mode: 0o600 });
      }
      link(stage, target);
    };
    syncBuiltinESMExports();
  `;
  const result = spawnSync(process.execPath, ["--import", "data:text/javascript," + encodeURIComponent(interrupt),
    path.join(scripts, "wave-train-pipeline.mjs"), "scaffold", "--records-root", root, "--apply", preview_sha256],
  { encoding: "utf8" });
  assert.equal(result.status, 1, result.stderr);
  assert.equal(JSON.parse(result.stderr).reason, "Inspect unresolved starter files: runner-host.mjs, pipeline.json");
  assert.deepEqual(readdirSync(root).sort(), ["existing", "pipeline.json", "pipeline.json.original", "runner-host.mjs"]);
  const read = name => readFileSync(path.join(root, name), "utf8");
  assert.equal(read("existing"), "keep");
  assert.equal(read("runner-host.mjs"), "foreign host");
  assert.equal(read("pipeline.json"), files["pipeline.json"]);
  assert.equal(read("pipeline.json.original"), files["pipeline.json"]);
});

watchdogTest("watchdog previews escaped single-pass timer arguments and preserves detached workers", async () => {
  const registry = "/srv/Test & Co/100% $cash/registry.json";
  const result = templates(registry, "/opt/node $bin 100%/node", "/opt/a'b/watchdog.mjs");
  const { plist, bootstrap, bootout } = result.launchd;
  assert.match(plist, /<key>StartInterval<\/key>\s*<integer>60<\/integer>/);
  for (const key of ["RunAtLoad", "AbandonProcessGroup"]) {
    assert.match(plist, new RegExp("<key>" + key + "</key>\\s*<true\\s*/>"));
  }
  const argv = [...plist.split("<array>")[1].split("</array>")[0].matchAll(/<string>(.*?)<\/string>/g)]
    .map(match => match[1].replaceAll("&amp;", "&").replaceAll("&apos;", "'"));
  assert.deepEqual(argv, ["/opt/node $bin 100%/node", "/opt/a'b/watchdog.mjs", "--registry", registry, "--once", "--json"]);
  assert.ok(plist.includes("Test &amp; Co"));
  assert.match(bootstrap, /launchctl bootstrap/);
  assert.match(bootout, /launchctl bootout/);
  assert.match(result.systemdUser.service, /KillMode=process/);
  assert.ok(result.systemdUser.service.includes('ExecStart="/opt/node $bin 100%%/node"'));
  assert.ok(result.systemdUser.service.includes("100%% $$cash"));
  assert.ok(result.cron.includes("100\\%"));
  assert.match(result.taskScheduler.trigger, /skip overlapping/);
  const win = path.win32.join("C:", "fixture", "Node Tools");
  const task = templates(path.win32.join(win, "registry.json"), path.win32.join(win, "node.exe"),
    path.win32.join(win, "watchdog.mjs")).taskScheduler;
  assert.equal(task.program, path.win32.join(win, "node.exe"));
  assert.ok(task.arguments.includes('"' + path.win32.join(win, "registry.json") + '"'));
  assert.ok(result.herdrOrOrca.includes("--once"));
  assert.ok((await watchdog(["--install-service"])).launchd);
  await assert.rejects(watchdog(["--install-service", "--registry", "relative"]));
});

watchdogTest("runner guide is linked and covers setup through recovery", () => {
  const guide = "wave-train-runner-setup.md";
  const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
  for (const file of ["README.md", "docs/delivery-operations.md", "docs-lab/README.md",
    "docs-lab/message-map.md", "docs-lab/guides/release-train-supervision.md"]) {
    assert.ok(read(file).includes(guide + ")"), file);
  }
  const source = read("docs-lab/guides/" + guide);
  const checks = source.split("## 4. ")[1].split("## 5. ")[0];
  assert.match(checks, /^node wave-train\.mjs --preflight .* --global-config-root "\$CONFIG_ROOT"(?: |$)/m);
  assert.equal(source.match(/^## [1-6]\. /gm)?.length, 6);
  for (const term of ["ext4", "_meta/local.md", "0700", "NTFS", "--apply", "--preflight", "doctor",
    "--enroll", "--once", "launchctl", "enable-linger", "Task Scheduler", "wave-train.pause", "--rollback"]) {
    assert.ok(source.includes(term), term);
  }
});

function interactive(t, adapter = "herdr") {
  const root = fixture(t);
  const home = fixture(t);
  const row = { root, project: "demo", host_sha256: "a".repeat(64), grant_sha256: "b".repeat(64), restarts: [] };
  let now = Date.now();
  const events = [];
  const supervisor = { pane: "t1", role: "supervisor", caller: false, agent: "agy", placement: "work", pid: 123,
    boot: "boot", start: "123", progress: "step", status: "idle", verified: true, driverActive: false,
    monitorUntil: 0, waitsVerified: true, exited: true, treeEmpty: true, custody: "released",
    resumed: false, terminationFailed: false, gitVerified: true, githubVerified: true, scrollback: "password=unsafe" };
  const sandbox = { home, qualified: true, preToolUse: "verified", readOnly: true, noNetwork: true,
    noCredentials: true, noShell: true, enforced: true, isolated: true };
  const guard = {
    adapter, sandbox,
    async launch(request) {
      events.push(request.role);
      if (request.role === "analyzer") {
        assert.deepEqual(Object.keys(request.env).sort(), ["HOME", "USERPROFILE"]);
        assert.equal(request.allow("shell"), false);
        assert.equal(request.allow("write"), false);
        assert.equal(request.allow("dispatch"), false);
        assert.equal(request.allow("read-snapshot"), true);
      }
      return { attempt: request.attempt, pane: request.role === "analyzer" ? "t2" : "t3" };
    },
    async acquire({ attempt, pane }) { events.push("acquire"); return { attempt, pane, exclusive: true }; },
    async enable({ members }) { events.push("enable"); assert.deepEqual(members, ["free"]); return true; },
    async retire({ pane }) { events.push("retire"); assert.equal(pane, "t1"); return true; },
  };
  const check = () => ["free"];
  const sample = async request => ({ ...request, observed_at: now, evidence_verified: true,
    trigger_authorized: true, supervisor, analyzer: { pane: "t2", contained: true, violations: 0, complete: true, ...proof, ...analysis },
    successor: { pane: "t3", exclusive: true, ...proof } });
  const analysis = {};
  const proof = { agent: "agy", visible: true, activeTurn: true, owned: true, placement: "work",
    outliveParent: true, firstMessage: true, workspaceVerified: true };
  const poll = async (verify = check, localAlertError) => {
    const { guardSupervisor } = await import("../skills/delivery-operations/release-train-supervisor/scripts/wave-train-watchdog.mjs");
    return guardSupervisor(row, "wave-1", guard, verify, sample, () => now, localAlertError);
  };
  return { row, events, poll, supervisor, guard, proof, analysis, advance(ms = 360000) { now += ms; } };
}

for (const adapter of ["herdr", "orca"]) {
  watchdogTest(adapter + " confirms independent observations and transfers only after contained analysis", async t => {
    const f = interactive(t, adapter);
    assert.equal(await f.poll(), "observed");
    f.advance(359999);
    assert.equal(await f.poll(), "observed");
    f.advance(1);
    assert.equal(await f.poll(), "recovered");
    assert.deepEqual(f.events, ["analyzer", "successor", "acquire", "enable", "retire"]);
    const dir = path.join(f.row.root, "stall-guard");
    if (process.platform !== "win32") assert.equal(statSync(dir).mode & 0o777, 0o700);
    for (const file of readdirSync(dir)) {
      const target = path.join(dir, file);
      if (process.platform !== "win32") assert.equal(statSync(target).mode & 0o777, 0o600);
      assert.doesNotMatch(readFileSync(target, "utf8"), /unsafe|password/);
    }
  });
}

watchdogTest("waits, identity uncertainty and restart exhaustion never launch analysis", async t => {
  for (const change of [{ driverActive: true }, { monitorUntil: Number.MAX_SAFE_INTEGER },
    { waitsVerified: false }, { status: "working" }, { verified: false }, { boot: null }]) {
    const f = interactive(t);
    await f.poll();
    f.advance();
    Object.assign(f.supervisor, change);
    await assert.rejects(f.poll(), /Unconfirmed/);
    assert.deepEqual(f.events, []);
  }
  const f = interactive(t);
  await f.poll();
  f.advance();
  f.row.restarts = Array(3).fill(Date.now());
  await assert.rejects(f.poll(), /Restart cap/);
  assert.deepEqual(f.events, []);
});

watchdogTest("a fenced live tree, failed termination and resumed predecessor prevent authority", async t => {
  for (const change of [{ custody: "fenced", exited: false }, { treeEmpty: false },
    { terminationFailed: true }, { gitVerified: false }, { githubVerified: false }]) {
    const f = interactive(t);
    await f.poll();
    f.advance();
    Object.assign(f.supervisor, change);
    await assert.rejects(f.poll());
    assert.ok(!f.events.includes("successor"));
  }
  const f = interactive(t);
  const acquire = f.guard.acquire;
  f.guard.acquire = input => { f.supervisor.resumed = true; return acquire(input); };
  await f.poll();
  f.advance();
  await assert.rejects(f.poll(), /Unconfirmed/);
  assert.deepEqual(f.events, ["analyzer", "successor", "acquire"]);
});

watchdogTest("duplicate patrol, changed authority and uncertain launch retain one reservation", async t => {
  const f = interactive(t);
  await f.poll();
  f.advance();
  f.guard.launch = async () => {
    f.events.push("launch");
    await assert.rejects(f.poll(), /EEXIST/);
    throw Error("lost handle");
  };
  await assert.rejects(f.poll(), /lost handle/);
  f.advance();
  await assert.rejects(f.poll(), /interrupted/);
  assert.deepEqual(f.events, ["launch"]);
  const state = JSON.parse(readFileSync(path.join(f.row.root, "stall-guard", "guard.json")));
  assert.equal(state.reservations.length, 1);
  const g = interactive(t);
  await g.poll();
  g.advance();
  await assert.rejects(g.poll(() => {
    if (g.events.length) throw Error("wave decision");
    return ["free"];
  }), /wave decision/);
  assert.deepEqual(g.events, ["analyzer"]);
});

watchdogTest("both analyzer adapters reject untrusted hooks and missing enforcement", async t => {
  for (const adapter of ["herdr", "orca"]) {
    for (const key of ["enforced", "noCredentials", "preToolUse", "noShell", "readOnly", "hook"]) {
      const f = interactive(t, adapter);
      await f.poll();
      f.advance();
      if (key === "hook") writeFileSync(path.join(f.guard.sandbox.home, ".gemini"), "PreToolUse");
      else f.guard.sandbox[key] = false;
      await assert.rejects(f.poll(), /containment|PreToolUse/);
      assert.deepEqual(f.events, []);
    }
  }
});

watchdogTest("recovery holds on contradictory ownership, escaped containment or unproven startup", async t => {
  for (const change of [{ violations: 1 }, { contained: false }, { owned: false }, { outliveParent: false },
    { placement: "unrelated" }, { activeTurn: false }]) {
    const f = interactive(t);
    Object.assign(f.proof, change);
    await f.poll();
    f.advance();
    await assert.rejects(f.poll(), /diagnostic/);
    assert.deepEqual(f.events, ["analyzer"]);
  }
  const f = interactive(t);
  await f.poll();
  f.advance();
  f.supervisor.caller = true;
  await assert.rejects(f.poll());
  assert.deepEqual(f.events, []);
});

watchdogTest("a long sampling gap restarts observation before a two-patrol diagnosis", async t => {
  const f = interactive(t);
  await f.poll();
  f.advance(420001);
  assert.equal(await f.poll(), "observed");
  assert.deepEqual(f.events, []);
  f.advance();
  f.analysis.complete = false;
  assert.equal(await f.poll(), "held");
  assert.deepEqual(f.events, ["analyzer"]);
  f.advance(1000);
  Object.assign(f.analysis, { complete: true, activeTurn: false });
  assert.equal(await f.poll(), "recovered");
  assert.deepEqual(f.events, ["analyzer", "successor", "acquire", "enable", "retire"]);
});

watchdogTest("a new alert failure resets confirmation without indefinitely blocking verified peers", async t => {
  const f = interactive(t);
  await f.poll();
  f.advance();
  assert.equal(await f.poll(undefined, "local-alert-failed"), "observed");
  assert.deepEqual(f.events, []);
  f.advance();
  assert.equal(await f.poll(undefined, "local-alert-failed"), "recovered");
});

async function alertFailureCase(t, mode) {
  const { root, tick, host, registry } = await migratedPilot(t);
  host.members.push(repository(root, "first"), repository(root, "second"));
  await tick();

  const observe = host.observe;
  host.stallGuard = { adapter: "herdr" };
  host.observe = function(request) {
    return { ...observe.call(this, request), supervisor: { role: "supervisor", caller: false, agent: "agy", verified: true,
      pane: "t1", placement: "work", boot: "b", pid: 3, start: "start", progress: "p", status: "idle",
      driverActive: false, waitsVerified: true, monitorUntil: 0, resumed: false, terminationFailed: false } };
  };

  const context = { recordsRoot: root, project: "demo" };
  host.localAlert = mode === "missing" ? undefined : {
    adapter: "herdr", qualified: true,
    deliver() {
      if (mode === "failed") throw Error("offline");
      return { delivered: true };
    },
  };
  host.challenges.length = 0;
  const now = Date.now();
  const card = createDecisionCard({ ...context, clock: () => now - 2000 }, {
    scope: "slot", changeId: "first", gateType: "governance-stop",
    dangerTag: "Door: two-way · Blast radius: one frozen slot", summary: "Check custody",
    options: [{ code: "A1", label: "Stop", recommended: true, outcome: "halt" },
      { code: "A2", label: "Continue", recommended: false, outcome: "proceed" }],
    ...(mode === "expired" && { expiresAt: new Date(now - 1000).toISOString() }),
  });
  const localAlertError = mode === "expired" ? "card-expired" : "local-alert-failed";
  assert.deepEqual(await patrol(registry), [{ project: "demo", status: "observed", localAlertError }]);
  assert.equal(host.challenges.at(-1).members_sha256, hash(JSON.stringify(["second"])));
  host.moves.length = 0;
  const result = await tick();
  assert.equal(result.localAlertError, localAlertError);
  assert.equal(result.slots.length, 2);
  assert.deepEqual(host.moves, ["second"]);
  assert.equal(inspectDecisionCard(context, card.cardId).status, "pending");
}

isolated("missing alert adapter preserves pending holds and eligible peers in tick and patrol", t => alertFailureCase(t, "missing"));
isolated("failed alert delivery preserves pending holds and eligible peers in tick and patrol", t => alertFailureCase(t, "failed"));
isolated("expired alert card preserves pending holds and eligible peers in tick and patrol", t => alertFailureCase(t, "expired"));

const pushUrl = "https://notify.example.test/private";
function pushHost(t, transport = "webhook", target = pushUrl, kind = transport === "hermes" ? "telegram" : "webhook",
  project = "demo") {
  const root = fixture(t);
  const channel = { kind, channelBinding: hash(target), responderBinding: hash("operator") };
  const host = { project, vault: root, externalPush: { transport, channel } };
  const source = JSON.stringify(host);
  const grant = { schema_version: 1, project, grant_id: "train", issued_at_ms: Date.now() - 1000,
    expires_at_ms: Date.now() + 300000, max_waves: 1, max_wall_hours: 1, pause_file: "wave-train.pause",
    auto_promote_loop_improvements: false, host_sha256: hash(source), pipeline_sha256: hash("pipeline") };
  const write = () => {
    writeFileSync(path.join(root, "host.json"), source, { mode: 0o600 });
    writeFileSync(path.join(root, "grant.json"), JSON.stringify(grant), { mode: 0o600 });
  };
  write();
  const context = { recordsRoot: root, project, hostSha256: grant.host_sha256, env: {} };
  return { root, grant, channel, context, write };
}

async function pushCase(t, ...args) {
  const f = pushHost(t, ...args);
  Object.assign(f.context, await discoverExternalPush(f.context));
  const card = createSlotHold(f.context, "private-change", hash("incident"));
  const dispatch = options => dispatchDecisionCard(f.context, card.cardId, options);
  const state = () => inspectDecisionCard(f.context, card.cardId).pushState;
  return { ...f, card, dispatch, state };
}

watchdogTest("external payloads expose only coded choices on all three single-attempt routes", async t => {
  for (const route of ["webhook", "gateway", "callback"]) {
    const target = route === "callback" ? "telegram:-321" : pushUrl;
    const f = await pushCase(t, route === "webhook" ? "webhook" : "hermes", target);
    const { card, context, dispatch, state } = f;
    const env = { DECISION_GATE_WEBHOOK: pushUrl, DECISION_GATE_HERMES_TARGET: "telegram:-321",
      DECISION_GATE_HERMES_WEBHOOK: pushUrl };
    const seen = [];
    const options = { env, fetchImpl: async (url, request) => {
      assert.equal(url.href, pushUrl);
      assert.equal(request.method, "POST");
      assert.equal(request.redirect, "error");
      seen.push(JSON.parse(request.body));
      return Response.json({ message_id: "delivered" });
    } };
    if (route === "callback") options.hermes = payload => {
      seen.push(JSON.parse(JSON.stringify(payload)));
      return { success: true };
    };
    if (route === "gateway") {
      const deferred = await dispatch({ env: { DECISION_GATE_HERMES_TARGET: "telegram:-321" } });
      assert.equal(deferred.error, "hermes-cli-deferred-use-webhook");
      assert.equal(state(), undefined);
    }
    assert.equal((await dispatch(options)).ok, true);
    assert.equal(state().status, "sent");
    assert.equal((await dispatch(options)).error, "already-dispatched");
    assert.deepEqual(await reconcileExternalPush(context, options), {});
    const next = createDecisionCard(context, { changeId: "private-name", gateType: "security-disposition",
      dangerTag: "Door: two-way · Blast radius: secret", summary: "Private " + f.root,
      options: [{ code: "A1", label: "Private", recommended: true }, { code: "A2", label: "No", recommended: false }] });
    await reconcileExternalPush(context, options);
    assert.equal(seen.length, 2);
    for (const [i, source] of [card, next].entries()) {
      const expected = { schemaVersion: 1, cardId: source.cardId, projectDigest: hash("demo").slice(0, 12),
        changeDigest: hash(source.changeId).slice(0, 12), gateType: source.gateType, status: "pending",
        createdAt: source.createdAt, expiresAt: null, channelKind: source.channel.kind,
        options: source.options.map(o => ({ code: o.code, recommended: o.recommended, outcome: o.outcome ?? null })) };
      assert.deepEqual(Object.keys(seen[i]), Object.keys(expected));
      assert.deepEqual(seen[i], expected);
    }
    assert.throws(() => verifyDecisionReply(context, { cardId: card.cardId, code: "A2" }), /channel-mismatch/);
    assert.throws(() => cancelDecisionCard(context, card.cardId, { ...f.channel, responderBinding: hash("other") }),
      /responder-mismatch/);
    assert.equal(verifyDecisionReply(context, { cardId: card.cardId, code: "A2", ...f.channel }).status, "resolved");
  }
});

watchdogTest("webhook and Hermes receipts require bounded affirmative gateway evidence", async t => {
  for (const transport of ["webhook", "hermes"]) {
    const gateway = transport === "hermes";
    const f = pushHost(t, transport);
    const ctx = { ...f.context, ...await discoverExternalPush(f.context) };
    const env = { DECISION_GATE_WEBHOOK: pushUrl, DECISION_GATE_HERMES_WEBHOOK: pushUrl };
    const cases = [["", !gateway], ["{}", !gateway], ['{"ok":true}', true], ['{"message_id":"x"}', true],
      ['{"ok":true}'.padEnd(16384), true], ['{"ok":true}'.padEnd(16385), false],
      ...["null", "[]", "true", "5", '"ok"', "{", '{"skipped":true}', '{"ok":false}',
        '{"ok":false,"message_id":"x"}', '{"ok":true,"skipped":true}'].map(body => [body, false])];
    for (const [i, [body, ok]] of cases.entries()) {
      const card = createSlotHold(ctx, "item-" + i, hash(String(i)));
      const result = await dispatchDecisionCard(ctx, card.cardId, { env, fetchImpl: () => new Response(body) });
      assert.equal(result.ok, ok, transport + body.slice(0, 40));
      if (!ok) assert.equal(result.error, "transport-failed");
      assert.equal(inspectDecisionCard(ctx, card.cardId).pushState.status, ok ? "sent" : "failed");
    }
  }
});

watchdogTest("Hermes validates immutable destinations before claim and bounds callback time", async t => {
  for (const [kind, target] of [["telegram", "telegram:1:2"], ["discord", "telegram:123"],
    ["slack", "slack:W12345678"], ["cli", "discord:#name"], ["cli", "telegram:12:34"]]) {
    const f = await pushCase(t, "hermes", target, kind);
    let calls = 0;
    const result = await f.dispatch({ env: { DECISION_GATE_HERMES_TARGET: target }, hermes: () => calls++ });
    assert.equal(result.error, "invalid-hermes-target");
    assert.equal(calls, 0);
    assert.equal(f.state(), undefined);
  }
  const f = await pushCase(t, "hermes", "slack:C12345678", "cli");
  let calls = 0;
  const options = { env: { DECISION_GATE_HERMES_TARGET: "slack:C12345678" },
    hermes() { calls++; return new Promise(() => {}); } };
  const original = globalThis.setTimeout;
  t.mock.method(globalThis, "setTimeout", (fn, ms, ...args) => original(fn, ms === 10000 ? 20 : ms, ...args));
  assert.equal((await f.dispatch(options)).error, "transport-failed");
  assert.equal(f.state().status, "failed");
  await reconcileExternalPush(f.context, options);
  assert.equal(calls, 1);
});

function patrolRow(t, project, prefix = "", interactive = false) {
  const root = fixture(t);
  const grant = { schema_version: 1, project, grant_id: "train", issued_at_ms: Date.now() - 1000,
    expires_at_ms: Date.now() + 300000, max_waves: 1, max_wall_hours: 1, pause_file: "wave-train.pause",
    auto_promote_loop_improvements: false };
  tickPipeline(root, grant);
  const channel = { kind: "webhook", channelBinding: hash(pushUrl), responderBinding: hash("operator") };
  const host = { vault: root, project, adapter: "herdr", policy_required: false, pipelines: [grant.pipeline_sha256],
    externalPush: { transport: "webhook", channel } };
  if (interactive) {
    host.stallGuard = { adapter: "herdr" };
    host.members = ["first", "second"].map(key => repository(root, key));
    host.supervisor = { role: "supervisor", caller: false, agent: "agy", verified: true,
      pane: "t1", placement: "work", boot: "b", pid: 3, start: "start", progress: "p", status: "idle",
      driverActive: false, waitsVerified: true, monitorUntil: 0, resumed: false, terminationFailed: false };
  }
  const source = prefix + "export default { ..." + JSON.stringify(host) + `,
    moveTick() { throw Error("stop before move"); },
    observe(request) {
      return { ...request, members: this.members, supervisor: this.supervisor,
        observed_at: Date.now(), revoked: false, phase_authority: true, live_scope_verified: true,
        adapter_qualified: true, adapter: "herdr", custody_verified: true, evidence_verified: true,
        budget_available: true, run_state: "active", goal_drift: false, scope_drift: false, invariant_drift: false,
        ci_failure: false, security_finding: false };
    }
  }`;
  grant.host_sha256 = hash(source);
  writeFileSync(path.join(root, "runner-host.mjs"), source, { mode: 0o600 });
  save(path.join(root, "grant.json"), grant);
  return { root, project, vault: root, host_sha256: grant.host_sha256, grant_sha256: grantDigest(grant),
    status: "idle", restarts: [], global_config_root: fixture(t) };
}

async function rowContext(row) {
  const ctx = { recordsRoot: row.root, project: row.project, hostSha256: row.host_sha256, env: {} };
  return { ...ctx, ...await discoverExternalPush(ctx) };
}

isolated("patrol sends holds created by the stripped child after reaping and policy checks", async t => {
  const row = patrolRow(t, "demo");
  const registry = path.join(fixture(t), "registry.json");
  save(registry, [row]);
  const sent = [];
  let exited = false;
  const results = await patrol(registry, {
    env: { DECISION_GATE_WEBHOOK: pushUrl },
    async execute(file, args, { env }) {
      assert.equal(env.DECISION_GATE_WEBHOOK, undefined);
      assert.ok(args.includes("--once"));
      const ctx = await rowContext(row);
      const slot = key => {
        mkdir(path.join(row.root, key));
        return intent(initial(key), "phase1-propose", 1, 20000, machine(), false);
      };
      const first = slot("first");
      await reap(row.root, first, machine(), row.project, undefined, undefined, ctx.externalPush);
      const second = slot("second");
      requestHold(row.root, row.project, second, "policy", ctx.externalPush);
      assert.ok(first.tick.card && second.tick.card);
      assert.equal((await reconcileExternalPush(ctx)).pushAlertError, "skipped-unconfigured-env");
      exited = true;
      return JSON.stringify({ status: "held" });
    },
    fetchImpl(url, request) {
      assert.ok(exited);
      sent.push(JSON.parse(request.body).changeDigest);
      return new Response(null);
    },
  });
  assert.equal(exited, true);
  assert.deepEqual(results, [{ project: "demo", status: "held" }]);
  assert.deepEqual(sent, ["first", "second"].map(key => hash(key).slice(0, 12)));
});

isolated("held and paused patrol rows sweep stalled probes and still notify subsequent projects", async t => {
  const first = patrolRow(t, "first", 'import fs from "node:fs"; if (fs.existsSync("stall")) for (;;) {}\n');
  first.status = "held";
  const ctx = await rowContext(first);
  const card = createSlotHold(ctx, "pending", hash("pending"));
  const old = createSlotHold(ctx, "old", hash("old"));
  cancelDecisionCard(ctx, old.cardId, old.channel);
  const file = path.join(first.root, card.stateFile);
  const ledger = JSON.parse(readFileSync(file));
  const when = new Date(Date.now() - 120000).toISOString();
  Object.assign(ledger.cards[1], { createdAt: when, pushState: { status: "claimed", claimedAt: when } });
  writeFileSync(file, JSON.stringify(ledger));
  writeFileSync(path.join(first.root, "stall"), "");
  const rows = [first];
  const sent = [];
  for (const project of ["paused", "blocked", "held", "exhausted"]) {
    const row = patrolRow(t, project);
    if (project === "held") row.status = "held";
    if (project === "paused") writeFileSync(path.join(row.root, "wave-train.pause"), "");
    if (project === "exhausted") {
      const file = path.join(row.root, "grant.json");
      const grant = JSON.parse(readFileSync(file));
      grant.expires_at_ms = grant.issued_at_ms + 1;
      save(file, grant, true);
      row.grant_sha256 = grantDigest(grant);
    }
    const route = await rowContext(row);
    createSlotHold(route, project, hash(project));
    rows.push(row);
  }
  const registry = path.join(fixture(t), "registry.json");
  save(registry, rows);
  const results = await patrol(registry, { env: { DECISION_GATE_WEBHOOK: pushUrl }, fetchImpl(url, request) {
    sent.push(JSON.parse(request.body).projectDigest);
    return new Response(null);
  } });
  assert.deepEqual(results[0], { project: "first", status: "held", pushAlertError: "probe-failed" });
  assert.equal(inspectDecisionCard(ctx, old.cardId).pushState.error, "abandoned-claim-unknown");
  assert.equal(inspectDecisionCard(ctx, card.cardId).pushState, undefined);
  assert.deepEqual(sent, rows.slice(1).map(row => hash(row.project).slice(0, 12)));
});

watchdogTest("a single claim reserves completion capacity through concurrent settlement and lock contention", async t => {
  const { root, context, card, channel, dispatch, state } = await pushCase(t);
  const file = path.join(root, card.stateFile);
  const env = { DECISION_GATE_WEBHOOK: pushUrl };
  let release;
  let calls = 0;
  const options = { env, fetchImpl: () => {
    calls++;
    return new Promise(resolve => { release = resolve; });
  } };
  const sending = dispatch(options);
  assert.equal(state().status, "claimed");
  assert.equal((await dispatch(options)).error, "already-claimed");
  assert.deepEqual(await reconcileExternalPush(context, options), {});
  cancelDecisionCard(context, card.cardId, channel);
  assert.equal(state().status, "claimed");

  // Fill the ledger with closed cards, leaving space for a new card and its
  // resolution, but less than the additional 256 bytes still owed to this claim.
  const ledger = JSON.parse(readFileSync(file));
  const { pushState, hold_id, ...closed } = ledger.cards[0];
  const target = 1024 * 1024 - 1150;
  let size = Buffer.byteLength(JSON.stringify(ledger));
  while (target - size > 2000) {
    const next = { ...closed, changeId: "closed-" + ledger.cards.length, cardId: "card-" + crypto.randomUUID(),
      summary: "x".repeat(680) };
    ledger.cards.push(next);
    size += Buffer.byteLength(JSON.stringify(next)) + 1;
  }
  let gap = target - size;
  for (const entry of ledger.cards.slice(1)) {
    const extra = Math.min(120, gap);
    entry.summary += "x".repeat(extra);
    gap -= extra;
    if (!gap) break;
  }
  writeFileSync(file, JSON.stringify(ledger));
  const add = () => createSlotHold(context, "another", hash("another"));
  assert.throws(add, /decision-ledger-full/);
  const guard = file + ".update";
  mkdirSync(guard, { mode: 0o700 });
  release(new Response(null));
  setTimeout(() => rmdirSync(guard), 15);
  assert.equal((await sending).ok, true);
  assert.equal(state().status, "sent");
  assert.equal(calls, 1);
  assert.equal(add().status, "pending");
});

watchdogTest("dispatch and reconciliation sweep abandoned claims independently of status or route", async t => {
  for (const explicit of [true, false]) {
    const { card, root, context, channel, dispatch } = await pushCase(t);
    const file = path.join(root, card.stateFile);
    const rows = [card];
    for (const key of ["resolved", "cancelled", "expired"]) rows.push(createSlotHold(context, key, hash(key)));
    verifyDecisionReply(context, { cardId: rows[1].cardId, code: "A1", ...channel });
    cancelDecisionCard(context, rows[2].cardId, channel);
    const ledger = JSON.parse(readFileSync(file));
    const when = new Date(Date.now() - 120000).toISOString();
    for (const entry of ledger.cards) {
      entry.createdAt = when;
      entry.pushState = { status: "claimed", claimedAt: when };
      if (entry.changeId === "expired") entry.expiresAt = new Date(Date.now() - 30000).toISOString();
    }
    writeFileSync(file, JSON.stringify(ledger));
    context.externalPush = null;
    if (explicit) assert.equal((await dispatch()).error, "already-dispatched");
    else await reconcileExternalPush(context);
    for (const entry of JSON.parse(readFileSync(file)).cards) {
      assert.equal(entry.pushState.status, "failed");
      assert.equal(entry.pushState.error, "abandoned-claim-unknown");
    }
  }
});

watchdogTest("stale destinations and legacy remote cards cannot acquire a push claim", async t => {
  const { context, card, channel, dispatch, state } = await pushCase(t);
  const old = createDecisionCard({ ...context, externalPush: null }, { transport: "webhook", channel,
    changeId: "legacy", gateType: "scope-drift", summary: "Private", dangerTag: "Door: two-way · Blast radius: slot",
    options: [{ code: "A1", recommended: true, label: "Wait" }, { code: "A2", recommended: false, label: "Stop" }] });
  assert.equal((await dispatchDecisionCard(context, old.cardId)).error, "legacy-channel-unbound");
  cancelDecisionCard(context, old.cardId, channel);
  assert.equal((await dispatch({ webhook: pushUrl + "/changed" })).error, "stale-host-route");
  const original = context.externalPush;
  for (const key of ["kind", "responderBinding", "channelBinding"]) {
    context.externalPush = { ...original, channel: { ...channel, [key]: hash("foreign") } };
    assert.equal((await dispatch({ webhook: pushUrl })).error, "stale-host-route");
  }
  assert.equal(state(), undefined);
  assert.equal(verifyDecisionReply(context, { cardId: card.cardId, code: "A1", ...channel }).status, "resolved");
});

watchdogTest("loopback webhooks bind the canonical URL and never follow redirects", async t => {
  for (const host of ["127.0.0.1", "localhost", "[::1]"]) {
    const webhook = "http://" + host + ":8080/notification";
    const f = await pushCase(t, "webhook", webhook);
    let count = 0;
    const result = await f.dispatch({ webhook, fetchImpl(url, request) {
      count++;
      assert.equal(url.href, webhook);
      assert.equal(request.redirect, "error");
      return Response.redirect(pushUrl);
    } });
    assert.equal(result.error, "transport-failed");
    assert.equal(f.state().status, "failed");
    assert.equal(count, 1);
  }
});

function localDecision(transport = "terminal") {
  return { changeId: "local", gateType: "scope-drift", transport, summary: "Check scope",
    dangerTag: "Door: two-way · Blast radius: slot",
    options: [{ code: "A1", label: "Wait", recommended: true }, { code: "A2", label: "Stop", recommended: false }],
    ...(transport === "orca" && { channel: { kind: "orca", channelBinding: hash("channel"),
      responderBinding: hash("operator") } }) };
}

isolated("post-publication contention preserves CLI creation success and the public card ID", async t => {
  const { root, context } = pushHost(t);
  const guard = path.join(root, "decision-gates-" + hash(context.project) + ".json.update");
  // Acquire the next writer slot immediately after publication releases it.
  const remove = fs.rmdirSync;
  const mock = t.mock.method(fs, "rmdirSync", (file, ...args) => {
    remove(file, ...args);
    if (file === guard) mkdirSync(guard, { mode: 0o700 });
  });
  syncBuiltinESMExports();
  let result;
  try {
    const { transport, ...input } = localDecision();
    result = await decisionGateCli(["create", "--dispatch", "--card", JSON.stringify(input),
      "--records-root", root, "--project", context.project, "--host-sha256", context.hostSha256], { env: {} });
  } finally {
    mock.mock.restore();
    syncBuiltinESMExports();
  }
  rmdirSync(guard);
  assert.equal(result.ok, true);
  assert.deepEqual(result.push, { ok: false, error: "decision-update-failed" });
  assert.equal(result.card.cardId, inspectDecisionCard(context).cardId);
  assert.equal(result.card.status, "pending");
  assert.ok(!("pushEnrolled" in result.card));
});

watchdogTest("local dispatch reads through writer contention and distinguishes Orca adapter failures", async t => {
  for (const transport of ["terminal", "orca"]) {
    const context = { recordsRoot: fixture(t), project: "demo" };
    const card = createDecisionCard(context, localDecision(transport));
    const guard = path.join(context.recordsRoot, card.stateFile + ".update");
    mkdirSync(guard, { mode: 0o700 });
    const dispatch = orca => dispatchDecisionCard(context, card.cardId, { orca });
    if (transport === "terminal") assert.match((await dispatch()).rendered, /Check scope/);
    else {
      assert.equal((await dispatch()).error, "transport-unavailable");
      assert.equal((await dispatch(() => false)).error, "transport-failed");
      assert.equal((await dispatch(() => { throw Error("offline"); })).error, "transport-failed");
      assert.equal((await dispatch(() => true)).ok, true);
    }
    rmdirSync(guard);
  }
});

watchdogTest("explicit dispatch reports failed host discovery separately from absent opt-in", async t => {
  for (const failed of [false, true]) {
    const { card, root, context, grant, state } = await pushCase(t);
    const source = failed ? 'throw Error("probe");' : JSON.stringify({ project: context.project });
    if (failed) fs.unlinkSync(path.join(root, "host.json"));
    writeFileSync(path.join(root, failed ? "runner-host.mjs" : "host.json"), source, { mode: 0o600 });
    grant.host_sha256 = hash(source);
    save(path.join(root, "grant.json"), grant, true);
    const result = await dispatchDecisionCard({ ...context, externalPush: undefined,
      hostSha256: grant.host_sha256 }, card.cardId);
    assert.equal(result.error, failed ? "probe-failed" : "external-push-unconfigured");
    assert.equal(state(), undefined);
  }
});

watchdogTest("completion retries only the busy ledger write and never repeats delivery", async t => {
  for (const release of [true, false]) {
    const { dispatch, card, state, root } = await pushCase(t);
    const guard = path.join(root, card.stateFile + ".update");
    let calls = 0;
    const options = { webhook: pushUrl, fetchImpl() {
      calls++;
      mkdirSync(guard, { mode: 0o700 });
      if (release) setTimeout(() => rmdirSync(guard), 10);
      return new Response(null);
    } };
    const result = await dispatch(options);
    if (!release) {
      rmdirSync(guard);
      assert.equal(result.error, "decision-update-failed");
    }
    assert.equal(result.ok, release);
    assert.equal(state().status, release ? "sent" : "claimed");
    assert.equal((await dispatch(options)).error, release ? "already-dispatched" : "already-claimed");
    assert.equal(calls, 1);
  }
});

watchdogTest("webhook and Hermes deadlines cover stalled fetch and response bodies without retry", async t => {
  const timeout = AbortSignal.timeout;
  t.mock.method(AbortSignal, "timeout", ms => timeout(ms === 10000 ? 25 : ms));
  const env = { DECISION_GATE_WEBHOOK: pushUrl, DECISION_GATE_HERMES_WEBHOOK: pushUrl };
  for (const transport of ["webhook", "hermes"]) {
    for (const stallBody of [true, false]) {
      const { state, dispatch } = await pushCase(t, transport);
      let calls = 0, aborted = false;
      const options = { env, fetchImpl(url, { signal }) {
        calls++;
        const stall = reject => signal.addEventListener("abort", () => {
          aborted = true;
          reject(signal.reason);
        }, { once: true });
        if (!stallBody) return new Promise((resolve, reject) => stall(reject));
        return new Response(new ReadableStream({ start(controller) { stall(error => controller.error(error)); } }));
      } };
      const alive = setInterval(() => {}, 100);
      try { assert.equal((await dispatch(options)).error, "transport-failed"); }
      finally { clearInterval(alive); }
      assert.equal(aborted, true);
      assert.equal(state().status, "failed");
      assert.equal((await dispatch(options)).error, "already-dispatched");
      assert.equal(calls, 1);
    }
  }
});

isolated("interactive patrol releases the lease and preserves guard identity on push failure", async t => {
  const row = patrolRow(t, "demo", "", true);
  const state = fixture(t);
  const registry = path.join(state, "registry.json");
  save(registry, [row]);
  save(path.join(state, "portfolio.json"), { schema_version: 1, registry, max_drivers: 2 });
  save(path.join(state, "driver-reservations.json"), { schema_version: 1, reservations: [] });
  await runTick(row.root, row.host_sha256, state, row.global_config_root);
  const ctx = await rowContext(row);
  const card = createSlotHold(ctx, "first", hash("first"));
  const sample = () => JSON.parse(readFileSync(path.join(row.root, "stall-guard", "guard.json"))).sample;
  const calls = [];
  const runtime = { env: { DECISION_GATE_WEBHOOK: pushUrl }, fetchImpl(url, request) {
    calls.push({ locked: fs.existsSync(path.join(row.root, "tick.lock")), id: JSON.parse(request.body).cardId });
    return new Response(null, { status: 503 });
  } };
  const expected = { project: "demo", status: "observed", localAlertError: "local-alert-failed" };
  assert.deepEqual(await patrol(registry, runtime), [{ ...expected, pushAlertError: "transport-failed" }]);
  const first = sample();
  assert.equal(inspectDecisionCard(ctx, card.cardId).pushState.status, "failed");
  assert.deepEqual(await patrol(registry, runtime), [expected]);
  assert.equal(sample().binding, first.binding);
  assert.equal(sample().first, first.first);
  assert.deepEqual(calls, [{ locked: false, id: card.cardId }]);
});

runIsolated();
