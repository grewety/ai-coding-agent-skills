import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import assert from "node:assert/strict";
import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { chmod, readFile, mkdir, mkdtemp, readdir, rename, rm, writeFile } from "node:fs/promises";
import os, { homedir, userInfo } from "node:os";
import path from "node:path";
import test from "node:test";
import { chargedTokens, reviewPacketCount, readLowTouchPolicy, reviewAuthority, reviewBudget } from "../skills/software-development/openspec-delivery/scripts/low-touch-policy.mjs";
import { checkReviewSpend, claimReviewRun, ledgerIdentity, reviewSpendScope, settleReviewRun, withDirectReviewSettlement, writeReviewAdmission } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-spend.mjs";
import { extractCostTelemetry, extractTokenTelemetry } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-runtime.mjs";
import { deduplicateAttachments, hash, jsonBytes, reviewPolicy } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { checkExportHostPaths, checkPacketTurns, plannedReviewCost, publishPreparedAdmission, reviewClock } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-preflight.mjs";
import { classifyUpstream } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-preflight.mjs";
import { admitDirectReceipt, admitReceipt, candidateResult, reviewPrompt } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-receipt.mjs";
import { checkCitationCoverage, citationDispositionMatches } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-worktree.mjs";

import { makePrivateTempDir } from "./helpers/private-temp.mjs";
import { execFixtureSync } from "./test-shards.mjs";
import { fileURLToPath } from "node:url";

import * as schemas from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-schemas.mjs";
import * as supervisor from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.mjs";
import * as worktree from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-worktree.mjs";
import * as adapters from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-adapters.mjs";
import * as preflight from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-preflight.mjs";
import * as runtime from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-runtime.mjs";
import * as receipt from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-receipt.mjs";
import * as inputs from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import * as handoff from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs";
import * as terminal from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/terminal-adapters.mjs";
import * as pane from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/herdr-pane-state.mjs";
import * as core from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs";

const optIn = (fields) => readLowTouchPolicy(`<!-- openspec-low-touch: ${JSON.stringify(fields)} -->`);
const digest = "a".repeat(64);
const sha = "b".repeat(40);

import { checkReviewGrants } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-runtime-policy.mjs";

test("automatic execution binds the review grant to the request and ledger", () => {
  const scope = { change: "sample", phase: "execution", requestSha256: "a".repeat(64) };
  const identityPin = "b".repeat(64);
  const grant = { ...scope, kind: "contained-review-phase", verified: true, reference: "phase-1",
    policyRevision: "main", ledgerIdentity: identityPin, authorityReference: "execution-1" };
  const options = { scope, phase: scope.phase, mode: "candidate", request: { policy: { parent: "main" } },
    expect: {}, authority: { mode: "auto-approved" }, grant, executionReference: "execution-1", identityPin };
  assert.equal(checkReviewGrants(options), true);
  assert.throws(() => checkReviewGrants({ ...options, identityPin: "bad" }), /ledgerIdentity/);
  assert.throws(() => checkReviewGrants({ ...options, grant: { ...grant, requestSha256: "bad" } }), /exact scope/);
  assert.throws(() => checkReviewGrants({ ...options, mode: "approach", phase: "planning",
    standalone: true, extensionFiles: {} }), /automatic candidate execution/);
});

test("review entrypoints preserve helper identity", () => {
  assert.equal(reviewSpendScope, schemas.reviewSpendScope);
  for (const name of ["citationPacket", "citationPostimage", "checkCitationCoverage", "relocatedPlan"]) {
    assert.equal(typeof supervisor[name], "function");
    assert.equal(worktree[name], supervisor[name]);
  }
  for (const name of ["directRuntime", "mixedReviewerExecution", "pinnedFallbackRuntime", "collectFallbackSession",
    "createDirectPacket", "createRuntimeSettingsValidator", "createDirectInputLoader"]) {
    assert.equal(typeof adapters[name], "function");
    assert.equal(preflight[name], adapters[name]);
  }
});

