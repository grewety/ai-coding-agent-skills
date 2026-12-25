import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";

const posixFixture = { platform: "linux", env: { PATH: "/bin" }, executable: () => true };
const moduleUrl = new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/herdr-pane-state.mjs", import.meta.url);

test("exclusive Core terminal readback refuses session, workspace and original PID drift", async () => {
  const { verifyExclusiveCoreTerminal } = await import(moduleUrl);
  const binding = {
    coreId: "a".repeat(32), coreVersion: "0.1.23", serverPid: 123, holder: "b".repeat(32),
    address: "t5", createdMs: 456, pid: 789, name: "worker-attempt",
    workspace: "C:\\worktree", directoryId: "1:2", owner: "attempt-nonce", terminalIdentity: "terminal",
  };
  const status = { core: { id: binding.coreId }, version: binding.coreVersion, pid: binding.serverPid,
    holder: { instance: binding.holder } };
  const row = { address: binding.address, created_ms: binding.createdMs, pid: binding.pid,
    name: binding.name, cwd: binding.workspace, labels: { "openspec-attempt": binding.owner },
    state: "live", keep: false, parent: null, identity: "terminal" };
  const directory = cwd => ({ path: cwd, id: "1:2" });
  assert.equal(verifyExclusiveCoreTerminal(binding, status, row, directory), row);
  for (const drift of [{ pid: 321 }, { core: { id: "c".repeat(32) } },
    { version: "0.1.100" }, { holder: { instance: "c".repeat(32) } }]) {
    assert.throws(() => verifyExclusiveCoreTerminal(binding, { ...status, ...drift }, row, directory), /Core session/);
  }
  for (const drift of [{ pid: 334 }, { cwd: path.win32.join(binding.workspace, "other") }, { labels: {} },
    { created_ms: 999 }, { identity: "replacement" }, { keep: true }, { parent: "t4" }]) {
    assert.throws(() => verifyExclusiveCoreTerminal(binding, status, { ...row, ...drift }, directory), /terminal identity/);
  }
  assert.throws(() => verifyExclusiveCoreTerminal(binding, status, row, (cwd) => ({ path: cwd, id: "1:3" })),
    /identity or worktree/);
});

test("native PowerShell keeps single-quoted grant text literal", { skip: process.platform !== "win32" }, () => {
  const command = "$trigger = 'approve-and-run $openspec-next with a 0.00 USD cap'\n" +
    "& $env:HERDR_FIXTURE_NODE -e 'console.log(JSON.stringify(process.argv.slice(1)))' -- send t11 $trigger --json";
  const encoded = Buffer.from(command, "utf16le").toString("base64");
  const stdout = execFileSync("pwsh.exe", ["-NoLogo", "-NoProfile", "-EncodedCommand", encoded], {
    encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 10000,
    env: { ...process.env, HERDR_FIXTURE_NODE: process.execPath },
  });
  assert.deepEqual(JSON.parse(stdout), ["send", "t11", "approve-and-run $openspec-next with a 0.00 USD cap", "--json"]);
});

test("Windows resolves only the explicitly selected native Herdr executable", async () => {
  const { resolveWindowsHerdr } = await import(moduleUrl);
  const env = { Path: 'relative;"C:\\Tools"', Pathext: ".CMD;.EXE", HERDR_ENV: "1",
    HERDR_BIN_PATH: "C:\\Standalone\\herdr.exe" };
  assert.equal(resolveWindowsHerdr("standalone", env, file => file === env.HERDR_BIN_PATH), env.HERDR_BIN_PATH);
  assert.equal(resolveWindowsHerdr("core", { Path: env.Path, Pathext: env.Pathext },
    file => file === "C:\\Tools\\hc.EXE"), "C:\\Tools\\hc.EXE");
  assert.throws(() => resolveWindowsHerdr("standalone", { ...env, HC_TERMINAL_SOCKET: "Core transport" },
    () => assert.fail("must not resolve")), /attachment is unverified/);
  assert.throws(() => resolveWindowsHerdr("standalone", { ...env, HERDR_BIN_PATH: "herdr.exe" },
    () => assert.fail("must not resolve")), /absolute native executable/);
  assert.throws(() => resolveWindowsHerdr("standalone", { ...env, HERDR_BIN_PATH: "\\Tools\\herdr.exe" },
    () => assert.fail("must not resolve")), /absolute native executable/);
  assert.throws(() => resolveWindowsHerdr("core", { Path: "\\Tools" },
    () => assert.fail("must not search relative to the current drive")), /unavailable/);
});

