import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, realpathSync } from "node:fs";
import fsPromises, { chmod, copyFile, mkdir, rename, rm, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveInstalledExecutable, resolveNativePython } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-discovery.mjs";
import { trustedHostPath } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-configuration.mjs";
import { hash, jsonBytes } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { copyGitTemplate } from "./git-fixture-template.mjs";
import { makePrivateTempDir, withFixtureTempDir } from "./helpers/private-temp.mjs";

export const session = "bbfc24d7-10be-4db1-9bf0-6d17803ceb6b";
const windows = process.platform === "win32";

export function fixturePythonPath(python = resolveNativePython()) {
  if (process.platform !== "darwin" || python !== "/usr/bin/python3") return python;
  // Apple's /usr/bin/python3 selects an Xcode interpreter by launching a tool.
  const executable = execFileSync(python, ["-I", "-B", "-c", "import os, sys; print(os.path.realpath(sys.executable))"],
    { encoding: "utf8", env: { PATH: "/usr/bin:/bin" } }).trim();
  if (trustedHostPath(executable) === executable) return executable;
  // On macOS, /Applications is root:admin 0775; accept canonical Apple developer
  // Python binaries resolved by the trusted /usr/bin/python3 stub.
  const info = lstatSync(executable);
  const systemUid = lstatSync("/").uid;
  if (!executable.startsWith("/") || realpathSync(executable) !== executable || !info.isFile() ||
      (info.uid !== systemUid && info.uid !== process.getuid()) || (info.mode & 0o002) ||
      !/^\/(?:Applications\/Xcode[^/]*\.app\/Contents\/Developer|Library\/Developer\/CommandLineTools)\//.test(executable)) {
    throw new Error("Untrusted Xcode Python fixture interpreter");
  }
  return executable;
}

function compileWindowsReviewFixture(executable, env) {
  const compiler = path.join(env.SystemRoot, "Microsoft.NET", "Framework", "v4.0.30319", "csc.exe");
  const source = fileURLToPath(new URL("./review-direct-windows-fixture.cs", import.meta.url));
  execFileSync(compiler, ["/nologo", "/target:exe", "/out:" + executable, source],
    { env, stdio: ["ignore", "pipe", "pipe"], timeout: 60000 });
}

export async function publishWindowsReviewFixture(staging, cached, renameFixture = rename) {
  try {
    await renameFixture(staging, cached);
  } catch (error) {
    if (!["EEXIST", "EPERM", "EACCES", "EBUSY"].includes(error.code) ||
        !lstatSync(cached, { throwIfNoEntry: false })?.isFile()) throw error;
  }
}

export async function prewarmWindowsReviewFixture(templateRoot, env = process.env) {
  const cached = path.join(templateRoot, "review-direct-windows-fixture.exe");
  if (lstatSync(cached, { throwIfNoEntry: false })?.isFile()) return cached;
  const staging = path.join(templateRoot, `fixture-${randomUUID()}.exe`);
  try {
    compileWindowsReviewFixture(staging, env);
    await publishWindowsReviewFixture(staging, cached);
    return cached;
  } finally {
    await rm(staging, { force: true });
  }
}

export async function buildWindowsReviewFixture(bin, client, env = process.env) {
  const executable = path.join(bin, client + ".exe");
  await writeFile(path.join(bin, "node-path.txt"), process.execPath);
  const templateRoot = process.env.AI_SKILLS_GIT_TEMPLATES;
  if (templateRoot && process.env.AI_SKILLS_WINDOWS_FIXTURE_LOCAL !== "1") {
    await copyFile(await prewarmWindowsReviewFixture(templateRoot, env), executable);
  }
  else compileWindowsReviewFixture(executable, env);
  return executable;
}

export const macosOriginalChild = `
import errno, runpy, signal, subprocess, sys
from types import SimpleNamespace
from unittest.mock import Mock, patch

run = runpy.run_path(sys.argv[1])["macos_run"]
state = run.__globals__
if sys.platform == "win32":
    # This fixture mocks the native calls; Windows Python does not expose
    # Darwin's process-group API or enumerate SIGKILL.
    signal = SimpleNamespace(SIGKILL=9, Signals=lambda value: SimpleNamespace(name="SIGKILL") if value == 9 else None)
    state["signal"] = signal

def verify(stop, *, reaped=True, drained=True, kill_error=None):
    alive = stop != "exit"
    worker = Mock(pid=812, returncode=None if alive else 0)
    worker.poll.side_effect = lambda: worker.returncode
    def kill():
        if kill_error:
            raise kill_error
        if reaped:
            worker.returncode = -signal.SIGKILL
    def wait(timeout):
        if worker.returncode is None:
            raise subprocess.TimeoutExpired("fixture", timeout)
        return worker.returncode
    worker.kill.side_effect = kill
    worker.wait.side_effect = wait
    start = Mock(return_value=worker)
    pipe = Mock()
    pipe.is_alive.return_value = not drained
    captured = {"stdout": "Zml4dHVyZQ==", "stderr": ""} if drained else {"stderr": ""}
    exceeded = SimpleNamespace(is_set=lambda: stop == "capture-quota")
    canceled = Mock()
    canceled.is_set.return_value = False
    if stop == "canceled":
        canceled.is_set.side_effect = [False, True]
    times = (i / 1000 for i in range(10000))
    clock = SimpleNamespace(monotonic=lambda: next(times), sleep=lambda _: None)
    denied = PermissionError(errno.EPERM, "fixture group signal denied")
    with patch.dict(state, {
        "start_worker": start, "capture_pipes": Mock(return_value=(captured, [pipe], exceeded)), "time": clock
    }), patch("os.killpg", side_effect=denied, create=True) as groups:
        payload = {"argv": ["/fixture/client", "argument"], "noFork": True, "timeoutMs": 15}
        if kill_error:
            try:
                run(payload, canceled)
            except PermissionError as error:
                assert error is kill_error
            else:
                raise AssertionError("an unconfirmed child termination was accepted")
        else:
            assert run(payload, canceled) == {
                "outcome": stop, "quiescent": reaped and drained,
                "code": None if alive else 0,
                "signal": "SIGKILL" if alive and reaped else None,
                "stdout": captured.get("stdout", ""), "stderr": "",
            }
            worker.wait.assert_called_once()
            pipe.join.assert_called_once()
        groups.assert_not_called()
        assert worker.kill.call_count == int(alive)
        args, kwargs = start.call_args
        assert kwargs == {"start_new_session": True}
        assert args[0]["argv"] == [sys.executable, "-I", "-B", sys.argv[1], "--macos-leader", *payload["argv"]]

verify("exit")
verify("exit", drained=False)
verify("canceled")
verify("capture-quota")
verify("timeout")
verify("timeout", reaped=False)
verify("timeout", kill_error=PermissionError(errno.EPERM, "fixture child signal denied"))

worker = Mock(pid=812)
worker.poll.return_value = 0
denied = PermissionError(errno.EPERM, "fixture group signal denied")
with patch.dict(state, {
    "start_worker": Mock(return_value=worker),
    "capture_pipes": Mock(return_value=({"stdout": "", "stderr": ""}, [], Mock())),
}), patch("os.killpg", side_effect=denied, create=True) as groups:
    try:
        run({"argv": ["/fixture/client"], "noFork": False, "timeoutMs": 3000}, Mock(is_set=lambda: False))
    except PermissionError as error:
        assert error is denied
    else:
        raise AssertionError("an unobservable process group was accepted")
    assert groups.call_count >= 1
    worker.kill.assert_not_called()
`;