test("archive relocation preserves the active entry and rejects a mode change", () => {
  const active = "openspec/changes/demo/tasks.md";
  const archive = "openspec/changes/archive/2026-12-12-demo/tasks.md";
  const entry = { mode: "100644", oid: sha };
  const baseTree = new Map([[active, entry]]);
  const targetTree = new Map([[archive, entry]]);
  const relocate = () => supervisor.relocatedPlan({ change: "demo", baseTree, frozenTree: baseTree,
    targetTree, predecessor: () => baseTree });
  assert.deepEqual(relocate(), baseTree);
  targetTree.set(archive, { ...entry, mode: "100755" });
  assert.throws(relocate, /changed or omitted a file's bytes or mode/);
});

test("second opinion reservations retain unreconciled stage charges and reject duplicate sessions", () => {
  const request = { mode: "candidate", snapshot: { target: "a".repeat(40) }, implementerFamily: "google",
    worker: { identity: { change: "fixture", attempt: "test" } } };
  const expect = { schemaVersion: 2, runtime: { model: "claude-opus-5-5" }, secondOpinionRuntime: { model: "gpt-5" } };
  const budget = { mode: "tokens", maxInvocationTokens: 100, maxRunTokens: 200 };
  const reserve = () => reviewSpendScope(request, expect, { manifest: { packets: [{}] } },
    { secondOpinionReviewer: {} }, { phase: "execution", nativeQualifications: [null, null] }, budget);
  const scope = reserve();
  assert.equal(scope.upperTokens, 200);
  assert.equal(scope.invocations, 2);
  assert.equal(reviewPacketCount(scope), 1);
  const launch = { packet: 1, session: randomUUID(), secondOpinion: randomUUID() };
  const usage = { packet: 1, session: launch.secondOpinion, attempt: "secondOpinion", nativeSession: "unique",
    state: "present", format: "codex-json", sha256: "a".repeat(64), input: 5, output: 4, reasoning: 1 };
  assert.equal(chargedTokens(scope, [usage], [launch]), 110);
  assert.throws(() => chargedTokens(scope, [usage, usage], [launch]), /telemetry/);
  assert.throws(() => chargedTokens(scope, [{ ...usage, attempt: "primary" }], [launch]), /telemetry/);
  assert.throws(() => chargedTokens(scope, [], [{ ...launch, secondOpinion: launch.session }]), /launch/);
  assert.throws(() => reviewPacketCount({ ...scope, tokenInvocations: { ...scope.tokenInvocations, fallback: true } }));
  request.implementerFamily = "xai";
  assert.notEqual(reserve().scopeSha256, scope.scopeSha256);
  budget.maxRunTokens = 199;
  assert.throws(reserve, /run token cap/);
});

test("legacy automatic USD reservations count settled assessments once", () => {
  const effective = { maxReviews: 2, limitMicros: 10, assessmentCharges: { usdMicros: 2 } };
  const input = { scope: { invocations: 1, upperUsdMicros: 5 }, policy: { mode: "auto-approved" }, effective,
    settlements: new Map([["prior", { settledUsdMicros: 3 }]]),
    records: [{ attempt: "prior", mode: "auto-approved", upperUsdMicros: 4 }] };
  assert.doesNotThrow(() => schemas.checkReservationCaps(input));
  effective.assessmentCharges.usdMicros++;
  assert.throws(() => schemas.checkReservationCaps(input), /Automatic review count or cost cap exceeded/);
  input.records = [];
  effective.assessmentCharges.usdMicros = Number.MAX_SAFE_INTEGER;
  assert.throws(() => schemas.checkReservationCaps(input), /overflow/);
});

test("reservation caps retain the worst case until verified settlement", () => {
  const input = { scope: { invocations: 1, upperUsdMicros: 6 }, policy: { mode: "auto-approved" },
    effective: { maxReviews: 2, limitMicros: 10 }, settlements: new Map(),
    records: [{ attempt: "first", mode: "auto-approved", upperUsdMicros: 5 }] };
  assert.throws(() => schemas.checkReservationCaps(input), /Automatic review count or cost cap exceeded/);
  input.settlements.set("first", { settledUsdMicros: 4 });
  assert.doesNotThrow(() => schemas.checkReservationCaps(input));
});

test("packet retry accepts only the retained framing failure", () => {
  const item = { failure: "receipt-invalid", reason: "receipt-framing" };
  const verify = () => schemas.checkRetryPackets({ phase: "receipt-invalid", sessions: [],
    replay: { observations: [item] } }, { manifest: { packets: [{}] } }, { session: "new" }, {}, { packets: [1] });
  assert.doesNotThrow(verify);
  item.reason = "packet-proof";
  assert.throws(verify, /other than framing/);
});

test("pinned fallback replaces primary reasoning and requires native home", () => {
  const primary = { client: "agy", model: "claude-opus-5-5-medium", authenticationMode: "native-home", reasoningEffort: "high" };
  const fallback = { client: "agy", model: "gemini-4-carbon-medium" };
  assert.deepEqual(adapters.pinnedFallbackRuntime(primary, fallback), { ...fallback, authenticationMode: "native-home" });
  assert.throws(() => adapters.pinnedFallbackRuntime({ ...primary, authenticationMode: undefined }, fallback),
    /Invalid pinned fallback runtime/);
});

test("only tracked synthetic test paths receive an export exception", () => {
  const fixture = Buffer.from('path = "C:\\\\fixture\\\\synthetic.txt"');
  const tracked = { files: new Map([["target/tests/path.test.mjs", fixture]]) };
  assert.doesNotThrow(() => checkExportHostPaths(tracked, []));
  assert.throws(() => checkExportHostPaths(tracked, ["C:/fixture"]), /operator host path/);
  assert.throws(() => checkExportHostPaths({ files: new Map([["context/tests/path.test.mjs", fixture]]) }, []),
    /unclassified host path/);
});

test("tracked test preimages and postimages admit recognized synthetic paths", () => {
  const fixtures = [
    "c:/workspace/checkout", "d:/workspace/checkout", "c:/sibling/checkout", "c:/a",
    "C:\\Tools\\hc.exe", "C:\\Standalone\\herdr.exe", "C:\\Worktree", "/home/example/state",
    "\\\\server\\share\\project",
  ];
  for (const tree of ["base", "target"]) {
    const contents = Buffer.from(JSON.stringify(fixtures));
    const files = new Map([
      [tree + "/tests/path.test.mjs", contents],
      [tree + "/tests/fixtures/paths.txt", contents],
    ]);
    assert.doesNotThrow(() => checkExportHostPaths({ files }, []));
  }
});

test("operator data takes precedence and fixture paths are confined to tracked tests", () => {
  const check = (name, value, roots = []) =>
    checkExportHostPaths({ files: new Map([[name, Buffer.from(JSON.stringify(value))]]) }, roots);
  const tracked = "target/tests/path.test.mjs";
  const fixture = "c:/workspace/checkout";
  assert.doesNotThrow(() => check(tracked, { owner: { name: userInfo().username + " (forgegod)" } }));
  for (const value of [homedir(), process.env.USERPROFILE,
    process.env.APPDATA, process.env.LOCALAPPDATA].filter(Boolean)) {
    assert.throws(() => check(tracked, value), /operator host path/);
  }
  for (const prefix of [["c:", "users"].join("/"), ["", "home"].join("/")]) {
    assert.throws(() => check(tracked, [prefix, userInfo().username, "state"].join("/")), /operator host path/);
  }
  const operatorHome = ["x@", "home", userInfo().username, "x"].join("/");
  assert.throws(() => check(tracked, operatorHome), /operator host path/);
  assert.throws(() => check("target/docs/a.md", operatorHome), /operator host path/);
  assert.throws(() => check(tracked, fixture, [fixture]), /operator host path/);
  for (const value of [["", "home", "unclassified-user", "secret"].join("/"),
    fixture + "/../private", fixture.replace("/workspace", "/workspace-private"),
    ["c:/workspace/x@", "..", "..", "users", "otheruser"].join("/"),
    ["c:/workspace/x@", "users", "otheruser"].join("/"),
    ["x@", "users", "otheruser", "x"].join("/"),
    ["file:", "", "", "c:", "users", "otheruser", "x"].join("/"),
    ["", "", "server", "share", "..", "..", "private"].join("/")]) {
    assert.throws(() => check(tracked, value), /unclassified host path/);
  }
  const privatePath = ["", "private", "etc", "x"].join("/");
  assert.throws(() => check("target/docs/a.md", privatePath), /unclassified host path/);
  const normalizationFixture = ["C:", "fixture", "..", ".codex", "config.toml"].join("/");
  const fixtureFile = "base/tests/implementer-observations.test.mjs";
  assert.doesNotThrow(() => check(fixtureFile, normalizationFixture));
  assert.throws(() => check(tracked, normalizationFixture), /unclassified host path/);
  assert.throws(() => check("target/tests/nested/tests/implementer-observations.test.mjs", normalizationFixture),
    /unclassified host path/);
  assert.throws(() => check(fixtureFile, normalizationFixture, [["C:", ".codex"].join("/")]),
    /operator host path/);
  for (const name of ["context/tests/path.test.mjs", "base/scripts/path.mjs", "target/src/path.mjs"]) {
    for (const value of [fixture, "/home/example/state", "\\\\server\\share\\project"]) {
      assert.throws(() => check(name, value), /unclassified host path/);
    }
  }
});

const exportLocations = [
  ".claude-plugin/marketplace.json", "CHANGELOG.md", "README.md",
  "docs/claude-installation.md", "docs/claude-reviewer.md", "docs/openspec-installation.md",
  "docs/openspec-workflow.md", "docs/worker-runtime.md",
  "tests/claude-packaging.test.mjs", "tests/delivery-operations.test.mjs", "tests/documentation.test.mjs",
  "tests/herdr-pane-state.test.mjs", "tests/low-touch-review.test.mjs", "tests/release-notes.test.mjs",
  "tests/well-known-skills.test.mjs",
  "skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md",
  "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-configuration.mjs",
  "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs",
  "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-preflight.mjs",
  "skills/delivery-operations/release-train-supervisor/references/herdr.md",
  "skills/software-development/openspec-delivery/scripts/agent-configuration.mjs",
];

test("review export accepts tracked fixtures and documentation under native and shared temp roots", async (t) => {
  const tracked = execFixtureSync("git", ["ls-files", "-z", "--", "tests"], {
    cwd: fileURLToPath(new URL("../", import.meta.url)), encoding: "utf8",
  }).split("\0").filter(Boolean);
  assert.ok(tracked.includes("tests/git-environment.test.mjs"));
  const files = new Map();
  for (const name of new Set([...exportLocations, ...tracked])) {
    const bytes = await readFile(new URL("../" + name, import.meta.url));
    for (const side of ["base", "target"]) files.set(side + "/" + name, bytes);
  }
  assert.doesNotThrow(() => checkExportHostPaths({ files }, []));
  const temp = t.mock.method(os, "tmpdir");
  for (const systemRoot of ["/tmp", "/var/tmp", ["", "private", "tmp"].join("/"), "/"]) {
    temp.mock.mockImplementation(() => systemRoot);
    assert.doesNotThrow(() => checkExportHostPaths({ files }, []));
  }
  const privateRoot = ["/var", "folders", "review-operator", "temp"].join("/");
  temp.mock.mockImplementation(() => privateRoot);
  files.set("target/tests/temp.test.mjs", Buffer.from(JSON.stringify(privateRoot + "/state")));
  assert.throws(() => checkExportHostPaths({ files }, []), /operator host path/);
});

test("review export falls back to environment identity when the native lookup throws", (t) => {
  t.mock.method(os, "userInfo", () => { throw new Error("Missing passwd entry"); });
  t.mock.method(os, "homedir", () => { throw new Error("Missing native home"); });
  for (const name of ["USER", "USERNAME"]) {
    const value = process.env[name];
    t.after(() => {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    });
    delete process.env[name];
  }
  const prepared = { files: new Map([["target/tests/path.test.mjs", Buffer.from('"public name"')]]) };
  assert.throws(() => checkExportHostPaths(prepared, []), /operator identity unavailable/);
  for (const name of ["USER", "USERNAME"]) {
    process.env[name] = "example";
    assert.doesNotThrow(() => checkExportHostPaths(prepared, []));
    const bytes = Buffer.from(JSON.stringify(["", "home", "example", "state"].join("/")));
    assert.throws(() => checkExportHostPaths({ files: new Map([["target/tests/path.test.mjs", bytes]]) }, []),
      /operator host path/);
    delete process.env[name];
  }
});

test("planned review checks both remaining review count and retained token charges", () => {
  const entry = { phase: "planning", purpose: "approach", attempt: "charter", upperTokens: 50, invocations: 1,
    tokenInvocations: { packets: [1], fallback: false } };
  const spend = { scope: { phase: "execution", purpose: "candidate", upperTokens: 45, invocations: 1 } };
  const budget = { maxRounds: 4, maxChangeTokens: 100, maxPackets: 10 };
  const sample = { spend, effective: { budget, maxReviews: 2 }, reservations: [entry],
    settlements: new Map([[entry.attempt, { chargedTokens: 20 }]]), plannedRounds: 2, expect: {} };
  assert.throws(() => plannedReviewCost(sample), /needs 2 rounds with 1 rounds available/);
  const expanded = { ...sample, effective: { budget, maxReviews: 3 } };
  assert.throws(() => plannedReviewCost(expanded), /needs 90 tokens with 80 tokens available/);
  assert.equal(plannedReviewCost({ ...expanded, plannedRounds: 1 }).minimumTokens, 45);
});

test("a conflicting admission leaves the existing admission and rolls back its staged cost record", async (t) => {
  const root = makePrivateTempDir("review-cost-publication-", t);
  const admission = path.join(root, "admission.json");
  const stage = path.join(root, "admission-stage.json");
  const cost = path.join(root, "cost-control.json");
  await writeFile(admission, "retained");
  await writeFile(stage, "staged");
  await assert.rejects(publishPreparedAdmission(stage, admission, cost, { schemaVersion: 1 }), { code: "EEXIST" });
  assert.equal(await readFile(admission, "utf8"), "retained");
  assert.deepEqual((await readdir(root)).sort(), ["admission-stage.json", "admission.json"]);
});
const scope = (attempt, phase = "execution", amount = 2_000_000, target = sha) => ({
  change: "fixture-low-touch", phase, purpose: "candidate", target, requestSha256: digest,
  exportSha256: digest, configurationSha256: digest, attempt, scopeSha256: digest, upperUsdMicros: amount, invocations: 2,
});
const grant = (kind, reference, binding) => ({ kind, reference, ...binding, verified: true, runs: 1 });
const tokenLaunches = (count) => Array.from({ length: count }, (_value, index) => ({ packet: index + 1, session: randomUUID() }));
const tokenInventory = (count) => ({ packets: Array.from({ length: count }, (_value, index) => index + 1), fallback: false });
const usageFor = ({ packet, session }) => ({ state: "present", format: "codex-json", sha256: hash(session), packet, session,
  nativeSession: session, attempt: "primary", input: 5, output: 1, reasoning: 1 });
const tokenBudget = { schemaVersion: 2, mode: "tokens", maxInvocationTokens: 10, maxRunTokens: 20, maxChangeTokens: 25 };

test("review and worker entrypoints retain the same validator bindings", () => {
  for (const [source, facade, names] of [
    [preflight, runtime, ["qualifiedTokenLimits", "checkConcurrencyQualification"]],
    [receipt, runtime, ["checkPacketInputs", "checkStaticAgyPackets"]],
    [inputs, preflight, ["packetize", "createFixInputValidators", "createCandidatePlanExporter", "deduplicateAttachments"]],
    [core, inputs, ["packetize", "createCandidatePlanExporter", "deduplicateAttachments"]],
    [supervisor, preflight, ["simpleGitConfig"]],
    [supervisor, inputs, ["normalizeTasks"]],
    [schemas, handoff, ["legacyReviewIdentity"]],
    [supervisor, handoff, ["readReviewBlobBatch", "snapshotGitBytes", "withReviewGitSnapshot", "reviewGitRoots", "normalizeTasks"]],
    [pane, terminal, ["versionInRange", "isRecordQualified", "resolveRoleConfiguration"]],
    [pane, core, ["resolveRoleConfiguration"]],
    [supervisor, handoff, ["parseNativeReviewFindings"]],
  ]) {
    for (const name of names) {
      assert.equal(typeof source[name], "function", name);
      assert.equal(facade[name], source[name], name);
    }
  }
  assert.ok(supervisor.simpleGitConfig("[core]\nrepositoryformatversion = 0"));
  assert.equal(supervisor.simpleGitConfig("[core]\nrepositoryformatversion = 1"), false);
  assert.equal(supervisor.normalizeTasks("- [x] 1.1 Test").toString(), "- [ ] 1.1 Test");
  assert.throws(() => supervisor.normalizeTasks("- [?] 1.1 Test"), /Invalid task checkbox/);
  assert.equal(terminal.CANDIDATE_RECORDS, pane.CANDIDATE_RECORDS);
  const legacy = { containmentTier: "a", osDriver: "linux-bwrap" };
  assert.deepEqual(schemas.legacyReviewIdentity(legacy), legacy);
  assert.throws(() => schemas.legacyReviewIdentity({ containmentTier: "a" }), /Unsupported legacy/);
  const record = terminal.CANDIDATE_RECORDS.codex;
  assert.ok(pane.isRecordQualified(record, "codex"));
  assert.equal(pane.isRecordQualified({ ...record, supported: false }), false);
  assert.deepEqual(supervisor.parseNativeReviewFindings(["bad", "HIGH file:2 impact; trigger; fix"]),
    [{ severity: "high", path: "file", line: 2, impact: "impact", trigger: "trigger", remedy: "fix" }]);
  assert.deepEqual(supervisor.readReviewBlobBatch(new Map(), "sha1", null, null, 0), new Map());
  assert.throws(() => supervisor.readReviewBlobBatch(new Map([[sha, -1]]), "sha1", null, null, 0), /bounded literal Git blob/);
});

test("citation matching tracks shifted lines and rejects unchanged replacements", () => {
  const match = (patch, image, disposition) => supervisor.citationPatchMatches(patch, 2, "old", Buffer.from(image),
    { line: 3, disposition, evidence: "old" });
  assert.ok(match("@@ -1,0 +2 @@", "a\nadded\nold", "unfounded"));
  assert.equal(match("@@ -1,0 +2 @@", "a\nadded\nother", "unfounded"), false);
  assert.ok(match("@@ -2 +2,2 @@", "a\nb\nnew", "fixed"));
  assert.equal(match("@@ -2 +2,2 @@", "a\nold\nnew", "fixed"), false);
  const pending = [{ warning: { id: "w", finding: { path: "a" } } }];
  const prepared = { manifest: { packets: [{ paths: ["target/a"] }] }, files: new Map([["target/a", Buffer.from("ok")]]) };
  const check = { id: "w", path: "a", line: 1, evidence: "ok", disposition: "fixed" };
  const coverage = (...citationChecks) => supervisor.checkCitationCoverage(pending, prepared,
    [{ receipt: { citationChecks } }], () => true);
  assert.deepEqual(coverage(check), []);
  assert.throws(() => coverage(check, check), /assigned postimage/);
});

test("retry identity binds the original directory, scope and predecessor", () => {
  const prior = { reviewProtocol: "incremental-v1", session: "one",
    worker: { evidenceRoots: ["original"], identity: { attempt: "first" }, scope: ["src"] } };
  const retry = { ...prior, session: "two", packetRetry: { priorDirectory: "original" },
    worker: { ...prior.worker, evidenceRoots: ["next"], identity: { attempt: "next", predecessor: "first" } } };
  const verify = () => schemas.checkRetryIdentity(prior, retry, retry.packetRetry);
  assert.doesNotThrow(verify);
  retry.worker.scope = ["other"];
  assert.throws(verify, /original review identity/);
  retry.worker.scope = prior.worker.scope;
  retry.worker.identity.predecessor = "other";
  assert.throws(verify, /original review identity/);
});

test("reservation caps enforce token holds and single-use explicit grants", () => {
  const policy = reviewAuthority(optIn({ budget: tokenBudget }), { phase: "execution" });
  const binding = { ...scope("second"), budget: policy.budget, citationPriorStatus: null,
    upperTokens: 20, tokenInvocations: tokenInventory(2) };
  delete binding.upperUsdMicros;
  const input = { scope: binding, policy, effective: policy, schemaVersion: 2,
    records: [{ ...binding, attempt: "first" }], settlements: new Map() };
  assert.throws(() => schemas.checkReservationCaps(input), /change token cap/);
  input.settlements.set("first", { chargedTokens: 5 });
  assert.doesNotThrow(() => schemas.checkReservationCaps(input));
  const explicit = { scope: scope("manual"), policy: { mode: "explicit" }, effective: {}, records: [],
    explicitGrant: grant("contained-review-single-run", "approval", scope("manual")) };
  assert.doesNotThrow(() => schemas.checkReservationCaps(explicit));
  explicit.records.push({ grantReference: "approval" });
  assert.throws(() => schemas.checkReservationCaps(explicit), /already consumed/);
});

test("qualification binds concurrency and invocation limits to the exact runtime", () => {
  const expect = { configurationSha256: digest, runtime: { client: "codex" } };
  const runtimeSha256 = hash(jsonBytes(expect.runtime));
  const qualification = { schemaVersion: 1, kind: "review-concurrency-qualification", verified: true,
    reference: "pin", configurationSha256: digest, runtimeSha256, packetConcurrency: 3,
    containmentReference: "containment", rateLimitsReference: "rate" };
  const check = () => preflight.checkConcurrencyQualification({ reviewProtocol: "incremental-v1" }, expect,
    { packetConcurrency: 3 }, qualification);
  assert.doesNotThrow(check);
  const secondOpinionRuntime = { client: "claude" };
  const paired = { ...expect, secondOpinionRuntime };
  const second = { ...qualification, reference: "second", runtimeSha256: hash(jsonBytes(secondOpinionRuntime)) };
  const checkPair = records => preflight.checkConcurrencyQualification({ reviewProtocol: "incremental-v1" },
    paired, { packetConcurrency: 3 }, records);
  assert.doesNotThrow(() => checkPair([qualification, second]));
  for (const invalid of [qualification, [qualification], [second, qualification], [qualification, qualification],
    [qualification, { ...second, verified: false }], [qualification, { ...second, packetConcurrency: 2 }]]) {
    assert.throws(() => checkPair(invalid), /concurrency qualification/);
  }
  qualification.reference = "rate";
  assert.throws(check, /pinned host or runtime/);
  const limits = { runtimeSha256, maxInputTokens: 8, maxOutputTokens: 2, maxRequests: 1, overheadTokens: 1, tokensPerByte: 1 };
  const tokenQualification = { schemaVersion: 1, kind: "bounded-review-tokens", verified: true, configurationSha256: digest,
    reference: "pin", enforcementReference: "enforcement", runtimes: [limits] };
  assert.deepEqual(preflight.qualifiedTokenLimits({ tokenQualification }, expect, tokenBudget), [limits]);
  limits.maxRequests++;
  assert.throws(() => preflight.qualifiedTokenLimits({ tokenQualification }, expect, tokenBudget), /invocation token cap/);
});

test("candidate preflight rejects overlap, host drift and reused sessions", async () => {
  const root = path.resolve("fixture");
  const request = { mode: "candidate", session: "review", worker: { identity: { workspace: path.join(root, "repo") },
    authority: { authorSession: "author" }, evidenceRoots: [] } };
  const options = Object.fromEntries(["request", "expect", "export"].map(key => [key, path.join(root, key)]));
  const policy = { directReviewer: true, proofLevel: "receipt-only" };
  const expect = { proofLevel: policy.proofLevel, model: "model" };
  const boundary = () => preflight.directReviewBoundary(request, expect, policy, "--check", options);
  assert.equal(boundary().versioned, false);
  const localFix = { parentDirectory: path.join(root, "parent"), parentRequestPath: path.join(root, "prior-request"),
    parentExport: path.join(root, "prior-export") };
  request.snapshot = { localFix };
  assert.deepEqual(boundary().localRoots, [localFix.parentDirectory, localFix.parentRequestPath, localFix.parentExport]);
  options.export = options.request;
  assert.throws(boundary, /Export overlaps/);
  const config = model => preflight.checkedHostConfig(request, expect, policy, false, { model });
  assert.equal(config("model").proofLevel, policy.proofLevel);
  assert.throws(() => config("other"), /independent expectation/);
  const replay = session => preflight.replayDirectPackets({ request, expect: { runtime: { packetConcurrency: 1 } },
    prepared: { manifest: { packets: [{}] } }, launches: [{ session }], schedule: [["launch", 1], ["settle", 1]],
    readCapture: () => Buffer.from("capture"), directPacket: () => ({}) });
  assert.equal((await replay("review")).phase, "complete");
  await assert.rejects(replay("author"), /Reused Direct-CLI reviewer session/);
  const artifacts = () => receipt.legacyReviewArtifacts(root, request, expect, {}, { phase: "probe-failed", native: Buffer.from("failed") });
  assert.equal(artifacts().result.phase, "probe-failed");
  expect.osDriver = "unknown";
  assert.throws(artifacts, /Unsupported legacy/);
});

test("versioned policy rejects mixed units, missing token bounds and malformed defaults", () => {
  const policy = optIn({ budget: tokenBudget });
  assert.equal(policy.budget.maxRounds, 2);
  assert.throws(() => optIn({ budget: tokenBudget, maxTotalUsd: 1 }), /mix legacy/);
  assert.throws(() => reviewAuthority(optIn({}), { phase: "execution", budget: tokenBudget }), /pinned USD/);
  assert.throws(() => reviewAuthority(policy, { phase: "execution", caps: null }), /caps/);
  assert.throws(() => reviewAuthority(policy, { phase: "execution",
    budget: { ...tokenBudget, maxInvocationTokens: 1 } }), /established invocation bound/);
  const defaults = reviewAuthority(policy, { phase: "execution", caps: {} });
  for (const [field, expected] of [["maxReviews", 10], ["maxAutoRecoveries", 3]]) {
    assert.equal(defaults[field], expected);
    assert.throws(() => reviewAuthority(policy, { phase: "execution", caps: { [field]: null } }), /ceilings/);
  }
  assert.throws(() => reviewAuthority(policy, { phase: "execution", budget: { ...tokenBudget, maxRounds: 3 } }), /ceilings/);
  for (const bad of [{ mode: "unlimited" }, { schemaVersion: 2, mode: "unlimited", maxRounds: 0 },
    { schemaVersion: 2, mode: "unlimited", maxChangeTokens: 10 },
    { ...tokenBudget, maxInvocationTokens: null }, { ...tokenBudget, maxChangeTokens: 19 }]) {
    assert.throws(() => reviewBudget(bad));
  }
});

test("unreported and halted token reservations count across later invocations", async (t) => {
  const root = makePrivateTempDir("token-ledger-", t);
  const policy = reviewAuthority(optIn({ budget: tokenBudget }), { phase: "execution" });
  const request = (attempt, target, invocations) => {
    const binding = scope(attempt, "execution", 1, target);
    delete binding.upperUsdMicros;
    return { root, excluded: [], policy, scope: { ...binding, budget: policy.budget, citationPriorStatus: null,
      upperTokens: 10 * invocations, invocations, tokenInvocations: tokenInventory(invocations) } };
  };
  const first = request("first", sha, 2);
  const second = request("second", "c".repeat(40), 1);
  await assert.rejects(claimReviewRun(request("over", sha, 3)), /run token cap/);
  await claimReviewRun(first);
  await assert.rejects(settleReviewRun(first, { settled: true, statusSha256: digest,
    tokenTelemetry: [{ state: "malformed" }] }), /telemetry/);
  await assert.rejects(claimReviewRun(second), /change token cap/);
  const launches = tokenLaunches(2);
  const tok = usageFor(launches[0]);
  const result = { settled: true, statusSha256: digest, tokenLaunches: launches };
  await assert.rejects(settleReviewRun(first, { ...result, tokenTelemetry: [tok, tok] }), /telemetry/);
  await assert.rejects(settleReviewRun(first, { ...result, tokenTelemetry: [tok, { ...usageFor(launches[1]),
    nativeSession: tok.nativeSession }] }), /telemetry/);
  await assert.rejects(settleReviewRun(first, { ...result, citationResolved: true }), /Invalid retained versioned review settlement/);
  const settled = await settleReviewRun(first, { ...result, tokenTelemetry: [tok] });
  assert.equal(settled.chargedTokens, 17);
  assert.deepEqual(settled.telemetry, [tok]);
  await assert.rejects(claimReviewRun(second), /change token cap/);
  await assert.rejects(settleReviewRun(first, { settled: true, statusSha256: digest, tokenTelemetry: [] }), /Conflicting/);
  await rename(path.join(root, first.scope.change), path.join(root, "retained-history"));
  await assert.rejects(claimReviewRun(second), /ENOENT/);
  await mkdir(path.join(root, first.scope.change), { mode: 0o700 });
  await assert.rejects(claimReviewRun(second), /ledger identity changed/);
  await assert.rejects(settleReviewRun(first, { ...result, tokenTelemetry: [tok] }), /ledger identity changed/);
});

test("fallback holds reserve two invocations for each distinct ledger packet", async (t) => {
  const root = makePrivateTempDir("fallback-packets-", t);
  for (const budget of [{ ...tokenBudget, maxChangeTokens: 50, maxPackets: 2 },
    { schemaVersion: 2, mode: "unlimited", maxPackets: 2 }]) {
    const ledger = path.join(root, budget.mode);
    await mkdir(ledger, { mode: 0o700 });
    const policy = reviewAuthority(optIn({ budget }), { phase: "execution" });
    const admission = { phase: "execution" };
    const expect = { schemaVersion: 2, requestSha256: digest, exportSha256: digest, configurationSha256: digest };
    const config = { fallbackReviewer: {} };
    const run = (ordinal, count, phase = "execution") => {
      const request = { mode: "candidate", snapshot: { target: String(ordinal).repeat(40) }, worker: {
        identity: { change: "fallback", attempt: String(ordinal) },
      } };
      return { root: ledger, excluded: [], policy,
        scope: reviewSpendScope(request, expect, { manifest: { packets: Array(count).fill({}) } }, config,
          { ...admission, phase }, policy.budget) };
    };
    const first = run(1, 1);
    assert.equal(first.scope.invocations, 2);
    assert.deepEqual(first.scope.tokenInvocations, { packets: [1], fallback: true });
    if (budget.mode === "tokens") {
      assert.equal(first.scope.upperTokens, 20);
      assert.throws(() => run(4, 2), /run token cap/);
    }
    await claimReviewRun(first);
    await claimReviewRun(run(2, 1));
    await assert.rejects(claimReviewRun(run(3, 1, "finish")), /packet cap/);
  }
});

test("fixture temp is owner-private and can be pinned as a review ledger", async (t) => {
  const root = makePrivateTempDir("private-ledger-", t);
  assert.ok(await ledgerIdentity(root, []));
});

test("standalone exact grants bind the budget and ledger in both modes", async (t) => {
  const root = makePrivateTempDir("standalone-budget-", t);
  for (const budget of [reviewBudget(tokenBudget), reviewBudget({ schemaVersion: 2, mode: "unlimited" })]) {
    const ledger = path.join(root, budget.mode);
    await mkdir(ledger, { mode: 0o700 });
    const otherLedger = path.join(root, budget.mode + "-other");
    await mkdir(otherLedger, { mode: 0o700 });
    const file = path.join(root, "admission.json");
    const expect = { schemaVersion: 2, configurationSha256: digest, requestSha256: digest, exportSha256: digest, runtime: { client: "fixture" } };
    const config = { schemaVersion: 4, packetConcurrency: 1 };
    const prepared = { manifest: { packets: [{}] } };
    const admission = { schemaVersion: 2, configurationSha256: digest, ledger, phase: "execution", budget };
    const request = { mode: "candidate", standalone: true, snapshot: { target: sha }, worker: {
      identity: { change: "standalone", attempt: "review-a" }, authority: {}, acceptance: [], scope: [], nonGoals: [],
    } };
    if (budget.mode === "tokens") admission.tokenQualification = {
      schemaVersion: 1, kind: "bounded-review-tokens", verified: true, reference: "limits", enforcementReference: "test",
      configurationSha256: digest, runtimes: [{ runtimeSha256: hash(jsonBytes(expect.runtime)),
        maxInputTokens: 5, maxOutputTokens: 2, maxRequests: 1, overheadTokens: 1, tokensPerByte: 1 }],
    };
    const pin = await ledgerIdentity(ledger, []);
    for (const n of [1, 2, 3]) {
      request.worker.identity.attempt = "review-" + n;
      request.snapshot.target = String(n).repeat(40);
      const binding = reviewSpendScope(request, expect, prepared, config, admission, budget, pin);
      admission.explicitGrant = grant("contained-review-single-run", "operator-" + n, binding);
      await writeFile(file, jsonBytes(admission), { mode: 0o600 });
      const inputs = { file, policy: null, request, expect, prepared, config, transport: "direct-cli", excluded: [] };
      const admitted = await checkReviewSpend(inputs);
      assert.equal(admitted.policy.mode, "explicit");
      assert.equal(Object.hasOwn(admitted.scope, "upperUsdMicros"), false);
      if (n < 3) await claimReviewRun(admitted);
      else await assert.rejects(claimReviewRun(admitted), /round cap reached/);
      for (const altered of [{ ledger: otherLedger }, { budget: { ...budget, maxRounds: 1 } }]) {
        await writeFile(file, jsonBytes({ ...admission, ...altered }));
        await assert.rejects(checkReviewSpend(inputs), /exact single-run/);
      }
    }
  }
});

test("native terminal usage accounts for overlapping token counts and rejects malformed usage", () => {
  const codex = (usage) => Buffer.concat([
    jsonBytes({ type: "thread.started", thread_id: "native" }),
    jsonBytes({ type: "turn.completed", ...(usage === undefined ? {} : { usage }) }),
  ]);
  const usage = { input_tokens: 80, cached_input_tokens: 40, output_tokens: 20, reasoning_output_tokens: 12 };
  const read = (event) => extractTokenTelemetry(event, "codex-json", "session");
  assert.deepEqual(read(codex(usage)), { state: "present", format: "codex-json",
    nativeSession: "native", sha256: hash(jsonBytes({ nativeSession: "native", event: { type: "turn.completed", usage } })),
    input: 80, output: 8, reasoning: 12 });
  assert.deepEqual(read(codex()), { state: "absent" });
  assert.deepEqual(read(codex({ ...usage, reasoning_output_tokens: 21 })), { state: "malformed" });
  assert.deepEqual(read(codex({ ...usage, cached_input_tokens: 81 })), { state: "malformed" });
  const claude = jsonBytes({ type: "result", session_id: "session",
    usage: { input_tokens: 5, output_tokens: 10, cache_read_input_tokens: 10, cache_creation_input_tokens: 20 } });
  assert.equal(extractTokenTelemetry(claude, "claude-read", "session").input, 35);
  assert.deepEqual(extractTokenTelemetry(claude, "claude-read", "elsewhere"), { state: "malformed" });
});

test("versioned out-of-packet warnings allow later receipts but prevent acceptance", () => {
  const target = sha;
  const binding = { session: "session", inventorySha256: digest };
  const receipt = (packet, findings) => ["BEGIN_REVIEW_RECEIPT", findings.length ? "Verdict: Findings" : "Verdict: No findings",
    `Target: ${target}`, JSON.stringify({ target, packet, findings, coverageLimitations: [], binding }), "END_REVIEW_RECEIPT"].join("\n");
  const potential = { path: "other", line: 1, severity: "low", impact: "wrong result", trigger: "input", remedy: "check input" };
  const admit = (index, findings, versioned = true) => admitDirectReceipt({ mode: "candidate" }, { target },
    receipt(index + 1, findings), index, "ref", { paths: [index === 0 ? "target/assigned" : "target/other"] },
    { framedOnly: true, strictFrame: true, binding, versioned });
  const first = admit(0, [potential]);
  const second = admit(1, []);
  assert.deepEqual(first.findings, []);
  assert.deepEqual(first.warnings[0].finding, potential);
  assert.deepEqual(first.coverageLimitations, ["Unresolved out-of-packet citation in packet 1: other:1"]);
  const result = candidateResult({ request: { identity: { attempt: "fixture" } } }, { session: "session" },
    [first, second], { "native.txt": Buffer.from("two receipts") }, () => ({}));
  assert.equal(result.status, "blocked");
  assert.equal(result.verdict, "unavailable");
  assert.throws(() => admit(0, [potential], false), /outside assigned/);
  for (const unsafe of ["../other", "/review/target/other", "/somewhere/other", "dir/../other", "C:\\\\other"]) {
    assert.throws(() => admit(0, [{ ...potential, path: unsafe }]), /Invalid receipt finding/);
  }
});

test("citation export keeps the declaration when its bytes match a changed postimage", () => {
  const declaration = "citation.json";
  const bytes = jsonBytes({ priorStatusSha256: digest, warnings: [] });
  const request = { snapshot: { citationPrior: { declaration } }, attachments: { [declaration]: hash(bytes) } };
  const names = [`context/${declaration}`, `target/${declaration}`];
  const files = new Map(names.map((name) => [name, bytes]));
  const common = names.slice(0, 1);
  assert.deepEqual(deduplicateAttachments(request, files, common), []);
  assert.deepEqual([...files.keys()], names);
});

test("assigned export findings block the review without entering Git carryover", () => {
  const binding = { session: "session", inventorySha256: digest };
  const finding = { path: "context/review-gate-summary.json", line: 1, severity: "low",
    impact: "wrong gate result", trigger: "gate replay", remedy: "correct evidence" };
  const report = ["BEGIN_REVIEW_RECEIPT", "Verdict: Findings", `Target: ${sha}`,
    JSON.stringify({ target: sha, packet: 1, findings: [finding], coverageLimitations: [], binding }), "END_REVIEW_RECEIPT"].join("\n");
  const admit = paths => admitDirectReceipt({ mode: "candidate" }, { target: sha }, report, 0, "ref", { paths },
    { framedOnly: true, strictFrame: true, binding, versioned: true });
  assert.deepEqual(admit([finding.path]).findings, [finding]);
  assert.equal(admit([finding.path]).warnings, undefined);
  assert.deepEqual(admit(["context/other.json"]).warnings[0].finding, finding);
});

test("citation closure binds the first assigned postimage, exact excerpt and relevant hunk", async (t) => {
  const root = makePrivateTempDir("citation-hunks-", t);
  const git = (...args) => execFixtureSync("git", ["-C", root, "-c", "user.name=Fixture",
    "-c", "user.email=fixture@example.invalid", ...args], { encoding: "utf8",
    env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: process.platform === "win32" ? "NUL" : "/dev/null" } }).trim();
  git("init", "-q");
  configureFixtureGit(root);
  const save = async (value) => {
    await writeFile(path.join(root, "other"), value);
    git("add", "other");
    git("commit", "-qm", "Fixture");
    return git("rev-parse", "HEAD");
  };
  const origin = await save("reported line\nunchanged\nunrelated\n");
  const pending = [{ warning: { id: digest, finding: { path: "other", line: 1 } }, origin }];
  const check = { id: digest, disposition: "fixed", path: "other", line: 1,
    evidence: "corrected line", reason: "The guard now rejects the invalid input" };
  const packet = (check) => ({ receipt: { citationChecks: [check] } });
  const result = async (value, disposition = check, index = 0) => {
    const target = await save(value);
    const prepared = { manifest: { packets: [{ paths: ["target/other"] }, { paths: ["target/other"] }] },
      files: new Map([["target/other", Buffer.from(value)]]) };
    return checkCitationCoverage(pending, prepared, index === 0 ? [packet(disposition), {}] : [{}, packet(disposition)],
      (before, ...args) => citationDispositionMatches(root, before, target, ...args));
  };
  assert.deepEqual(await result("reported line\nunchanged\ncorrected line\n", { ...check, line: 3 }), pending);
  assert.deepEqual(await result("corrected line\nunchanged\nunrelated\n"), []);
  assert.deepEqual(await result("corrected line\nunchanged\nchanged\n",
    { ...check, disposition: "unfounded", evidence: "Acknowledged" }), pending);
  assert.deepEqual(await result("corrected line\nunchanged\nchanged again\n", { ...check, disposition: "unfounded" }), pending);
  assert.deepEqual(await result("inserted\nreported line\nunchanged\nreported line\n",
    { ...check, disposition: "unfounded", line: 2, evidence: "reported line" }), []);
  assert.deepEqual(await result("inserted\nreported line\nunchanged\nreported line\nnew line\n",
    { ...check, disposition: "unfounded", line: 4, evidence: "reported line" }), pending);
  assert.deepEqual(await result("corrected line\nreported line\nunchanged\nother\n", check), pending);
  assert.deepEqual(await result("unchanged\nunrelated\n", { ...check, evidence: "unchanged" }), []);
  await assert.rejects(result("corrected line\nunchanged\nlast\n", check, 1), /assigned postimage/);
  git("rm", "other");
  git("commit", "-qm", "Remove the cited file");
  const deleted = git("rev-parse", "HEAD");
  const preimage = Buffer.from("reported line\nunchanged\nunrelated\n");
  const alias = [{ ...pending[0], warning: { ...pending[0].warning, finding: { path: "/review/target/other", line: 1 } } }];
  const prepared = { manifest: { packets: [{ paths: ["base/other"] }] }, files: new Map([["base/other", preimage]]) };
  const deletion = { ...check, evidence: "reported line" };
  const matches = (before, ...args) => citationDispositionMatches(root, before, deleted, ...args);
  assert.deepEqual(checkCitationCoverage(alias, prepared, [packet(deletion)], matches), []);
  assert.deepEqual(checkCitationCoverage(alias, prepared, [packet({ ...deletion, evidence: "fabricated" })], matches), alias);
});