test("Core readback observes the exact terminal without classifying agent completion", async () => {
  const { inspectPane } = await import(moduleUrl);
  const coreId = "a".repeat(32);
  const options = { platform: "win32", adapter: "core", coreId, coreVersion: "0.1.23",
    pane: "t11", workspace: "C:\\Work", createdMs: 10, pid: 20, directoryId: "1:2",
    env: { Path: "C:\\Tools" }, executable: () => true,
    directoryIdentity: directory => ["C:\\Work", "c:\\Work"].includes(directory) ? "1:2" : "1:3" };
  const terminal = { address: "t11", cwd: "c:\\Work", state: "live", created_ms: 10, pid: 20 };
  const run = (bin, args) => {
    assert.match(bin, /hc\.exe$/i);
    const [verb] = args;
    if (verb === "--version") return "hc 0.1.23\n";
    if (verb === "server") return JSON.stringify({ core: { id: coreId }, version: "0.1.23" });
    if (verb === "get") {
      assert.deepEqual(args, ["get", "t11", "--json"]);
      return JSON.stringify(terminal);
    }
    assert.deepEqual(args, ["read", "t11", "--lines", "100"]);
    return "visible text";
  };
  assert.deepEqual(inspectPane(options, run), { pane: "t11", workspace: "C:\\Work",
    terminal: `${coreId}:t11:10:20`, source: "core-output", status: "unknown",
    reason: "core-agent-lifecycle-unqualified", frame: ["visible text"] });
  assert.throws(() => inspectPane({ ...options, workspace: "C:\\Other" }, run), /identity or worktree/);
  assert.throws(() => inspectPane({ ...options, workspace: "C:\\work" }, run), /identity or worktree/);
  assert.throws(() => inspectPane({ ...options, directoryIdentity: () => "1:3" }, run), /identity or worktree/);
  assert.throws(() => inspectPane({ ...options, createdMs: 9 }, run), /identity or worktree/);
  assert.throws(() => inspectPane({ ...options, coreVersion: "0.1.24" },
    () => assert.fail("unqualified newer client and server must not be queried")), /version is unqualified/);
  assert.throws(() => inspectPane(options, (bin, args) => {
    const result = run(bin, args);
    if (args[0] === "read") terminal.pid++;
    return result;
  }), /identity or worktree/);
  assert.throws(() => inspectPane({ ...options, adapter: undefined }, () => assert.fail("must not invoke")), /explicitly supported/);
  assert.throws(() => inspectPane({ ...options, adapter: "standalone" },
    () => assert.fail("mixed runtime bindings must not invoke a client")), /must match the selected Herdr runtime/);
});

