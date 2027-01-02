import { testPolicyExhaustion, testPolicyTriage } from "./delivery-operations-pipeline-policy.mjs";
import { fixtureTest } from "./test-shards.mjs";
import childProcess from "node:child_process";
import fs from "node:fs";
import assert from "node:assert/strict";
import { lstat, mkdir, readFile, readdir, rename, rm, symlink, writeFile } from "node:fs/promises";
import { userInfo } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  commitFixture, date, digest, exampleId, exists, gitIn, loadWiki, markdown, note, privateFixtureDirectory,
  read, run, scratch, setupProviderProbe, skills, snapshotFiles, write,
} from "./delivery-operations-fixture.mjs";
import { loadSupervisor, waveFixture, recommendedIds, blockersFor } from "./delivery-operations-supervisor-helpers.mjs";
import {
  offlineOpenSpec, testReviewRejection, testBoundedRecovery, testLiveDrain, testHistoryPagination,
} from "./delivery-operations-wave-train.mjs";

const handoverCli = fileURLToPath(new URL("release-train-supervisor/scripts/handover-write.mjs", skills));

async function checkRecapTemplates(root, invoke) {
  await write(root, "verification.json", "signed");
  const scaffold = (...flags) => invoke("wave-recap", "--project", "alpha", "--scaffold-record", ...flags);
  const files = JSON.parse(scaffold()).files;
  assert.equal(await read(root, "verification.json"), "signed");
  assert.throws(() => scaffold("--write-recap"), /scaffold-record/);
  assert.throws(() => scaffold("--evidence-root", root), /scaffold-record/);
  assert.ok(files["friction.json"].endsWith("\n"));
  const verification = JSON.parse(files["verification.json"]);
  assert.equal(verification.friction_log.sha256, digest(files["friction.json"]));
  for (const [file, bytes] of Object.entries(files)) await write(root, file, bytes);
  const preview = (...flags) => invoke("wave-recap", "--project", "alpha", "--evidence-root", root,
    "--wave-record", "verification.json", ...flags);
  assert.equal(JSON.parse(preview()).friction.receipt_retries, 0);
  await write(root, "friction.json", '{"events":"private-value"}');
  assert.match(preview("--markdown"), /friction_log.sha256/);
  assert.doesNotMatch(preview(), /private-value/);
  verification.friction_log.sha256 = digest(await read(root, "friction.json"));
  await write(root, "verification.json", JSON.stringify(verification));
  assert.match(preview("--markdown"), /events\[\]: expected an array/);
  await write(root, "verification.json", '{"project":"private-value"}');
  assert.throws(preview, error => {
    assert.match(String(error.stderr), /schema_version.*project.*wave_id.*date.*state.*friction_log\.source.*friction_log\.sha256/s);
    assert.doesNotMatch(String(error.stderr), /private-value/);
    return true;
  });
  const bad = JSON.stringify({ events: ["private-value", null] });
  await write(root, "friction.json", bad);
  verification.friction_log.sha256 = digest(bad);
  await write(root, "verification.json", JSON.stringify(verification));
  const friction = JSON.parse(preview()).friction;
  assert.equal(friction.counts, null);
  for (const output of [JSON.stringify(friction), preview("--markdown")]) {
    assert.match(output, /schema_version.*project.*wave_id.*complete: true.*events\[0\].*events\[1\].*receipt_retry/s);
    assert.doesNotMatch(output, /private-value/);
  }
}

async function analystLaunchCases(t) {
  const { analyzeContribution } = await loadSupervisor("contribution-analyst");
  const home = privateFixtureDirectory(await scratch(t));
  const recordsRoot = privateFixtureDirectory(await scratch(t));
  const executable = path.join(await scratch(t), "synthetic-client");
  await writeFile(executable, "fixture");
  const mcp = path.join(home, "empty-mcp.json");
  const empty = '{"mcpServers":{}}';
  await writeFile(mcp, empty);
  const launch = { runtime: "claude", home, executable, executableSha256: digest("fixture"), configSha256: digest(empty) };
  const wiki = {
    analysisEnvelope: () => Buffer.from("PRIVATE REPORT"),
    reviewAnalysis: (_, pin, bytes) => ({ display: bytes.toString() }),
  };
  const calls = [];
  let result = { status: 0, signal: null, stdout: Buffer.from("reviewed") };
  const original = childProcess.spawnSync;
  t.mock.method(childProcess, "spawnSync", (exe, args, options) => {
    if (exe !== executable) return original(exe, args, options);
    calls.push({ exe, args, options });
    return result;
  });
  const ambient = ["GH_TOKEN", "API_KEY", "ORCA_TERMINAL_ID", "NODE_V8_COVERAGE"];
  for (const key of ambient) {
    const prior = process.env[key];
    t.after(() => {
      if (prior === undefined) delete process.env[key];
      else process.env[key] = prior;
    });
    if (key === "NODE_V8_COVERAGE") delete process.env[key];
    else process.env[key] = "synthetic";
  }
  const seen = new Set();
  function inspect({ runtime, nonce }) {
    assert.ok(!seen.has(nonce));
    seen.add(nonce);
    return {
      runtime, nonce, executableSha256: launch.executableSha256, configSha256: launch.configSha256,
      supported: true, freshSession: true, isolatedProfile: true, externalAuth: true,
      noInheritedHandles: true, immutableLaunch: true, effectiveToolsets: [],
      tools: false, shell: false, writes: false, networkTools: false, credentials: false, dispatch: false,
      routing: false, hooks: false, plugins: false, instructions: false, memory: false, history: false,
      transcripts: false, subprocesses: false,
    };
  }
  const runAnalysis = (overrides = {}, probe = inspect) =>
    analyzeContribution({ wiki, inspect: probe }, { ...launch, ...overrides }, { recordsRoot });
  const manual = { status: "manual" };
  const child = path.join(home, "records");
  await mkdir(child, { mode: 0o700 });
  let envelopes = 0;
  const monitored = { ...wiki, analysisEnvelope() {
    envelopes++;
    return wiki.analysisEnvelope();
  } };
  for (const root of [home, path.dirname(home), child]) {
    assert.deepEqual(analyzeContribution({ wiki: monitored, inspect }, launch, { recordsRoot: root }), manual);
  }
  assert.equal(envelopes, 0);
  assert.equal(calls.length, 0);
  await fs.promises.rmdir(child);
  assert.deepEqual(runAnalysis({ runtime: undefined }), manual);
  assert.deepEqual(runAnalysis({}, null), manual);
  for (const bad of [{ history: undefined }, { memory: true }, { nonce: "old" }, { noInheritedHandles: false },
    { dispatch: true }, { credentials: true }, { hooks: true }, { executableSha256: "wrong" }]) {
    assert.deepEqual(runAnalysis({}, request => ({ ...inspect(request), ...bad })), manual);
  }
  await writeFile(mcp, '{"mcpServers":{"extra":{}}}');
  assert.deepEqual(runAnalysis(), manual);
  await writeFile(mcp, empty);
  assert.equal(calls.length, 0);
  assert.deepEqual(runAnalysis(), { status: "review", display: "reviewed" });
  assert.deepEqual(calls[0].args, ["--print", "--tools", "", "--disable-slash-commands", "--setting-sources",
    "", "--no-session-persistence", "--strict-mcp-config", "--mcp-config", mcp]);
  assert.deepEqual(calls[0].options.env, { HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home });
  await rm(mcp);
  const profile = "toolsets: []\n";
  await writeFile(path.join(home, "config.yaml"), profile);
  launch.runtime = "hermes";
  launch.configSha256 = digest(profile);
  for (const bad of [{ transcripts: true }, { effectiveToolsets: ["shell"] }, { isolatedProfile: false }]) {
    assert.deepEqual(runAnalysis({}, request => ({ ...inspect(request), ...bad })), manual);
  }
  assert.equal(calls.length, 1);
  assert.equal(runAnalysis().status, "review");
  assert.deepEqual(calls[1].args, ["chat", "--oneshot", "--safe-mode", "--toolsets", "none", "--query-file", "-"]);
  assert.deepEqual(calls[1].options.env, { ...calls[0].options.env, HERMES_HOME: home });
  for (const { args, options } of calls) {
    assert.doesNotMatch(JSON.stringify(args), /PRIVATE REPORT/);
    assert.match(options.input.toString(), /PRIVATE REPORT$/);
    assert.equal(options.shell, false);
    assert.deepEqual(options.stdio, ["pipe", "pipe", "ignore"]);
    assert.equal(options.maxBuffer, 65536);
    assert.equal(options.timeout, 60000);
    assert.equal(options.killSignal, "SIGKILL");
  }
  for (const failure of [{ signal: "SIGKILL" }, { status: 1 }, { error: new Error("timeout") },
    { stdout: Buffer.alloc(65537) }]) {
    result = { status: 0, signal: null, stdout: Buffer.from("partial"), ...failure };
    const before = calls.length;
    assert.deepEqual(runAnalysis(), manual);
    assert.equal(calls.length, before + 1);
  }
}