test("citation settlements carry the outstanding chain from execution through finish", async (t) => {
  const root = makePrivateTempDir("citation-ledger-", t);
  const policy = reviewAuthority(optIn({ budget: { schemaVersion: 2, mode: "unlimited", maxRounds: 3 } }), { phase: "execution" });
  const run = (attempt, phase, target, prior = null) => {
    const { upperUsdMicros, ...binding } = scope(attempt, phase, 1, target);
    return { root, excluded: [], policy, scope: { ...binding, budget: policy.budget, citationPriorStatus: prior } };
  };
  const first = run("a", "execution", sha);
  await claimReviewRun(first);
  await settleReviewRun(first, { settled: true, statusSha256: digest, openCitations: true });
  const bypass = run("bypass", "finish", sha);
  bypass.retryGrant = grant("contained-review-retry", "distinct-retry", bypass.scope);
  await assert.rejects(claimReviewRun(bypass), /unresolved citation/);
  const second = run("b", "finish", "c".repeat(40), digest);
  await claimReviewRun(second);
  const newer = "d".repeat(64);
  await settleReviewRun(second, { settled: true, statusSha256: newer, openCitations: true });
  await assert.rejects(claimReviewRun(run("stale", "finish", "d".repeat(40), digest)), /unresolved citation/);
  const third = run("c", "finish", "d".repeat(40), newer);
  await claimReviewRun(third);
  await settleReviewRun(third, { settled: true, statusSha256: "e".repeat(64), citationResolved: true });
  await claimReviewRun(run("d", "finish", "e".repeat(40)));
});