test("standalone Windows inspection verifies the retained terminal and worktree before and after readback", async () => {
  const { inspectPane } = await import(moduleUrl);
  const options = { platform: "win32", adapter: "standalone", pane: "w1:p1", workspace: "w1",
    terminalId: "terminal", worktree: "C:\\Work", worktreeId: "1:2", executable: () => true,
    env: { Path: "C:\\Tools", HERDR_ENV: "1" }, directoryIdentity: () => "1:2" };
  assert.throws(() => inspectPane(options, () => {
    throw Object.assign(new Error("not attached"), { stderr: "", stdout: '{"error":{"code":"server_not_running"}}' });
  }), /server_not_running.*explicitly select Core/);
  assert.throws(() => inspectPane({ ...posixFixture, pane: "w1:p1", workspace: "w1" }, () => {
    throw Object.assign(new Error("not attached"), { stdout: '{"error":{"code":"server_not_running"}}' });
  }), /server_not_running.*Restore the standalone Herdr attachment\.$/);
  const calls = [];
  let terminalId = "terminal";
  const run = (bin, args) => {
    assert.match(bin, /herdr\.exe$/i);
    calls.push(args);
    const [verb, operation] = args;
    if (verb === "--version") return "herdr 0.9.5";
    if (operation === "read") return idleScreen;
    const pane = { pane_id: "w1:p1", terminal_id: terminalId, foreground_cwd: options.worktree };
    return JSON.stringify({ result: verb === "pane" ? { pane } : { agent: { ...pane, workspace_id: "w1", agent: "hermes" } } });
  };
  const standalone = inspectPane(options, run);
  assert.equal(standalone.status, "unknown");
  assert.equal(standalone.reason, "standalone-agent-lifecycle-unqualified");
  assert.deepEqual(calls.splice(0), [["--version"], ["agent", "get", "w1:p1"], ["pane", "get", "w1:p1"],
    ["agent", "read", "w1:p1", "--source", "detection", "--lines", "100"], ["agent", "get", "w1:p1"], ["pane", "get", "w1:p1"]]);
  terminalId = "replacement";
  assert.throws(() => inspectPane(options, run), /retained terminal identity changed/);
  assert.deepEqual(calls.splice(0), [["--version"], ["agent", "get", "w1:p1"]]);
  terminalId = "terminal";
  assert.throws(() => inspectPane({ ...options, directoryIdentity: () => "1:3" }, run), /worktree binding is unavailable/);
  assert.deepEqual(calls.splice(0), [["--version"], ["agent", "get", "w1:p1"], ["pane", "get", "w1:p1"]]);
  assert.throws(() => inspectPane(options, (bin, args) => {
    const response = run(bin, args);
    if (args[1] === "read") terminalId = "replacement";
    return response;
  }), /retained terminal identity changed/);
});
const footer = "☤ sol · 1K/500K · [░░] 1%";
const screen = (body, composer, footerState) => `${body}\n☤ ❯ ${composer}\n────────────────\n${footer} · ${footerState}`;
// Hermes shows a pending human prompt as a glyph in front of the composer.
const promptScreen = glyph => `╭─ ${glyph} Sudo Password Required ─────╮\n${glyph} ❯ \n────────────────\n${footer} · ⏲ 0s`;
// Screens as the Python CLI actually paints them: the panel title is inlined in
// the top rule, and the composer carries the prompt glyph.
const approvalScreen = `╭─ ⚠️  Dangerous Command ─────────────╮\n│ rm -rf build │\n│ 1. Allow once │\n│ 4. Deny │\n╰────────────────────────────╯\n⚠ ❯ \n────────────────\n${footer} · ⏲ 0s`;
const secretScreen = `╭─ 🔑 Skill Setup Required ───────────╮\n│ Enter secret below (hidden) │\n╰────────────────────────────╯\n🔑 ❯ \n────────────────\n${footer} · ⏲ 0s`;
const namedPromptScreen = (body, composer, footerState) => `${body}\nan arbitrary session title ❯${composer ? ` ${composer}` : ""}\n────────────────\n${footer} · ${footerState}`;

// Captured classic CLI shape, not a transcript-wide keyword match.
export const workingScreen = screen("── ⠹ Working… · 58s ──", "type to queue a message for after this turn", "⏱ 58s");
export const idleScreen = screen("∴ Thought for 3s\nDone.", "", "⏲ 0s");