export const windowsDescendant = `
import subprocess, sys

child = subprocess.Popen([sys.executable, "-I", "-B", "-c",
    "import time; print('child-ready', flush=True); time.sleep(15)"],
    stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
    creationflags=subprocess.CREATE_NO_WINDOW)
with child.stdout:
    ready = child.stdout.readline().strip()
if ready != b"child-ready" or child.poll() is not None:
    raise RuntimeError("Fixture descendant did not start and remain alive")
print("child-ready", flush=True)
`;

async function withSyntheticGrokDiscovery(t, root, run) {
  const outsideFixture = new Set();
  for (let directory = path.dirname(root); ; directory = path.dirname(directory)) {
    outsideFixture.add(path.join(directory, ".grok"));
    if (directory === path.dirname(directory)) break;
  }
  const nativeLstat = fsPromises.lstat;
  // The runtime walks physical ancestors even with a synthetic HOME and Git root.
  // Keep the fixture-local configuration check and every other lookup intact.
  const stat = t.mock.method(fsPromises, "lstat", async (file, ...args) => {
    if (outsideFixture.has(file)) throw Object.assign(new Error("Fixture configuration absent"), { code: "ENOENT" });
    return nativeLstat(file, ...args);
  });
  syncBuiltinESMExports();
  try {
    // POSIX os.tmpdir() reads the native environment, so replacing process.env
    // in the in-process CLI fixture does not set the probe's scratch parent.
    return await withFixtureTempDir(t, root, run);
  } finally {
    stat.mock.restore();
    syncBuiltinESMExports();
  }
}