test("large token settlements remain readable on idempotent settlement and later admission", async (t) => {
  const root = makePrivateTempDir("large-settlement-", t);
  const policy = reviewAuthority(optIn({ budget: { ...tokenBudget, maxRunTokens: 320, maxChangeTokens: 400 } }), { phase: "execution" });
  const run = (attempt, target, invocations) => {
    const { upperUsdMicros, ...binding } = scope(attempt, "execution", 1, target);
    return { root, excluded: [], policy, scope: { ...binding, invocations, budget: policy.budget,
      citationPriorStatus: null, upperTokens: 10 * invocations, tokenInvocations: tokenInventory(invocations) } };
  };
  const first = run("large", sha, 32);
  await claimReviewRun(first);
  const launches = tokenLaunches(32);
  const result = { settled: true, statusSha256: digest, tokenTelemetry: launches.map(usageFor), tokenLaunches: launches };
  const settlement = await settleReviewRun(first, result);
  assert.ok(jsonBytes(settlement).length > 4096);
  assert.deepEqual(await settleReviewRun(first, result), settlement);
  await claimReviewRun(run("next", "c".repeat(40), 2));
});

test("schema-4 role-bound hosts retain USD review admission", async (t) => {
  const root = makePrivateTempDir("legacy-role-budget-", t);
  const ledger = path.join(root, "ledger");
  await mkdir(ledger, { mode: 0o700 });
  const admission = { schemaVersion: 1, configurationSha256: digest, ledger, phase: "execution", phaseGrant: {
    kind: "contained-review-phase", verified: true, reference: "phase", change: "legacy-role", phase: "execution",
    policyRevision: sha, requestSha256: digest, authorityReference: "execution" } };
  const file = path.join(root, "admission.json");
  await writeFile(file, jsonBytes(admission), { mode: 0o600 });
  const request = { mode: "candidate", policy: { parent: sha }, snapshot: { target: sha }, worker: {
    identity: { change: "legacy-role", attempt: "one" }, authority: { executionReference: "execution" },
  } };
  const inputs = { file, policy: optIn({}), request, expect: { schemaVersion: 1, configurationSha256: digest,
    requestSha256: digest, exportSha256: digest }, prepared: { manifest: { packets: [{}] } },
    config: { schemaVersion: 4, maxBudgetUsd: 1 }, transport: "role-bound", excluded: [] };
  assert.equal((await checkReviewSpend(inputs)).scope.upperUsdMicros, 2_000_000);
  await assert.rejects(checkReviewSpend({ ...inputs, transport: "direct-cli" }), /accounting schema/);
});