test("pane text, not stale metadata or old thought text, determines activity", async () => {
  const { parsePaneOutput } = await import(moduleUrl);
  assert.equal(parsePaneOutput(workingScreen).status, "working");
  assert.equal(parsePaneOutput(idleScreen).status, "idle");
  assert.equal(parsePaneOutput(namedPromptScreen("Done.", "", "⏲ 0s")).status, "idle");
  assert.equal(parsePaneOutput(namedPromptScreen("Done.", "type to queue a message for after this turn", "⏲ 0s · ctrl+c stop")).status, "working");
  assert.equal(parsePaneOutput(screen("── ⠙ 💻 herdr agent get · 28s ──", "type to queue a message for after this turn", "⏱ 28s")).status, "working");
  assert.equal(parsePaneOutput(screen("Done.", "type to queue a message for after this turn", "⏲ 0s")).status, "idle");
  assert.equal(parsePaneOutput(screen("∴ Thought for 3s", "type to queue a message for after this turn", "")).status, "unknown");
  assert.equal(parsePaneOutput(`\u001b[32m${workingScreen}\u001b[0m`).status, "working");
});

test("drafts, approvals, queued input and unfamiliar output never authorize injection", async () => {
  const { parsePaneOutput } = await import(moduleUrl);
  for (const output of [screen("", "my unsent draft", "⏲ 2s"), `${idleScreen}\nunknown overlay`, "Working\n∴ Thought for 3s", screen("", "", ""), screen("Queue · 1 queued", "", "⏲ 2s")]) {
    assert.equal(parsePaneOutput(output).status, "unknown", output);
  }
});

test("a pending human prompt is blocked, and the composer glyph names which one", async () => {
  const { parsePaneOutput } = await import(moduleUrl);
  // The glyph Hermes puts in front of the composer while it waits on a human.
  const expected = new Map([["🔐", "password-prompt"], ["🔑", "credential-prompt"], ["⚠", "approval"], ["✎", "clarify"], ["?", "clarify"], ["⚙", "connection"]]);
  for (const [glyph, reason] of expected) {
    const result = parsePaneOutput(promptScreen(glyph));
    assert.equal(result.status, "blocked", glyph);
    assert.equal(result.reason, reason, glyph);
  }
  // A prompt blocks even when the modal panel squeezed the footer off screen.
  const noFooter = `╭─ 🔐 Sudo Password Required ─────╮\n🔐 ❯ \n`;
  assert.equal(parsePaneOutput(noFooter).status, "blocked");
  // Transcript text that merely names a prompt is not a pending prompt: the
  // pane is genuinely idle and must stay injectable.
  assert.equal(parsePaneOutput(screen("Sudo Password Required", "", "⏲ 2s")).status, "idle");
});

test("the real approval and secret panels block, whatever their title text", async () => {
  const { parsePaneOutput } = await import(moduleUrl);
  // The Python CLI titles these panels "Dangerous Command" and "Skill Setup
  // Required": matching panel prose missed both and reported a pending
  // approval as idle, which would inject into a pane awaiting a human.
  assert.deepEqual(parsePaneOutput(approvalScreen), { status: "blocked", reason: "approval" });
  assert.deepEqual(parsePaneOutput(secretScreen), { status: "blocked", reason: "credential-prompt" });
});

test("an unreadable pane reports why it is not idle", async () => {
  const { parsePaneOutput } = await import(moduleUrl);
  const reasons = new Map([
    [screen("", "my unsent draft", "⏲ 2s"), "composer-text"],
    [screen("", "Summarize what's in this folder", "⏲ 2s"), "composer-text"],
    [screen("Queue · 1 queued", "", "⏲ 2s"), "queued-input"],
    [screen("Done.", "", ""), "no-activity-marker"],
    ["no composer line at all", "no-composer"],
  ]);
  for (const [output, reason] of reasons) {
    assert.equal(parsePaneOutput(output).reason, reason, output);
  }
  assert.equal(parsePaneOutput(idleScreen).reason, "idle");
  assert.equal(parsePaneOutput(workingScreen).reason, "busy");
});