fixtureTest("scoped wave planning reports sibling moves and blocks shared or mixed edits", async t => {
  const { primary, vault, repo, invoke, put, plan } = await waveFixture(t);
  const id = await put("selected");
  const source = "projects/wiki/briefs/later/sibling move.md";
  const target = "projects/wiki/briefs/next/sibling move.md";
  await write(primary, source, "pending");
  gitIn(primary, "add", source);
  commitFixture(primary);
  await rename(path.join(primary, source), path.join(primary, target));
  const scoped = () => plan("--project", "alpha");
  const before = gitIn(primary, "status", "--porcelain");
  const result = scoped();
  assert.deepEqual(recommendedIds(result), [id]);
  const warning = result.readiness.find(row => row.type === "dirty_sibling");
  assert.deepEqual(warning.paths, [source, target]);
  const { wavePlan } = await loadWiki("wiki");
  const linted = wavePlan(vault, { project: "alpha", readinessLint: true, ...offlineOpenSpec(repo) });
  assert.deepEqual(linted.readiness.find(row => row.type === "dirty_sibling"), warning);
  assert.deepEqual(recommendedIds(linted), [id]);
  const text = invoke("wave-plan", "--project", "alpha");
  for (const file of warning.paths) assert.ok(text.includes(file));
  assert.ok(!text.includes(primary));
  assert.equal(gitIn(primary, "status", "--porcelain"), before);
  assert.equal(await read(primary, target), "pending");
  assert.throws(() => plan(), /Wiki primary checkout dirty.*sibling move/);
  gitIn(primary, "add", "--all");
  assert.deepEqual(scoped().readiness[0].paths, [source, target]);
  const staged = gitIn(primary, "write-tree");
  const { waveHandover } = await loadWiki("wiki-wave");
  assert.deepEqual(waveHandover(scoped()).warnings, [warning]);
  assert.throws(() => invoke("reconcile", "--change-id", id),
    error => /Wiki primary checkout dirty.*sibling move/.test(error.stdout));
  await mkdir(path.join(primary, "projects/alpha-other"));
  await write(primary, "projects/alpha-other/PROJECT.md", "# Uncommitted");
  await write(primary, "projects/alpha-other/unknown.md", "unknown");
  assert.throws(scoped, /Wiki primary checkout dirty.*unknown.md/);
  await rm(path.join(primary, "projects/alpha-other/unknown.md"));
  await rm(path.join(primary, "projects/alpha-other/PROJECT.md"));
  await write(primary, "shared.md", "shared");
  assert.throws(scoped, /Wiki primary checkout dirty.*shared.md/);
  await rm(path.join(primary, "shared.md"));
  assert.equal(gitIn(primary, "write-tree"), staged);
  const cross = "projects/alpha/briefs/next/cross.md";
  gitIn(primary, "mv", target, cross);
  assert.throws(scoped, /Wiki primary checkout dirty.*projects\/alpha\/briefs\/next\/cross.md/);
  commitFixture(primary);
  gitIn(primary, "mv", cross, target);
  assert.throws(scoped, /Wiki primary checkout dirty.*cross.md/);
  await write(primary, "projects/alpha/changed.md", "target");
  assert.throws(scoped, /Wiki primary checkout dirty.*changed.md/);
  gitIn(primary, "mv", target, cross);
  assert.throws(() => plan("--project", "wiki"), /Wiki primary checkout dirty.*changed.md/);
});