test("verified policy defaults, phase ceilings and explicit override stay bounded", async () => {
  const phases = ["planning", "execution", "finish"];
  const policy = optIn({});
  assert.deepEqual(policy, { mode: "auto-approved", maxReviews: 10, maxAutoRecoveries: 3, maxTotalUsd: 25, phases, standingTriggers: [] });
  for (const phase of phases) assert.deepEqual(reviewAuthority(policy, { phase }),
    { mode: "auto-approved", maxReviews: 10, maxAutoRecoveries: 3, maxTotalUsd: 25, limitMicros: 25_000_000 });
  assert.deepEqual(reviewAuthority(policy, { phase: "execution", mode: "explicit" }), { mode: "explicit" });
  assert.equal(reviewAuthority(null, { phase: "execution" }).mode, "explicit");
  assert.equal(reviewAuthority(optIn({ mode: "explicit" }), { phase: "execution" }).mode, "explicit");
  const phaseError = { message: "Review phase is outside the integrated phase allowlist" };
  assert.throws(() => reviewAuthority(optIn({ mode: "explicit", phases: ["planning"] }), { phase: "execution" }), phaseError);
  assert.throws(() => reviewAuthority(optIn({ phases: ["planning"] }), { mode: "explicit", phase: "finish" }), phaseError);
  assert.deepEqual(reviewAuthority(optIn({ phases: ["planning"] }), { mode: "explicit", phase: "planning" }), { mode: "explicit" });
  assert.throws(() => reviewAuthority(optIn({ phases: ["planning"] }), { phase: "finish" }), /phase/);
  assert.throws(() => reviewAuthority(policy, { phase: "finish", caps: { maxReviews: 11 } }), /ceiling/);
  assert.throws(() => reviewAuthority(policy, { phase: "finish", caps: { maxTotalUsd: 25.001 } }), /ceiling/);
  assert.throws(() => reviewAuthority(policy, { phase: "finish", caps: { maxTotalUsd: 0.0000001 } }), /USD/);
  assert.throws(() => reviewAuthority(policy, { phase: "finish", caps: null }), /caps/);
  assert.equal(reviewAuthority(policy, { phase: "finish", caps: { maxReviews: 3, maxTotalUsd: 1.25 } }).limitMicros, 1_250_000);
  assert.equal(reviewAuthority(optIn({ maxReviews: 20, maxTotalUsd: 50 }), { phase: "execution" }).maxReviews, 10);
  const implicitProspective = optIn({ maxPackets: 10 });
  assert.equal(implicitProspective.maxReviews, 12);
  assert.equal(implicitProspective.maxTotalUsd, 30);
  assert.equal(reviewAuthority(implicitProspective, { phase: "execution" }).limitMicros, 30_000_000);
  const prospective = optIn({ maxReviews: 12, maxTotalUsd: 30, maxPackets: 10 });
  assert.deepEqual(reviewAuthority(prospective, { phase: "execution" }),
    { mode: "auto-approved", maxReviews: 12, maxAutoRecoveries: 3, maxTotalUsd: 30, limitMicros: 30_000_000, maxPackets: 10 });
  assert.throws(() => reviewAuthority(prospective, { phase: "execution", caps: { maxPackets: 11 } }), /ceiling/);
  assert.equal(reviewAuthority(prospective, { phase: "execution", mode: "explicit", caps: { maxPackets: 3 } }).maxPackets, 3);
  assert.throws(() => reviewAuthority(prospective, { phase: "execution", mode: "explicit", caps: { maxPackets: -1 } }), /ceiling/);
  assert.throws(() => optIn({ maxPackets: 11 }), /packet ceiling/);
  assert.throws(() => readLowTouchPolicy('<!-- openspec-low-touch: {"mode":"explicit","mode":"auto-approved"} -->'), /Duplicate/);
  assert.throws(() => optIn({ maxReviews: 0 }), /ceiling/);
  assert.throws(() => optIn({ maxAutoRecoveries: 0 }), /ceiling/);
  assert.throws(() => reviewAuthority(policy, { phase: "execution", caps: { maxAutoRecoveries: 4 } }), /ceiling/);
  assert.equal(readLowTouchPolicy("```md\n<!-- openspec-low-touch: {} -->\n```"), null);
  for (const file of ["planning-inventory.mjs", "low-touch-policy.mjs", "harness-result.mjs", "operator-recovery.mjs"]) {
    const delivery = new URL(`../skills/software-development/openspec-delivery/scripts/${file}`, import.meta.url);
    const reviewer = new URL(`../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/${file}`, import.meta.url);
    assert.deepEqual(await readFile(delivery), await readFile(reviewer), file);
  }
});

test("reservation rejects invalid packet counts", async (t) => {
  const root = makePrivateTempDir("invalid-packets-", t);
  const policy = reviewAuthority(optIn({ maxPackets: 10 }), { phase: "execution" });
  await assert.rejects(claimReviewRun({ root, excluded: [], policy, scope: { ...scope("negative"), invocations: -1 } }), /reservation/);
  const first = await claimReviewRun({ root, excluded: [], policy, scope: scope("valid") });
  const old = JSON.parse(await readFile(first.file)); old.invocations = -1;
  await chmod(first.file, 0o600); await writeFile(first.file, jsonBytes(old)); await chmod(first.file, 0o400);
  await assert.rejects(claimReviewRun({ root, excluded: [], policy, scope: scope("later") }), /reservation/);
});

test("review cost includes all packets and probe, and a durable per-change claim rejects replay and excess", async (t) => {
  const root = makePrivateTempDir("ls-", t);
  const policy = reviewAuthority(optIn({ maxReviews: 2, maxTotalUsd: 5 }), { phase: "execution" });
  const one = scope("first", "planning", 3_000_000);
  const two = scope("second", "execution", 2_000_000, "c".repeat(40));
  const req = { root, excluded: [], policy };
  const concurrent = await Promise.allSettled([
    claimReviewRun({ ...req, scope: one }), claimReviewRun({ ...req, scope: one }),
  ]);
  assert.equal(concurrent.filter(({ status }) => status === "fulfilled").length, 1);
  const first = concurrent.find(({ status }) => status === "fulfilled").value;
  assert.equal(JSON.parse(await readFile(first.file)).upperUsdMicros, 3_000_000);
  await assert.rejects(claimReviewRun({ ...req, scope: one }), /redeemed/);
  await assert.rejects(claimReviewRun({ ...req, scope: { ...one, attempt: "retry", phase: "finish" } }), /grant/);
  await assert.rejects(claimReviewRun({ ...req, scope: { ...two, upperUsdMicros: 2_000_001 } }), /cost cap/);
  const later = await claimReviewRun({ ...req, scope: two });
  assert.equal(later.mode, "auto-approved");
  await assert.rejects(claimReviewRun({ ...req, scope: scope("over-count", "finish", 1, "d".repeat(40)) }), /count or cost/);
  const explicit = scope("explicit", "finish", 8_000_000, "e".repeat(40));
  const explicitPolicy = { mode: "explicit" };
  await assert.rejects(claimReviewRun({ ...req, scope: explicit, policy: explicitPolicy }), /grant/);
  const approved = grant("contained-review-single-run", "operator:explicit", explicit);
  assert.equal((await claimReviewRun({ ...req, scope: explicit, policy: explicitPolicy, explicitGrant: approved })).mode, "explicit");
  const retry = { ...explicit, attempt: "explicit-retry" };
  await assert.rejects(claimReviewRun({ ...req, scope: retry, policy: explicitPolicy }), /grant/);
  assert.equal((await claimReviewRun({ ...req, scope: retry, policy: explicitPolicy,
    explicitGrant: grant("contained-review-single-run", "operator:explicit-2", retry),
    retryGrant: grant("contained-review-retry", "operator:retry", retry) })).mode, "explicit");

  const input = { mode: "candidate", snapshot: { target: sha }, worker: { identity: { change: "fixture-low-touch", attempt: "new" },
    authority: {}, scope: ["code"], acceptance: ["Pass"], nonGoals: [] } };
  const calculated = reviewSpendScope(input, { requestSha256: digest, exportSha256: digest, configurationSha256: digest },
    { manifest: { packets: [{}, {}, {}] } }, { maxBudgetUsd: 0.65 }, { phase: "execution" });
  assert.equal(calculated.upperUsdMicros, 2_600_000);
  assert.equal(calculated.invocations, 4);
  const fallback = reviewSpendScope(input, { schemaVersion: 2, configurationSha256: digest },
    { manifest: { packets: [{}, {}] } }, { maxBudgetUsd: 2.50, fallbackReviewer: { client: "agy", model: "fixture" } }, { phase: "execution" });
  assert.equal(fallback.invocations, 4);
  assert.equal(fallback.upperUsdMicros, 10_000_000);
  for (const [packets, fullCost] of [[6, 17_500_000], [7, 20_000_000]]) {
    assert.equal(reviewSpendScope(input, { configurationSha256: digest },
      { manifest: { packets: Array(packets).fill({}) } }, { maxBudgetUsd: 2.50 }, { phase: "execution" }).upperUsdMicros, fullCost);
  }
});

test("prospective packet cap includes earlier reservations in the durable ledger", async t => {
  const root = makePrivateTempDir("packet-cap-", t);
  const policy = reviewAuthority(optIn({ maxReviews: 12, maxTotalUsd: 30, maxPackets: 10 }), { phase: "execution" });
  await claimReviewRun({ root, excluded: [], policy, scope: { ...scope("first", "execution", 1_000_000), invocations: 9 } });
  await assert.rejects(claimReviewRun({ root, excluded: [], policy,
    scope: { ...scope("second", "execution", 1_000_000, "c".repeat(40)), invocations: 2 } }), /packet cap/);
  const explicitScope = { ...scope("explicit", "execution", 1_000_000, "d".repeat(40)), invocations: 2 };
  await assert.rejects(claimReviewRun({ root, excluded: [],
    policy: reviewAuthority(optIn({ maxReviews: 12, maxTotalUsd: 30, maxPackets: 10 }), { phase: "execution", mode: "explicit" }),
    scope: explicitScope, explicitGrant: grant("contained-review-single-run", "operator:explicit-cap", explicitScope) }), /packet cap/);
});

test("native cost telemetry is extracted independently of receipt validity", () => {
  const read = (value) => extractCostTelemetry(Buffer.from(value), "claude-read", 2.5, "session");
  const event = (cost) => `{"type":"result","session_id":"session","total_cost_usd":${cost},"result":"bad receipt"}\n`;
  assert.deepEqual(read(event("0")), { state: "present", usdMicros: 0 });
  assert.deepEqual(read(event("2.123456")), { state: "present", usdMicros: 2_123_456 });
  assert.deepEqual(read(event("1.0000001")), { state: "present", usdMicros: 1_000_001 });
  assert.deepEqual(read(event("0.00000000001")), { state: "present", usdMicros: 1 });
  assert.deepEqual(read('{"type":"result","subtype":"error_max_budget_usd","session_id":"session","total_cost_usd":2.5000427}\n'),
    { state: "present", usdMicros: 2_500_000 });
  assert.deepEqual(read('{"type":"result","subtype":"error_max_budget_usd","session_id":"session","total_cost_usd":2.4999999}\n'),
    { state: "present", usdMicros: 2_500_000 });
  assert.deepEqual(read('{"type":"result","session_id":"session"}\n'), { state: "absent" });
  assert.deepEqual(extractCostTelemetry(Buffer.from("anything"), "text", 2.5, "session"), { state: "absent" });
  for (const bad of ["-1", "2.500001", "1e0", '"1"', "null", "NaN"]) {
    assert.deepEqual(read(event(bad)), { state: "malformed" }, bad);
  }
  assert.deepEqual(read(event("1") + event("1")), { state: "malformed" });
});

test("settlement releases only verified cost and is immutable and idempotent", async (t) => {
  const root = makePrivateTempDir("review-settlement-", t);
  const policy = reviewAuthority(optIn({ maxReviews: 5, maxTotalUsd: 3 }), { phase: "execution" });
  const first = { root, excluded: [], policy, scope: scope("settled", "execution", 2_000_000) };
  const result = { settled: true, statusSha256: digest, costTelemetry: [{ state: "present", usdMicros: 0 }, { state: "present", usdMicros: 500_000 }] };
  await withDirectReviewSettlement(first, async () => result);
  const settled = await settleReviewRun(first, result);
  assert.equal(settled.settledUsdMicros, 500_000);
  assert.equal(settled.telemetry, "reported");
  await assert.rejects(settleReviewRun(first, { ...result, statusSha256: "b".repeat(64) }), /Conflicting/);
  await assert.rejects(settleReviewRun(first, { ...result, costTelemetry: [{ state: "malformed" }] }), /Malformed/);
  await assert.rejects(settleReviewRun(first, { ...result, costTelemetry: [{ state: "present", usdMicros: 1_000_001 }] }), /Malformed/);
  const second = { ...first, scope: scope("absent", "execution", 2_000_000, "c".repeat(40)) };
  await withDirectReviewSettlement(second, async () => ({ ...result, costTelemetry: [{ state: "absent" }] }));
  await assert.rejects(claimReviewRun({ ...first, scope: scope("over", "execution", 500_001, "d".repeat(40)) }), /cost cap/);
  const third = { ...first, scope: scope("malformed", "execution", 500_000, "d".repeat(40)) };
  await assert.rejects(withDirectReviewSettlement(third, async () => ({ ...result, costTelemetry: [{ state: "malformed" }] })), /Malformed/);
  await assert.rejects(withDirectReviewSettlement({ ...first, scope: scope("still-held", "execution", 2, "e".repeat(40)) }, async () => result),
    /process settlement/);
});

