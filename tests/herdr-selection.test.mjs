import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnFixtureSync } from "./test-shards.mjs";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { codexArguments } from "../skills/delivery-operations/release-train-supervisor/scripts/driver-prompt.mjs";
import { coreLiteralPromptMode } from "../skills/delivery-operations/release-train-supervisor/scripts/herdr-windows-run.mjs";

test("Codex launch options preserve overrides and reject overlapping Windows attachments", () => {
  const win = { platform: "win32", cwd: "C:\\repo\\linked", privateRoots: ["C:\\Private\\records"],
    canonicalize: value => value.toLowerCase() };
  for (const platform of ["linux", "darwin", "win32"]) {
    const custody = { ...win, platform };
    assert.deepEqual(codexArguments(["--model", "fixture"], custody),
      ["-c", "check_for_update_on_startup=false", "--model", "fixture"]);
    for (const options of [["-c", "check_for_update_on_startup=true"], ["--config", "check_for_update_on_startup=true"],
      ["--config=check_for_update_on_startup=true"], ["-ccheck_for_update_on_startup=true"]]) {
      assert.deepEqual(codexArguments(options, custody), options);
    }
  }
  for (const args of [["--add-dir=C:\\PRIVATE"], ["--add-dir", "C:\\Private\\records\\changes"],
    ["--add-dir", "..\\..\\PRIVATE\\records"], ["-C", "C:\\Private"],
    ["-CC:\\Private\\records"], ["--cd=C:\\Private\\records"], ["--cd", "C:\\Private\\records"],
    ["-c", 'sandbox_workspace_write.writable_roots=["C:/Private"]'],
    ["--config", 'sandbox_workspace_write.writable_roots=["C:/Private"]'],
    ['-csandbox_workspace_write.writable_roots=["C:/Private"]'],
    ['--config=sandbox_workspace_write.writable_roots=["C:/Private/records"]']]) {
    assert.throws(() => codexArguments(args, win), /overlaps/);
  }
  assert.throws(() => codexArguments([], { ...win, cwd: "C:\\Private" }), /overlaps/);
  assert.throws(() => codexArguments([], { platform: "win32" }), /Unverified/);
  for (const args of [["-s", "danger-full-access"], ["-sdanger-full-access"],
    ["--sandbox=danger-full-access"], ["--sandbox", "danger-full-access"],
    ["--dangerously-bypass-approvals-and-sandbox"], ["--yolo"], ["--full-auto"],
    ["-p", "unsafe"], ["-punsafe"], ["--profile=unsafe"], ["--profile", "unsafe"],
    ["-c", 'sandbox_mode="danger-full-access"'], ["--config=sandbox_permissions=[]"],
    ["-csandbox_workspace_write={writable_roots=[]}"], ["--enable", "sandbox_feature"]]) {
    assert.throws(() => codexArguments(args, win), /Unverified/);
  }
  assert.deepEqual(codexArguments(["--sandbox", "read-only"], win).slice(-2), ["--sandbox", "read-only"]);
  assert.deepEqual(codexArguments(["--add-dir", "C:\\private\\sibling"], win).slice(-2),
    ["--add-dir", "C:\\private\\sibling"]);
});

test("regular Claude plain briefs go to stdin and stored prompts cannot carry the completion marker", () => {
  const marker = "FIXTURE-COMPLETE";
  assert.equal(coreLiteralPromptMode("single line", marker, "regular", "plain"), "literal");
  assert.equal(coreLiteralPromptMode("x".repeat(500), marker, "regular", "plain"), "literal");
  assert.equal(coreLiteralPromptMode("first line\nsecond line", marker, "regular", "plain"), "stdin");
  assert.equal(coreLiteralPromptMode("x".repeat(501), marker, "regular", "plain"), "stdin");
  assert.equal(coreLiteralPromptMode("first\nsecond", marker, "regular", "integrated"), "private-brief");
  assert.throws(() => coreLiteralPromptMode("first\nsecond", marker, "test", "plain"), /isolated test prompt/);
  assert.throws(() => coreLiteralPromptMode("first\n" + marker, marker, "regular", "integrated"), /independent completion/);
});

