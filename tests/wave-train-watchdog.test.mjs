import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync,
  symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compilePipeline } from "../skills/delivery-operations/release-train-supervisor/scripts/pipeline-schema.mjs";
import { createDecisionCard, inspectDecisionCard }
  from "../skills/delivery-operations/release-train-supervisor/scripts/decision-gate-bridge.mjs";
import { grantDigest, validatedGrant } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-lifecycle.mjs";
import { hash } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-recap-proof.mjs";
import { patrol, templates, watchdog } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-watchdog.mjs";
import { migratedPilot, repository, tickCases } from "./wave-train-runner-tick-helpers.mjs";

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

runIsolated();