test("halted reviews charge launched packets and retain uncertain settlement markers", async (t) => {
  const root = makePrivateTempDir("review-halted-", t);
  const policy = reviewAuthority(optIn({ maxReviews: 5, maxTotalUsd: 10 }), { phase: "execution" });
  const spend = { root, excluded: [], policy, scope: { ...scope("halted", "execution", 4_000_000), invocations: 4 } };
  const result = { settled: true, statusSha256: digest, costTelemetry: [
    { state: "present", usdMicros: 300_001 }, { state: "absent" }, { state: "present", usdMicros: 500_000 },
  ] };
  await withDirectReviewSettlement(spend, async () => result);
  const record = await settleReviewRun(spend, result);
  assert.equal(record.settledUsdMicros, 1_800_001);
  assert.equal(record.telemetry, "partial");
  assert.equal((await settleReviewRun(spend, result)).settledUsdMicros, 1_800_001);
  await assert.rejects(settleReviewRun(spend, { ...result, costTelemetry: [{ state: "present", usdMicros: -1 }] }), /Malformed/);
  await assert.rejects(settleReviewRun(spend, { ...result, costTelemetry: Array(2) }), /Malformed/);
  await assert.rejects(settleReviewRun(spend, { ...result, costTelemetry: Array(5).fill({ state: "absent" }) }), /Malformed/);
  const unknown = { ...spend, scope: { ...spend.scope, attempt: "unknown", target: "c".repeat(40) } };
  const noCost = { ...result, costTelemetry: [{ state: "absent" }, { state: "absent" }] };
  await withDirectReviewSettlement(unknown, async () => noCost);
  const retained = await settleReviewRun(unknown, noCost);
  assert.equal(retained.settledUsdMicros, 4_000_000);
  assert.equal(retained.telemetry, "absent");
  const zero = { ...spend, scope: { ...spend.scope, attempt: "zero", target: "d".repeat(40) } };
  const zeroCost = { ...result, costTelemetry: [{ state: "present", usdMicros: 0 }, { state: "absent" }] };
  await withDirectReviewSettlement(zero, async () => zeroCost);
  assert.equal((await settleReviewRun(zero, zeroCost)).settledUsdMicros, 1_000_000);
});

test("automatic recoveries use a separate bounded count and retain spend limits", async (t) => {
  const root = makePrivateTempDir("review-recovery-", t);
  const policy = reviewAuthority(optIn({ maxReviews: 1, maxAutoRecoveries: 1, maxTotalUsd: 3 }), { phase: "execution" });
  const first = { root, excluded: [], policy, scope: scope("primary", "execution", 1_000_000) };
  await withDirectReviewSettlement(first, async () => ({ settled: true, statusSha256: digest, costTelemetry: [] }));
  const recovery = { kind: "framing-retry", priorAttempt: "primary", diagnostic: "invalid-receipt", statusSha256: digest, verified: true };
  const next = { ...first, scope: scope("recovery", "execution", 1_000_000), recovery };
  await assert.rejects(claimReviewRun({ ...next, recovery: { ...recovery, statusSha256: "b".repeat(64) } }), /Invalid automatic/);
  await assert.rejects(claimReviewRun({ ...next, recovery: { ...recovery, diagnostic: "integrity-failed" } }), /Invalid automatic/);
  const marker = path.join(root, ".direct-review-" + hash(jsonBytes(first.scope.change)));
  await mkdir(marker);
  await assert.rejects(claimReviewRun(next), /process settlement/);
  await rm(marker, { recursive: true, maxRetries: 6, retryDelay: 50 });
  await claimReviewRun(next);
  await assert.rejects(claimReviewRun({ ...next, scope: scope("another", "execution", 1_000_000) }), /count or cost/);
});

test("approach baseline reset requires a cleared correction and unchanged target", async (t) => {
  const root = makePrivateTempDir("review-reset-", t);
  const policy = reviewAuthority(optIn({ maxReviews: 1 }), { phase: "planning" });
  const primary = { root, excluded: [], policy, scope: { ...scope("initial", "planning"), purpose: "approach" } };
  await withDirectReviewSettlement(primary, async () => ({ settled: true, statusSha256: digest, costTelemetry: [] }));
  const recovery = { kind: "cycle1-baseline-reset", priorAttempt: "initial", diagnostic: "baseline-reset", statusSha256: digest, verified: true };
  const next = { ...primary, scope: { ...primary.scope, attempt: "reset" }, recovery };
  await assert.rejects(claimReviewRun(next), /Invalid automatic/);
  await assert.rejects(claimReviewRun({ ...next, correctionCleared: true, scope: { ...next.scope, target: "c".repeat(40) } }), /Invalid automatic/);
  await claimReviewRun({ ...next, correctionCleared: true });
});

test("token reviews exclude verified recoveries from the ordinary round cap", async (t) => {
  const root = makePrivateTempDir("token-recovery-rounds-", t);
  const budget = { ...tokenBudget, maxChangeTokens: 50, maxRounds: 2 };
  const policy = reviewAuthority(optIn({ budget }), { phase: "execution" });
  const run = (attempt, target = sha) => {
    const binding = scope(attempt, "execution", 1, target);
    delete binding.upperUsdMicros;
    return { root, excluded: [], policy, scope: { ...binding, budget: policy.budget, citationPriorStatus: null,
      upperTokens: 10, invocations: 1, tokenInvocations: tokenInventory(1) } };
  };
  const first = run("first");
  await claimReviewRun(first);
  const launches = tokenLaunches(1);
  await settleReviewRun(first, { settled: true, statusSha256: digest, tokenLaunches: launches,
    tokenTelemetry: launches.map(usageFor) });
  const recovery = { kind: "framing-retry", priorAttempt: "first", diagnostic: "invalid-receipt", statusSha256: digest, verified: true };
  await assert.rejects(claimReviewRun({ ...run("invalid"), recovery: { ...recovery, verified: false } }), /Invalid automatic/);
  await claimReviewRun({ ...run("recovery"), recovery });
  await claimReviewRun(run("second", "c".repeat(40)));
  await assert.rejects(claimReviewRun(run("over", "d".repeat(40))), /round cap reached/);
});

async function extensionFixture(t, packetCeiling) {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2030-01-01T00:01:00.000Z") });
  const root = makePrivateTempDir("review-extension-", t);
  const ledger = await mkdtemp(path.join(root, "ledger-"));
  const plan = { change: scope("initial").change, plan: sha, planDigest: digest, policyRevision: sha,
    approvalReference: "operator:approval", executionReference: "operator:execution" };
  const baseCaps = packetCeiling ? { maxReviews: 5, maxTotalUsd: 25, maxPackets: 2 } : { maxReviews: 1, maxTotalUsd: 5 };
  const policy = optIn(packetCeiling ? { maxPackets: packetCeiling } : {});
  const lowered = reviewAuthority(policy, { phase: "planning", caps: baseCaps });
  const initial = await claimReviewRun({ root: ledger, excluded: [], policy: lowered, scope: scope("initial", "planning", 4_000_000) });
  const original = await readFile(initial.file);
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const key = path.join(root, "operator-key.json");
  const keyBytes = jsonBytes({ publicKey: publicKey.export({ format: "der", type: "spki" }).toString("base64") });
  await writeFile(key, keyBytes, { mode: 0o600 });
  const admission = path.join(root, "admission.json");
  const record = path.join(root, "extension.json");
  const check = async (attempt, options = {}) => {
    const { withGrant = false, withKey = true, caps = baseCaps, currentPlan = plan, currentLedger = ledger,
      maxBudgetUsd = 2.50 } = options;
    await writeFile(admission, jsonBytes({ schemaVersion: 1, configurationSha256: digest, ledger: currentLedger,
      phase: "execution", caps, phaseGrant: { kind: "contained-review-phase", verified: true, reference: "phase:fixture",
        change: currentPlan.change, phase: "execution", policyRevision: currentPlan.policyRevision,
        requestSha256: digest, authorityReference: currentPlan.executionReference } }), { mode: 0o600 });
    return checkReviewSpend({ file: admission, policy, request: { mode: "candidate",
      snapshot: { target: hash(attempt).slice(0, 40) }, policy: { parent: currentPlan.policyRevision },
      worker: { identity: { ...currentPlan, attempt }, authority: currentPlan, scope: [], acceptance: [], nonGoals: [] } },
    expect: { requestSha256: digest, exportSha256: digest, configurationSha256: digest },
    prepared: { manifest: { packets: [{}] } }, config: { maxBudgetUsd }, excluded: [],
    extensionFiles: withKey ? { key, sha256: options.keySha256 ?? hash(keyBytes), record: withGrant ? record : undefined } : undefined });
  };
  const { ledgerIdentity } = await check("inspect");
  const make = (fields = {}, signer = privateKey) => {
    const grant = { ...plan, schemaVersion: 1, kind: "review-budget-extension", reference: "operator:raise",
      ledgerIdentity, baseCaps, caps: { maxReviews: 3, maxTotalUsd: 14 },
      validFrom: "2030-01-01T00:00:00.000Z", expiresAt: "2030-01-01T00:02:00.000Z", ...fields };
    return { grant, signature: sign(null, jsonBytes(grant), signer).toString("base64") };
  };
  const save = (envelope) => writeFile(record, jsonBytes(envelope), { mode: 0o600 });
  const submit = async (attempt) => claimReviewRun(await check(attempt, { withGrant: true }));
  return { root, ledger, initial, original, baseCaps, plan, keyBytes, check, make, save, submit };
}

test("signed review extension is prospective, retains holds and expires without losing replay evidence", async (t) => {
  const f = await extensionFixture(t);
  await assert.rejects(claimReviewRun(await f.check("no-extension")), /cost cap exceeded/);
  await f.save(f.make());
  const accepted = await f.submit("first-extension-use");
  assert.equal(JSON.parse(await readFile(accepted.file)).upperUsdMicros, 5_000_000);
  await assert.rejects(f.submit("replay"), /already consumed/);
  await assert.rejects(claimReviewRun(await f.check("no-key", { withKey: false })), /cost cap exceeded/);
  await assert.rejects(claimReviewRun(await f.check("unsigned-increase", { caps: { maxReviews: 4, maxTotalUsd: 25 } })),
    /retained signed base/);
  await claimReviewRun(await f.check("later-with-key"));
  await assert.rejects(claimReviewRun(await f.check("over-spend")), /cost cap exceeded/);
  assert.deepEqual(await readFile(f.initial.file), f.original);

  t.mock.timers.setTime(Date.parse("2030-01-01T00:02:00.000Z"));
  await assert.rejects(claimReviewRun(await f.check("expired-retention")), /cost cap exceeded/);
  await f.save(f.make({ expiresAt: "2030-01-01T00:03:00.000Z" }));
  await assert.rejects(f.submit("renew-reference"), /already consumed/);
  await f.save(f.make({ reference: "operator:small-renewal", expiresAt: "2030-01-01T00:03:00.000Z", caps: { maxReviews: 4, maxTotalUsd: 18 } }));
  await assert.rejects(f.submit("old-holds-still-count"), /cost cap exceeded/);
  await f.save(f.make({ reference: "operator:renewal", expiresAt: "2030-01-01T00:03:00.000Z", caps: { maxReviews: 4, maxTotalUsd: 19 } }));
  await f.submit("renewed");
  assert.equal((await readdir(path.dirname(f.initial.file))).filter((name) => name.startsWith("extension-")).length, 2);
});

test("signed review extension rejects bad keys, tampering, mismatched identity, stale and over-ceiling grants", async (t) => {
  const f = await extensionFixture(t);
  const other = generateKeyPairSync("ed25519");
  await f.save(f.make({}, other.privateKey));
  await assert.rejects(f.submit("wrong-key"), /signature/);
  await assert.rejects(f.check("wrong-pin", { withGrant: true, keySha256: digest }), /key pin mismatch/);
  const tampered = f.make();
  tampered.grant.caps.maxTotalUsd = 25;
  await f.save(tampered);
  await assert.rejects(f.submit("tampered"), /signature/);
  for (const mismatch of [{ plan: "c".repeat(40) }, { planDigest: "c".repeat(64) }, { ledgerIdentity: digest },
    { change: "different-change" }, { approvalReference: "different-approval" }, { executionReference: "different-execution" },
    { policyRevision: "c".repeat(40) }, { baseCaps: { ...f.baseCaps, maxTotalUsd: 4 } }]) {
    await f.save(f.make(mismatch));
    await assert.rejects(f.submit("mismatch"), /exact plan, ledger or applicable base caps/);
  }
  const emptyLedger = await mkdtemp(path.join(f.root, "empty-"));
  await f.save(f.make());
  await assert.rejects(f.check("other-ledger", { withGrant: true, currentLedger: emptyLedger }), /ENOENT/);
  await claimReviewRun({ root: emptyLedger, excluded: [], policy: { mode: "auto-approved", maxReviews: 1, limitMicros: 5_000_000 },
    scope: scope("other-ledger-seed") });
  await assert.rejects(f.check("other-existing-ledger", { withGrant: true, currentLedger: emptyLedger }),
    /exact plan, ledger or applicable base caps/);
  for (const fields of [{ caps: { maxReviews: 11 } }, { caps: { maxTotalUsd: 25.000001 } }]) {
    await f.save(f.make(fields));
    await assert.rejects(f.submit("over-ceiling"), /integrated ceilings/);
  }
  await f.save(f.make({ validFrom: "2030-01-01T00:01:30.000Z" }));
  await assert.rejects(f.submit("future"), /not yet valid/);
  await f.save(f.make({ expiresAt: "2030-01-01T00:01:00.000Z" }));
  await assert.rejects(f.submit("expired"), /expired/);
  assert.equal((await readdir(path.dirname(f.initial.file))).length, 1);
  await f.save(f.make());
  await f.submit("valid");
  await f.save(f.make({ reference: "operator:stale", caps: { maxReviews: 2, maxTotalUsd: 13 } }));
  await assert.rejects(f.submit("stale"), /stale/);
  await assert.rejects(claimReviewRun(await f.check("cross-plan-readback", { currentPlan: { ...f.plan, plan: "c".repeat(40) } })),
    /cost cap exceeded/);
});