const helper = fileURLToPath(new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/herdr_panes.py", import.meta.url));
const pane = (id, extra = {}) => ({ pane_id: id, workspace_id: "w1", tab_id: "t1", terminal_id: "term1", agent: "hermes", agent_status: "idle", ...extra });
async function run(t, panes, selection, inspection = { pane: "w1:p2", workspace: "w1", terminal: "term1", source: "pane-output", status: "idle" }) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "herdr-selection-"));
  t.after(() => rm(dir, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const args = ["-X", "utf8", helper, "--workspace", "w1", "--orchestrator", "w1:p1"];
  if (selection !== undefined) {
    const file = path.join(dir, "selection.json");
    await writeFile(file, JSON.stringify(selection));
    args.push("--selection", file);
    if (inspection) {
      const proof = path.join(dir, "inspection.json");
      await writeFile(proof, JSON.stringify(inspection));
      args.push("--inspection", proof);
    }
  }
  return spawnFixtureSync(process.platform === "win32" ? "python" : "python3", args, { input: JSON.stringify({ result: { panes } }), encoding: "utf8" });
}
const answered = { source: "clarify", outcome: "submitted", status: "answered", pane_id: "w1:p2" };

test("overview lists Hermes panes without trusting reported availability", async t => {
  const r = await run(t, [pane("w1:p1"), pane("w1:p2"), pane("w1:p3", { agent_status: "working" }), pane("w1:p4", { agent: "" })]);
  assert.equal(r.status, 0, r.stderr);
  const candidates = r.stdout.split("Hermes candidates — availability unverified")[1];
  assert.ok(candidates, r.stdout);
  assert.match(candidates, /w1:p2/);
  assert.match(candidates, /w1:p3/);
  assert.doesNotMatch(candidates, /w1:p1|w1:p4/);
});

test("answered selection and explicit launch pane both validate without controlling Herdr", async t => {
  for (const selection of [answered, { source: "launch", pane_id: "w1:p2" }]) {
    const r = await run(t, [pane("w1:p1"), pane("w1:p2")], selection);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(JSON.parse(r.stdout).pane_id, "w1:p2");
  }
});

for (const outcome of ["timed_out", "cancelled", "undelivered"]) {
  test(`selection ${outcome} refuses even the sole idle agent already named exec`, async t => {
    const r = await run(t, [pane("w1:p1"), pane("w1:p2", { name: "exec" })], { ...answered, outcome });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /explicit answered selection/);
  });
}
for (const [name, panes, selection] of [
  ["unanswered", [pane("w1:p2")], { ...answered, status: "unanswered" }],
  ["implicit source", [pane("w1:p2")], { ...answered, source: "sole-candidate" }],
  ["orchestrator", [pane("w1:p1")], { ...answered, pane_id: "w1:p1" }],

  ["missing", [], answered],
  ["duplicate", [pane("w1:p2"), pane("w1:p2")], answered],
  ["wrong workspace", [pane("w1:p2", { workspace_id: "w2" })], answered],
  ["missing workspace", [pane("w1:p2", { workspace_id: "" })], answered],
  ["unknown agent", [pane("w1:p2", { agent: "mystery" })], answered],
  ["normalized ID", [pane("w1:p2")], { ...answered, pane_id: " w1:p2 " }],
]) {
  test(`selection refuses ${name}`, async t => {
    const inventory = panes.some(p => p.pane_id === "w1:p1") ? panes : [pane("w1:p1"), ...panes];
    const r = await run(t, inventory, selection);
    assert.notEqual(r.status, 0);
    assert.doesNotMatch(r.stderr, /unrecognized arguments|Traceback/);
  });
}

test("selection requires a known orchestrator identity rather than an arbitrary exclusion", async t => {
  const r = await run(t, [pane("w1:p2")], answered);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /orchestrator/);
});

test("selection accepts stale working metadata only with fresh visible idle inspection", async t => {
  const r = await run(t, [pane("w1:p1"), pane("w1:p2", { agent_status: "working" })], answered);
  assert.equal(r.status, 0, r.stderr);
});

