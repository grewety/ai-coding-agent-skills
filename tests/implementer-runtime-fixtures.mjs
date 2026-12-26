import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { copyGitTemplate } from "./git-fixture-template.mjs";
import { bindAgyFixture } from "./agy-implementer-fixture.mjs";
import { hash, jsonBytes } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { roleQualificationBinding } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-bindings.mjs";
import { privateCheckoutIdentity } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-runtime-policy.mjs";
import { runtimeIdentity } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-runtime.mjs";
import { requestBytes, writeClosed } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs";
import { applySetup, previewSetup } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-setup.mjs";
import { hashBytes, jsonBytes as roleBytes } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-configuration.mjs";
import { roleConfig } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/role-config.mjs";

export const change = "synthetic-runtime-01m84dt53xh6x16nwwqebacz8m";
const prefix = "openspec/changes/" + change + "/";
export const repository = "github.com/example/runtime";
const gitEnv = { PATH: process.platform === "win32" ? process.env.PATH : "/usr/bin:/bin", SystemRoot: process.env.SystemRoot, HOME: "/nonexistent", GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: process.platform === "win32" ? "NUL" : "/dev/null" };
const taskGuidedSource = { "openspec/config.yaml": "schema: spec-driven\n", [prefix + ".openspec.yaml"]: "schema: spec-driven\n",
  [prefix + "proposal.md"]: "# Synthetic plan\n", [prefix + "tasks.md"]: "- [ ] 1.1 First group\n- [ ] 2.1 Dependent group\n" };
export const startupWarning = "Under-development features enabled: skip_host_skill_discovery. " +
  "Under-development features are incomplete and may behave unpredictably. " +
  "To suppress this warning, set `suppress_unstable_features_warning = true` in ";
const shim = String.raw`#!/usr/bin/python3
import json, os, subprocess, sys, time, uuid
if sys.argv[1:] == ["--version"]:
    print("codex-cli 0.171.0")
    sys.exit(0)
assert sys.argv[1] == "exec" and sys.argv[-1] == "-" and "--ephemeral" in sys.argv
assert "--ignore-user-config" in sys.argv and "--ignore-rules" in sys.argv
assert "--enable" in sys.argv and "skip_host_skill_discovery" in sys.argv
assert {"HOME", "XDG_CONFIG_HOME", "CODEX_HOME"} <= os.environ.keys()
assert "VIRTUAL_ENV" not in os.environ and "PYTHONHOME" not in os.environ and "OPENAI_API_KEY" not in os.environ
fence = chr(96) * 3
assignment = json.loads(sys.stdin.read().split(fence + "json\n", 1)[1].split("\n" + fence, 1)[0])
behavior = assignment["outcome"]
config_args = [value for flag, value in zip(sys.argv, sys.argv[1:]) if flag == "-c"]
for expected in EXPECTED_CODEX_OVERRIDES:
    assert config_args.count(expected) == 1, "missing or duplicated Codex override: " + expected
def emit(event_type, **fields):
    print(json.dumps({"type": event_type, **fields}), flush=True)
if behavior == "echo":
    print("done from an unrelated pane", flush=True)
    sys.exit(0)
session = str(uuid.uuid4())
emit("thread.started", thread_id=session)
if behavior == "startup-warning":
    emit("item.completed", item={"id": "item_0", "type": "error",
         "message": ${JSON.stringify(startupWarning)} + os.environ["CODEX_HOME"] + "/config.toml."})
emit("turn.started")
attempt = assignment["identity"]["attempt"]
if attempt.startswith("timeout-"):
    if attempt != "timeout-empty":
        target = "outside.txt" if attempt == "timeout-outside" else "allowed.txt"
        with open(target, "a") as out:
            out.write(attempt + "\n")
    time.sleep(30)
if behavior == "wait":
    emit("approval.requested", kind="credential", thread_id=session, request_id="fixture-approval")
    time.sleep(30)
if behavior == "late":
    time.sleep(0.75)
if behavior == "recover":
    release = os.path.join(os.environ["HOME"], "release-after-launcher-exit")
    while not os.path.exists(release):
        time.sleep(0.01)
if behavior == "descendant":
    subprocess.Popen(["/usr/bin/python3", "-c", "import os,time; os.setsid(); time.sleep(30)"],
                     stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
if behavior == "git-touch":
    os.utime(".git/index")
if behavior == "tamper":
    with open("outside.txt", "w") as out:
        out.write("synthetic forbidden edit\n")
if behavior == "stdout-quota":
    print("fixture" * 10000, flush=True)
if behavior == "cap":
    emit("item.completed", item={"type": "agent_message", "text": "partial progress"})
    emit("turn.failed", error={"code": "turn_limit"})
    sys.exit(12)
if behavior == "auth":
    emit("error", code="authentication_required", message="synthetic auth")
    sys.exit(2)
if behavior == "false-turn":
    emit("turn.started")
emit("item.completed", item={"type": "agent_message", "text": "Synthetic native result"})
emit("turn.completed", usage={"input_tokens": 1, "output_tokens": 6})
`;