test("a count-only extension leaves the original USD cap in force", async (t) => {
  const f = await extensionFixture(t);
  await f.save(f.make({ caps: { maxReviews: 2 } }));
  await assert.rejects(f.submit("price-exceeded"), /cost cap exceeded/);
  const admitted = await claimReviewRun(await f.check("count-only", { withGrant: true, maxBudgetUsd: 0.5 }));
  assert.equal(JSON.parse(await readFile(admitted.file)).upperUsdMicros, 1_000_000);
});

test("signed packet extensions raise only the applicable ledger allowance", async (t) => {
  const f = await extensionFixture(t, 6);
  await assert.rejects(f.check("oversize-offline", { withKey: false, caps: { ...f.baseCaps, maxPackets: 1 } }), /packet cap exceeded/);
  await assert.rejects(claimReviewRun(await f.check("without-extension")), /packet cap exceeded/);
  await f.save(f.make({ caps: { maxPackets: 7 } }));
  await assert.rejects(f.submit("over-integrated-packet-cap"), /packet extension exceeds integrated ceiling/);
  await f.save(f.make({ policyRevision: "c".repeat(40), caps: { maxPackets: 4 } }));
  await assert.rejects(f.submit("equal-caps-other-policy"), /exact plan, ledger or applicable base caps/);
  await f.save(f.make({ caps: { maxPackets: 4 } }));
  await f.submit("newly-admitted");
  await assert.rejects(f.submit("replayed-grant"), /already consumed/);
  await assert.rejects(claimReviewRun(await f.check("beyond-extension")), /packet cap exceeded/);
  assert.deepEqual(await readFile(f.initial.file), f.original);
});

test("the integrated token policy admits a charter and two multi-packet execution rounds", async (t) => {
  const root = makePrivateTempDir("two-review-rounds-", t);
  const workspace = path.join(root, "repo");
  const ledger = path.join(root, "ledger");
  await Promise.all([mkdir(workspace, { mode: 0o700 }), mkdir(ledger, { mode: 0o700 })]);
  const git = (...args) => execFixtureSync("git", ["-C", workspace, "-c", "user.name=Fixture",
    "-c", "user.email=fixture@example.invalid", ...args], { encoding: "utf8" }).trim();
  git("init");
  configureFixtureGit(workspace);
  await writeFile(path.join(workspace, "AGENTS.md"), await readFile(new URL("../AGENTS.md", import.meta.url)));
  git("add", "AGENTS.md");
  git("commit", "-m", "Adopt shipped review policy");
  const parent = git("rev-parse", "HEAD");
  git("commit", "--allow-empty", "-m", "Freeze fixture plan");
  const plan = git("rev-parse", "HEAD");
  const change = "default-packet-headroom";
  const admission = path.join(root, "admission.json");
  const ledgerPin = await ledgerIdentity(ledger, [workspace]);
  const runtime = { client: "codex" };
  const expect = { schemaVersion: 2, requestSha256: digest, exportSha256: digest, configurationSha256: digest, runtime };
  const config = { schemaVersion: 4, client: "codex", packetConcurrency: 1 };
  const tokenQualification = { schemaVersion: 1, kind: "bounded-review-tokens", verified: true,
    reference: "limits", enforcementReference: "test", configurationSha256: digest,
    runtimes: [{ runtimeSha256: hash(jsonBytes(runtime)), maxInputTokens: 10, maxOutputTokens: 5,
      maxRequests: 1, overheadTokens: 1, tokensPerByte: 1 }] };
  for (const [phase, purpose, packets] of [["planning", "approach", 1], ["execution", "candidate", 5], ["execution", "candidate", 6]]) {
    const request = { mode: purpose, policy: { parent, target: parent },
      snapshot: { plan, target: hash(String(packets)).slice(0, 40), authority: { reference: "fixture" } },
      worker: { identity: { change, attempt: String(packets), inputs: {}, workspace, plan, planDigest: digest },
        authority: { approvalReference: "approval", executionReference: "fixture" } } };
    const policy = await reviewPolicy(request);
    const admissionInput = { schemaVersion: 2, configurationSha256: digest, ledger, phase,
      phaseGrant: { kind: "contained-review-phase", verified: true, reference: "phase", change, phase,
        policyRevision: parent, requestSha256: digest, authorityReference: "fixture", ledgerIdentity: ledgerPin },
      tokenQualification };
    await writeFile(admission, jsonBytes(admissionInput), { mode: 0o600 });
    const manifest = { packets: Array.from({ length: packets }, () => ({})) };
    if (packets !== 6) {
      const directory = path.join(root, "prepared-" + packets);
      await mkdir(directory, { mode: 0o700 });
      const template = path.join(directory, "template.json");
      const costControl = path.join(directory, "cost-control.json");
      const output = path.join(directory, "admission.json");
      await writeFile(template, jsonBytes(admissionInput), { mode: 0o600 });
      const before = await readdir(ledger);
      const prepare = () => writeReviewAdmission({ template, costControl, file: output, policy, request, expect,
        prepared: { manifest }, config, excluded: [workspace], transport: "direct-cli" }, () => {});
      if (packets === 1) {
        const control = await prepare();
        assert.equal(control.minimumPackets, 4);
        assert.equal(JSON.parse(await readFile(costControl, "utf8")).remainingPackets, 20);
      } else {
        await assert.rejects(prepare(), /needs 20 packets across 4 retained rounds, with 19 packets available/);
        await assert.rejects(readFile(output), { code: "ENOENT" });
        await assert.rejects(readFile(costControl), { code: "ENOENT" });
      }
      assert.deepEqual(await readdir(ledger), before);
    }
    const spend = await checkReviewSpend({ file: admission, policy, request, expect, prepared: { manifest },
      config, excluded: [workspace], transport: "direct-cli" });
    await claimReviewRun(spend);
    if (packets === 5) {
      const budget = { ...policy.budget, maxPackets: 1 };
      const explicit = { ...admissionInput, budget, mode: "explicit" };
      const binding = reviewSpendScope(request, expect, { manifest }, config, explicit, budget, ledgerPin);
      explicit.explicitGrant = grant("contained-review-single-run", "explicit-fixture", binding);
      await writeFile(admission, jsonBytes(explicit));
      await assert.rejects(checkReviewSpend({ file: admission, policy, request, expect, prepared: { manifest },
        config, excluded: [workspace], transport: "direct-cli" }), /packet cap exceeded/);
    }
  }
});

test("a token-mode signed packet extension preserves the change's token limit", async (t) => {
  const root = makePrivateTempDir("token-packet-extension-", t);
  const budget = { ...tokenBudget, maxRunTokens: 40, maxChangeTokens: 45, maxPackets: 5, maxRounds: 4 };
  const integrated = optIn({ budget });
  const policy = reviewAuthority(integrated, { phase: "execution", budget: { ...budget, maxPackets: 1 } });
  const plan = { change: "token-packet-extension", plan: sha, planDigest: digest, policyRevision: sha,
    approvalReference: "operator:approval", executionReference: "operator:execution" };
  const runtime = { client: "codex" };
  const expect = { schemaVersion: 2, requestSha256: digest, exportSha256: digest, configurationSha256: digest, runtime };
  const config = { schemaVersion: 4, client: "codex", packetConcurrency: 1 };
  const ledgerPin = await ledgerIdentity(root, []);
  const records = makePrivateTempDir("token-packet-records-", t);
  const file = path.join(records, "admission.json");
  const keyFile = path.join(records, "operator-key.json");
  const grantFile = path.join(records, "extension.json");
  const run = async (attempt, count, extensionFiles) => {
    const request = { mode: "candidate", policy: { parent: plan.policyRevision },
      snapshot: { target: hash(attempt).slice(0, 40) },
      worker: { identity: { ...plan, attempt }, authority: plan } };
    const prepared = { manifest: { packets: Array.from({ length: count }, () => ({})) } };
    const phaseGrant = { kind: "contained-review-phase", verified: true, reference: "fixture-phase",
      change: plan.change, phase: "execution", policyRevision: plan.policyRevision, requestSha256: digest,
      authorityReference: plan.executionReference, ledgerIdentity: ledgerPin };
    const tokenQualification = { schemaVersion: 1, kind: "bounded-review-tokens", verified: true,
      reference: "fixture-token-limits", enforcementReference: "test", configurationSha256: digest,
      runtimes: [{ runtimeSha256: hash(jsonBytes(runtime)), maxInputTokens: 7, maxOutputTokens: 3,
        maxRequests: 1, overheadTokens: 1, tokensPerByte: 1 }] };
    await writeFile(file, jsonBytes({ schemaVersion: 2, configurationSha256: digest, phase: "execution", ledger: root,
      budget: policy.budget, phaseGrant, tokenQualification }), { mode: 0o600 });
    return checkReviewSpend({ file, policy: integrated, request, expect, prepared, config, excluded: [],
      transport: "direct-cli", extensionFiles });
  };
  const initial = await claimReviewRun(await run("base", 1));
  const identity = await ledgerIdentity(path.dirname(initial.file), []);
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const key = publicKey.export({ format: "der", type: "spki" }).toString("base64");
  const grant = { ...plan, schemaVersion: 2, kind: "review-budget-extension", reference: "token-packet-limit",
    ledgerIdentity: identity, baseCaps: { maxReviews: policy.maxReviews, maxChangeTokens: 45, maxPackets: 1 },
    caps: { maxPackets: 4 }, validFrom: "2020-01-01T00:00:00.000Z", expiresAt: "2099-01-01T00:00:00.000Z" };
  const keyBytes = jsonBytes({ publicKey: key });
  await writeFile(keyFile, keyBytes, { mode: 0o600 });
  const extensionKey = { key: keyFile, sha256: hash(keyBytes) };
  const save = (signed) => writeFile(grantFile, jsonBytes({ grant: signed,
    signature: sign(null, jsonBytes(signed), privateKey).toString("base64") }), { mode: 0o600 });
  await assert.rejects(run("base-rejection", 3), /packet cap exceeded/);
  await save(grant);
  const expanded = await run("extension", 3, { ...extensionKey, record: grantFile });
  await claimReviewRun(expanded);
  const { failoverLedger } = await import("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-spend.mjs");
  const marker = path.join(root, ".direct-review-" + hash(jsonBytes(plan.change)));
  await mkdir(marker, { mode: 0o700 });
  expanded.failover = await failoverLedger(expanded, { maxBudgetUsd: 1, maxRunUsd: 1, maxChangeUsd: 2 }, null);
  await expanded.failover.reserve(1, digest);
  await expanded.failover.settle(1, { state: "present", usdMicros: 300000 });
  const settlement = { settled: true, statusSha256: digest, tokenLaunches: tokenLaunches(3) };
  assert.equal((await settleReviewRun(expanded, settlement)).chargedTokens, 30);
  assert.equal((await settleReviewRun(expanded, settlement)).chargedTokens, 30);
  const { recoverySpend } = await import('../skills/software-development/openspec-delivery/scripts/policy-context.mjs');
  const lookup = () => recoverySpend({ ledgerRoot: root, changeIdentity: identity, hostSha256: digest },
    { change: plan.change, phase: "review", candidate: expanded.scope.target }, integrated, [], false, extensionKey.sha256);
  await rm(marker, { recursive: true, maxRetries: 6 });
  const tally = lookup();
  assert.deepEqual(tally.usage.usdMicros, { settled: 300000, held: 0 });
  const anchor = path.join(root, ".failover-anchor-" + hash(jsonBytes(plan.change)) + ".json");
  await rename(anchor, anchor + ".held");
  assert.throws(lookup, /USD|ENOENT/);
  await rename(anchor + ".held", anchor);
  assert.equal(tally.usage.packets.settled + tally.usage.packets.held, 4);
  const entryFile = path.join(root, plan.change, "extension-" + hash(jsonBytes(grant.reference)) + ".json");
  const valid = await readFile(entryFile);
  const invalid = JSON.parse(valid);
  invalid.envelope.grant.caps.maxPackets = 5;
  await chmod(entryFile, 0o600);
  await writeFile(entryFile, jsonBytes(invalid));
  assert.throws(lookup, /signature/);
  await writeFile(entryFile, valid);
  await chmod(entryFile, 0o400);
  assert.deepEqual(lookup(), tally);
  await assert.rejects(claimReviewRun(await run("over-extended-packet-cap", 1, extensionKey)), /packet cap exceeded/);
  const extra = { ...grant, reference: "token-packet-limit-second", caps: { maxPackets: 5 } };
  await save(extra);
  await assert.rejects(claimReviewRun(await run("over-token-cap", 1, { ...extensionKey, record: grantFile })), /change token cap exceeded/);
});