export async function directFixture(t, behavior = "ok", { mode = "candidate", count = 1, concurrency = 1, client = "claude", proofLevel, hostProofLevel = proofLevel, authMode, incremental = false, fallback = false, failoverBudget, standalone = false, compactReceipt = mode === "approach", tempParent } = {}) {
  const createRoot = () => makePrivateTempDir("direct-fixture-", t);
  const root = tempParent ? await withFixtureTempDir(t, tempParent, createRoot) : createRoot();
  await Promise.all(["home", "bin", "ledger"].map((name) => mkdir(path.join(root, name), { mode: 0o700 })));
  const workspace = path.join(root, "workspace");
  const nullDevice = windows ? "NUL" : "/dev/null";
  const file = (name) => path.join(root, name);
  const gitPath = windows ? resolveInstalledExecutable("git") : resolveInstalledExecutable("git", { searchPath: "/usr/bin" });
  const pythonPath = resolveNativePython();
  const interpreter = fixturePythonPath(pythonPath);
  const gitDirs = path.dirname(gitPath);
  const dirs = [file("bin"), gitDirs, path.dirname(pythonPath), path.dirname(process.execPath)];
  const env = { PATH: [...new Set(dirs)].join(path.delimiter), HOME: file("home"), USERPROFILE: file("home"),
    APPDATA: file("home"), LOCALAPPDATA: file("home"), ...(windows ? { SystemRoot: process.env.SystemRoot } : {}),
    TMPDIR: root, TEMP: root, TMP: root, XDG_CONFIG_HOME: file("home"), XDG_DATA_HOME: file("home"),
    XDG_CACHE_HOME: file("home"), XDG_STATE_HOME: file("home") };
  if (client === "agy") env.GEMINI_API_KEY = "fixture-only";
  if (client === "grok" && authMode !== "native-home") env.XAI_API_KEY = "fixture-only";
  if (client === "claude" && authMode === "native-home") {
    env.ANTHROPIC_API_KEY = "fixture-only";
    env.ANTHROPIC_AUTH_TOKEN = "fixture-only";
  }
  if (authMode === "native-home") {
    await mkdir(file("approved-login"), { mode: 0o700 });
    await writeFile(file("approved-login/review-login"), "fixture-host-login");
  }
  if (["claude", "codex", "pi"].includes(client)) await writeFile(file("home/review-login"), "fixture-host-login");
  const gitAt = (cwd, ...args) => execFileSync(gitPath, ["-c", "core.hooksPath=" + nullDevice, "-c", "core.autocrlf=false",
    "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", ...args], {
    cwd, stdio: ["ignore", "pipe", "pipe"],
    env: { ...env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: nullDevice },
  }).toString();
  const git = (...args) => gitAt(workspace, ...args);
  const change = "review-fixture";
  const prefix = "openspec/changes/" + change + "/";
  const sources = standalone ? {} : {
    "openspec/config.yaml": "schema: spec-driven\n",
    [prefix + ".openspec.yaml"]: "schema: spec-driven\n",
    [prefix + "proposal.md"]: "# Proposal\n",
    [prefix + "tasks.md"]: "## 1. Work\n\n- [ ] 1.1 Implement\n",
  };
  const changedFiles = Array.from({ length: count }, (_item, index) => `file-${index + 1}.txt`);
  const { parent, plan, target, diff } = await copyGitTemplate(JSON.stringify(["review-full", incremental, proofLevel ?? null, mode, count, fallback, standalone, failoverBudget]), workspace, async (template) => {
    gitAt(template, "init", "-q");
    await writeFile(path.join(template, standalone ? "README.md" : "AGENTS.md"), standalone ? "Plain Git fixture\n" : "<!-- openspec-low-touch: " +
      JSON.stringify(failoverBudget ? { budget: failoverBudget } : {}) + " -->\n<!-- openspec-reviewer: direct-cli-v1 -->\n" +
      (incremental ? "<!-- openspec-review-protocol: incremental-v1 -->\n" : "") + (fallback || failoverBudget ? "<!-- openspec-proposal: propose-to-finish-ready -->\n" : "") +
      (proofLevel ? `<!-- openspec-review-proof: ${proofLevel} -->\n` : ""));
    if (failoverBudget) {
      await mkdir(path.join(template, "openspec"), { recursive: true });
      await writeFile(path.join(template, "openspec/config.yaml"), sources["openspec/config.yaml"]);
      for (const name of changedFiles) await writeFile(path.join(template, name), "old " + name.repeat(12) + "\n");
    }
    gitAt(template, "add", ".");
    gitAt(template, "commit", "-qm", "adopt direct review");
    const parent = gitAt(template, "rev-parse", "HEAD").trim();
    if (!standalone) await mkdir(path.join(template, prefix), { recursive: true });
    for (const [name, bytes] of Object.entries(sources)) await writeFile(path.join(template, name), bytes);
    for (const name of changedFiles) await writeFile(path.join(template, name), "old " + name.repeat(12) + "\n");
    gitAt(template, "add", ".");
    gitAt(template, "commit", "-qm", "freeze synthetic plan");
    const plan = gitAt(template, "rev-parse", "HEAD").trim();
    if (mode === "candidate") {
      for (const name of changedFiles) await writeFile(path.join(template, name), "new " + name.repeat(12) + "\n");
      gitAt(template, "add", ".");
      gitAt(template, "commit", "-qm", "implement synthetic change");
    }
    const target = gitAt(template, "rev-parse", "HEAD").trim();
    const diff = gitAt(template, "diff", "--no-color", "--no-ext-diff", "--no-textconv", "--no-relative", "--find-renames=50%",
      "--diff-algorithm=myers", "--no-indent-heuristic", "--patch", "--text", "--full-index", "--unified=3",
      "--src-prefix=a/", "--dst-prefix=b/", plan, target, "--");
    return { parent, plan, target, diff };
  });
  const planDigest = standalone ? hash(jsonBytes({ base: plan })) : hash(Object.entries(sources).sort(([a], [b]) => a < b ? -1 : 1).map(([name, value]) =>
    JSON.stringify([name, "100644", Buffer.byteLength(value)]) + "\0" + value + "\0").join(""));
  await writeFile(path.join(workspace, "gate.txt"), "fixture passed\n");
  await writeFile(path.join(workspace, "untracked.txt"), "original bytes\n");
  const output = path.join(root, "output");
  const request = { schemaVersion: 1, mode, session, ...(standalone ? { standalone: true } : { policy: { parent, target: parent } }),
    worker: { schemaVersion: 1, identity: { attempt: "review-1", predecessor: null, role: "reviewer", change,
      group: "1", task: "1.1", action: "1.1", workspace, plan, planDigest, candidate: target,
      inputs: Object.fromEntries(Object.entries(sources).map(([name, content]) => [name, hash(content)])),
      implementerSession: randomUUID() },
    outcome: "Review the synthetic implementation", acceptance: ["Inspect every assigned file"], scope: changedFiles,
    nonGoals: ["Other files"], authority: { orchestrator: "orch", writer: "orch", authorSession: "draft",
      approvalReference: "approval", executionReference: "execution" },
    restrictions: ["no Git writes", "no tasks.md writes", "no profile writes", "no subagents", "no multiplexers", "read-only"],
    budget: { limit: 2, unit: "minutes" }, stop: "after one review", evidenceRoots: [output],
    requiredEvidence: ["native.txt", "lifecycle.jsonl", "stdout.jsonl", "stderr.log", "launch.json"], mutablePaths: [] },
    attachments: { "gate.txt": hash("fixture passed\n") }, limits: { diffBytes: count === 1 ? 4096 : 490 },
    snapshot: { base: plan, target, plan, planDigest, diffSha256: hash(diff),
      gates: [{ command: "fixture", commit: target, exitCode: 0, evidence: "gate.txt" }] } };
  const model = fallback ? "claude-opus-5-5-medium" : client === "agy" ? (behavior === "paired-ok" ? "gemini-4-carbon-medium" : "fixture-gemini-model") : "claude-review-fixture";
  if (mode === "approach") {
    request.policy.planningModes = Object.fromEntries(Object.keys(sources).map((name) => [name, "100644"]));
    Object.assign(request.worker.identity, { role: "approach-reviewer", plan: null, planDigest: null, candidate: null, implementerSession: null });
    request.worker.authority.approvalReference = null;
    request.attachments = {};
    request.snapshot = { record: { schemaVersion: 1, change, goal: "Review the synthetic implementation", passRule: "charter-v1",
      binding: { route: "direct-cli", client, model, qualified: true, independent: true, readOnly: true, permissions: ["read"] },
      charter: { clauses: ["scope"], boundaries: ["fixture"], tasks: ["1.1"], gates: ["fixture"] },
      budget: 2, cumulativeCycles: 0, entries: [], ledger: [] }, correction: null,
    authority: { reference: "execution", write: true, validate: true, review: true }, priorLaunches: [] };
  }
  if (compactReceipt) request.receiptSchemaVersion = 2;
  const host = jsonBytes({ schemaVersion: 3, reviewer: { client, model, timeoutMs: 5000, packetConcurrency: concurrency },
    runTimeoutMs: 120000, maxBudgetUsd: 1, ...(hostProofLevel ? { proofLevel: hostProofLevel } : {}),
    ...(fallback ? { fallbackReviewer: { client: "agy", model: "gemini-4-carbon-medium" } } : {}),
    ...(authMode ? { authentication: { mode: authMode, ...(authMode === "native-home" ? { home: file("approved-login") } : {}) } } : {}) });
  const expect = { schemaVersion: 2, requestSha256: hash(jsonBytes(request)), exportSha256: null, configurationSha256: hash(host),
    model };
  await writeFile(file("request.json"), jsonBytes(request), { mode: 0o600 });
  await writeFile(file("expect.json"), jsonBytes(expect), { mode: 0o600 });
  await writeFile(file("host.json"), host, { mode: 0o600 });
  const phase = mode === "approach" ? "planning" : "execution";
  const admission = { schemaVersion: 1, configurationSha256: expect.configurationSha256, ledger: file("ledger"), phase,
    phaseGrant: { kind: "contained-review-phase", verified: true, reference: "single-phase", change, phase,
      policyRevision: parent, requestSha256: expect.requestSha256, authorityReference: "execution" } };
  await writeFile(file("admission.json"), jsonBytes(admission), { mode: 0o600 });
  const script = file("fixture.cjs");
  await writeFile(script, `
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const arg = (name) => process.argv[process.argv.indexOf(name) + 1];
const client = ${JSON.stringify(client)};
const proofLevel = ${JSON.stringify(proofLevel ?? null)};
const authMode = ${JSON.stringify(authMode ?? null)};
const behavior = ${JSON.stringify(behavior)};
const claudeVersion = "2.1.332";
const metadata = process.argv.includes("--help") || process.argv.includes("--version");
if (metadata && ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "XAI_API_KEY", "OPENAI_API_KEY"]
    .some((name) => Object.hasOwn(process.env, name))) process.exit(33);
if (process.argv.includes("--version")) {
  if (client === "claude" && process.argv.includes("--max-turns") && arg("--max-turns") !== "1") {
    if (behavior === "hidden-turns" || behavior === "missing-dollar-cap") {
      fs.writeSync(2, "error: option '--max-turns <turns>' argument '" + arg("--max-turns") + "' is invalid. Expected an integer.\\n");
      process.exit(1);
    }
    if (behavior === "unrelated-parser-error") {
      fs.writeSync(2, "error: option '--other <turns>' argument 'SYNTHETIC_NONINTEGER' is invalid.\\n");
      process.exit(1);
    }
  }
  fs.writeSync(1, ({ agy: "agy 1.6.0", codex: "codex-cli 0.130.0", grok: "grok-build 0.2.0", pi: "pi 1.5.2" }[client] ?? claudeVersion + " (Claude Code)") + "\\n");
  process.exit(0);
}
if (process.argv.includes("--help")) {
  fs.writeSync(1, ({ agy: "--settings --input-format --output-format --disable-slash-commands --continue --conversation --effort\\n",
     codex: "--sandbox --json --ephemeral --ignore-user-config --ignore-rules\\n",
     grok: "--single --prompt-file --session-id --tools --allow --no-subagents --disable-web-search\\n",
     pi: "--mode --no-session --session-id --no-tools --no-mcp\\n" }[client]) ??
    "--print --session-id --safe-mode --restricted --strict-mcp-config --permission-prompts --no-session-persistence --tools --effort" +
    (behavior === "missing-dollar-cap" ? "" : " --max-budget-usd") +
    (["hidden-turns", "ignored-turns", "unrelated-parser-error", "missing-dollar-cap"].includes(behavior) ? "" : " --max-turns") + "\\n");
  process.exit(0);
}
const sid = arg("--session-id");
const model = arg("--model");
const cwd = process.cwd();
const raw = fs.readFileSync(0, "utf8");
const prompt = client === "agy" ? JSON.parse(raw).message.content :
  client === "grok" ? proofLevel === "receipt-only" ? fs.readFileSync(arg("--prompt-file"), "utf8") : process.argv.at(-1) : raw;
const begin = prompt.lastIndexOf("BEGIN_REVIEW_RECEIPT");
const end = prompt.indexOf("END_REVIEW_RECEIPT", begin) + "END_REVIEW_RECEIPT".length;
let frame = prompt.slice(begin, end);
const files = prompt.split("\\n").filter((line) => /^(?:target|base|plan|diff|context)\\//.test(line) || line === "review-context.json");
if (behavior === "preamble") frame = "Extra prose\\n" + frame;
if (behavior === "epilogue") frame += "\\nExtra prose";
if (behavior === "local-findings" && !fs.existsSync(${JSON.stringify(file("fix-ready"))})) {
  const rows = frame.split("\\n");
  const data = JSON.parse(rows[3]);
  rows[1] = "Verdict: Findings";
  data.findings = [{ severity: "low", path: ${JSON.stringify(changedFiles[0])}, line: 1,
    impact: "Fixture issue", trigger: "Fixture input", remedy: "Correct the fixture" }];
  rows[3] = JSON.stringify(data);
  frame = rows.join("\\n");
}
if (["citation-chain", "citation-timeout"].includes(behavior)) {
  const rows = frame.split("\\n");
  const data = JSON.parse(rows[3]);
  const assigned = files.map((name) => ({ name, text: fs.readFileSync(name, "utf8") }));
  const declaration = assigned.find(({ name }) => name.startsWith("context/citation-"));
  const warning = declaration && JSON.parse(declaration.text).warnings[0];
  const targetFile = "file-2.txt";
  if (data.packet === 1 && warning?.finding.impact !== "Second cross-packet warning") {
    rows[1] = "Verdict: Findings";
    data.findings = [{ severity: "low", path: targetFile, line: 1,
      impact: warning ? "Second cross-packet warning" : "First cross-packet warning",
      trigger: "Fixture input", remedy: "Inspect the assigned postimage" }];
  }
  if (behavior === "citation-timeout" && data.packet === 2 && !warning) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 7000);
  }
  if (data.packet === 2 && warning) {
    const target = assigned.find(({ name }) => name === "target/" + targetFile);
    data.citationChecks = [{ id: warning.id, disposition: "unfounded", path: targetFile, line: 1,
      evidence: target.text.trim(), reason: "The cited fixture line contradicts the reported trigger." }];
  }
  rows[3] = JSON.stringify(data);
  frame = rows.join("\\n");
}
if (["retry-framing", "retry-binding"].includes(behavior) && prompt.includes("Packet: 2 of") &&
    !fs.existsSync(${JSON.stringify(file("retry-ready"))})) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
  if (behavior === "retry-framing") frame += "\\nExtra prose";
  else frame = frame.replace(${JSON.stringify(target)}, "f".repeat(40));
}
if (behavior === "limitation") {
  const rows = frame.split("\\n");
  const data = JSON.parse(rows[3]);
  data.coverageLimitations = ["An assigned file was unavailable"];
  rows[3] = JSON.stringify(data);
  frame = rows.join("\\n");
}
const paid = behavior === "quota-chain" && model === "claude-paid";
if (paid) {
  if (process.env.ANTHROPIC_API_KEY !== "synthetic-only" || process.env.ANTHROPIC_AUTH_TOKEN ||
      process.env.ANTHROPIC_BASE_URL || arg("--max-budget-usd") !== "1" ||
      process.env.HOME !== path.join(path.dirname(cwd), "home")) process.exit(38);
} else if (["claude", "codex", "pi"].includes(client)) {
  if (fs.readFileSync(path.join(process.env.HOME, "review-login"), "utf8") !== "fixture-host-login") process.exit(32);
  if (authMode === "native-home" && (process.env.HOME !== ${JSON.stringify(file("approved-login"))} ||
      Object.hasOwn(process.env, "ANTHROPIC_API_KEY") || Object.hasOwn(process.env, "ANTHROPIC_AUTH_TOKEN"))) process.exit(34);
}
if (client === "grok") {
  if (authMode === "native-home") {
    if (process.env.GROK_HOME !== ${JSON.stringify(file("approved-login"))} || Object.hasOwn(process.env, "XAI_API_KEY") ||
        fs.readFileSync(path.join(process.env.GROK_HOME, "review-login"), "utf8") !== "fixture-host-login") process.exit(35);
  } else if (!process.env.XAI_API_KEY || process.env.GROK_HOME !== path.join(path.dirname(cwd), "home", ".grok")) process.exit(36);
  fs.writeSync(1, frame);
  process.exit(0);
}
if (client === "codex" || client === "pi") {
  const id = require("node:crypto").randomUUID();
  const events = client === "codex" ? [{ type: "thread.started", thread_id: id },
    { type: "item.completed", item: { type: "agent_message", text: frame } }, { type: "turn.completed" }] :
    [{ type: "session", id: sid, cwd },
      { type: "message_end", message: { role: "assistant", model, provider: "fixture", stopReason: "stop",
        content: [{ type: "text", text: frame }] } }, { type: "agent_settled", aborted: false }];
  for (const event of events) fs.writeSync(1, JSON.stringify(event) + "\\n");
  process.exit(0);
}
if (client === "agy") {
  const config = JSON.parse(fs.readFileSync(arg("--settings"), "utf8"));
  if (config.toolPermission !== "strict" || config.permissions.allow.length !== 0) process.exit(30);
  if (authMode === "native-home") {
    if (process.env.HOME !== ${JSON.stringify(file("approved-login"))} || Object.hasOwn(process.env, "GEMINI_API_KEY") ||
        Object.hasOwn(config, "modelProvider") || !process.argv.includes("--continue=false") ||
        !process.argv.includes("--conversation=")) process.exit(30);
  } else if (process.env.HOME !== path.join(path.dirname(cwd), "home") || !process.env.GEMINI_API_KEY || config.modelProvider !== "gemini") process.exit(30);
  if ((["fallback-rate", "fallback-auth", "fallback-mixed", "fallback-conflict", "fallback-local-rate", "fallback-origin-down", "fallback-model", "fallback-wrong-model"].includes(behavior) || behavior === "fallback-second" && prompt.includes("Packet: 2 of")) && model === "claude-opus-5-5-medium") {
    fs.writeSync(2, ["fallback-rate", "fallback-second"].includes(behavior) ? "upstream 429 rate limited\\n" : behavior === "fallback-local-rate" ? "Invalid rate limit configuration\\n" : behavior === "fallback-origin-down" ? "upstream 523 overloaded\\n" : behavior === "fallback-model" ? "upstream model claude-opus-5-5-medium unavailable\\n" : behavior === "fallback-wrong-model" ? "upstream model unrelated unavailable\\n" : behavior === "fallback-conflict" ? "429 model unavailable\\n" : behavior === "fallback-mixed" ? "403: model unavailable for this account\\n" : "401 authentication failed\\n");
    process.exit(23);
  }
  const conversation_id = behavior === "invalid-conversation" ? "unproven-session" : require("node:crypto").randomUUID();
  const emit = (event) => fs.writeSync(1, JSON.stringify(event) + "\\n");
  emit({ event: "init", conversation_id, init: { cwd, model, permission_mode: "strict", tools: ["run_command"] } });
  if (behavior === "quota-chain") {
    emit({ event: "error", conversation_id, error: { code: 429 } });
    process.exit(23);
  }
  emit({ event: "step_update", step_update: { conversation_id, step_type: "agent_response", state: "DONE", text_delta: frame } });
  emit({ event: "result", result: { conversation_id, status: "SUCCESS", num_turns: 1, response: frame } });
  process.exit(0);
}
if (behavior === "rate-limited" || behavior === "structured-rate") {
  fs.writeSync(2, behavior === "structured-rate" ? '{"status":429}\\n' : "429 upstream refused synthetic-secret-and-body\\n");
  process.exit(23);
}
if (behavior === "hidden-turns" && files.includes("target/smoke.txt") &&
    (arg("--max-turns") !== "128" || arg("--max-budget-usd") !== "0.01")) process.exit(37);
if (behavior === "wrong-second-sha" && prompt.includes("Packet: 2 of")) frame = frame.replace(${JSON.stringify(target)}, "f".repeat(40));
if (behavior === "bare") frame = frame.split("\\n").filter((line) => !/^(?:BEGIN|END)_REVIEW_RECEIPT$/.test(line)).join("\\n");
if (behavior === "checkout") fs.writeFileSync(${JSON.stringify(path.join(workspace, "untracked.txt"))}, "changed bytes!\\n");
if (behavior === "packet") fs.writeFileSync(path.join(cwd, "unexpected.txt"), "unexpected");
if (behavior === "descendant" && process.platform !== "win32") {
  const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { detached: process.platform === "linux", stdio: "ignore" });
  if (process.platform === "darwin") child.once("error", (error) => process.exit(error.code === "EAGAIN" ? 31 : 32));
  child.unref();
}
if (behavior === "overload") {
  fs.writeSync(2, "upstream 529 overloaded\\n");
  process.exit(23);
}
const emit = (event) => console.log(JSON.stringify({ session_id: sid, ...event }));
emit({ type: "system", subtype: "init", model, cwd, permissionMode: "dontAsk", claude_code_version: claudeVersion,
  tools: ["Read"], mcp_servers: [], skills: [], slash_commands: [], plugins: [] });
if (behavior === "quota-chain" && !paid) {
  if (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) process.exit(39);
  emit({ type: "rate_limit_event", rate_limit_info: { status: "rejected" } });
  emit({ type: "result", subtype: "error", is_error: true });
  process.exitCode = 23;
} else {
  for (const [n, file] of (proofLevel === "receipt-only" ? [] : files).entries()) {
    const file_path = path.join(cwd, file);
    const content = behavior === "partial" && n === 0 ? "Incomplete fixture bytes" : fs.readFileSync(file_path, "utf8").replace(proofLevel === "whole-file-read" && behavior !== "missing-byte" ? /(?!) / : /\\n$/, "");
    const id = "call-" + n;
    emit({ type: "assistant", message: { id, content: [{ type: "tool_use", id, name: "Read", input: { file_path } }] } });
    emit({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: id, content }] },
      tool_use_result: { type: "text", file: { filePath: file_path, content, startLine: 1, numLines: content.split("\\n").length } } });
  }
  const answer = behavior === "duplicate" ? frame + "\\n" + frame : frame;
  emit({ type: "assistant", message: { id: "answer", content: [{ type: "text", text: answer }] } });
  const finalResult = { type: "result", subtype: "success", is_error: false, permission_denials: [], num_turns: 1, total_cost_usd: 0, result: answer };
  if (paid) finalResult.total_cost_usd = 0.125;
  emit(finalResult);
}
`);
  const pythonScript = file("fixture.py");
  const originalScript = file("fixture.original.cjs");
  if (!windows) {
    await copyFile(script, originalScript);
    const config = { client, proofLevel: proofLevel ?? null, authMode: authMode ?? null, behavior, target,
      changedFile: changedFiles[0], workspace, root, approvedLogin: file("approved-login"), node: process.execPath };
    await writeFile(pythonScript, `import json, os, pathlib, subprocess, sys, time, uuid
c = json.loads(${JSON.stringify(JSON.stringify(config))})
args = sys.argv[1:]
def arg(name):
    try: return args[args.index(name) + 1]
    except (ValueError, IndexError): return None
def emit(value):
    print(json.dumps(value, ensure_ascii=False, separators=(',', ':')), flush=True)
client, behavior, proof = c['client'], c['behavior'], c['proofLevel']
sid, model, cwd = arg('--session-id'), arg('--model'), os.getcwd()
raw = sys.stdin.read()
if client == 'agy': prompt = json.loads(raw)['message']['content']
elif client == 'grok': prompt = pathlib.Path(arg('--prompt-file')).read_text() if proof == 'receipt-only' else args[-1]
else: prompt = raw
if behavior.startswith('paired-'):
    pathlib.Path(c['root'], 'captured-prompt').write_text(prompt)
    behavior = behavior[7:]
begin = prompt.rfind('BEGIN_REVIEW_RECEIPT')
end = prompt.find('END_REVIEW_RECEIPT', begin) + len('END_REVIEW_RECEIPT')
frame = prompt[begin:end]
files = [line for line in prompt.split('\\n') if line.startswith(('target/', 'base/', 'plan/', 'diff/', 'context/')) or line == 'review-context.json']
if behavior == 'preamble': frame = 'Extra prose\\n' + frame
if behavior == 'epilogue': frame += '\\nExtra prose'
if behavior == 'local-findings' and not os.path.exists(os.path.join(c['root'], 'fix-ready')):
    rows = frame.split('\\n'); data = json.loads(rows[3]); rows[1] = 'Verdict: Findings'
    data['findings'] = [dict(severity='low', path=c['changedFile'], line=1, impact='Fixture issue', trigger='Fixture input', remedy='Correct the fixture')]
    rows[3] = json.dumps(data, ensure_ascii=False, separators=(',', ':')); frame = '\\n'.join(rows)
if behavior in ("citation-chain", "citation-timeout"):
    rows = frame.split("\\n"); data = json.loads(rows[3])
    assigned = [dict(name=name, text=pathlib.Path(name).read_text()) for name in files]
    declaration = next((f for f in assigned if f["name"].startswith("context/citation-")), None)
    warning = json.loads(declaration["text"])["warnings"][0] if declaration else None
    target_file = "file-2.txt"
    if data["packet"] == 1 and (not warning or warning["finding"]["impact"] != "Second cross-packet warning"):
        rows[1] = "Verdict: Findings"
        data["findings"] = [dict(severity="low", path=target_file, line=1,
            impact="Second cross-packet warning" if warning else "First cross-packet warning",
            trigger="Fixture input", remedy="Inspect the assigned postimage")]
    if behavior == "citation-timeout" and data["packet"] == 2 and not warning: time.sleep(7)
    if data["packet"] == 2 and warning:
        target = next(f for f in assigned if f["name"] == "target/" + target_file)
        data["citationChecks"] = [dict(id=warning["id"], disposition="unfounded", path=target_file, line=1,
            evidence=target["text"].strip(), reason="The cited fixture line contradicts the reported trigger.")]
    rows[3] = json.dumps(data, ensure_ascii=False, separators=(",", ":")); frame = "\\n".join(rows)
if behavior in ('retry-framing', 'retry-binding') and 'Packet: 2 of' in prompt and not os.path.exists(os.path.join(c['root'], 'retry-ready')):
    time.sleep(.5)
    frame = frame + '\\nExtra prose' if behavior == 'retry-framing' else frame.replace(c['target'], 'f' * 40, 1)
if behavior == 'limitation':
    rows = frame.split('\\n'); data = json.loads(rows[3]); data['coverageLimitations'] = ['An assigned file was unavailable']
    rows[3] = json.dumps(data, ensure_ascii=False, separators=(',', ':')); frame = '\\n'.join(rows)
paid = behavior == 'quota-chain' and model == 'claude-paid'
if paid:
    if os.environ.get('ANTHROPIC_API_KEY') != 'synthetic-only' or 'ANTHROPIC_AUTH_TOKEN' in os.environ or 'ANTHROPIC_BASE_URL' in os.environ or arg('--max-budget-usd') != '1' or os.environ['HOME'] != os.path.join(os.path.dirname(cwd), 'home'): sys.exit(38)
elif client in ('claude', 'codex', 'pi'):
    if pathlib.Path(os.environ['HOME'], 'review-login').read_text() != 'fixture-host-login': sys.exit(32)
    if c['authMode'] == 'native-home' and (os.environ['HOME'] != c['approvedLogin'] or 'ANTHROPIC_API_KEY' in os.environ or 'ANTHROPIC_AUTH_TOKEN' in os.environ): sys.exit(34)
if client == 'grok':
    if c['authMode'] == 'native-home':
        if os.environ.get('GROK_HOME') != c['approvedLogin'] or 'XAI_API_KEY' in os.environ or pathlib.Path(os.environ['GROK_HOME'], 'review-login').read_text() != 'fixture-host-login': sys.exit(35)
    elif not os.environ.get('XAI_API_KEY') or os.environ.get('GROK_HOME') != os.path.join(os.path.dirname(cwd), 'home', '.grok'): sys.exit(36)
    sys.stdout.write(frame); sys.exit(0)
if client in ('codex', 'pi'):
    events = ([dict(type='thread.started', thread_id=str(uuid.uuid4())), dict(type='item.completed', item=dict(type='agent_message', text=frame)), dict(type='turn.completed')]
      if client == 'codex' else [dict(type='session', id=sid, cwd=cwd), dict(type='message_end', message=dict(role='assistant', model=model, provider='fixture', stopReason='stop', content=[dict(type='text', text=frame)])), dict(type='agent_settled', aborted=False)])
    for event in events: emit(event)
    sys.exit(0)
if client == 'agy':
    settings = json.loads(pathlib.Path(arg('--settings')).read_text())
    if settings['toolPermission'] != 'strict' or settings['permissions']['allow']: sys.exit(30)
    if c['authMode'] == 'native-home':
        if os.environ['HOME'] != c['approvedLogin'] or 'GEMINI_API_KEY' in os.environ or 'modelProvider' in settings or '--continue=false' not in sys.argv or '--conversation=' not in sys.argv: sys.exit(30)
    elif os.environ['HOME'] != os.path.join(os.path.dirname(cwd), 'home') or not os.environ.get('GEMINI_API_KEY') or settings.get('modelProvider') != 'gemini': sys.exit(30)
    if (behavior in ('fallback-rate', 'fallback-auth', 'fallback-mixed', 'fallback-conflict', 'fallback-local-rate', 'fallback-origin-down', 'fallback-model', 'fallback-wrong-model') or behavior == 'fallback-second' and 'Packet: 2 of' in prompt) and model == 'claude-opus-5-5-medium':
        sys.stderr.write('upstream 429 rate limited\\n' if behavior in ('fallback-rate', 'fallback-second') else 'Invalid rate limit configuration\\n' if behavior == 'fallback-local-rate' else 'upstream 523 overloaded\\n' if behavior == 'fallback-origin-down' else 'upstream model claude-opus-5-5-medium unavailable\\n' if behavior == 'fallback-model' else 'upstream model unrelated unavailable\\n' if behavior == 'fallback-wrong-model' else '429 model unavailable\\n' if behavior == 'fallback-conflict' else '403: model unavailable for this account\\n' if behavior == 'fallback-mixed' else '401 authentication failed\\n'); sys.exit(23)
    conversation = 'unproven-session' if behavior == 'invalid-conversation' else str(uuid.uuid4())
    emit(dict(event='init', conversation_id=conversation, init=dict(cwd=cwd, model=model, permission_mode='strict', tools=['run_command'])))
    if behavior == 'quota-chain':
        emit(dict(event='error', conversation_id=conversation, error=dict(code=429)))
        sys.exit(23)
    emit(dict(event='step_update', step_update=dict(conversation_id=conversation, step_type='agent_response', state='DONE', text_delta=frame)))
    emit(dict(event='result', result=dict(conversation_id=conversation, status='SUCCESS', num_turns=1, response=frame)))
    sys.exit(0)
if behavior in ('rate-limited', 'structured-rate'): sys.stderr.write('{"status":429}\\n' if behavior == 'structured-rate' else '429 upstream refused synthetic-secret-and-body\\n'); sys.exit(23)
if behavior == 'hidden-turns' and 'target/smoke.txt' in files and (arg('--max-turns') != '128' or arg('--max-budget-usd') != '0.01'): sys.exit(37)
if behavior == 'wrong-second-sha' and 'Packet: 2 of' in prompt: frame = frame.replace(c['target'], 'f' * 40, 1)
if behavior == 'bare': frame = '\\n'.join(line for line in frame.split('\\n') if line not in ('BEGIN_REVIEW_RECEIPT', 'END_REVIEW_RECEIPT'))
if behavior == 'checkout': pathlib.Path(c['workspace'], 'untracked.txt').write_text('changed bytes!\\n')
if behavior == 'packet': pathlib.Path(cwd, 'unexpected.txt').write_text('unexpected')
if behavior == 'descendant':
    import errno
    try:
        subprocess.Popen([c['node'], '-e', 'setInterval(() => {}, 1000)'], start_new_session=sys.platform.startswith('linux'), stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except OSError as error:
        if sys.platform != 'darwin' or error.errno != errno.EAGAIN: raise
        sys.exit(31)
if behavior == 'overload':
    sys.stderr.write('upstream 529 overloaded\\n')
    sys.exit(23)
def event(value): emit(dict(session_id=sid, **value))
event(dict(type='system', subtype='init', model=model, cwd=cwd, permissionMode='dontAsk', claude_code_version='2.1.332', tools=['Read'], mcp_servers=[], skills=[], slash_commands=[], plugins=[]))
if behavior == 'quota-chain' and not paid:
    if 'ANTHROPIC_API_KEY' in os.environ or 'ANTHROPIC_AUTH_TOKEN' in os.environ: sys.exit(39)
    event(dict(type='rate_limit_event', rate_limit_info=dict(status='rejected')))
    event(dict(type='result', subtype='error', is_error=True))
    sys.exit(23)
for n, file in enumerate([] if proof == 'receipt-only' else files):
    file_path = os.path.join(cwd, file)
    content = 'Incomplete fixture bytes' if behavior == 'partial' and n == 0 else pathlib.Path(file_path).read_bytes().decode('utf-8')
    if not (proof == 'whole-file-read' and behavior != 'missing-byte') and content.endswith('\\n'): content = content[:-1]
    call = 'call-' + str(n)
    event(dict(type='assistant', message=dict(id=call, content=[dict(type='tool_use', id=call, name='Read', input=dict(file_path=file_path))])))
    event(dict(type='user', message=dict(content=[dict(type='tool_result', tool_use_id=call, content=content)]), tool_use_result=dict(type='text', file=dict(filePath=file_path, content=content, startLine=1, numLines=len(content.split('\\n'))))))
answer = frame + '\\n' + frame if behavior == 'duplicate' else frame
event(dict(type='assistant', message=dict(id='answer', content=[dict(type='text', text=answer)])))
event(dict(type='result', subtype='success', is_error=False, permission_denials=[], num_turns=1, total_cost_usd=.125 if paid else 0, result=answer))
`, { mode: 0o600 });
  }
  if (windows) {
    if (behavior === "descendant") {
      await writeFile(file("bin/python-path.txt"), pythonPath);
      await writeFile(file("descendant.py"), windowsDescendant);
    }
    await buildWindowsReviewFixture(file("bin"), client, env);
  } else {
    const launcher = file("bin/" + client);
    if (!["claude", "codex", "grok", "pi", "agy"].includes(client)) await writeFile(launcher, `#!${process.execPath}\nrequire(${JSON.stringify(script)});\n`, { mode: 0o700 });
    else {
      const claudeHelp = "--print --session-id --safe-mode --restricted --strict-mcp-config --permission-prompts --no-session-persistence --tools --effort" +
        (behavior === "missing-dollar-cap" ? "" : " --max-budget-usd") +
        (["hidden-turns", "ignored-turns", "unrelated-parser-error", "missing-dollar-cap"].includes(behavior) ? "" : " --max-turns");
      const help = { claude: claudeHelp, agy: "--settings --input-format --output-format --disable-slash-commands --continue --conversation --effort",
        codex: "--sandbox --json --ephemeral --ignore-user-config --ignore-rules",
        grok: "--single --prompt-file --session-id --tools --allow --no-subagents --disable-web-search",
        pi: "--mode --no-session --session-id --no-tools --no-mcp" }[client];
      const version = { claude: "2.1.332 (Claude Code)", agy: "agy 1.6.0", codex: "codex-cli 0.130.0", grok: "grok-build 0.2.0", pi: "pi 1.5.2" }[client];
      // The macOS supervisor prohibits creating processes. Compare the fixture
      // bytes in the launcher itself and replace the process for either runtime.
      await writeFile(launcher, `#!${interpreter} -I
import os, pathlib, sys
args = sys.argv[1:]
behavior = ${JSON.stringify(behavior)}
if '--version' in args or '--help' in args:
    if any(key in os.environ for key in ('ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'XAI_API_KEY', 'OPENAI_API_KEY')):
        sys.exit(33)
    if '--version' in args:
        turns = args[args.index('--max-turns') + 1] if '--max-turns' in args else None
        if turns not in (None, '1'):
            if behavior in ('hidden-turns', 'missing-dollar-cap'):
                print("error: option '--max-turns <turns>' argument '" + turns + "' is invalid. Expected an integer.", file=sys.stderr)
                sys.exit(1)
            if behavior == 'unrelated-parser-error':
                print("error: option '--other <turns>' argument 'SYNTHETIC_NONINTEGER' is invalid.", file=sys.stderr)
                sys.exit(1)
        print(${JSON.stringify(version)})
    else:
        print(${JSON.stringify(help)})
    sys.exit(0)
source = pathlib.Path(${JSON.stringify(script)})
if source.read_bytes() == pathlib.Path(${JSON.stringify(originalScript)}).read_bytes():
    python = ${JSON.stringify(interpreter)}
    os.execv(python, [python, '-I', '-B', ${JSON.stringify(pythonScript)}, *args])
node = ${JSON.stringify(process.execPath)}
os.execv(node, [node, str(source), *args])
`, { mode: 0o700 });
    }
  }
  // Scratch packet roots are siblings of the real checkout, exported files and evidence.
  const flags = ["--request", file("request.json"), "--expect", file("expect.json"), "--export", file("export")];
  const hostFlags = ["--host-config", file("host.json")];
  const evidenceFlags = ["--output", output];
  const withDiscovery = (run) => client === "grok" ? withSyntheticGrokDiscovery(t, root, run) : run();
  return { root, file, env, git, workspace, expect, flags, hostFlags, evidenceFlags, output, gitDirs, request, changedFiles, withDiscovery,
    admissionFlags: ["--admission", file("admission.json")] };
}