export async function fixture(t, label = "first", mode = "task-guided", prospective = false, codexVersion = "0.171.0",
  { implementerProfiles, repository: assignmentRepository = repository } = {}) {
  const source = { ...taskGuidedSource };
  const contract = { schemaVersion: 1, outcome: "valid", scope: ["allowed.txt"],
    invariants: ["Fixture isolation"], nonGoals: ["Publication"], adaptableAssumptions: [],
    acceptance: ["One bounded synthetic result"], gates: [["fixture"]],
    localAuthority: { commits: false, stop: "Stop on drift" },
    budgets: prospective ? { minutes: 60, corrections: 3 } : { minutes: 1, corrections: 0 } };
  if (mode === "goal-first") {
    const fence = String.fromCharCode(96).repeat(3);
    source[prefix + "proposal.md"] += fence + "openspec-goal-contract\n" + JSON.stringify(contract) + "\n" + fence + "\n";
    source[prefix + "tasks.md"] = "- [ ] 1.1 Fixture local outcome\n";
    source[prefix + "specs/fixture/spec.md"] = "# Fixture scope\n";
  }
  const root = await mkdtemp(path.join(await realpath(tmpdir()), "worker-runtime-"));
  t.after(() => rm(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const dir = (...pieces) => path.join(root, ...pieces);
  const agy = label.startsWith("agy");
  const linked = label === "agy";
  const workspace = dir(label);
  const registry = dir("registry");
  const trusted = dir("trusted");
  const evidence = dir("evidence");
  const { home, xdg, codexHome } = implementerProfiles ?? { home: dir("worker-home"), xdg: dir("worker-xdg"), codexHome: dir("worker-codex") };
  const reviewSlot = dir("review-slot");
  await Promise.all([trusted, evidence, reviewSlot, ...(implementerProfiles ? [] : [home, xdg, codexHome])]
    .map((name) => mkdir(name, { mode: 0o700 })));
  const git = (cwd, ...args) => {
    const result = spawnSync((process.platform === "win32" ? "git" : "/usr/bin/git"), ["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", ...args],
      { cwd, env: gitEnv, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  const explicit = agy || ["explicit", "explicit-172", "stale"].includes(label);
  const sourceCheckout = linked ? dir("checkout") : workspace;
  const plan = await copyGitTemplate(JSON.stringify(["implementer", mode, prospective, explicit]), sourceCheckout, async (template) => {
    for (const [name, value] of Object.entries({ ...source, "allowed.txt": "Allowed source\n", "outside.txt": "Read-only control\n" })) {
      await mkdir(path.dirname(path.join(template, name)), { recursive: true });
      await writeFile(path.join(template, name), value);
    }
    if (prospective) {
      const file = "openspec/specs/exclusive-worker-runtime/spec.md";
      await mkdir(path.dirname(path.join(template, file)), { recursive: true });
      await writeFile(path.join(template, file), await readFile(new URL("../" + file, import.meta.url)));
    }
    if (explicit) await writeFile(path.join(template, "AGENTS.md"), "<!-- openspec-low-touch: {} -->\n<!-- openspec-reviewer: direct-cli-v1 -->\n");
    git(template, "init", "-q", "-b", "change/runtime");
    configureFixtureGit(template);
    git(template, "remote", "add", "origin", "git@github.com:Example/Runtime.git");
    git(template, "add", ".");
    git(template, "commit", "-qm", "fixture baseline");
    return git(template, "rev-parse", "HEAD");
  });
  if (linked) {
    git(sourceCheckout, "branch", "-m", "fixture-source");
    git(sourceCheckout, "worktree", "add", "-qb", "change/runtime", workspace);
  }
  if (assignmentRepository !== repository) git(workspace, "remote", "set-url", "origin", "https://" + assignmentRepository + ".git");
  const normalizedPlanDigest = hash(Object.entries(source).sort(([a], [b]) => a < b ? -1 : 1).map(([name, value]) =>
    JSON.stringify([name, "100644", Buffer.byteLength(value)]) + "\0" + value + "\0").join(""));
  const planDigest = mode === "task-guided" ? normalizedPlanDigest : hash(jsonBytes({
    change, policyRevision: plan, contract,
    inputs: Object.fromEntries(Object.entries(source).filter(([name]) =>
      name === "openspec/config.yaml" || name === prefix + ".openspec.yaml" || name.startsWith(prefix + "specs/"))
      .map(([name, value]) => [name, hash(value)])),
  }).subarray(0, -1));
  const locator = async (name, value) => {
    const bytes = jsonBytes(value);
    const location = path.join(trusted, name);
    await writeClosed(location, bytes, true);
    return { path: location, sha256: hash(bytes) };
  };
  const pin = async (name, bytes, mode = 0o400) => {
    const location = path.join(trusted, name);
    await writeFile(location, bytes, { mode });
    return { path: location, sha256: hash(bytes) };
  };
  const runtimeSha256 = await runtimeIdentity();
  // These pins and qualification records are fixtures only. They cannot qualify the candidate.
  const expectedOverrides = explicit && !agy ? ['model_reasoning_effort="high"', 'model_provider="openai"'] : [];
  const executable = await pin("worker", shim.replace("codex-cli 0.171.0", "codex-cli " + codexVersion)
    .replace("EXPECTED_CODEX_OVERRIDES", JSON.stringify(expectedOverrides)), 0o700);
  const reviewExecutable = await pin("review-bin", "synthetic reviewer pin", 0o700);
  const implementerInventory = [await pin("worker-skill.md", "synthetic worker skill"), await pin("worker-helper.mjs", "synthetic worker helper")];
  const reviewerInventory = [await pin("review-skill.md", "synthetic review skill"), await pin("review-helper.mjs", "synthetic reviewer helper")];
  const reviewerSettings = { schemaVersion: 1, bwrap: reviewExecutable, claude: reviewExecutable, node: reviewExecutable,
    libraries: [], model: "claude-fixture", relay: { route: "same-uid-key", keyFile: dir("synthetic-key"), keyFormat: "raw" },
    timeoutMs: 2000, maxTurns: 8, maxBudgetUsd: 1, requirePreExposureAttestation: false };
  const codexSettings = await locator("codex-settings.json", { schemaVersion: 1, role: "implementer", auth: "dedicated-file",
    disableHostDiscovery: true, permissionMode: "named-workspace-write" });
  const reviewerConfiguration = await locator("review-settings.json", reviewerSettings);
  const initialPair = {
    implementer: { client: "codex", model: "fixture-codex", provider: "openai", version: codexVersion, route: "codex-native-named-workspace-write",
      configuration: codexSettings, inventory: implementerInventory, slot: codexHome, executable, home, xdg, codexHome },
    reviewer: { client: "claude-code", model: reviewerSettings.model, provider: "anthropic", version: "2.1.330", route: "claude-bubblewrap-read-only",
      configuration: reviewerConfiguration, inventory: reviewerInventory, slot: reviewSlot, session: randomUUID() },
  };
  for (const [name, role] of Object.entries(initialPair)) {
    const { client, route, version, model, provider } = role;
    role.qualification = await locator(name + "-qualification.json", { schemaVersion: 1, kind: "exclusive-runtime-qualification",
      status: "qualified", role: name, client, route, version, model, provider, runtimeSha256,
      bindingSha256: roleQualificationBinding(role), supervisor: name + "-fixture-supervisor",
      configurationSha256: role.configuration.sha256, inventorySha256: hash(jsonBytes(role.inventory)),
      positiveControl: true, deniedPublication: true, protectedPaths: true, settlementVerified: true, inventoryUnchanged: true });
  }
  const issuedAt = Date.now() - 1000;
  const totalMs = prospective ? 3600000 : 180000;
  const expiresAt = issuedAt + totalMs;
  const pair = initialPair;
  const hostValue = { schemaVersion: 1, runtimeSha256, pair, override: null,
    restrictions: { allowedClients: ["codex", "claude-code"], allowedModels: ["fixture-codex", "claude-fixture"],
      allowedProviders: ["openai", "anthropic"], requireDistinctModels: true } };
  const host = await locator("host.json", hostValue);
  const base = { schemaVersion: 1, workspace, change, repository: assignmentRepository, plan, planDigest, orchestrator: "fixture-owner",
    authorSession: "fixture-author", mode, policyRevision: plan, branch: "refs/heads/change/runtime" };
  const approval = await locator("approval.json", { ...base, kind: mode === "goal-first" ? "exact-goal-approval" : "exact-plan-approval",
    approved: true, approvedAt: issuedAt });
  async function assignment(attempt, outcome = "valid", options = {}) {
    const { task = "1.1", predecessor = null, grant = {}, r = {}, hostPin = host } = options;
    const authority = { orchestrator: base.orchestrator, writer: base.orchestrator, authorSession: base.authorSession,
      approvalReference: approval.path, executionReference: path.join(trusted, attempt + "-grant.json") };
    const request = { schemaVersion: 1, identity: { attempt, predecessor, role: "implementer", change, group: task.split(".")[0],
      task, action: task, workspace, plan, planDigest, candidate: null, implementerSession: null,
      inputs: Object.fromEntries(Object.entries(source).map(([name, value]) => [name, hash(value)])) },
    outcome, acceptance: ["One bounded synthetic result"], scope: ["Fixture only"], nonGoals: ["Publication"],
    authority, restrictions: ["no Git writes", "no tasks.md writes", "no profile writes", "no subagents", "no multiplexers"],
    budget: { limit: prospective ? 60 : 1, unit: "minutes" }, stop: "Stop on drift", evidenceRoots: [path.join(evidence, attempt)],
    requiredEvidence: ["native.txt", "lifecycle.jsonl", "stdout.jsonl", "stderr.log", "launch.json"], mutablePaths: ["allowed.txt"],
    ...r };
    const inference = await locator(attempt + "-inference.json", { schemaVersion: 1, kind: "worker-inference-authority",
      attempt, requestSha256: hash(requestBytes(request)), hostSha256: hostPin.sha256, orchestrator: base.orchestrator,
      maxRuns: 1, expiresAt: grant.expiresAt ?? expiresAt });
    const execution = await locator(attempt + "-grant.json", {
      ...base, kind: "local-execution-grant", localOnly: true, checkoutIdentity: await privateCheckoutIdentity(workspace),
      approvalSha256: approval.sha256, hostSha256: hostPin.sha256, requestSha256: hash(requestBytes(request)),
      head: plan, eligibleTasks: mode === "goal-first" ? ["1.1"] : ["1.1", "2.1"], accepted: [], knownWorkspaces: [],
      ...(mode === "goal-first" ? { normalizedPlanDigest } : {}),
      mutablePaths: request.mutablePaths, restrictions: request.restrictions, stop: request.stop,
      limits: { ...(prospective ? {} : { timeoutMs: 3000 }), stdoutBytes: 16384, stderrBytes: 16384, maxTurns: 1,
        totalMs, groupMs: prospective ? totalMs : mode === "task-guided" ? 120000 : 60000,
        corrections: prospective ? 3 : mode === "task-guided" ? 2 : 0,
        batchSize: 4, ...grant.limits },
      issuedAt, expiresAt, overrideSha256: null, continuation: null, inference, ...Object.fromEntries(Object.entries(grant).filter(([key]) => key !== "limits")),
    });
    return { request, approval, grant: execution, host: hostPin };
  }
  return { dir, registry, workspace, evidence, pair, hostValue, host, locator, pin, git, plan, planDigest, assignment, expiresAt, agy };
}

const implementerControls = ["effectiveSettings", "workspaceWrite", "isolatedHomeAndXdg", "ambientDiscoverySuppressed",
  "exclusiveClaim", "protectedPathsDenied", "publicationDenied", "nonInteractive", "originalProcessTreeSettled",
  "sealedFileHandover", "inventoryUnchanged"];
export async function explicitHost(t, f, fault, client = "claude", checkedVersion = false) {
  const pair = structuredClone(f.pair);
  const runtimeSha256 = f.hostValue.runtimeSha256;
  const agy = f.agy === true;
  const claude = client === "claude";
  const version = claude ? "2.1.331 (Claude Code)" : client + " 2.1.0";
  const flags = claude ? "--print --session-id --safe-mode --restricted --strict-mcp-config --permission-prompts --no-session-persistence --tools --effort" :
    "--standalone --model --format --file --variant";
  const executable = await f.pin(client, `#!/bin/sh
case "$*" in
  --version) printf '%s\\n' '${version}';;
  *--help) printf '%s\\n' '${flags}';;
  *) exit 91;;
esac
`, 0o700);
  const oldPath = process.env.PATH;
  process.env.PATH = path.dirname(executable.path) + path.delimiter + oldPath;
  t.after(() => { process.env.PATH = oldPath; });
  if (!claude) {
    const oldKey = process.env.OPENROUTER_API_KEY;
    process.env.OPENROUTER_API_KEY = "fx-pair";
    t.after(() => {
      if (oldKey === undefined) delete process.env.OPENROUTER_API_KEY;
      else process.env.OPENROUTER_API_KEY = oldKey;
    });
  }
  const codex = { client: "codex", provider: "openai", model: pair.implementer.model, reasoningEffort: "high",
    executable: pair.implementer.executable, versionPolicy: "exact", exactVersion: fault === "version" ? "0.171.0" : checkedVersion ? pair.implementer.version : "0.999.0", versionCheck: checkedVersion };
  const hostSubject = agy ? await bindAgyFixture(f, pair) : {};
  const implementer = agy ? { client: "agy", provider: "google", model: pair.implementer.model, reasoningEffort: "medium",
    executable: pair.implementer.executable, versionPolicy: "exact", exactVersion: pair.implementer.version, versionCheck: true } : codex;
  const directory = f.dir("role-setup");
  await mkdir(directory, { mode: 0o700 });
  const setup = { schemaVersion: 2, directory, roles: { orchestrator: codex, implementer, helper: null },
    reviewer: { client, model: claude ? pair.reviewer.model : "openrouter/vendor/fixture-model",
      reasoningEffort: "medium", timeoutMs: 2000 }, maxBudgetUsd: 1 };
  const options = { workspace: f.workspace };
  const preview = previewSetup(setup, options);
  applySetup(setup, preview.confirmationSha256, options);
  const [host, roles] = preview.outputs.map(({ path, sha256 }) => ({ path, sha256 }));
  const { inventory, session } = pair.reviewer;
  pair.reviewer = { inventory, session, client, model: setup.reviewer.model,
    provider: fault === "provider" ? client : claude ? "anthropic" : "openrouter",
    version: fault === "reviewer" ? "0.1.0" : claude ? "2.1.331" : "2.1.0", route: "direct-cli", configuration: host };
  const worker = pair.implementer;
  const subject = { runtimeSha256: fault === "runtime" ? "f".repeat(64) : runtimeSha256,
    configurationSha256: fault === "config" ? "e".repeat(64) : worker.configuration.sha256,
    constraintsSha256: roleQualificationBinding(worker), roleBindingSha256: hashBytes(roleBytes(roleConfig(implementer))), ...hostSubject };
  const effective = { client: worker.client, provider: worker.provider, model: worker.model, version: worker.version,
    reasoningEffort: fault === "effort" ? "low" : implementer.reasoningEffort,
    executableSha256: fault === "executable" ? "c".repeat(64) : implementer.executable.sha256 };
  const supervisor = "implementer-synthetic-qualification";
  const shared = { schemaVersion: 1, supervisor, subject, effective };
  const controls = Object.fromEntries([...implementerControls, ...(agy ?
    ["exactWorkspace", "exactPathAllowlist", "newNativeSession", "fileToolsOnly", "serviceConnectivity"] : [])].map((id) => [id, true]));
  const offline = await f.locator("implementer-offline.json", { ...shared, kind: "offline", controls });
  if (fault === "control") controls.protectedPathsDenied = false;
  const live = await f.locator("implementer-live.json", { ...shared, kind: "live", controls, runGrantReference: "synthetic-reference",
    attempt: "synthetic-controls", positiveControl: true, negativeControl: true });
  worker.qualification = await f.locator("implementer-explicit-qualification.json", {
    ...shared, kind: "explicit-route-qualification", role: "implementer", route: worker.route, offline, live,
  });
  return f.locator("explicit-assignment-host.json", { ...f.hostValue, schemaVersion: 4, pair, roleBindings: roles,
    restrictions: { ...f.hostValue.restrictions, allowedClients: [worker.client, client],
      allowedModels: [worker.model, pair.reviewer.model], allowedProviders: [worker.provider, pair.reviewer.provider] } });
}