test("idle metadata alone cannot authorize selection or injection", async t => {
  for (const inspection of [null, { pane: "w1:p2", workspace: "w1", terminal: "term1", source: "pane-output", status: "working" },
    { pane: "w1:p2", workspace: "w1", terminal: "replaced", source: "pane-output", status: "idle" }]) {
    const r = await run(t, [pane("w1:p1"), pane("w1:p2")], answered, inspection);
    assert.notEqual(r.status, 0);
  }
});

test("Windows Herdr requires an explicit execution profile and rejects ambiguous attachment", async () => {
  const { selectCoreProfile } = await import(new URL("../skills/delivery-operations/release-train-supervisor/scripts/herdr-windows-run.mjs", import.meta.url));
  assert.throws(() => selectCoreProfile({ adapter: "core" }, "win32", {}), /profile/);
  assert.throws(() => selectCoreProfile({ adapter: "standalone", profile: "regular" }, "win32", {}), /unqualified/);
  assert.throws(() => selectCoreProfile({ adapter: "core", profile: "regular" }, "win32", {
    HERDR_ENV: "1", HC_TERMINAL_SOCKET: "\\\\.\\pipe\\herdr-core-example",
  }), /ambiguous/);
  assert.throws(() => selectCoreProfile({ adapter: "core", profile: "test", agent: "codex" }, "win32", {}),
    /interactive test routes are unqualified/);
  assert.equal(selectCoreProfile({ adapter: "core", profile: "test", probe: "echo" }, "win32", {}), "test");
});

test("Windows Core runs reconcile uncertain launch and clean up only the pinned terminal", async () => {
  const { runCoreLifecycle } = await import(new URL("../skills/delivery-operations/release-train-supervisor/scripts/herdr-windows-run.mjs", import.meta.url));
  const prompt = "Keep $USD and 'quotes' literal. Print FIXTURE- followed by RECEIVED.";
  const marker = "FIXTURE-RECEIVED";
  assert.ok(!prompt.includes(marker));
  for (const result of ["success", "direct", "timeout", "uncertain", "rejected", "unknown-absence", "replaced", "persist-replaced"]) {
    const replaced = result.endsWith("replaced");
    const direct = result === "direct";
    const success = direct || result === "success";
    let ticking = 0;
    let observed = null;
    let delivered;
    const mutations = [];
    const absence = () => Object.assign(new Error("not found"), { status: 3, stderr: '{"kind":"not_found"}' });
    const request = {
      ...(direct ? { direct, space: "team" } : {}),
      profile: "regular", route: "integrated", agent: "codex", name: "fixture", attempt: "fixture-attempt",
      coreId: "a".repeat(32), workspace: { path: "C:\\Fixture", id: "1:2" }, readyMarker: "READY",
      prompt, launch: ["node.exe", "fixture.mjs"], timeoutSeconds: 10,
      completed: transcript => transcript === "READY\n" + marker,
    };
    const call = (argv, timeout) => {
      assert.ok(timeout > 0);
      const [verb, json, address, input] = argv;
      assert.equal(json, "--json");
      switch (verb) {
        case "server": return JSON.stringify({ version: "0.1.23", core: { id: request.coreId } });
        case "get":
          if (!observed) throw absence();
          return JSON.stringify(observed);
        case "run":
          mutations.push(verb);
          if (result === "rejected") throw Object.assign(new Error("launch rejected"), { status: 1 });
          if (result === "unknown-absence") throw new Error("launch disconnected");
          observed = { name: request.name, address: "t3", cwd: request.workspace.path, state: "live",
            created_ms: 10, pid: 24, foreground: { name: "codex" },
            labels: { attempt: request.attempt, "herdr.space": request.space } };
          if (result === "uncertain") throw new Error("launch disconnected");
          return "{}";
        case "read":
          if (direct && !delivered) return JSON.stringify({ text: "READY\nPlease approve and confirm." });
          return JSON.stringify({ text: delivered && success ? "READY\n" + marker : "READY" });
        case "send":
          mutations.push(verb);
          assert.equal(address, "t3");
          delivered = input;
          if (replaced) observed = { ...observed, pid: 43 };
          return "{}";
        case "wait":
          assert.equal(address, "t3");
          assert.ok(argv.includes("--timeout"));
          return '{"reason":"timeout"}';
        case "kill":
          mutations.push(verb);
          assert.equal(address, "t3");
          observed.state = "finished";
          return "{}";
        case "rm":
          mutations.push(verb);
          assert.equal(address, "t3");
          observed = null;
          return "{}";
        default: assert.fail(argv.join(" "));
      }
    };
    const checkpoints = [];
    const evidence = await runCoreLifecycle(request, { call, persist(value) {
      if (result === "persist-replaced" && value.cleanupFailure) throw new Error("disk full");
      checkpoints.push(structuredClone(value));
    },
      identify(file) { assert.equal(file, request.workspace.path); return request.workspace; },
      now: () => ticking, pause: ms => { ticking += ms; },
    });
    if (["rejected", "unknown-absence"].includes(result)) {
      assert.deepEqual(mutations, ["run"]);
      assert.equal(delivered, undefined);
      assert.equal(evidence.terminalRemoved === true, result === "rejected");
      assert.equal(Boolean(evidence.cleanupFailure), result === "unknown-absence");
      continue;
    }
    if (result !== "uncertain") assert.equal(delivered, prompt);
    if (replaced) {
      assert.deepEqual(mutations, ["run", "send"]);
      assert.match(evidence.cleanupFailure, /replaced/);
      assert.notEqual(evidence.terminalRemoved, true);
      if (result === "persist-replaced") assert.match(evidence.persistenceFailure, /disk full/);
    } else {
      assert.deepEqual(mutations, result === "uncertain" ? ["run", "kill", "rm"] : ["run", "send", "kill", "rm"]);
      assert.equal(evidence.terminalRemoved, true);
      assert.equal(Boolean(evidence.completed), success);
      if (result === "timeout") assert.match(evidence.failure, /deadline/);
      if (result === "uncertain") assert.match(evidence.failure, /launch disconnected/);
      assert.ok(checkpoints.at(-2).transcript.includes("READY"));
    }
  }
});