test("unreadable frames are retryable while ambiguous input is decisive", async () => {
  const { parsePaneOutput, retryableUnknown } = await import(moduleUrl);
  // The frame could not be read: a redraw in flight may be gone a sample later.
  assert.equal(retryableUnknown(parsePaneOutput("no composer line at all").reason), true);
  assert.equal(retryableUnknown(parsePaneOutput(screen("Done.", "", "")).reason), true);
  // The screen was read and its input is ambiguous: never retry, never inject.
  assert.equal(retryableUnknown(parsePaneOutput(screen("", "my unsent draft", "⏲ 2s")).reason), false);
  assert.equal(retryableUnknown(parsePaneOutput(screen("Queue · 1 queued", "", "⏲ 2s")).reason), false);
  // Recognized states carry no unknown reason at all.
  assert.equal(retryableUnknown(parsePaneOutput(idleScreen).reason), false);
});

test("an unreadable frame keeps a bounded, control-free excerpt", async () => {
  const { frameExcerpt } = await import(moduleUrl);
  const painted = "\u001b[32m⚙  /new --yes demo\u001b[0m\n\n   \n(^_^)v New session started: demo\n";
  assert.deepEqual(frameExcerpt(painted), ["⚙  /new --yes demo", "(^_^)v New session started: demo"]);
  assert.ok(frameExcerpt(Array.from({ length: 40 }, (_, index) => `line ${index}`).join("\n")).length <= 6);
  for (const line of frameExcerpt(`${"x".repeat(500)}\n`)) assert.equal(line.length, 201);
  assert.deepEqual(frameExcerpt("\n\n\n"), []);
});

test("inspection carries the frame excerpt only for an unreadable pane", async () => {
  const { inspectPane } = await import(moduleUrl);
  const agent = JSON.stringify({ result: { agent: { pane_id: "w1:p1", workspace_id: "w1", terminal_id: "term1", agent: "hermes", agent_status: "idle" } } });
  const unreadable = inspectPane({ ...posixFixture, pane: "w1:p1", workspace: "w1" }, (bin, args) => args[1] === "read" ? "no composer line at all" : agent);
  assert.equal(unreadable.reason, "no-composer");
  assert.deepEqual(unreadable.frame, ["no composer line at all"]);
  const readable = inspectPane({ ...posixFixture, pane: "w1:p1", workspace: "w1" }, (bin, args) => args[1] === "read" ? idleScreen : agent);
  assert.equal(readable.status, "idle");
  assert.ok(!("frame" in readable));
});

test("inspection binds output to unchanged literal identities while ignoring lifecycle counters", async () => {
  const { inspectPane } = await import(moduleUrl);
  let gets = 0;
  const calls = [];
  const run = (bin, args) => {
    calls.push([bin, ...args]);
    if (args[1] === "read") return workingScreen;
    gets++;
    return JSON.stringify({ result: { agent: { pane_id: "w1:p1", workspace_id: "w1", terminal_id: "term1", agent: "hermes", agent_status: "idle" } } });
  };
  const result = inspectPane({ ...posixFixture, pane: "w1:p1", workspace: "w1" }, run);
  assert.equal(result.status, "working");
  assert.equal(result.source, "pane-output");
  assert.equal(gets, 2);
  assert.deepEqual(calls[1], ["/bin/herdr", "agent", "read", "w1:p1", "--source", "detection", "--lines", "100"]);
  assert.throws(() => inspectPane({ ...posixFixture, pane: "w1:p1", workspace: "w2" }, run), /identity/);
  let count = 0;
  assert.throws(() => inspectPane({ ...posixFixture, pane: "w1:p1", workspace: "w1" }, (bin, args) => {
    const output = run(bin, args);
    if (args[1] !== "get" || ++count === 1) return output;
    return output.replace("term1", "term2");
  }), /identity/);
});