test("competing extension and reservation claims serialize without releasing the prior charge", async (t) => {
  const f = await extensionFixture(t);
  await f.save(f.make({ caps: { maxReviews: 2, maxTotalUsd: 9 } }));
  const first = await f.check("first", { withGrant: true });
  const second = await f.check("second", { withGrant: true });
  const ordinary = await f.check("ordinary");
  const competing = await Promise.allSettled([first, second, ordinary].map(claimReviewRun));
  const admitted = competing.filter(({ status }) => status === "fulfilled").length;
  assert.ok(admitted <= 1);
  assert.ok(competing.filter(({ status }) => status === "rejected")
    .every(({ reason }) => /busy or unsettled|cost cap exceeded|already consumed/.test(reason.message)));
  // A plain claim may acquire the lock first and fail against the lower cap.
  if (!admitted) await claimReviewRun(first);
  await assert.rejects(claimReviewRun(second), /already redeemed|already consumed/);
  await assert.rejects(claimReviewRun(ordinary), /cost cap exceeded/);
  assert.equal((await readdir(path.dirname(f.initial.file))).length, 3);
  assert.deepEqual(await readFile(f.initial.file), f.original);
});

test("pacing uses the same run deadline and cancellation, and upstream diagnostics expose status classes only", async () => {
  const config = { timeoutMs: 1000, runTimeoutMs: 1000, interPacketDelayMs: 100 };
  let now = 10;
  const timers = [];
  const signal = new AbortController();
  const clock = reviewClock(config, 3, { signal: signal.signal, now: () => now, wait: async (ms) => { timers.push(ms); now += ms; } });
  assert.equal(await clock.next(0), true);
  assert.deepEqual(timers, []);
  assert.equal(await clock.next(1), true);
  assert.deepEqual(timers, [100]);
  now = 950;
  assert.equal(await clock.next(2), false);
  assert.deepEqual(timers, [100]);
  signal.abort();
  await assert.rejects(clock.next(2), /abort/i);
  assert.deepEqual([429, 529, 401, 403, 500, "429"].map(classifyUpstream),
    ["upstream-rate-limited", "upstream-overloaded", "upstream-auth-failed", "upstream-auth-failed", null, null]);
  const prepared = { manifest: { packets: [{ paths: ["a", "b", "c"] }, { paths: ["a", "b", "c", "d"] }] } };
  assert.doesNotThrow(() => checkPacketTurns(prepared, 14));
  assert.throws(() => checkPacketTurns(prepared, 13), /Packet 2.*maxTurns 13/);
  const oneFile = { manifest: { packets: [{ paths: ["a"] }] } };
  assert.throws(() => checkPacketTurns(oneFile, 10), {
    message: "maxTurns must be at least 11 to leave a 10-turn reserve for at least 1 whole-file read",
  });
  assert.doesNotThrow(() => checkPacketTurns(oneFile, 11));
  assert.throws(() => checkPacketTurns(prepared, undefined), /maxTurns/);
});

test("only criteria and canonical finding paths belonging to a packet are admitted", () => {
  const request = { mode: "candidate", fileAcceptance: [
    { packet: 1, path: "src/a.js", criterion: "Confirm criterion Alpha" },
    { packet: 2, path: "src/b.js", criterion: "Confirm criterion Beta" },
  ] };
  const context = { target: sha };
  const packet = { paths: ["target/src/a.js"] };
  const prompt = reviewPrompt(request, context, packet, 0, 2, "report");
  assert.match(prompt, /canonical repository-relative/);
  assert.match(prompt, /criterion Alpha/);
  assert.doesNotMatch(prompt, /criterion Beta/);
  const finding = (path) => `Verdict: Findings\nTarget: ${sha}\n` + JSON.stringify({ target: sha, packet: 1, coverageLimitations: [],
    findings: [{ path, line: 1, severity: "high", impact: "fixture", trigger: "fixture", remedy: "fixture" }] });
  assert.equal(admitReceipt(request, context, finding("src/a.js"), 0, "report", packet).findings[0].path, "src/a.js");
  for (const invalid of ["/review/target/src/a.js", "src/../src/a.js", "src/b.js", "target/src/a.js"]) {
    assert.throws(() => admitReceipt(request, context, finding(invalid), 0, "report", packet), /finding/i);
  }
});

test("paid USD reservations serialize and detect loss of a complete pair", async t => {
  const { failoverLedger } = await import("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-spend.mjs");
  const root = makePrivateTempDir("usd-ledger-", t);
  const scope = { change: "synthetic", attempt: "review-a", requestSha256: digest, configurationSha256: digest };
  const spend = { root, scope, identityPin: await ledgerIdentity(root, []), excluded: [] };
  const caps = { maxBudgetUsd: 1, maxRunUsd: 1, maxChangeUsd: 1 };
  const marker = path.join(root, ".direct-review-" + hash(jsonBytes(scope.change)));
  await mkdir(marker, { mode: 0o700 });
  const ledger = await failoverLedger(spend, caps, null);
  await t.test("interrupted first reservation cannot bootstrap an empty ledger", async t => {
    const root = makePrivateTempDir("usd-interrupted-", t);
    const interrupted = { ...spend, root, identityPin: await ledgerIdentity(root, []) };
    await mkdir(path.join(root, path.basename(marker)), { mode: 0o700 });
    const first = await failoverLedger(interrupted, caps, null);
    await first.reserve(1, digest);
    await rm(path.join(root, ".failover-anchor-" + hash(jsonBytes(scope.change)) + ".json"));
    assert.deepEqual(await readdir(path.join(root, ".failover-" + hash(jsonBytes(scope.change)))), ["000000001.json"]);
    await assert.rejects(failoverLedger(interrupted, caps, null), /Unverified USD failover history/);
  });
  const results = await Promise.allSettled([ledger.reserve(1, digest), ledger.reserve(2, digest)]);
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  await ledger.settle(1, { state: "absent" });
  await ledger.settle(1, { state: "absent" });
  const head = await ledger.verify();
  assert.equal(head.committedSpendMicros, 1000000);
  assert.equal(head.sequence, 2);
  await assert.rejects(ledger.reserve(1, digest));
  const folder = path.join(root, ".failover-" + hash(jsonBytes(scope.change)));
  const next = { ...spend, scope: { ...scope, attempt: "review-b", configurationSha256: "c".repeat(64) } };
  const reservation = JSON.parse(await readFile(path.join(folder, "000000001.json")));
  const settlement = JSON.parse(await readFile(path.join(folder, "000000002.json")));
  for (const bad of [{ unexpected: true }, { packet: 0 }, { attempt: "" }, { requestSha256: "bad" },
    { configurationSha256: "bad" }, { freeAttemptsSha256: null }, { maxBudgetUsd: 0 }, { maxRunUsd: 0.5 },
    { maxChangeUsd: 26 }, { maxRunUsd: 2 }, { maxBudgetUsd: 11, maxRunUsd: 11, maxChangeUsd: 11, deltaMicros: 11000000 }]) {
    assert.throws(() => schemas.verifyFailoverEntry({ ...reservation, ...bad }, 1, new Map()));
  }
  for (const bad of [{ configurationSha256: "b".repeat(64) }, { maxBudgetUsd: 0.5 }, { maxChangeUsd: 2 },
    { maxRunUsd: 2, maxChangeUsd: 2 }, { packet: 2 }, { attempt: "different" }, { freeAttemptsSha256: digest }]) {
    const pending = new Map();
    schemas.verifyFailoverEntry(reservation, 1, pending);
    assert.throws(() => schemas.verifyFailoverEntry({ ...settlement, ...bad }, 2, pending));
  }
  const again = await failoverLedger(next, caps, head);
  await assert.rejects(again.reserve(1, digest), { code: "USD_CAP" });
  await assert.rejects(ledger.settle(1, { state: "present", usdMicros: 1 }), /Conflicting/);
  const anchor = path.join(root, ".failover-anchor-" + hash(jsonBytes(scope.change)) + ".json");
  const saved = await readFile(anchor);
  const detached = path.join(root, "detached");
  await rename(anchor, detached);
  await assert.rejects(again.reserve(1, digest), /ENOENT/);
  await assert.rejects(failoverLedger(next, caps, head), /ENOENT/);
  await rename(detached, anchor);
  await writeFile(anchor, "{}");
  await assert.rejects(again.verify());
  await writeFile(anchor, saved);
  const larger = await failoverLedger(next, { ...caps, maxChangeUsd: 2 }, head);
  await larger.reserve(1, digest);
  const latest = await larger.settle(1, { state: "present", usdMicros: 125000 });
  assert.equal(latest.committedSpendMicros, 1125000);
  await assert.rejects(again.verify());
  await failoverLedger(next, caps, latest, true, [head, latest]);
  for (const bad of [{ committedSpendMicros: 0 }, { failoverLedgerDigest: digest }]) {
    await assert.rejects(failoverLedger(next, caps, latest, true, [{ ...head, ...bad }, latest]));
  }
  const files = (await readdir(folder)).sort();
  await rm(path.join(folder, files.pop()));
  await assert.rejects(larger.verify());
  await rm(path.join(folder, files.pop()));
  await writeFile(anchor, saved);
  await assert.rejects(failoverLedger(next, caps, latest));
  for (const file of files) await rm(path.join(folder, file));
  await assert.rejects(failoverLedger(spend, caps, head));
});

test("control settlements leave nine packets after eleven and block the twenty-first", () => {
  const budget = { maxRounds: 4, maxChangeTokens: 20000, maxPackets: 20 };
  const effective = { budget, maxReviews: 12, assessmentCharges: { packets: 0, changeTokens: 900 } };
  const scope = { phase: "execution", purpose: "candidate", upperTokens: 900, invocations: 9 };
  const reservations = [{ phase: "planning", purpose: "approach", invocations: 11, upperTokens: 1100 }];
  const sample = { spend: { scope }, effective, reservations, settlements: new Map(), plannedRounds: 1, expect: {} };
  const cost = plannedReviewCost(sample);
  assert.equal(cost.remainingPackets, 9);
  assert.equal(cost.remainingTokens, 18000);
  reservations.push(scope);
  assert.throws(() => plannedReviewCost({ ...sample, spend: { scope: { ...scope, invocations: 1 } } }),
    /with 0 packets available/);
});

test("assessment charges reduce packet and token headroom without consuming ordinary rounds", () => {
  const budget = { maxRounds: 4, maxChangeTokens: 100, maxPackets: 10 };
  const effective = { budget, maxReviews: 3, assessmentCharges: { packets: 9, changeTokens: 55 } };
  const spend = { scope: { phase: "execution", purpose: "candidate", upperTokens: 45, invocations: 1 } };
  const sample = { spend, effective, reservations: [], settlements: new Map(), plannedRounds: 1, expect: {} };
  const result = plannedReviewCost(sample);
  assert.equal(result.remainingTokens, 45);
  assert.equal(result.remainingPackets, 1);
  assert.equal(result.remainingRounds, 3);
  assert.throws(() => plannedReviewCost({ ...sample, plannedRounds: 2 }), /packets/);
  assert.throws(() => plannedReviewCost({ ...sample, effective: { ...effective,
    assessmentCharges: { packets: 1, changeTokens: 56 } } }), /tokens/);
});

test("assessment charges and paid failover share the change USD ceiling", async t => {
  const { failoverLedger } = await import("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-spend.mjs");
  const root = makePrivateTempDir("combined-usd-", t);
  const scope = { change: "synthetic", attempt: "review-a", requestSha256: digest, configurationSha256: digest };
  const spend = { root, scope, identityPin: await ledgerIdentity(root, []), excluded: [],
    assessmentCharges: { usdMicros: 200000 } };
  const caps = { maxBudgetUsd: 0.4, maxRunUsd: 1, maxChangeUsd: 1 };
  await mkdir(path.join(root, ".direct-review-" + hash(jsonBytes(scope.change))), { mode: 0o700 });
  const operatorRecovery = { held: { limits: { usdMicros: 1000000 } } };
  await assert.rejects(failoverLedger({ ...spend, operatorRecovery, assessmentCharges: undefined }, caps, null),
    /Invalid assessment USD charge/);
  const denied = await failoverLedger({ ...spend, assessmentCharges: { usdMicros: 600001 } }, caps, null);
  await assert.rejects(denied.reserve(1, digest), { code: "USD_CAP" });
  const exact = await failoverLedger(spend, caps, null);
  await exact.reserve(1, digest);
  await exact.reserve(2, digest);
  await assert.rejects(exact.reserve(3, digest), { code: "USD_CAP" });
  assert.equal((await exact.verify()).committedSpendMicros, 800000);
});