test("regular integrated Windows Core runs require the matching handover as well as a marker", async () => {
  const { observeAgentCompletion } = await import(new URL("../skills/delivery-operations/release-train-supervisor/scripts/herdr-windows-run.mjs", import.meta.url));
  const run = { profile: "regular", route: "integrated", attempt: "fixture-attempt", head: "a".repeat(40),
    marker: "FIXTURE-COMPLETE" };
  const handover = { attempt: run.attempt, head: run.head, state: "completed" };
  assert.equal(observeAgentCompletion(run, run.marker, null, null), false);
  assert.equal(observeAgentCompletion(run, "idle", handover, null), false);
  assert.throws(() => observeAgentCompletion(run, run.marker, { ...handover, attempt: "other-run" }, null), /identity/);
  assert.equal(observeAgentCompletion(run, run.marker, handover, null), true);
  assert.equal(observeAgentCompletion({ ...run, profile: "test" }, run.marker, null, null), false);
  assert.equal(observeAgentCompletion({ ...run, route: "plain" }, run.marker, null, { attempt: run.attempt, code: 0 }), true);
});

test("Herdr local decisions expose only qualified bounded metadata after durable publication", async t => {
  const { createSlotHold, inspectDecisionCard, decisionGateCli, alertPendingDecisions } =
    await import("../skills/delivery-operations/release-train-supervisor/scripts/decision-gate-bridge.mjs");
  const recordsRoot = await mkdtemp(path.join(os.tmpdir(), "local-card-"));
  t.after(() => rm(recordsRoot, { recursive: true, force: true, maxRetries: 5 }));
  const context = { project: "test", recordsRoot };
  const card = createSlotHold(context, "private-change", "b".repeat(64));
  const alert = { adapter: "herdr", qualified: true, deliver: message => {
    assert.deepEqual(message, { cardId: card.cardId, gateType: "governance-stop", number: "A" });
    return { delivered: true };
  } };
  for (const bad of [null, { ...alert, qualified: false }, { ...alert, deliver: () => true },
    { ...alert, deliver: () => { throw Error("offline"); } }]) {
    assert.throws(() => alertPendingDecisions(context, bad), /local-alert/);
    assert.equal(inspectDecisionCard(context).status, "pending");
  }
  assert.equal(alertPendingDecisions(context, alert), 1);
  const { gateType, dangerTag, summary, options } = card;
  const input = { gateType, dangerTag, summary, options, scope: "slot", changeId: "second" };
  const result = await decisionGateCli(["create", "--project", "test", "--records-root", recordsRoot,
    "--card", JSON.stringify(input)], { localAlert: { ...alert, deliver: () => false } });
  assert.equal(result.card.localAlertError, "local-alert-failed");
  assert.notEqual(result.card.cardId, card.cardId);
  assert.equal(inspectDecisionCard(context, result.card.cardId).status, "pending");
});