test("POSIX Herdr resolves one attached runtime on absolute PATH entries only", async () => {
  const { resolveHerdr, socketIdentity } = await import(moduleUrl);
  const env = { PATH: ".:../bad:/tools", HC_TERMINAL_SOCKET: "/fixture/core.sock" };
  const identify = file => assert.equal(file, env.HC_TERMINAL_SOCKET);
  assert.equal(resolveHerdr("core", env, () => true, identify), "/tools/hc");
  assert.equal(resolveHerdr("standalone", { PATH: env.PATH }, () => true), "/tools/herdr");
  for (const dir of ["/opt/herdr/bin/", "/opt//herdr//bin"]) {
    const PATH = "/bad/./bin:/bad/../bin:/bad\0/bin:" + dir;
    assert.equal(resolveHerdr("standalone", { PATH }, () => true), "/opt/herdr/bin/herdr");
    assert.equal(resolveHerdr("core", { ...env, PATH }, () => true, identify), "/opt/herdr/bin/hc");
  }
  for (const adapter of ["core", "standalone"]) {
    assert.throws(() => resolveHerdr(adapter, { ...env, HERDR_ENV: "1" }), /Ambiguous/);
  }
  assert.throws(() => resolveHerdr("core", env, file => file.endsWith("herdr"), identify), /unavailable/);
  for (const file of ["relative", "/tmp/../socket", "/tmp/./socket", "/tmp/\0", "C:\\fixture\\socket", undefined]) {
    assert.throws(() => socketIdentity(file), /Invalid Core socket/);
  }
});

test("POSIX Core requires stable session, socket, terminal and directory across the read", async () => {
  const { inspectPane, qualifiedCoreVersion } = await import(moduleUrl);
  for (const version of ["0.1.23", "0.1.100", "0.2.0", "1.0.0"]) assert.ok(qualifiedCoreVersion(version));
  for (const version of ["0.0.99", "0.1.22", "0.1.023", "0.1.23-beta"]) assert.ok(!qualifiedCoreVersion(version));
  for (const platform of ["linux", "darwin"]) {
    let socket = "2:3", directory = "1:2";
    const options = { ...posixFixture, platform, adapter: "core", coreId: "a".repeat(32), coreVersion: "0.2.0",
      workspace: "/work", pane: "t1", createdMs: 42, pid: 23, directoryId: directory,
      socketIdentity: () => socket, directoryIdentity: () => directory };
    const status = { core: { id: options.coreId }, version: options.coreVersion, pid: 7, holder: { instance: "b".repeat(32) } };
    const row = { address: "t1", state: "live", cwd: "/work", created_ms: 42, pid: 23 };
    const inspect = (after = {}, changed = {}, overrides = {}) => {
      let read = false;
      return inspectPane({ ...options, ...overrides }, (bin, [verb]) => {
        assert.equal(bin, "/bin/hc");
        if (verb === "--version") return "hc 0.2.0";
        if (verb === "server") return JSON.stringify(read ? { ...status, ...after } : status);
        if (verb === "get") return JSON.stringify(read ? { ...row, ...changed } : row);
        assert.equal(verb, "read");
        read = true;
        return "visible";
      });
    };
    assert.equal(inspect().reason, "core-agent-lifecycle-unqualified");
    for (const drift of [{ pid: 8 }, { holder: { instance: "c".repeat(32) } }, { version: "0.2.1" }, { core: {} }]) {
      assert.throws(() => inspect(drift), /identity/);
    }
    for (const drift of [{ pid: 1 }, { address: "t2" }, { created_ms: 1 }, { cwd: "C:\\work" }, { cwd: "/x/../work" }]) {
      assert.throws(() => inspect({}, drift), /identity/);
    }
    assert.throws(() => inspect({}, {}, { workspace: "C:\\work" }), /binding/);
    assert.throws(() => inspect({}, {}, { coreVersion: "0.1.22" }), /unqualified/);
    directory = "1:3";
    assert.throws(() => inspect(), /identity/);
    assert.throws(() => inspect({}, {}, { socketIdentity: () => socket += "1" }), /socket changed/);
  }
});