fixtureTest("linked wiki surfaces private runtime state and gates on both primary checkouts", async (t) => {
  const { root, vault, primary, repo, invoke, put, plan } = await waveFixture(t);
  gitIn(primary, "config", "extensions.worktreeConfig", "true");
  const id = await put("runtime", {}, { lane: "now" });
  const linkedProduct = path.join(root, "linked-product");
  gitIn(repo, "worktree", "add", "-qb", `change/${id}`, linkedProduct);
  const records = path.join(root, "records");
  await mkdir(records, { mode: 0o700 });
  privateFixtureDirectory(records);
  const args = ["--project", "alpha", "--change-id", id, "--records-root", records];
  const liveHead = gitIn(linkedProduct, "rev-parse", "HEAD");
  const state = { worktree_head: liveHead, prs: "7", checks: "verify running", next_action: "Read original check result" };
  const snapshot = gitIn(vault, "status", "--porcelain");
  const cli = path.join(vault, "scripts/wiki.mjs");
  run(process.execPath, [cli, "--root", vault, "runtime-state", ...args], {
    input: JSON.stringify(state), stdio: ["pipe", "pipe", "pipe"],
    env: { ...process.env, LANG: "de_DE.UTF-8", LC_ALL: "de_DE.UTF-8" },
  });
  assert.throws(() => invoke("view", "--project", "alpha", "--records-root", "records"), /must be an absolute path/);
  assert.deepEqual(JSON.parse(await read(records, `changes/${id}/runtime-state.json`)).state, state);
  assert.match(invoke("view", "--project", "alpha", "--records-root", records), /verify running/);
  const report = JSON.parse(invoke("reconcile", "--change-id", id, "--records-root", records, "--json"));
  assert.deepEqual(report.runtime[id], state);
  assert.equal(report.drift, false);
  const { reconcile } = await loadWiki("wiki");
  const repository = { full_name: "team/alpha", html_url: "https://github.com/team/alpha" };
  const pull = { number: 7, state: "open", html_url: `${repository.html_url}/pull/7`,
    head: { ref: `change/${id}`, sha: liveHead, repo: repository }, base: { ref: "main", sha: liveHead, repo: repository } };
  const remote = reconcile(vault, { changeId: id, recordsRoot: records, online: true, githubApi(host, endpoint) {
    assert.equal(host, "github.com");
    if (endpoint === "repos/team/alpha/pulls?state=open&per_page=100") return [[pull]];
    if (endpoint === "repos/team/alpha/pulls/7") return pull;
    assert.fail(endpoint);
  } });
  assert.equal(remote.online, "verified");
  assert.equal(remote.drift, false);
  assert.ok(remote.messages.some((message) => message.includes(`live PR #7 ${id}: ${liveHead}`)));
  assert.equal(gitIn(vault, "status", "--porcelain"), snapshot);
  const doctor = JSON.parse(invoke("doctor", "--json"));
  assert.equal(doctor.agyReadiness.status, "ready");
  assert.ok(doctor.checks.some(({ name, status }) => name === "local:alpha:repo" && status === "ok"));
  const alias = path.join(root, "workspace-alias");
  await symlink(root, alias, process.platform === "win32" ? "junction" : "dir");
  const aliasedVault = path.join(alias, path.basename(vault));
  const aliasReport = JSON.parse(run(process.execPath, [cli, "--root", aliasedVault, "reconcile", "--change-id", id, "--json"]));
  assert.equal(aliasReport.drift, false);
  assert.throws(() => invoke("view", "--project", "alpha", "--records-root", path.join(alias, "records")), /must use its canonical path/);
  gitIn(repo, "branch", "-m", "trunk");
  gitIn(repo, "update-ref", "refs/remotes/origin/trunk", liveHead);
  gitIn(repo, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/trunk");
  assert.doesNotThrow(() => plan("--project", "alpha"));
  assert.match(invoke("reconcile", "--change-id", id), /reconcile ok \(alpha trunk /);
  await write(primary, "dirty.md", "dirty wiki primary");
  assert.throws(() => plan("--project", "alpha"), /Wiki primary checkout dirty/);
  assert.throws(() => invoke("reconcile", "--change-id", id), (error) => /Wiki primary checkout dirty.*dirty.md/.test(error.stdout));
  await rm(path.join(primary, "dirty.md"));
  await write(repo, "dirty.md", "dirty product primary");
  assert.throws(() => plan("--project", "alpha"), /alpha primary checkout dirty.*dirty.md/);
  await rm(path.join(repo, "dirty.md"));
  await rename(linkedProduct, path.join(root, "unregistered-product"));
  assert.throws(() => plan("--project", "alpha"), /alpha stale or orphaned worktree registration/);
});

fixtureTest("wave-recap scopes drift to shipped specs and stages only unique confirmed citations", async (t) => {
  const { root, repo, vault, invoke, put } = await waveFixture(t);
  for (const key of ["alpha", "beta", "other"]) {
    const dir = "openspec/specs/" + key;
    await mkdir(path.join(repo, dir), { recursive: true });
    await write(repo, dir + "/spec.md", "See `src.mjs` and guide.md.\n");
  }
  await write(repo, "src.mjs", "export const active = true;\n");
  await write(repo, "guide.md", "Usage\n");
  gitIn(repo, "add", ".");
  commitFixture(repo);
  const ship = (slug, scope_specs) => put(slug, { scope_specs, lane: "shipped", status: "shipped" },
    { lane: "shipped/2026-01" });
  const shipped_change_ids = [await ship("one", "beta, none, alpha"), await ship("two", "alpha")];
  await ship("unrelated", "other");
  const header = { schema_version: 1, project: "alpha", wave_id: "audit" };
  const log = JSON.stringify({ ...header, events: [], complete: true });
  await write(root, "log.json", log);
  const record = { ...header, date, state: "completed", shipped_change_ids,
    friction_log: { source: "log.json", sha256: digest(log) } };
  const save = () => write(root, "wave.json", JSON.stringify(record));
  await save();
  const recap = (...args) => JSON.parse(invoke("wave-recap", "--project", "alpha",
    "--wave-record", "wave.json", "--evidence-root", root, ...args));
  const { requests } = recap().drift;
  await put("one", { lane: "shipped", status: "shipped" }, { lane: "shipped/2026-01" });
  assert.throws(() => recap(), new RegExp("Missing shipped scope_specs for " + shipped_change_ids[0] +
    ".*scope_specs: none.*comma-separated"));
  await checkRecapTemplates(root, invoke);
  assert.match(invoke("wave-recap", "--help"), /shipped_change_ids automatically enables the drift audit/);
  await ship("one", ["private-scope", "alpha"]);
  assert.throws(() => recap(), error => {
    const message = String(error.stderr);
    assert.ok(message.includes("Invalid shipped scope_specs for " + shipped_change_ids[0]));
    assert.match(message, /comma-separated capability keys.*scope_specs: none/);
    assert.doesNotMatch(message, /private-scope|TypeError|split is not a function/);
    return true;
  });
  await ship("one", "alpha, bad scope");
  assert.throws(() => recap(), /Invalid shipped scope_specs/);
  await ship("one", "beta, none, alpha");
  const duplicate = "projects/alpha/briefs/shipped/2026-02/" + shipped_change_ids[0] + ".md";
  await put("one", { scope_specs: "alpha", lane: "shipped", status: "shipped" }, { lane: "shipped/2026-02" });
  assert.throws(() => recap(), /Missing or ambiguous shipped scope/);
  await rm(path.join(vault, duplicate));
  const remote = gitIn(repo, "remote", "get-url", "origin").trim();
  gitIn(repo, "remote", "set-url", "origin", "https://github.com/team/other.git");
  assert.throws(() => recap(), /Unverified drift audit repository/);
  gitIn(repo, "remote", "set-url", "origin", remote);
  assert.deepEqual(requests.map((r) => r.capability), ["alpha", "beta"]);
  assert.deepEqual(requests[0].paths, ["guide.md", "src.mjs"]);
  assert.equal(recap("--all-specs").drift.requests.length, 3);
  assert.throws(() => recap("--write-recap"), /Incomplete drift coverage/);
  const results = requests.map(({ request_id }) => ({ request_id, findings: [] }));
  const submit = async (...flags) => {
    await write(root, "results.json", JSON.stringify(results));
    return recap("--findings", "results.json", ...flags);
  };
  const later = path.join(vault, "projects/alpha/briefs/later");
  const files = async () => (await readdir(later)).filter((name) => name.endsWith(".md"));
  assert.deepEqual((await submit("--write-briefs")).candidates, []);
  assert.deepEqual(await files(), []);
  const last = results.pop();
  await assert.rejects(submit("--write-briefs"), /Incomplete drift coverage/);
  results.push(last);
  const finding = { key: "disabled", type: "spec-ahead", confirmed: true,
    summary: "Missing disable option\nThe default is active.\r\nNo override exists.",
    citations: [requests[0].spec + ":1", "../src.mjs:1"] };
  results[0].findings.push(finding);
  await assert.rejects(submit("--write-briefs"), /Invalid drift citation/);
  finding.citations[1] = "src.mjs:1";
  const [spec, implementation] = finding.citations;
  for (const [invalid, error] of [
    [{ type: "unknown" }, /Invalid drift finding/],
    [{ key: "Bad Key" }, /Invalid drift finding/],
    [{ citations: [spec] }, /requires spec and implementation/],
    [{ citations: [implementation] }, /requires spec and implementation/],
    [{ citations: [spec, "src.mjs:2"] }, /Invalid drift citation/],
  ]) {
    results[0].findings[0] = { ...finding, ...invalid };
    await assert.rejects(submit("--write-briefs"), error);
  }
  const accepted = [
    "A / B", "~5 items", "returns /api/x", "see docs/delivery-operations.md",
    "see https://example.com/spec", "bump @types/node", "the username field is ignored", "account: missing",
    "A \\ B", "Use ~ here", "See /opt/build", "node admin dev", "login: missing", "user: missing",
  ];
  try {
    accepted.push("Ordinary word " + userInfo().username);
  } catch (error) {
    if (error.code !== "ERR_SYSTEM_ERROR") throw error;
    t.diagnostic("No OS account entry available for the account-name example");
  }
  results[0].findings = accepted.map((summary) => ({ ...finding, confirmed: false, summary }));
  assert.deepEqual((await submit()).drift.findings.map((item) => item.summary), accepted);
  results[0].findings = [];
  const rejected = [
    path.win32.join("C:", "Users", "x", "repo"), path.posix.join("d:", "work"), "\\\\server\\share",
    "/Users/alice/x", "/home/bob/x", "/root/.ssh", "~/notes", "~\\notes",
    "$HOME/x", "${HOME}", "$env:USERPROFILE", "%USERPROFILE%", "%HOMEPATH%", "$USER", "%USERNAME%",
    "username: alice", "user_name=alice", "OneDrive/private", "Address 192.0.2.1",
  ];
  for (const summary of rejected) {
    results[0].findings[0] = { ...finding, confirmed: false, summary };
    await assert.rejects(submit("--write-recap", "--write-briefs"), (error) =>
      error.message.includes("Unsafe drift summary. Remove private paths, usernames and sensitive data.") &&
      !error.message.includes(summary));
  }
  results[0].findings[0] = { ...finding, confirmed: false, summary: "~/notes" };
  await assert.rejects(submit(), /Unsafe drift summary/);
  assert.equal(await exists(path.join(vault, "logs/wave-recaps/alpha/audit.json")), false);
  results[0].findings[0] = finding;
  for (const lane of ["now", "next", "later"]) {
    const relative = `projects/alpha/briefs/${lane}/broken.md`;
    const broken = path.join(vault, relative);
    await writeFile(broken, lane === "now" ? "No metadata\n" : "---\nunclosed\n");
    await assert.rejects(submit("--write-briefs"), (error) => {
      assert.equal(error.stderr.trim(), `Cannot verify drift duplicates in ${lane}: ${relative}`);
      return true;
    });
    await rm(broken);
    assert.deepEqual(await files(), []);
  }
  results[0].findings.push(finding, { ...finding, key: "maybe", confirmed: false });
  assert.equal((await submit()).candidates.length, 1);
  assert.deepEqual(await files(), []);
  const final = await submit("--write-recap", "--write-briefs");
  assert.equal(final.provisional_hints.length, 0);
  assert.deepEqual(JSON.parse(await read(vault, "logs/wave-recaps/alpha/audit.json")), final);
  const [name] = await files();
  assert.match(await read(later, name), /drift_key: alpha\/disabled/);
  assert.equal(note(await read(later, name)).data.scope_specs, "alpha");
  assert.match(await read(later, name), /^> Missing disable option\n> The default is active\.\n> No override exists\.$/m);
  for (const lane of ["later", "next", "now"]) {
    if (lane !== "later") {
      const target = path.join(later, "..", lane, name);
      await rename(path.join(later, "..", lane === "next" ? "later" : "next", name), target);
      await writeFile(target, (await readFile(target, "utf8")).replace(/lane: .*/, "lane: " + lane));
    }
    record.wave_id = "audit-" + lane;
    await save();
    await assert.rejects(submit("--write-briefs"), /Unexpected drift response/);
    recap().drift.requests.forEach(({ request_id }, i) => { results[i].request_id = request_id; });
    await submit("--write-briefs");
    assert.equal((await files()).length, lane === "later" ? 1 : 0);
  }
  await t.test("a review-gate brief ships without adding a drift request", async () => {
    const { writeWaveRecap } = await loadWiki("wiki-wave-recap");
    const slug = "review-visual-check";
    const change_id = slug + "-01arz3ndektsv4rrffq69g5fav";
    const candidate = {
      slug, change_id, kind: "review_gate_visual-check", gate_id: "visual-check", gate: "full-delivery",
      status: "brief", count: 1, detail: "Review the visual check.",
      evidence: [{ change_id: shipped_change_ids[0], sha256: digest(log) }],
    };
    writeWaveRecap(vault, { ...record, evidence: record.friction_log, candidates: [candidate] }, { writeBriefs: true });
    const file = change_id + ".md";
    const draft = note(await read(later, file));
    assert.equal(draft.data.review_gate_key, candidate.gate_id);
    assert.equal(draft.data.scope_specs, "none");
    assert.equal(draft.data.drift_key, undefined);
    draft.data.lane = draft.data.status = "shipped";
    await write(vault, "projects/alpha/briefs/shipped/2026-01/" + file, markdown(draft));
    await rm(path.join(later, file));
    record.shipped_change_ids = [change_id];
    await save();
    assert.deepEqual(recap().drift.requests, []);
  });
  assert.equal(gitIn(repo, "status", "--porcelain"), "");
});

fixtureTest("wave-plan finds a safe pair when the top single overlaps all other candidates", async (t) => {
  const { plan, put } = await waveFixture(t);
  const top = await put("top", { priority: 2, scope_paths: "src" });
  const b = await put("b", { priority: "unranked", updated: null });
  const a = await put("a", { updated: null });
  const result = plan();
  assert.equal(result.topSingle.changeId, top);
  assert.deepEqual(recommendedIds(result), [a, b]);
  assert.equal(blockersFor(result, top).length, 2);
});

fixtureTest("wave-plan verifies prerequisites, rejects cycles and ambiguous identities, and reports empty targets", async (t) => {
  const { vault, plan, put, id } = await waveFixture(t);
  const empty = plan("--emit-prompt");
  assert.equal(empty.recommendation.mode, "empty");
  assert.match(empty.nextHint, /wiki-delivery-sync.*brief-new/);
  assert.match(empty.recommendation.reason, /next lane is empty/i);
  assert.equal(empty.topSingle, null);
  assert.match(empty.prompt, /^3\. Inspect/m);
  assert.doesNotMatch(empty.prompt, /^[12]\./m);
  const first = await put("first", { depends_on: id("second") });
  assert.match(plan().nextHint, /wiki-delivery-sync.*blockers/);
  const second = await put("second", { depends_on: id("first") });
  const self = await put("self", { depends_on: id("self") });
  const unknown = await put("unknown", { depends_on: id("missing") });
  const linkBody = (project) => `## Dependencies\n- [[projects/${project}/briefs/shipped/2026-01/${id("missing")}.md]]\n`;
  const linked = await put("linked", {}, { body: linkBody("alpha") });
  const foreign = await put("foreign", { depends_on: id("missing") }, { body: linkBody("other") });
  const mistyped = await put("mistyped", {}, { body: `## Prerequisites\n\n- [[${id("missing")}i|Typo]]\n` });
  const suffixed = await put("suffixed", {}, { body: `## Dependencies\n\n- [[path/${id("missing")}-draft.md#Scope]]\n` });
  const bad = await put("bad", { depends_on: "not-an-id" });
  const invalid = await put("invalid", { scope_paths: "../private" });
  const closed = await put("closed", { status: "blocked" });
  const duplicate = await put("duplicate");
  await put("duplicate", {}, { lane: "parked" });
  const identity = await put("moved", { project: "different" });
  const wrongType = await put("an-activity", { type: "log-entry" });
  const allBlocked = plan("--emit-prompt");
  assert.deepEqual(recommendedIds(allBlocked), []);
  assert.match(allBlocked.recommendation.reason, /all next briefs are blocked/i);
  assert.doesNotMatch(allBlocked.prompt, /^[12]\./m);
  assert.match(blockersFor(allBlocked, first)[0].detail, new RegExp(second));
  assert.match(blockersFor(allBlocked, second)[0].detail, new RegExp(first));
  assert.equal(blockersFor(allBlocked, self)[0].type, "self_dependency");
  assert.match(blockersFor(allBlocked, unknown)[0].detail, /no verified shipped brief/);
  assert.match(blockersFor(allBlocked, linked)[0].detail, /section "dependencies"/);
  assert.match(blockersFor(allBlocked, bad)[0].detail, /Invalid depends_on/);
  assert.match(blockersFor(allBlocked, invalid)[0].detail, /Unsafe scope path/);
  assert.equal(blockersFor(allBlocked, closed)[0].type, "brief_status");
  assert.match(blockersFor(allBlocked, duplicate)[0].detail, /Duplicate active brief/);
  assert.equal(blockersFor(allBlocked, identity)[0].type, "brief_identity");
  assert.match(blockersFor(allBlocked, wrongType)[0].detail, /type: brief/);
  assert.equal(blockersFor(allBlocked, mistyped)[0].type, "unresolved_prerequisite");
  assert.match(blockersFor(allBlocked, suffixed)[0].detail, /-draft\.md/);

  const shipped = { status: "shipped", lane: "shipped", shipped_date: date, shipped_commit: "a".repeat(40),
    receipt_sha256: "b".repeat(64), summary: "Shipped fixture prerequisite" };
  for (const [field, value] of [
    ["shipped_date", "2026-02-31"], ["shipped_commit", "pending"], ["receipt_sha256", "pending"],
    ["shipped_commit", null], ["receipt_sha256", null], ["type", "log-entry"],
  ]) {
    const lane = field === "shipped_date" ? "shipped/2026-02" : "shipped/2026-01";
    await put("missing", { ...shipped, [field]: value }, { lane });
    const invalidEvidence = plan();
    for (const dependent of [linked, unknown]) {
      assert.match(blockersFor(invalidEvidence, dependent)[0].detail, /no verified shipped brief/, field);
    }
    await rm(path.join(vault, "projects/alpha/briefs", lane, `${id("missing")}.md`));
  }
  await put("missing", { ...shipped, receipt_sha256: "none", shipped_commit: "abc1234" }, { lane: "shipped/2026-01" });
  assert.deepEqual(recommendedIds(plan()), [linked, unknown]);
  const shippedId = await put("missing", shipped, { lane: "shipped/2026-01" });
  const verified = plan();
  assert.deepEqual(recommendedIds(verified), [linked, unknown]);
  assert.equal(blockersFor(verified, suffixed)[0].type, "unresolved_prerequisite");
  assert.match(blockersFor(verified, foreign)[0].detail, /unresolved prerequisite link "projects\/other\//);
  await put("missing", { ...shipped, shipped_date: "2026-02-01" }, { lane: "shipped/2026-02" });
  assert.deepEqual(recommendedIds(plan()), []);
  await rm(path.join(vault, "projects/alpha/briefs/shipped/2026-02", `${shippedId}.md`));
  await put("missing", {}, { lane: "now" });
  assert.deepEqual(recommendedIds(plan()), []);
});

fixtureTest("waveNextHint offers a train only for a single non-wiki project", async () => {
  const { waveNextHint } = await loadWiki("wiki-wave");
  for (const [projects, expected] of [
    [["wiki", "wiki"], "release-train-supervisor for one manual wave."],
    [["alpha", "beta"], "release-train-supervisor to review one cross-project wave."],
    [["alpha", "alpha"], "release-train-supervisor for one wave or wave-train alpha for a bounded train."],
  ]) {
    const briefs = projects.map(project => ({ project }));
    assert.equal(waveNextHint({ mode: "parallel", briefs }), expected, projects.join(", "));
  }
});

fixtureTest("waveNextHint distinguishes full capacity from readiness blockers", async () => {
  const { waveNextHint } = await loadWiki("wiki-wave");
  const monitor = "release-train-supervisor to monitor active Drivers until a slot is free.";
  const inspect = "wiki-delivery-sync to inspect readiness blockers before selecting work.";
  const limit = { blockers: [{ type: "driver_limit" }] };
  const blocked = { blockers: [{ type: "project_check_failed" }] };
  for (const [excluded, expected] of [
    [[], monitor],
    [[limit], monitor],
    [[limit, blocked], inspect],
  ]) {
    assert.equal(waveNextHint({ mode: "empty", briefs: [], availableSlots: 0, excluded }), expected);
  }
});

fixtureTest("wave-plan explains incomplete metadata and overlap-only sequential fallback", async (t) => {
  const { plan, put, vault } = await waveFixture(t);
  const a = await put("a", { priority: 2 });
  const single = plan();
  assert.equal(single.recommendation.mode, "sequential");
  assert.ok(single.nextHint.includes("openspec-delivery " + a));
  const { waveNextHint } = await loadWiki("wiki-wave");
  assert.equal(waveNextHint({ ...single.recommendation, mode: "single" }), single.nextHint);
  const b = await put("b", { depends_on: null });
  const c = await put("c", { scope_paths: null });
  const result = plan("--emit-prompt");
  assert.deepEqual(recommendedIds(result), [a]);
  assert.equal(result.recommendation.mode, "sequential");
  assert.match(result.nextHint, /wiki-delivery-sync.*blockers/);
  assert.match(result.prompt, /missing depends_on/);
  assert.match(result.prompt, /no extractable scope/);
  assert.equal(blockersFor(result, b)[0].type, "missing_dependencies");
  assert.equal(blockersFor(result, c)[0].type, "unknown_scope");
  await put("b", { scope_paths: "src/a.mjs" });
  await rm(path.join(vault, "projects/alpha/briefs/next", `${c}.md`));
  const overlap = plan("--emit-prompt");
  assert.deepEqual(recommendedIds(overlap), [a]);
  assert.match(overlap.recommendation.reason, /No pair passed overlap-check/);
  assert.match(overlap.prompt, /src\/a.mjs.*overlaps/);
  const scope = "## Scope\n- `src/a.mjs`\n- `src/shared/*.mjs`\n";
  await put("b", { scope_paths: "src/shared/b.mjs" });
  await put("a", { priority: 2, scope_paths: null }, { body: scope });
  const unresolved = plan("--emit-prompt");
  assert.deepEqual(recommendedIds(unresolved), [a]);
  assert.equal(unresolved.recommendation.mode, "sequential");
  assert.doesNotMatch(unresolved.prompt, /Prepare .* dispatch/);
  assert.match(unresolved.prompt, /unresolved scope token "src\/shared\/\*\.mjs"/);
  await put("a", { priority: 2, scope_paths: "src/a.mjs" }, { body: scope });
  assert.equal(plan().recommendation.mode, "parallel");
  await put("a", { priority: 2, scope_paths: "src/spec.md", scope_specs: "delivery-wiki" }, {
    body: "## Scope\n- `./src/spec.md`\n- `openspec/specs/delivery-wiki/spec.md#Purpose`\n",
  });
  assert.equal(plan().recommendation.mode, "parallel");
});

fixtureTest("wave-plan is read-only across both roots in all output and error modes", async (t) => {
  const { root, vault, repo, cli, put } = await waveFixture(t);
  const a = await put("a", { github_issue: "https://github.com/team/alpha/issues/7" });
  const { preload, calls } = await setupProviderProbe(root);
  const invoke = (...args) => run(process.execPath, [...preload, cli, "--root", vault, ...args]);
  gitIn(vault, "add", "projects");
  const before = await Promise.all([snapshotFiles(vault), snapshotFiles(repo)]);
  assert.match(invoke("wave-plan"), new RegExp(a));
  assert.match(invoke("wave-plan", "--json"), new RegExp(a));
  assert.match(invoke("wave-plan", "--emit-prompt"), /Zero-Prompt Wave Decision Card/);
  assert.match(invoke("wave-plan", "--help"), /--max-drivers.*--json.*--emit-prompt/);
  assert.match(invoke("--help"), /wave-plan/);
  for (const limit of ["0", "-1", "2.5", "bad", "9007199254740992"]) {
    assert.throws(() => invoke("wave-plan", `--max-drivers=${limit}`), /positive safe integer/);
  }
  assert.throws(() => invoke("wave-plan", "--project", "missing"), /Unknown project/);
  assert.doesNotThrow(() => invoke("wave-plan", "--online"));
  assert.throws(() => invoke("wave-plan", "extra"), /takes no positional arguments/);
  for (const option of ["--emit-prompt", "--max-drivers=2"]) {
    assert.throws(() => invoke("brief-ship", "--project", "alpha", "--change-id", a, "--summary", "Fixture",
      "--commit", "abc1234", option), /is only supported by wave-plan/);
  }
  assert.deepEqual(await Promise.all([snapshotFiles(vault), snapshotFiles(repo)]), before);
  gitIn(repo, "remote", "set-url", "origin", "https://github.com/team/wrong.git");
  assert.throws(() => invoke("wave-plan", "--project", "alpha", "--json"), /primary checkout binding is missing or unverified/);
  assert.equal(await exists(calls), false, "planning makes no provider CLI calls");
});

fixtureTest("Supervisor wave selection preserves the recommendation and gates all launches", async (t) => {
  const skill = await readFile(new URL("release-train-supervisor/SKILL.md", skills), "utf8");
  const [wave] = skill.split("## 2. Present a Zero-Prompt Wave Decision Card")[1].split("## 3.");
  assert.match(wave, /operator asks to plan the next wave, or when resuming with an empty[\s\S]*?wave-plan --project <name> --json/);
  assert.match(wave, /Keep a safe wave of A\s+and B when excluded C overlaps A/);
  assert.match(wave, /sequential recommendation and its\s+blocker when the planner reports sequential mode/);
  assert.match(wave, /next lane is empty or all entries are blocked[\s\S]*?only option 3 with no selectable dispatch\s+target/);
  assert.match(wave, /single digit selects an available option on the current card/);
  assert.match(wave, /read back the current lanes[\s\S]*?Obtain explicit confirmation and verify each\s+applicable phase grant before launch/);
  assert.match(wave, /either dispatch option, compare each selected brief with every active Driver's\s+`briefs\/now\/` brief in the same project using `overlap-check`/);
  assert.match(wave, /active scope cannot be verified,[\s\S]*?show the blockers and present a refreshed card/);
  assert.match(wave, /carry no dispatch or promotion authority/);
  await t.test("contribution analyst admits only fresh, tool-free and history-free launches", analystLaunchCases);
});

async function checkHandoverSchemas(t) {
  const cwd = await scratch(t);
  const query = (...args) => JSON.parse(run(process.execPath, [handoverCli, ...args], { cwd }));
  const schemas = query("--schema");
  const { handoverSchemas } = await loadSupervisor("handover-write");
  assert.deepEqual(schemas, handoverSchemas());
  for (const kind of ["driver", "decision"]) {
    assert.deepEqual(query("describe", "--kind", kind, "--json"), schemas[kind]);
  }
  assert.deepEqual(schemas.driver.properties.state.enum, ["working", "blocked", "ready", "completed"]);
  assert.deepEqual(schemas.decision.properties.action.enum,
    ["approve", "approve-and-run", "finish", "retry", "disposition", "stop"]);
  assert.equal(schemas.decision.freshness.defaultSeconds, 360);
  assert.equal(schemas.decision.freshness.maxSeconds, 86400);
  assert.deepEqual(schemas.decision.required, ["schema_version", "change_id", "decision_id", "action", "issued_at"]);
  assert.deepEqual(schemas.decision.properties.grants.optional,
    ["max_packets", "budget_usd", "change_cap_usd", "reviewer_host_config", "reviewer_configuration_sha256"]);
}

async function checkOfflineQueries(t) {
  const cwd = privateFixtureDirectory(await scratch(t));
  const guard = `
    import fs from "node:fs";
    import child from "node:child_process";
    import { syncBuiltinESMExports } from "node:module";
    const deny = () => { console.trace(); process.exit(91); };
    for (const key of ["spawn", "spawnSync", "exec", "execSync", "execFile", "execFileSync", "fork"]) child[key] = deny;
    const open = fs.openSync;
    fs.openSync = (file, flags) => flags === "r" && String(file).endsWith(".mjs") ? open(file, flags) : deny();
    for (const key of ["writeFileSync", "renameSync", "linkSync", "unlinkSync", "lstatSync"]) fs[key] = deny;
    syncBuiltinESMExports();
    const NativeDate = Date;
    globalThis.Date = class extends NativeDate {
      static now = deny;
      constructor(...args) {
        if (!args.length) deny();
        super(...args);
      }
    };
    process.env = new Proxy(process.env, {
      get(env, key) {
        if (/TOKEN|PASSWORD|CREDENTIAL|HERDR|RECORDS|GITHUB/i.test(String(key))) deny();
        return env[key];
      }
    });
  `;
  const preload = "data:text/javascript;base64," + Buffer.from(guard).toString("base64");
  const invoke = args => childProcess.spawnSync(process.execPath, ["--import", preload, handoverCli, ...args],
    { cwd, encoding: "utf8", env: { PATH: "", SystemRoot: process.env.SystemRoot } });
  const dir = path.join(cwd, exampleId);
  await mkdir(dir, { mode: 0o700 });
  await write(dir, "driver-handover.json", "original");
  const live = ["--records-dir", cwd, "--change-id", exampleId];
  const queries = [["--schema"], ...["driver", "decision"].flatMap(kind =>
    [["--template", kind], ["describe", "--kind", kind, "--json"]])];
  for (const query of queries) {
    const result = invoke(query);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), JSON.parse(run(process.execPath, [handoverCli, ...query])));
    for (const flags of [["--json", "{}"], ["--read-decision"], ["--report-herdr"], ["--herdr-adapter", "core"]]) {
      for (const args of [[...query, ...live, ...flags], [...live, ...flags, ...query]]) {
        const failed = invoke(args);
        assert.equal(failed.status, 1, args.join(" "));
        assert.equal(failed.stdout, "");
      }
    }
  }
  for (const args of [["--template", "unknown"], ["--schema", "--schema"], ["--schema", "--template", "driver"],
    ["describe", "--kind", "driver"], ["describe", "--kind", "unknown", "--json"]]) {
    assert.equal(invoke(args).status, 1);
  }
  assert.equal(await read(dir, "driver-handover.json"), "original");
  assert.deepEqual(await readdir(dir), ["driver-handover.json"]);
}

async function checkTemplates(t) {
  const { validStructure } = await loadSupervisor("handover-write");
  const template = kind => JSON.parse(run(process.execPath, [handoverCli, "--template", kind]));
  const driver = template("driver");
  const decision = template("decision");
  assert.equal(driver.state, "working");
  assert.equal(decision.action, "stop");
  assert.equal(decision.grants, undefined);
  assert.equal(validStructure("driver", driver), true);
  assert.equal(validStructure("decision", decision), true);
  const planCommit = "a".repeat(40);
  const planDigest = "d".repeat(64);
  const freeze = { ...driver, change_id: exampleId, stage: "freeze-ready", head: planCommit, planCommit, planDigest };
  const root = privateFixtureDirectory(await scratch(t));
  const dir = path.join(root, exampleId);
  await mkdir(dir, { mode: 0o700 });
  const base = [handoverCli, "--records-dir", root, "--change-id", exampleId];
  const publish = value => run(process.execPath, [...base, "--json", JSON.stringify(value)]);
  publish(freeze);
  for (const patch of [{ state: "done" }, { head: null }, { planDigest: undefined }, { change_id: driver.change_id },
    { gates: { test: "ok" } }, { pr: { number: 1, url: "invalid" } }, { stage: "shipped" }]) {
    assert.throws(() => publish({ ...freeze, ...patch }), /handover|plan|Shipped/);
  }
  assert.deepEqual(JSON.parse(await read(dir, "driver-handover.json")), freeze);
  const approval = { ...decision, change_id: exampleId, issued_at: "2026-01-01T00:00:00Z",
    action: "approve-and-run", planCommit, planDigest };
  const check = async (value, ms = 0, ...options) => {
    await write(dir, "supervisor-decision.json", JSON.stringify(value));
    const at = new Date(Date.parse(approval.issued_at) + ms).toISOString();
    return JSON.parse(run(process.execPath, [...base, "--read-decision", "--at", at,
      ...(options.length ? options : ["--stage", "freeze-ready", "--plan-commit", planCommit,
        "--plan-digest", planDigest])])).status;
  };
  for (const ms of [0, 360000]) assert.equal(await check(approval, ms), "current");
  for (const ms of [-1, 360001]) assert.equal(await check(approval, ms), "stale");
  for (const patch of [{ planCommit: undefined }, { action: "run" }, { grants: { maxRounds: 4 } },
    { grants: { budget_usd: 2, change_cap_usd: 1 } }, { grants: { reviewer_host_config: root } }]) {
    assert.equal(await check({ ...approval, ...patch }), "invalid");
  }
  for (const patch of [{ change_id: decision.change_id }, { stage: "other" }, { planCommit: "b".repeat(40) }]) {
    assert.equal(await check({ ...approval, ...patch }, -1), "mismatch");
  }
  const finish = { ...decision, issued_at: approval.issued_at, change_id: exampleId, action: "finish" };
  assert.equal(await check(finish), "invalid");
  finish.candidate = planCommit;
  assert.equal(await check(finish), "mismatch");
  const expected = ["--stage", "finish-ready", "--candidate", planCommit, "--max-age-seconds"];
  assert.equal(await check(finish, 86400000, ...expected, "86400"), "current");
  for (const age of ["0", "1.5", "86401"]) {
    await assert.rejects(check(finish, 0, ...expected, age), /age/);
  }
}

fixtureTest("Driver handover CLI validates before atomic replacement and reads decisions as data", async (t) => {
  await t.test("Offline handover queries describe both installed validators", checkHandoverSchemas);
  await t.test("Offline handover queries forbid live access and mixed modes", checkOfflineQueries);
  await t.test("Offline handover templates are inert and preserve contextual checks", checkTemplates);
  const root = privateFixtureDirectory(await scratch(t));
  const dir = path.join(root, exampleId);
  await mkdir(dir, { mode: 0o700 });
  const args = [handoverCli, "--records-dir", root, "--change-id", exampleId];
  const head = "a".repeat(40);
  const planDigest = "b".repeat(64);
  const input = {
    schema_version: 1, change_id: exampleId, state: "blocked", stage: "freeze-ready", head,
    planCommit: head, planDigest, packets: { completed: 1, total: 1 }, gates: { test: "pass" },
    pr: null, blocker: "Awaiting a decision", next_action: "Read Supervisor decision",
    updated_at: "2026-01-12T12:00:00Z",
  };
  const publish = (record) => run(process.execPath, [...args, "--json", JSON.stringify(record)]);
  await t.test("Relay authority matches the plan and survives no publication drift", async () => {
    const { admitRelay, publishRelay } = await loadSupervisor("handover-write");
    const decision = { schema_version: 1, change_id: exampleId, decision_id: "bound", action: "approve-and-run",
      issued_at: "2026-01-12T12:01:00Z", planCommit: head, planDigest };
    const now = Date.parse(decision.issued_at);
    const proof = { ...decision, stage: input.stage, head, execution: true, approved: true, revoked: false,
      expires_at: "2026-01-12T12:15:00Z", remaining: true, reference: "approval", grantReference: "local" };
    admitRelay(decision, input, proof, now);
    for (const patch of [{ execution: false }, { revoked: true }, { planDigest: digest("wrong") },
      { grantReference: "approval" }, { change_id: "other" }, { remaining: false }]) {
      assert.throws(() => admitRelay(decision, input, { ...proof, ...patch }, now));
    }
    for (const time of [now - 1, now + 360001]) assert.throws(() => admitRelay(decision, input, proof, time));
    let calls = 0;
    assert.throws(() => publishRelay(root, decision, () => {
      if (++calls === 2) throw new Error("expired");
    }), /expired/);
    assert.equal(fs.existsSync(path.join(dir, "supervisor-decision.json")), false);
    assert.throws(() => publishRelay(root, decision, () => {}));
  });
  const decision = (at = "2026-01-12T12:01:00Z", digest = planDigest) => JSON.parse(run(process.execPath, [
    ...args, "--read-decision", "--at", at, "--max-age-seconds", "180", "--stage", "freeze-ready",
    "--plan-commit", head, "--plan-digest", digest,
  ]));
  assert.equal(decision().status, "missing");
  publish(input);
  const original = await read(dir, "driver-handover.json");
  assert.deepEqual(JSON.parse(original), input);
  await t.test("handover diagnostics name only trusted fields and distinguish incomplete pairs", () => {
    for (const [patch, message] of [
      [{ state: "private-value" }, "Invalid handover field: state"],
      [{ head: undefined }, "Missing handover field: head"],
      [{ gates: { test: "private-value" } }, "Invalid handover field: gates"],
      [{ pr: { number: 0 } }, "Invalid handover field: pr"],
      [{ planDigest: "private-value" }, "Invalid handover field: planDigest"],
      [{ planCommit: undefined }, "Incomplete handover pair: planCommit and planDigest"],
      [{ "private-key": "private-value" }, "Unknown handover field"],
    ]) {
      const result = childProcess.spawnSync(process.execPath, [...args, "--json", JSON.stringify({ ...input, ...patch })],
        { encoding: "utf8" });
      assert.equal(result.status, 1);
      assert.equal(result.stdout, "");
      assert.equal(result.stderr.trim(), `handover-write: ${message}`);
    }
  });
  assert.throws(() => publish({ ...input, state: "completed", stage: "shipped" }), /pages_parity/);
  assert.throws(() => publish({ ...input, packets: { completed: 2, total: 1 } }), /packets/);
  assert.equal(await read(dir, "driver-handover.json"), original);
  assert.deepEqual(await readdir(dir), ["driver-handover.json"]);
  publish({ ...input, state: "completed", stage: "shipped", gates: { pages_parity: "pass", local_sync: "pass" } });
  assert.equal(JSON.parse(await read(dir, "driver-handover.json")).blocker, null);

  const approved = {
    schema_version: 1, change_id: exampleId, decision_id: "example-approval", action: "approve-and-run",
    planCommit: head, planDigest, summary: "Literal ${shell-like syntax}", issued_at: input.updated_at,
    grants: { max_packets: 5, budget_usd: 20, change_cap_usd: 25 },
  };
  await write(dir, "supervisor-decision.json", JSON.stringify(approved));
  assert.deepEqual(decision().decision, approved);
  assert.equal(decision("2026-01-12T12:04:00Z").status, "stale");
  assert.equal(decision(undefined, "c".repeat(64)).status, "mismatch");
  await write(dir, "supervisor-decision.json", JSON.stringify({ ...approved, instructions: ["unexpected"] }));
  assert.equal(decision().status, "invalid");
  await write(dir, "supervisor-decision.json", JSON.stringify(approved).replace('"action":', '"action":"stop","action":'));
  assert.equal(decision().status, "invalid");

  const outside = path.join(root, "outside");
  await mkdir(outside, { mode: 0o700 });
  await write(outside, "handover.json", original);
  await rename(path.join(dir, "driver-handover.json"), path.join(dir, "saved.json"));
  await symlink(path.join(outside, "handover.json"), path.join(dir, "driver-handover.json"));
  assert.throws(() => publish(input), /regular file/);
  assert.equal(await read(outside, "handover.json"), original);
  assert.throws(() => run(process.execPath, [handoverCli, "--records-dir", root, "--change-id", "../outside", "--read-decision"]), /change ID/);
});

fixtureTest("Windows handover retries verify staged identity and bytes before publication",async(t)=>{
  const {publishHandover}=await import(new URL("release-train-supervisor/scripts/handover-write.mjs",skills));
  const root=privateFixtureDirectory(await scratch(t));
  const directory=path.join(root,exampleId);
  await mkdir(directory,{mode:0o700});
  const final=path.join(directory,"driver-handover.json");
  const record={schema_version:1,change_id:exampleId,state:"working",stage:"implementing",head:"a".repeat(40),
    packets:{completed:0,total:0},gates:{},pr:null,blocker:null,next_action:"Implement",updated_at:"2026-01-12T12:00:00Z"};
  publishHandover(root,exampleId,record);
  const original=await readFile(final);
  const abandoned = path.join(directory, ".driver-handover-00000000-0000-4000-8000-000000000001.tmp");
  fs.linkSync(final, abandoned);
  publishHandover(root, exampleId, record);
  assert.equal(await exists(abandoned), false);
  assert.equal((await lstat(final)).nlink, 1);
  const next={...record,state:"ready",stage:"finish-ready",next_action:"Report"};
  const busy=Object.assign(new Error("locked"),{code:"EPERM"});
  for(const change of ["replace-inode","modify-bytes"]) {
    let staging, attempts=0, changed;
    assert.throws(()=>publishHandover(root,exampleId,next,{
      platform:"win32",
      rename(source){staging=source;attempts++;throw busy;},
      wait(){
        const bytes=fs.readFileSync(staging);
        if(change==="replace-inode"){
          fs.renameSync(staging,path.join(directory,"old-staging"));
          changed=bytes;
        }else{
          changed=Buffer.from(bytes);
          changed[0]=0;
        }
        fs.writeFileSync(staging,changed);
      },
    }),/Staged handover identity or bytes changed/);
    assert.equal(attempts,1);
    assert.deepEqual(await readFile(staging),changed);
    assert.deepEqual(await readFile(final),original);
  }
  let attempts=0;
  publishHandover(root,exampleId,next,{platform:"win32",wait(){assert.deepEqual(fs.readFileSync(final),original);},
    rename(from,to){if(++attempts===1)throw busy;fs.renameSync(from,to);}});
  assert.equal(attempts,2);
  assert.deepEqual(JSON.parse(await readFile(final,"utf8")),next);
});

fixtureTest("POSIX handovers bind a legacy records-root alias to its private canonical directory",
  { skip: process.platform === "win32" }, async t => {
    const { publishHandover } = await loadSupervisor("handover-write");
    const root = await scratch(t);
    const records = path.join(root, "records");
    const alias = path.join(root, "alias");
    await mkdir(path.join(records, exampleId), { recursive: true, mode: 0o700 });
    await symlink(records, alias);
    const record = { schema_version: 1, change_id: exampleId, state: "working", stage: "implementing",
      head: "a".repeat(40), packets: { completed: 0, total: 0 }, gates: {}, pr: null, blocker: null,
      next_action: "Implement", updated_at: "2026-01-12T12:00:00Z" };
    publishHandover(alias, exampleId, record);
    assert.deepEqual(JSON.parse(await readFile(path.join(records, exampleId, "driver-handover.json"), "utf8")), record);
  });

fixtureTest("Driver handover reports only to the same qualified Herdr pane and preserves native ownership", { skip: process.platform === "win32" }, async (t) => {
  const root = await scratch(t);
  const dir = path.join(root, exampleId);
  await mkdir(dir, { mode: 0o700 });
  const mock = path.join(root, "herdr");
  await writeFile(mock, [
    "#!/usr/bin/env node",
    'import { readFileSync, appendFileSync } from "node:fs";',
    'const args = process.argv.slice(2);',
    'if (JSON.parse(readFileSync(process.env.fixture_handover)).state !== "blocked") process.exit(6);',
    'appendFileSync(process.env.fixture_calls, JSON.stringify(args) + "\\n");',
    'const mode = process.env.fixture_owner;',
    'const pane = { pane_id: mode === "mismatch" ? "w2:p3" : "w1:p2", terminal_id: "fixture-terminal" };',
    'if (args[0] === "agent" && mode === "unknown") { console.error("{}"); process.exitCode = 1; }',
    'else if (args[0] === "agent" && mode === "plain") { console.error(JSON.stringify({ error: { code: "agent_not_found" } })); process.exitCode = 1; }',
    'else if (args[0] === "agent") console.log(JSON.stringify({ result: { agent: { ...pane, agent: mode } } }));',
    'else if (args[1] === "get") console.log(JSON.stringify({ result: { pane } }));',
  ].join("\n"), { mode: 0o700 });
  const record = {
    schema_version: 1, change_id: exampleId, state: "blocked", stage: "finish-ready", head: "a".repeat(40),
    packets: { completed: 0, total: 0 }, gates: {}, pr: null, blocker: "Awaiting finish authority",
    next_action: "Retain the reviewed candidate", updated_at: "2026-01-12T12:00:00Z",
  };
  const args = [handoverCli, "--records-dir", root, "--change-id", exampleId, "--json", JSON.stringify(record), "--report-herdr"];
  const get = ["agent", "get", "w1:p2"];
  const state = ["pane", "report-agent", "w1:p2", "--source", "openspec-delivery",
    "--agent", "openspec-delivery", "--state", "blocked"];
  const cases = [
    ["plain", "w1:p2", "agent", [get, ["pane", "get", "w1:p2"], state]],
    ["openspec-delivery", "w1:p2", "agent", [get, state]],
    ["codex", "w1:p2", "metadata", [get, ["pane", "report-metadata", "w1:p2", "--source",
      "openspec-delivery", "--token", "delivery_stage=finish-ready"]]],
    ["unknown", "w1:p2", "unavailable", [get]],
    ["mismatch", "w1:p2", "unavailable", [get]],
    ["plain", "-invalid", "skipped", []],
  ];
  for (const [index, [owner, pane, status, expected]] of cases.entries()) {
    const calls = path.join(root, `calls-${index}.jsonl`);
    const env = { ...process.env, PATH: root + path.delimiter + process.env.PATH, HERDR_ENV: "1",
      HERDR_PANE_ID: pane, HERDR_BIN_PATH: "untrusted-relative", fixture_owner: owner, fixture_calls: calls,
      fixture_handover: path.join(dir, "driver-handover.json") };
    assert.deepEqual(JSON.parse(run(process.execPath, args, { env })), { status: "written", herdr: status });
    const observed = await exists(calls) ? (await readFile(calls, "utf8")).trim().split("\n").map(JSON.parse) : [];
    assert.deepEqual(observed, expected);
  }
});

testReviewRejection([["nonzero"], ["stdout-only"]]);

testBoundedRecovery([["recover"], ["exhaust"]]);

testLiveDrain();
testHistoryPagination();

fixtureTest("pipeline policy: claim retention on exhaustion", testPolicyExhaustion);
fixtureTest("pipeline policy: triage exhaustion", testPolicyTriage);