test("Herdr retries reach later pending cards while reporting the first failure", async t => {
  const { createDecisionCard, createSlotHold, alertPendingDecisions, reconcileAttention } =
    await import("../skills/delivery-operations/release-train-supervisor/scripts/decision-gate-bridge.mjs");
  const recordsRoot = await mkdtemp(path.join(os.tmpdir(), "local-cards-"));
  t.after(() => rm(recordsRoot, { recursive: true, force: true, maxRetries: 5 }));
  let now = Date.now();
  const context = { project: "test", recordsRoot, clock: () => now };
  const expired = createDecisionCard(context, {
    scope: "slot", changeId: "first", gateType: "governance-stop",
    dangerTag: "Door: two-way · Blast radius: one slot", summary: "Check custody",
    expiresAt: new Date(now + 1000).toISOString(),
    options: [{ code: "A1", label: "Stop", recommended: true, outcome: "halt" },
      { code: "A2", label: "Continue", recommended: false, outcome: "proceed" }],
  });
  now += 2000;
  const offline = createSlotHold(context, "second", "b".repeat(64));
  const valid = createSlotHold(context, "third", "c".repeat(64));
  const calls = [];
  const route = { adapter: "herdr", qualified: true, deliver({ cardId }) {
    calls.push(cardId);
    if (cardId === offline.cardId) throw Error("offline");
    return { delivered: true };
  } };
  assert.throws(() => alertPendingDecisions(context, route, expired.cardId), /card-expired/);
  assert.deepEqual(calls, []);
  assert.throws(() => alertPendingDecisions(context, route), /card-expired/);
  assert.deepEqual(calls, [offline.cardId, valid.cardId]);
  calls.length = 0;
  assert.deepEqual(reconcileAttention(context, route), { localAlertError: "card-expired" });
  assert.deepEqual(calls, [offline.cardId, valid.cardId]);
});

test("Batch live checks reject shell foreground and changed directory identity across native hosts", async () => {
  const { terminalBinding, liveRegularAgent } = await import(
    "../skills/delivery-operations/release-train-supervisor/scripts/herdr-core-launch.mjs");
  for (const cwd of ["/fixture/linux/driver", "/Volumes/fixture/driver", "C:\\Fixture"]) {
    const request = { name: "fixture", workspace: { path: cwd, id: "1:2" }, attempt: "fresh", coreId: "core" };
    const row = { address: "t2", name: request.name, created_ms: 123, pid: 40, cwd,
      state: "live", labels: { attempt: request.attempt }, foreground: { name: "codex" } };
    assert.equal(terminalBinding(row, request, () => request.workspace).directoryId, "1:2");
    assert.equal(liveRegularAgent(row, "codex"), true);
    assert.equal(liveRegularAgent({ ...row, first_message: { sent: false } }, "codex"), false);
    for (const name of ["bash", "pwsh.exe", "cmd.exe"]) {
      assert.equal(liveRegularAgent({ ...row, foreground: { name }, argv: ["codex"] }, "codex"), false);
    }
    assert.throws(() => terminalBinding(row, request, () => ({ id: "1:3" })));
    for (const patch of [{ pid: 0 }, { created_ms: -1 }, { address: "bad" }, { labels: {} }]) {
      assert.throws(() => terminalBinding({ ...row, ...patch }, request, () => request.workspace));
    }
  }
});
