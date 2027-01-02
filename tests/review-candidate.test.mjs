import "./review-cross-critique.mjs";
import "./review-annotated-diff.mjs";
import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { readFileSync, promises as fsPromises } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { privatePath } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-configuration.mjs";
import path from "node:path";
import { makePrivateTempDir } from "./helpers/private-temp.mjs";
import { changedEntries, planFiles, tree, hash, jsonBytes, buildExport, prepareExport, checkExport } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { spawnSync } from "node:child_process";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { fileURLToPath } from "node:url";
import { after as afterFile, test } from "node:test";
import assert from "node:assert/strict";
import { packetize, parseStrictJson } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { auditClaudeStream, auditPiStream } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-preflight.mjs";
import { piReviewer } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-role-adapters.mjs";
import { admitReceipt, reviewPrompt, receiptContext, directPacketPrompt, packetIdentity, verifyDirectPacket,
  legacyReviewArtifacts, legacyReviewStatus, ReceiptFramingError }
  from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-receipt.mjs";
import { createDirectPacket, directReviewHost, invocation } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-adapters.mjs";
import { convergencePacket, startConvergenceReview } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs";
import { autoDetachedWorkspace, deduplicateAttachments } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-preflight.mjs";
import { ledgerIdentity, reviewSpendScope, writeReviewAdmission } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-spend.mjs";
import { reviewBudget } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/low-touch-policy.mjs";
import { prepareFixture, replayFixture, runFixture } from "./review-direct-cli-fixture.mjs";
import { directFixture } from "./review-direct-fixture.mjs";
import { resolveInstalledExecutable } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-discovery.mjs";
import { superviseReview, supervisorScriptPath, supervisorExecutablePath, supervisorWorkingDirectory }
  from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.mjs";
import { launchWorktreeReview } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-worktree.mjs";
import * as parentChecks from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-worktree.mjs";
import * as replayChecks from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs";
import * as schemas from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-schemas.mjs";
import * as sharedChecks from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/run-implementer.mjs";

import { createFixInputValidators } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";

test("local fix declarations bind direct ancestry, patch and postimages", () => {
  const file = "src/a", names = [file], patch = "diff --git a/src/a b/src/a";
  const entry = { mode: "100644", oid: "a".repeat(40) };
  const before = new Map([[file, { ...entry, oid: "b".repeat(40) }]]);
  const after = new Map([[file, entry]]);
  const request = { worker: { identity: { change: "sample" }, scope: ["src"] },
    snapshot: { target: "head", plan: "plan", localFix: { parent: "parent", impacted: [], declaration: "fix" } } };
  const declaration = { schemaVersion: 1, change: "sample", plan: "plan", parent: "parent", head: "head",
    files: names, edges: [{ revision: "head", files: names, patch }], impacted: [], postimages: { [file]: entry },
    dispositions: [{ finding: "F1", disposition: "fixed", evidence: "src/a" }] };
  const checks = { ...createFixInputValidators(sharedChecks), text: schemas.text };
  const verify = (parent, value) => sharedChecks.localFixInputs(request, before, after, [{ status: "M", after: file }],
    patch, new Map([["context/fix", jsonBytes(value)]]), ["head", parent], checks);
  assert.deepEqual(verify("parent", declaration), declaration);
  assert.throws(() => verify("other", declaration), /direct child/);
  assert.throws(() => verify("parent", { ...declaration, postimages: {} }), /postimages/);
});

const largeTests = ["tests/delivery-operations-wave-train.mjs", "tests/delivery-operations.test.mjs"];

function testSource(size, label) {
  const edges = ["// first old " + label + "\n", "// last old " + label + "\n"];
  const remaining = size - edges.join("").length;
  return edges[0] + " ".repeat(remaining % 11) + "// padding\n".repeat(Math.floor(remaining / 11)) + edges[1];
}

// These serial cases share the checkout and launcher. Keep cleanup at file
// scope so filtering down to any single case still owns the entire fixture.
let editFixture;
const editCleanup = [];
afterFile(async () => {
  for (const cleanup of editCleanup) await cleanup();
});

async function testEditCase() {
  editFixture ??= directFixture({ after: cleanup => editCleanup.push(cleanup) }, "ok", { incremental: true });
  const shared = await editFixture;
  const request = structuredClone(shared.request);
  const root = await fsPromises.mkdtemp(shared.file("edit-"));
  const file = name => path.join(root, name);
  const output = file("output");
  request.worker.evidenceRoots = [output];
  return { ...shared, request, file, output, expect: structuredClone(shared.expect),
    flags: ["--request", file("request.json"), "--expect", file("expect.json"), "--export", file("export")],
    admissionFlags: ["--admission", file("admission.json")], evidenceFlags: ["--output", output] };
}

async function modifiedTests(sizes = [169404, 164461], customize = () => {}, mode) {
  const f = await testEditCase();
  const { request, git, workspace } = f;
  const paths = largeTests.slice(0, sizes.length);
  const before = sizes.map(testSource);
  const after = before.map(body => body.replaceAll("old", "new"));
  customize(before, after);
  // Synthetic modes live only in the index. Discard that mismatch when
  // returning the temporary checkout to its original plan for each pair.
  git("checkout", "--detach", "--force", request.snapshot.plan);
  await mkdir(path.join(workspace, "tests"), { recursive: true });
  async function writeSources(bodies) {
    for (const [i, name] of paths.entries()) await writeFile(path.join(workspace, name), bodies[i]);
  }
  await writeSources(before);
  git("add", "--", ...paths);
  git("commit", "--amend", "--no-edit");
  await writeSources(after);
  if (mode) {
    git("add", "--", ...paths);
    const oid = git("rev-parse", ":" + paths[0]).trim();
    git("update-index", "--cacheinfo", mode, oid, paths[0]);
    git("commit", "-m", "Modify test mode");
  } else {
    git("commit", "-m", "Modify test inputs", "--", ...paths);
  }
  const [target, plan] = git("rev-list", "-2", "HEAD").trim().split("\n");
  // Pin the expected patch directly from Git. Export independently rebuilds
  // and verifies the inventory and diff for these test-only edits.
  const diff = git("diff", "--no-color", "--no-ext-diff", "--no-textconv", "--no-relative", "--find-renames=50%",
    "--diff-algorithm=myers", "--no-indent-heuristic", "--patch", "--text", "--full-index", "--unified=3",
    "--src-prefix=a/", "--dst-prefix=b/", plan, target, "--");
  request.worker.scope = paths;
  Object.assign(request.worker.identity, { plan, candidate: target });
  Object.assign(request.snapshot, { base: plan, plan, target, diffSha256: hash(diff) });
  request.snapshot.gates[0].commit = target;
  return { f, before, after, diff };
}

async function bindTestEditRequest(f) {
  const bytes = jsonBytes(f.request);
  f.expect.requestSha256 = hash(bytes);
  await writeFile(f.file("request.json"), bytes, { mode: 0o600 });
  await writeFile(f.file("expect.json"), jsonBytes(f.expect), { mode: 0o600 });
  const admissionPath = f.file("admission.json");
  const admission = JSON.parse(await readFile(path.join(f.root, "admission.json")));
  admission.ledger = f.file("ledger");
  await mkdir(admission.ledger, { mode: 0o700 });
  admission.phaseGrant.requestSha256 = f.expect.requestSha256;
  await writeFile(admissionPath, jsonBytes(admission), { mode: 0o600 });
}

async function verifyTestEditReplay({ f, before, after, diff }) {
  await bindTestEditRequest(f);
  await prepareFixture(f);
  const files = path.join(f.file("export"), "files");
  for (const [i, name] of largeTests.entries()) {
    for (const [side, body] of [["base", before[i]], ["target", after[i]]]) {
      const sealed = path.join(files, side, name);
      if (Buffer.byteLength(body) <= 128 * 1024) {
        assert.deepEqual(await readFile(sealed), Buffer.from(body));
        continue;
      }
      const notice = await readFile(sealed, "utf8");
      for (const value of [name, String(Buffer.byteLength(body)), hash(body), "omitted", ".patch"]) {
        assert.ok(notice.includes(value), value);
      }
      assert.ok(!notice.includes("padding"));
    }
  }
  assert.equal(await readFile(path.join(files, "diff/packet-1.patch"), "utf8"), diff);
  assert.equal(diff.match(/^@@ /gm).length, 4);
  const { verified } = await replayFixture(f, "complete");
  assert.equal(verified.result.verdict, "no_findings");
  assert.equal(verified.coverage, "whole-file");
}

test("large modified tests retain every hunk through sealed CLI preparation and replay", async () => {
  await verifyTestEditReplay(await modifiedTests());
});

test("large modified tests shrink and grow across 128 KiB through CLI replay", async () => {
  const edits = await modifiedTests([131073, 131072], (_before, after) => {
    after[0] = after[0].replace("// padding\n", "");
    after[1] = after[1].replace("// padding\n", "// padding\n// padding\n");
  });
  assert.ok(Buffer.byteLength(edits.after[0]) < 128 * 1024);
  assert.ok(Buffer.byteLength(edits.after[1]) > 128 * 1024);
  await verifyTestEditReplay(edits);
});

test("large modified tests preserve split annotated hunks and reject changed seals", async () => {
  const { f, after } = await modifiedTests([131072, 131073]);
  const { request } = f;
  request.diffProtocol = "annotated-diff-v1";
  request.limits.diffBytes = 560;
  const { files, manifest } = await buildExport(request);
  assert.equal(files.get("target/" + largeTests[0]).toString(), after[0]);
  const message = files.get("target/" + largeTests[1]).toString();
  assert.ok(message.includes(hash(after[1])));
  assert.match(message, /other packets may contain more hunks/i);
  assert.match(message, /Read every assigned diff\/packet-\*\.patch/);
  const patches = manifest.packets.map(packet => {
    const patch = files.get(packet.paths.find(name => name.endsWith(".patch")));
    assert.equal(hash(patch), packet.grounding.patchSha256);
    return patch.toString();
  });
  assert.equal(patches.length, 4);
  for (const [i, patch] of patches.entries()) {
    const label = (i % 2 ? "last" : "first") + " ";
    assert.ok(patch.includes("-// " + label + "old " + Math.floor(i / 2)), patch);
    assert.ok(patch.includes("+// " + label + "new " + Math.floor(i / 2)));
  }
  const directory = f.file("export");
  const expected = await prepareExport(directory, request, null);
  assert.deepEqual((await checkExport(directory, expected, request)).manifest, manifest);
  const notice = path.join(directory, "files", "target", largeTests[1]);
  await fsPromises.chmod(notice, 0o600);
  await writeFile(notice, "changed");
  await fsPromises.chmod(notice, 0o400);
  await assert.rejects(checkExport(directory, expected, request), /Changed export bytes/);
  request.limits.diffBytes = 256;
  await assert.rejects(buildExport(request), /hunk exceeds packet limit/);
});

test("large modified tests reject unsafe unchanged lines and excess source bytes", async () => {
  for (const content of ["\0", "token=" + "a".repeat(20)]) {
    const { f } = await modifiedTests([169404], (before, after) => {
      for (const side of [before, after]) side[0] = side[0].slice(0, 80000) + content + side[0].slice(80000);
    });
    await assert.rejects(buildExport(f.request), /Suspect export content/);
  }
  const { f } = await modifiedTests([4 * 1024 * 1024]);
  await assert.rejects(buildExport(f.request), /Export byte or file limit exceeded/);
});

test("large modified tests reject unclassified host paths in changed hunks before CLI export", async () => {
  const hostPath = ["", "home", "unclassified-user", "secret"].join("/");
  for (const side of ["base", "target"]) {
    const { f, diff } = await modifiedTests([169404], (before, after) => {
      const source = side === "base" ? before : after;
      source[0] = source[0].replace("first", "first " + hostPath);
    });
    assert.ok(diff.includes(hostPath));
    await bindTestEditRequest(f);
    const result = await runFixture(f, "--prepare", ...f.flags, ...f.hostFlags);
    assert.match(result.error ?? "", /Review export contains an unclassified host path/, side);
    await assert.rejects(stat(f.file("export")), { code: "ENOENT" });
  }
});

test("large modified tests reject unclassified host paths in omitted lines before CLI export", async () => {
  const hostPath = ["", "private", "unclassified", "file"].join("/");
  const { f, diff } = await modifiedTests([169404], (before, after) => {
    for (const source of [before, after]) {
      source[0] = source[0].slice(0, 80000) + " " + hostPath + "\n" + source[0].slice(80000);
    }
  });
  assert.ok(!diff.includes(hostPath));
  await bindTestEditRequest(f);
  const result = await runFixture(f, "--prepare", ...f.flags, ...f.hostFlags);
  assert.match(result.error ?? "", /Review export contains an unclassified host path/);
  await assert.rejects(stat(f.file("export")), { code: "ENOENT" });
});

test("large modified tests require full files for citation follow-ups before launch", async () => {
  const { f } = await modifiedTests([131073]);
  f.request.snapshot.citationPrior = {
    declaration: "gate.txt", directory: f.file("prior"), statusSha256: hash("status"),
    request: f.file("prior-request"), requestSha256: hash("request"),
    export: f.file("prior-export"), exportSha256: hash("export"),
  };
  await assert.rejects(buildExport(f.request), /Whole-file export limit exceeded/);
});

test("large modified tests reject symlinks, mode changes and unsafe preimages", async () => {
  for (const mode of ["120000", "100755"]) {
    const { f } = await modifiedTests([169404], undefined, mode);
    await assert.rejects(buildExport(f.request), /Whole-file export limit exceeded|Expected regular Git export file/);
  }
  const { f } = await modifiedTests([169404], before => {
    before[0] = before[0].replace("first old", "first old\0");
  });
  await assert.rejects(buildExport(f.request), /Suspect export content/);
});

test("large modified tests retain limits for plans, attachments, fixes and impacted files", async t => {
  const { f, after } = await modifiedTests([131073]);
  const { request, workspace } = f;
  const name = largeTests[0];
  const attachment = structuredClone(request);
  attachment.attachments[name] = hash(after[0]);
  await assert.rejects(buildExport(attachment), /Unsafe or oversized artifact/);
  const plan = structuredClone(request);
  const proposal = Object.keys(plan.worker.identity.inputs).find(file => file.endsWith("/proposal.md"));
  const planTree = tree(workspace, request.snapshot.plan);
  planTree.set(proposal, planTree.get(name));
  assert.throws(() => planFiles(plan.worker, planTree, true, undefined, true), /Whole-file export limit exceeded/);
  const fix = structuredClone(request);
  fix.reviewProtocol = "incremental-v1";
  fix.snapshot.localFix = { declaration: "gate.txt", parent: fix.snapshot.base, impacted: [],
    parentDirectory: f.file("prior"), parentStatusSha256: hash("status"),
    parentRequestPath: f.file("prior-request"), parentRequestSha256: hash("request"),
    parentExport: f.file("prior-export"), parentExportSha256: hash("export") };
  await assert.rejects(buildExport(fix), /Whole-file export limit exceeded/);

  // An unchanged impacted file must fail independently of the size of the edited file.
  const base = request.snapshot.target;
  await writeFile(path.join(workspace, "fix.json"), "{}");
  t.after(() => rm(path.join(workspace, "fix.json")));
  request.attachments["fix.json"] = hash("{}");
  for (const changed of ["small.txt", name]) {
    await writeFile(path.join(workspace, changed), changed === name ? after[0] + "// edit\n" : "small\n");
    f.git("add", "--", changed);
    f.git("commit", "-m", "Targeted edit", "--", changed);
    const target = f.git("rev-parse", "HEAD").trim();
    const { diff } = changedEntries(workspace, base, target, tree(workspace, base), tree(workspace, target),
      request.worker.identity.change);
    request.worker.identity.candidate = target;
    request.worker.scope = [name, "small.txt"];
    Object.assign(request.snapshot, { base, target, diffSha256: hash(diff),
      prFix: { declaration: "fix.json", source: "gate.txt", impacted: changed === name ? [] : [name] } });
    request.snapshot.gates[0].commit = target;
    await assert.rejects(buildExport(request), /Whole-file export limit exceeded/);
  }
});

test("large modified tests fail closed when either verified source is missing", () => {
  const base = { oid: "base" };
  const target = { oid: "target" };
  const eligible = new Set([base, target]);
  for (const present of [base, target]) {
    const inventory = new Map([[present.oid, Buffer.alloc(sharedChecks.fileLimit + 1)]]);
    assert.throws(() => sharedChecks.testContextNotices({
      eligible, inventory, needed: [base, target], totalLimit: schemas.totalLimit,
      entries: [{ before: "tests/edit.mjs", after: "tests/edit.mjs" }], diff: "",
      sourceEntry: name => name.startsWith("base/") ? base : target,
    }), /Missing oversized test source/);
  }
});

test("large modified tests charge repeated source blobs against the aggregate limit", async () => {
  const size = 2200000;
  const { f } = await modifiedTests([size, size], (before, after) => {
    before[1] = before[0];
    after[1] = after[0];
  });
  await assert.rejects(buildExport(f.request), /Export byte or file limit exceeded/);
});

test("review schema exports preserve parser identity and reject unsafe inventory", () => {
  for (const key of ["absolute", "canonical", "equal", "fields", "fileLimit", "jsonBytes", "planningPrefix",
    "relative", "scanExport", "separate", "sha", "utf8", "within"]) {
    assert.strictEqual(schemas[key], sharedChecks[key], key);
  }
  schemas.fields({ path: "file" }, ["path"], "entry");
  assert.throws(() => schemas.fields({ path: "file", extra: true }, ["path"], "entry"), /Invalid entry/);
  schemas.scanExport("src/example", Buffer.from("safe"));
  assert.throws(() => schemas.scanExport("../example", Buffer.alloc(0)), /Suspect export path/);
  assert.throws(() => schemas.scanExport("file", Buffer.from([0])), /Suspect export content/);
});

test("local fixes and citation predecessors retain scope and independent sessions", () => {
  const { checkLocalFixBinding, checkLocalFixFindings, checkCitationScope } = sharedChecks;
  assert.strictEqual(parentChecks.checkLocalFixBinding, checkLocalFixBinding);
  assert.strictEqual(parentChecks.checkLocalFixFindings, checkLocalFixFindings);
  assert.strictEqual(parentChecks.checkCitationScope, checkCitationScope);
  const prior = {
    mode: "candidate", reviewProtocol: "incremental-v1", standalone: false,
    snapshot: { target: "parent", plan: "plan", planDigest: "digest", base: "main" },
    policy: { session: { limit: 2 }, finishReference: "first" },
    fileAcceptance: { "io.mjs": ["handles errors"] },
    worker: {
      identity: { workspace: "repo", change: "demo", group: "local", task: "1", action: "fix",
        inputs: { files: ["io.mjs"] } },
      evidenceRoots: ["original"], authority: { local: true }, scope: ["io.mjs"],
      acceptance: ["tests pass"], outcome: { goal: "safe reads" }, nonGoals: ["publish"],
    },
  };
  const bytes = jsonBytes(prior);
  const request = structuredClone(prior);
  request.snapshot.localFix = { parent: "parent", parentDirectory: "original" };
  request.snapshot.citationPrior = { requestSha256: hash(bytes) };
  checkLocalFixBinding(prior, request);
  checkCitationScope(prior, bytes, request);
  const mismatch = /original review scope/;
  assert.throws(() => checkCitationScope(prior, bytes, { ...request, standalone: true }), mismatch);
  const otherBytes = jsonBytes({ ...prior, standalone: true });
  const withDigest = data => ({
    ...request, snapshot: { ...request.snapshot, citationPrior: { requestSha256: hash(data) } },
  });
  assert.throws(() => checkCitationScope(prior, otherBytes, withDigest(otherBytes)), mismatch);
  assert.throws(() => checkCitationScope(prior, bytes, withDigest(otherBytes)), mismatch);
  for (const predecessor of [
    { ...prior, mode: "charter" },
    { ...prior, packetRetry: true },
    { ...prior, snapshot: { ...prior.snapshot, localFix: request.snapshot.localFix } },
  ]) {
    const data = jsonBytes(predecessor);
    assert.throws(() => checkCitationScope(predecessor, data, withDigest(data)), mismatch);
  }
  for (const field of [
    "snapshot.plan", "snapshot.planDigest", "policy.session.limit", "worker.identity.change",
    "snapshot.localFix.parent", "snapshot.localFix.parentDirectory", "fileAcceptance",
    "worker.authority", "worker.scope", "worker.acceptance", "worker.outcome", "worker.nonGoals",
    "worker.identity.inputs", "worker.identity.workspace", "worker.identity.group",
    "worker.identity.task", "worker.identity.action",
  ]) {
    const changed = structuredClone(request);
    const path = field.split(".");
    const key = path.pop();
    path.reduce((object, part) => object[part], changed)[key] = "different";
    assert.throws(() => checkLocalFixBinding(prior, changed), /binding differs/, field);
    if (["snapshot.plan", "snapshot.planDigest", "policy.session.limit", "worker.identity.change"].includes(field)) {
      assert.throws(() => checkCitationScope(prior, bytes, changed), /original review scope/, field);
    }
  }
  request.policy.finishReference = "second";
  checkCitationScope(prior, bytes, request);
  assert.throws(() => checkLocalFixBinding(prior, request), /binding differs/);
  request.snapshot.base = "other";
  assert.throws(() => checkCitationScope(prior, bytes, request), /original review scope/);
  const finding = { severity: "low" };
  const declaration = { dispositions: [{ finding }] };
  const verified = { phase: "complete", proofComplete: true, sessions: ["old"], replay: { observations: [] },
    result: { verdict: "findings", findings: [finding], coverageLimitations: [] } };
  checkLocalFixFindings(verified, declaration, "new");
  assert.throws(() => checkLocalFixFindings(verified, declaration, "old"), /unproved/);
});

test("replay summaries reject missing or extra evidence and preserve report framing", () => {
  const { directReplayResult, legacyReplayResult, nativeReviewReport } = sharedChecks;
  assert.strictEqual(replayChecks.directReplayResult, directReplayResult);
  assert.strictEqual(replayChecks.legacyReplayResult, legacyReplayResult);
  assert.strictEqual(replayChecks.nativeReviewReport, nativeReviewReport);
  const entries = ["raw", "request.md", "status.json", "result.json", "report.md"];
  const replay = { files: { "report.md": "ok" }, phase: "complete" };
  assert.equal(directReplayResult(entries, replay).deliveryAccepted, false);
  assert.equal(legacyReplayResult(entries, {}, replay, replay).phase, "complete");
  assert.throws(() => directReplayResult(entries.slice(1), replay), /inventory/);
  assert.throws(() => legacyReplayResult([...entries, "extra"], {}, replay, replay), /inventory/);
  const reports = [{ index: 1, report: "ok" }];
  assert.equal(nativeReviewReport(reports, 1).toString(), "ok\n");
  assert.equal(nativeReviewReport(reports, 2).toString(), "Packet 1\nok\n");
});

test("legacy approach replay uses observed completion and retained status independently", () => {
  const entries = ["raw", "request.md", "status.json", "result.json", "report.md"];
  const status = { phase: "rejected", rejection: { reason: "policy" }, sessions: ["original"],
    result: { verdict: "stale" } };
  const reconstructed = {
    files: { "report.md": "ok" }, phase: "complete", sessions: ["other"], rejection: "ignored",
    result: { verdict: "findings" },
    observed: { phase: "complete", receipts: [{ admission: "first" }, { admission: "second" }] },
  };
  const replay = mode => sharedChecks.legacyReplayResult(entries, { mode }, status, reconstructed);
  const expected = { phase: "rejected", rejection: { reason: "policy" }, sessions: ["original"],
    result: { verdict: "findings" }, deliveryAccepted: false };
  assert.deepEqual(replay("approach"), { ...expected, approach: "first" });
  assert.deepEqual(replay("candidate"), expected);
  reconstructed.observed.phase = "pending";
  assert.deepEqual(replay("approach"), expected);
  delete status.rejection;
  assert.equal(Object.hasOwn(replay("approach"), "rejection"), false);
  assert.throws(() => sharedChecks.legacyReplayResult(entries.slice(0, -1), { mode: "approach" },
    status, reconstructed), /inventory/);
});

test("the native supervisor applies Windows long paths and settles cancellation at both timeout ranges", async () => {
  const namespace = ["", "", "?", ""].join(path.win32.sep);
  const prefix = "C:\\fixture\\";
  const short = prefix + "s".repeat(239 - prefix.length);
  const long = short + "s";
  const maxCwd = prefix + "c".repeat(258 - prefix.length);
  const overMaxCwd = maxCwd + "c";
  const share = path.win32.join("\\\\server\\share", "s").slice(0, -1);
  const unc = share + "u".repeat(259 - share.length);
  assert.equal(supervisorScriptPath(short, "win32"), short);
  assert.equal(supervisorScriptPath(namespace + long, "win32"), namespace + long);
  assert.equal(supervisorScriptPath(unc, "win32"), namespace + "UNC\\" + unc.slice(2));
  assert.equal(supervisorScriptPath(long, "linux"), long);
  assert.equal(supervisorWorkingDirectory(unc.slice(0, -1), "win32"), unc.slice(0, -1));
  assert.equal(supervisorWorkingDirectory(unc, "win32"), namespace + "UNC\\" + unc.slice(2));
  assert.equal(supervisorWorkingDirectory(namespace + overMaxCwd, "win32"), namespace + overMaxCwd);
  assert.equal(supervisorWorkingDirectory(overMaxCwd, "linux"), overMaxCwd);
  assert.equal(supervisorExecutablePath(long + ".BAT . ", "win32"), long + ".BAT . ");
  for (const [metadata, args, timeoutMs, expected] of [
    [true, ["--help"], 1000, 250],
    [true, ["--version"], 120, 120],
    [true, ["--max-turns", "SYNTHETIC_NONINTEGER", "--version"], 1000, 0],
    [false, ["--help"], 1000, 0],
    [false, ["--review"], 1000, 0],
  ]) {
    let payload;
    const launch = { executable: "fixture", args, env: {}, input: "" };
    await superviseReview("python", launch, { cwd: ".", metadata, timeoutMs, postLeaderGraceMs: 500 }, {
      platform: "linux",
      start() {
        const child = Object.assign(new EventEmitter(), { stdin: new PassThrough(), stdout: new PassThrough() });
        child.stdin.once("data", bytes => {
          payload = JSON.parse(bytes);
          queueMicrotask(() => child.emit("close", 1));
        });
        return child;
      },
    });
    assert.equal(payload.postLeaderGraceMs ?? 0, expected);
    assert.equal(Boolean(payload.allowBrokenPipeGrace), expected > 0);
  }
  for (const [timeoutMs, cwd, expectedCwd, expectedPayloadCwd, executable, expectedExecutable] of [
    [600000, maxCwd, maxCwd, maxCwd, long + ".cmd", long + ".cmd"],
    [1800000, overMaxCwd, namespace + overMaxCwd, null, long + ".cmd", long + ".cmd"],
    [1800000, unc, namespace + "UNC\\" + unc.slice(2), null, long + ".bAT. ", long + ".bAT. "],
    [1800000, overMaxCwd, namespace + overMaxCwd, null, long + ".exe", namespace + long + ".exe"],
  ]) {
    const controller = new AbortController();
    const launch = { executable, args: ["--review"], env: {}, input: "review prompt" };
    const bounds = { cwd, timeoutMs, signal: controller.signal };
    const result = await superviseReview("python", launch, bounds, {
      platform: "win32",
      script: long + ".py",
      start(python, args, options) {
        assert.equal(python, "python");
        assert.deepEqual(args, ["-I", "-B", namespace + long + ".py"]);
        assert.equal(options.cwd, expectedCwd);
        const child = new EventEmitter();
        child.stdin = new PassThrough();
        child.stdout = new PassThrough();
        child.stdin.once("data", bytes => {
          const request = JSON.parse(bytes);
          assert.deepEqual(request.argv, [expectedExecutable, "--review"]);
          assert.equal(request.cwd, expectedPayloadCwd);
          assert.equal(request.timeoutMs, timeoutMs);
          assert.equal(request.postLeaderGraceMs ?? 0, 0);
          assert.equal(Buffer.from(request.input, "base64").toString(), "review prompt");
          queueMicrotask(() => controller.abort());
        });
        child.stdin.once("end", () => {
          child.stdout.end(JSON.stringify({
            code: null, signal: null, outcome: "canceled", quiescent: true, stdout: "", stderr: "",
          }));
          child.emit("close", 0);
        });
        return child;
      },
    });
    assert.equal(result.outcome, "canceled");
    assert.equal(result.quiescent, true);
    assert.deepEqual(result.stdout, Buffer.alloc(0));
    const canceled = await superviseReview("python", launch, bounds, {
      platform: "win32", start: () => assert.fail("pre-canceled review started"),
    });
    assert.equal(canceled.outcome, "canceled");
  }
});

test("the Windows worktree request preserves batch names and uses the cwd boundary", {
  skip: process.platform !== "win32",
}, async (t) => {
  const root = makePrivateTempDir("review-paths-", t);
  const nameAt = (length, suffix = "") => path.join(root, "x".repeat(length - root.length - 1 - suffix.length) + suffix);
  const executable = nameAt(250, ".bAT");
  await writeFile(executable, "@rem synthetic reviewer");
  for (const length of [258, 259]) {
    const workspace = nameAt(length);
    const gitDir = path.join(workspace, ".git");
    await mkdir(gitDir, { recursive: true });
    const result = await launchWorktreeReview({
      workspace, gitDir, common: gitDir, gitArgs: [], prompt: "Synthetic worktree review",
      settings: { client: "claude", model: "claude-opus-5-5", timeoutMs: 2000 }, session: randomUUID(),
    }, {
      resolveExecutable: (client) => client === "claude" ? executable : process.execPath,
      resolvePython: () => process.execPath,
      createScratch: (prefix) => makePrivateTempDir(prefix),
      hostEnv: { ANTHROPIC_API_KEY: "fixture-only" },
      supervise: async (_python, invocation) => {
        const request = JSON.parse(await readFile(invocation.args.at(-1), "utf8"));
        if (request.probe) {
          return { quiescent: true, outcome: "exit", code: 0, stdout: Buffer.from("review-sandbox-verified") };
        }
        assert.equal(request.executable, executable);
        assert.equal(request.cwd, length === 259 ? path.toNamespacedPath(workspace) : workspace);
        return { quiescent: true, outcome: "exit", code: 0, stdout: Buffer.from("synthetic result") };
      },
    });
    assert.equal(result.stdout.toString(), "synthetic result");
  }
});

test("offline --admit binds runtime limits and ledger, publishes privately and replays --check", async (t) => {
  await t.test("failover credential reads reject unsafe locations, permissions and contents without disclosure", async t => {
    const { readFailoverKey } = await import("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs");
    const root = makePrivateTempDir("credential-check-", t);
    const file = path.join(root, "secret-location");
    const read = () => readFailoverKey(file, []);
    const rejected = err => err.message === "Claude failover credential unavailable or invalid";
    const line = "ANTHROPIC_API_KEY=synthetic-secret";
    for (const bad of [line + "\n" + line, line + "\nOTHER=1", line + "$(echo)", line + " ", line + "\n\n",
      "export " + line, line + "a".repeat(16384), "ANTHROPIC_API_KEY="]) {
      await writeFile(file, bad, { mode: 0o600 });
      await assert.rejects(read(), rejected);
    }
    await writeFile(file, line);
    assert.equal(await read(), "synthetic-secret");
    await assert.rejects(readFailoverKey(file, [root]), rejected);
    const alias = path.join(root, "other");
    await fsPromises.link(file, alias);
    await assert.rejects(read(), rejected);
    await fsPromises.unlink(alias);
    if (process.platform !== "win32") {
      await fsPromises.chmod(file, 0o640);
      await assert.rejects(read(), rejected);
      await fsPromises.chmod(file, 0o600);
      await fsPromises.symlink(file, alias);
      await assert.rejects(readFailoverKey(alias, []), rejected);
      await fsPromises.unlink(alias);
      await fsPromises.symlink(root, alias);
      await assert.rejects(readFailoverKey(file, [alias]), rejected);
      await assert.rejects(readFailoverKey(file, [path.join(alias, "secret-location", "missing")]), rejected);
      await assert.rejects(readFailoverKey(path.join(alias, "secret-location"), []), rejected);
    }
  });
  const fixture = await directFixture(t, "ok", { standalone: true });
  const cli = fileURLToPath(new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs", import.meta.url));
  const run = (command, ...args) => spawnSync(process.execPath, [cli, command, ...fixture.flags, ...fixture.hostFlags, ...args],
    { env: fixture.env, encoding: "utf8", timeout: process.platform === "win32" ? 120000 : 30000 });
  const { maxBudgetUsd, runTimeoutMs, ...newHost } = JSON.parse(await readFile(fixture.file("host.json")));
  const config = { ...newHost, schemaVersion: 4 };
  assert.throws(() => directReviewHost({ ...config, postLeaderGraceMs: 250 }));
  assert.throws(() => directReviewHost({ ...config, reviewer: { ...config.reviewer, postLeaderGraceMs: 250 } }));
  await writeFile(fixture.file("host.json"), jsonBytes(config));
  const expect = { ...fixture.expect, configurationSha256: hash(jsonBytes(config)) };
  await writeFile(fixture.file("expect.json"), jsonBytes(expect));
  const prepared = run("--prepare");
  assert.equal(prepared.status, 0, prepared.stderr);
  Object.assign(expect, JSON.parse(prepared.stdout));
  await writeFile(fixture.file("expect.json"), jsonBytes(expect));

  const ledger = fixture.file("ledger");
  const pin = await ledgerIdentity(ledger, []);
  const budget = reviewBudget({ schemaVersion: 2, mode: "tokens", maxInvocationTokens: 1_000_000,
    maxRunTokens: 2_000_000, maxChangeTokens: 3_000_000 });
  const output = fixture.file("new");
  await mkdir(output, { mode: 0o700 });
  const file = path.join(output, "admission.json");
  const template = fixture.file("template.json");
  const runtimeSha256 = hash(jsonBytes(expect.runtime));
  const limits = { maxInputTokens: 400_000, maxOutputTokens: 100, maxRequests: 2, overheadTokens: 100, tokensPerByte: 1 };
  const value = { schemaVersion: 2, configurationSha256: expect.configurationSha256, ledger, phase: "execution", budget,
    tokenQualification: { schemaVersion: 1, kind: "bounded-review-tokens", verified: true, reference: "limits",
      enforcementReference: "test", configurationSha256: expect.configurationSha256, runtimes: [{ ...limits, runtimeSha256 }] } };
  const scope = reviewSpendScope(fixture.request, expect, await buildExport(fixture.request), config, value, budget, pin);
  value.explicitGrant = { kind: "contained-review-single-run", reference: "approved-run", verified: true, runs: 1, ...scope };
  const attempt = async (runtimeLimits) => {
    value.tokenQualification.runtimes = [runtimeLimits];
    await writeFile(template, jsonBytes(value), { mode: 0o600 });
    return run("--admit", "--template", template, "--admission", file);
  };
  for (const invalid of [{ ...limits, overheadTokens: 0 }, { ...limits, runtimeSha256: "f".repeat(64) }]) {
    const result = await attempt(invalid);
    assert.equal(result.status, 1, result.stdout);
    assert.match(result.stderr, /invocation token cap|differs from retained inputs/);
    assert.deepEqual(await readdir(output), []);
  }
  const result = await attempt(limits);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).ledgerIdentity, pin);
  const admission = await readFile(file);
  assert.equal(JSON.parse(admission).tokenQualification.runtimes[0].runtimeSha256, runtimeSha256);
  if (process.platform !== "win32") assert.equal((await stat(file)).mode & 0o777, 0o600);
  const replay = run("--check", "--admission", file);
  assert.equal(replay.status, 0, replay.stderr);
  assert.deepEqual(JSON.parse(replay.stdout), JSON.parse(result.stdout));
  assert.equal((await attempt(limits)).status, 1);
  assert.deepEqual(await readFile(file), admission);
  assert.deepEqual(await readdir(ledger), []);
  await rename(file, fixture.file("retained-admission.json"));
  await rename(ledger, fixture.file("retained-ledger"));
  await mkdir(ledger, { mode: 0o700 });
  const replaced = await attempt(limits);
  assert.equal(replaced.status, 1, replaced.stdout);
  assert.match(replaced.stderr, /exact single-run review/);
  assert.deepEqual(await readdir(output), []);
});

test("offline admission verifies the retained phase ledger and awaits environment checks", async (t) => {
  const root = makePrivateTempDir("review-test-", t);
  const file = (name) => path.join(root, name);
  const ledger = path.join(root, "review-ledger");
  await mkdir(ledger, { mode: 0o700 });
  const plan = "b".repeat(40);
  const pin = await ledgerIdentity(ledger, []);
  const expect = { schemaVersion: 2, configurationSha256: "a".repeat(64), requestSha256: "b".repeat(64),
    exportSha256: "c".repeat(64), runtime: { client: "fixture" } };
  const budget = reviewBudget({ schemaVersion: 2, mode: "tokens", maxInvocationTokens: 100, maxRunTokens: 200, maxChangeTokens: 300 });
  const value = { schemaVersion: 2, configurationSha256: expect.configurationSha256, ledger, phase: "execution", budget,
    tokenQualification: { schemaVersion: 1, kind: "bounded-review-tokens", verified: true, reference: "limits",
      enforcementReference: "test", configurationSha256: expect.configurationSha256,
      runtimes: [{ maxInputTokens: 50, maxOutputTokens: 10, maxRequests: 1, overheadTokens: 1, tokensPerByte: 1 }] },
    phaseGrant: { kind: "contained-review-phase", verified: true, reference: "phase", change: "fixture-change",
      phase: "execution", policyRevision: plan, requestSha256: expect.requestSha256, authorityReference: "execution",
      ledgerIdentity: pin } };
  const base = { template: file("template.json"), file: file("admission.json"), excluded: [], expect,
    request: { mode: "candidate", policy: { parent: plan }, snapshot: { target: plan },
      worker: { identity: { change: "fixture-change", attempt: "candidate-1", plan },
        authority: { executionReference: "execution" } } },
    policy: { mode: "auto-approved", phases: ["execution"], budget, maxReviews: 1 }, config: { schemaVersion: 4, packetConcurrency: 1 },
    prepared: { manifest: { packets: [{}] } }, transport: "direct-cli" };
  const checkEnvironment = (spend) => assert.equal(spend.ledgerIdentity, pin);
  await writeFile(base.template, jsonBytes({ ...value, phaseGrant: { ...value.phaseGrant, ledgerIdentity: "f".repeat(64) } }), { mode: 0o600 });
  await assert.rejects(writeReviewAdmission(base, checkEnvironment), /ledgerIdentity differs/);
  await assert.rejects(readFile(base.file), { code: "ENOENT" });
  await writeFile(base.template, jsonBytes(value));
  const rejectLater = async () => {
    await new Promise((resolve) => setImmediate(resolve));
    throw new Error("Delayed environment check failed");
  };
  await assert.rejects(writeReviewAdmission(base, rejectLater), /Delayed environment check failed/);
  assert.deepEqual((await readdir(root)).sort(), ["review-ledger", "template.json"]);
  await writeReviewAdmission(base, checkEnvironment);
  assert.equal(JSON.parse(await readFile(base.file)).phaseGrant.ledgerIdentity, pin);
  assert.deepEqual(await readdir(ledger), []);
  await rename(base.file, file("retained-admission.json"));

  const second = { client: "codex" };
  const paired = { ...base, request: { ...base.request, implementerFamily: "google", reviewProtocol: "incremental-v1" },
    expect: { ...expect, runtime: { client: "claude" }, secondOpinionRuntime: second },
    config: { ...base.config, packetConcurrency: 3, secondOpinionReviewer: { reviewer: second } } };
  const concurrencyQualification = ["primary", "second"].map(reference => ({
    schemaVersion: 1, kind: "review-concurrency-qualification", verified: true, reference,
    packetConcurrency: 3, containmentReference: "containment", rateLimitsReference: "rate" }));
  const template = { ...value, nativeQualifications: [null, null], concurrencyQualification,
    tokenQualification: { ...value.tokenQualification, runtimes: Array(2).fill(value.tokenQualification.runtimes[0]) } };
  await writeFile(base.template, jsonBytes(template));
  await writeReviewAdmission(paired, checkEnvironment);
  const records = JSON.parse(await readFile(base.file)).concurrencyQualification;
  assert.deepEqual(records.map(record => record.runtimeSha256),
    [paired.expect.runtime, second].map(runtime => hash(jsonBytes(runtime))));
  await rename(base.file, file("paired-admission.json"));
  concurrencyQualification[1].runtimeSha256 = records[0].runtimeSha256;
  await writeFile(base.template, jsonBytes(template));
  await assert.rejects(writeReviewAdmission(paired, checkEnvironment), /runtimeSha256 differs/);
  await writeFile(base.template, jsonBytes(value));
  await rename(ledger, file("retained-ledger"));
  await mkdir(ledger, { mode: 0o700 });
  await assert.rejects(writeReviewAdmission(base, checkEnvironment), /ledgerIdentity differs/);
  const unpinned = { ...value.phaseGrant };
  delete unpinned.ledgerIdentity;
  await writeFile(base.template, jsonBytes({ ...value, phaseGrant: unpinned }));
  await assert.rejects(writeReviewAdmission(base, checkEnvironment), /review phase grant/);
  await assert.rejects(readFile(base.file), { code: "ENOENT" });
});

test("deduplication requires identical reviewed postimage and retains protected evidence", () => {
  const request = { attachments: { "same": "x", "different": "y", "gate": "z" }, snapshot: { gates: [{ evidence: "gate" }] } };
  const files = new Map([["context/same", Buffer.from("a")], ["target/same", Buffer.from("a")],
    ["context/different", Buffer.from("a")], ["target/different", Buffer.from("b")],
    ["context/gate", Buffer.from("a")], ["target/gate", Buffer.from("a")]]);
  const common = ["context/same", "context/different", "context/gate"];
  assert.deepEqual(deduplicateAttachments(request, files, common), ["same"]);
  assert.deepEqual(common, ["target/same", "context/different", "context/gate"]);
  assert.equal(files.has("target/same"), true);
  assert.equal(files.has("context/gate"), true);
  const missing = new Map([["context/same", Buffer.from("a")], ["target/same", Buffer.from("a")]]);
  const unrelated = ["context/other"];
  assert.throws(() => deduplicateAttachments({ attachments: { same: "x" }, snapshot: {} }, missing, unrelated), /missing from the common inventory/);
  assert.deepEqual(unrelated, ["context/other"]);
  assert.equal(missing.has("context/same"), true);
});

const beginReceipt = "BEGIN_REVIEW_RECEIPT";
const endReceipt = "END_REVIEW_RECEIPT";

test("Pi whole-file replay validates parallel reads and fails closed on damaged streams", () => {
  // Synthetic qualification replay: two complete reads overlap before either finishes.
  const events = readFileSync(new URL("./fixtures/pi-native-synthetic-replay.jsonl", import.meta.url), "utf8").trimEnd().split("\n").map(JSON.parse);
  const runtime = { session: events[0].id, version: piReviewer.version, model: piReviewer.model, route: piReviewer.relay,
    maxTurns: 8, explicit: { client: piReviewer.client, provider: piReviewer.provider, reasoningEffort: piReviewer.effort, requestLimit: 8 } };
  const files = new Map([["a.txt", Buffer.from("alpha fixture\nsecond line\n")], ["b.txt", Buffer.from("bravo fixture\nsecond line\n")]]);
  const processResult = (rows = events) => ({ quiescent: true, outcome: "exit", code: 0, signal: null,
    stderr: Buffer.alloc(0), stdout: Buffer.from(rows.map(JSON.stringify).join("\n") + "\n") });
  const audit = (rows, assigned = [...files.keys()], requiredParallel = true) =>
    auditPiStream(processResult(rows), runtime, assigned, false, files, requiredParallel);
  assert.equal(audit(events), "Both synthetic fixtures were read completely.");
  assert.equal(audit(events, [...files.keys()], false), "Both synthetic fixtures were read completely.");
  const nullEvent = [...events];
  nullEvent[2] = null;
  assert.throws(() => audit(nullEvent), { message: "Unexpected Pi native stream event" });
  for (const mutate of [
    rows => { rows[0].cwd = "/other"; },
    rows => { rows[3].message.sections.preamble = "changed"; },
    rows => { rows[8].assistantMessageEvent.toolName = "shell"; },
    rows => { rows[15].args.path = "/review/other"; },
    rows => { rows[17].result.structuredContent = "partial"; },
    rows => { rows[17].isError = true; },
    rows => { rows[23].toolResults = []; },
    rows => { rows[31].willRetry = true; },
    rows => { rows[32].aborted = true; },
  ]) {
    const rows = structuredClone(events);
    mutate(rows);
    assert.throws(() => audit(rows));
  }
  assert.throws(() => audit(events, ["a.txt"]));
  assert.throws(() => auditPiStream({ ...processResult(), code: 1 }, runtime, [...files.keys()], false, files, true));
  assert.throws(() => auditPiStream({ ...processResult(), stdout: Buffer.from("partial") }, runtime, [...files.keys()], false, files, true));
});

test("candidate prompt ends with the exact clean packet template", () => {
  const target = "0123456789abcdef0123456789abcdef01234567";
  const context = { target };
  const prompt = reviewPrompt({ mode: "candidate" }, context, { paths: ["base/a", "target/b"] }, 1, 3, "candidate-ref");
  const suffix = [beginReceipt, "Verdict: No findings", `Target: ${target}`,
    `{"target":"${target}","packet":2,"findings":[],"coverageLimitations":[]}`, endReceipt].join("\n");
  assert.equal(prompt.slice(-suffix.length), suffix);
  const instructions = prompt.slice(0, -suffix.length);
  assert.match(instructions, /Batch whole-file Read calls/);
  assert.match(instructions, /file_path as the sole argument.*Read exactly these paths/);
  assert.deepEqual(instructions.split("\n").filter((line) => line.startsWith("/review/")), ["/review/base/a", "/review/target/b"]);
  assert.match(instructions, /Inherent read-only, no-shell, no-network constraints and future groups are not coverageLimitations/);
  assert.match(instructions, /Use \[\] for coverageLimitations when all assigned files were read/);
  assert.match(instructions, /Verdict: Findings.*findings/);
  assert.match(instructions, /nothing after END_REVIEW_RECEIPT/);
  assert.match(instructions, /Do not use lines beginning with Verdict: outside the block, even if indented/);
  assert.ok(instructions.includes(`Packet: 2 of 3\nNative reference: candidate-ref\n${JSON.stringify(context)}\n`));
});

test("planning lenses preserve pre-rubric bytes, candidate prompts and receipt framing", () => {
  const prompt = (mode, options) => reviewPrompt({ mode }, {}, { paths: ["a"] }, 0, 1, "ref", options);
  const previous = prompt("approach", { legacyPlanning: true });
  const current = prompt("approach");
  assert.equal(hash(previous), "ef8ee2d71c6084f5ffad72ea25cff4a92ec14268bc84ecff4bdc5b2f259c7979");
  assert.equal(hash(prompt("candidate")), "20a1d7fe2833fa1736ccbad32fe1f7b011a72664172faf2a3af0e2433cecdc2a");
  assert.match(current, /Zoom-Out.*YAGNI.*reuse/s);
  assert.match(current, /Comprehension.*undefined.*SHALL/s);
  assert.match(current, /charter drift.*prevents implementation.*Low/s);
  assert.deepEqual(current.split("\n").slice(-5), previous.split("\n").slice(-5));
});

test("Hermes and Pi approach launches retain the rubric and replay earlier inventories", () => {
  for (const client of ["hermes", "pi"]) {
    for (const identity of [{}, { containmentTier: "a", osDriver: "linux-bwrap" }]) {
      const expect = { ...identity, requestSha256: hash("request"), exportSha256: hash("export") };
      const observed = { phase: "complete", runtime: { client }, sessions: ["probe", "packet"],
        native: Buffer.from("report"), receipts: [], captures: [], upstream: [] };
      const artifacts = (status, mode = "approach") =>
        legacyReviewArtifacts("attempt", { mode }, expect, {}, observed, status);
      const current = artifacts();
      const status = legacyReviewStatus("attempt", expect, identity, 2, current, current.resultBytes, Buffer.from("request"));
      assert.equal(status.planningRubric, "lenses-v1");
      assert.equal(JSON.parse(current.files["launch.json"]).planningRubric, "lenses-v1");
      assert.deepEqual(artifacts(status).files, current.files);
      const old = artifacts({});
      assert.deepEqual(old.resultBytes, current.resultBytes);
      assert.deepEqual(old.files["receipt.json"], current.files["receipt.json"]);
      assert.deepEqual(old.files["launch.json"], identity.osDriver ? jsonBytes({ schemaVersion: 1, ...identity,
        requestSha256: expect.requestSha256, runtime: observed.runtime, exportSha256: expect.exportSha256,
        sessions: observed.sessions }) : undefined);
      assert.throws(() => artifacts(status, "candidate"), /Invalid planning rubric/);
      assert.throws(() => artifacts({ planningRubric: "unknown" }), /Invalid planning rubric/);
    }
  }
});

test("legacy replay preserves sealed approach evidence before and after lenses-v1", () => {
  const request = { mode: "approach" };
  const requestBytes = Buffer.from("request");
  const identity = { containmentTier: "a", osDriver: "linux-bwrap" };
  const bound = { schemaVersion: 1, ...identity, requestSha256: hash(requestBytes) };
  const expect = { ...bound, exportSha256: hash("export"), configurationSha256: hash("config"), model: "fixture" };
  const sessions = ["probe", "packet"];
  const receipts = [{ receipt: { verdict: "clean" }, admission: { action: "ready" } }];
  const native = Buffer.from("report\n");
  const describe = ([name, bytes]) => ({ path: path.join("attempt", name), sha256: hash(bytes), bytes: bytes.length });
  const resultBytes = jsonBytes({ ...bound, mode: "approach", phase: "complete", native: receipts[0].receipt,
    approachAction: "ready", report: describe(["report.md", native]) });
  for (const client of ["hermes", "pi"]) {
    const runtime = { client };
    const observed = { phase: "complete", runtime, sessions, native, receipts, captures: [], upstream: [] };
    for (const rubric of [{}, { planningRubric: "lenses-v1" }]) {
      // Construct retained bytes independently of the replay serializers.
      const files = {
        "launch.json": jsonBytes({ ...bound, runtime, exportSha256: expect.exportSha256, sessions, ...rubric }),
        "receipt.json": jsonBytes({ ...bound, configurationSha256: expect.configurationSha256,
          exportSha256: expect.exportSha256, packets: receipts }),
        "report.md": native,
      };
      const inventory = { ...files, "request.md": requestBytes, "result.json": resultBytes };
      const statusBytes = jsonBytes({ ...expect, phase: "complete", count: 2, ...rubric, sessions,
        captures: [], deliveryAccepted: false, files: Object.entries(inventory).map(describe) });
      const status = JSON.parse(statusBytes);
      const replay = legacyReviewArtifacts("attempt", request, expect, {}, observed, status);
      assert.deepEqual(replay.files, files);
      assert.deepEqual(replay.resultBytes, resultBytes);
      assert.deepEqual(jsonBytes(legacyReviewStatus("attempt", expect, identity, status.count, replay,
        replay.resultBytes, requestBytes)), statusBytes);
      const entries = ["raw", "status.json", ...Object.keys(inventory)];
      const summary = replayChecks.legacyReplayResult(entries, request, status, replay);
      assert.equal(summary.phase, "complete");
      assert.deepEqual(summary.approach, receipts[0].admission);
    }
  }
});

test("offline approach replay binds the rubric version to the invocation digest", () => {
  const session = randomUUID();
  const request = { mode: "approach", session };
  const reviewer = { client: "codex", model: "fixture", timeoutMs: 1000 };
  const runtime = { ...reviewer, supervisor: { backend: "fixture" }, environmentRootsSha256: hash("roots") };
  const files = new Map([["plan/a", Buffer.from("plan")]]);
  const prepared = { manifest: { packets: [{ paths: ["plan/a"] }], files: [{ name: "plan/a" }] }, files };
  const proofLevel = "receipt-only";
  const makeLaunch = (legacy, marker, session = request.session) => {
    const prompt = directPacketPrompt(request, {}, prepared, 0, session, reviewer, undefined, proofLevel, false, legacy);
    const { fingerprint } = invocation({ config: { reviewer, proofLevel }, session, prompt, files,
      cwd: "packet", promptFile: "packet-prompt.txt", environmentRootsSha256: runtime.environmentRootsSha256 });
    return { schemaVersion: 1, packet: 1, ...packetIdentity(prepared, 0, session), runtime,
      invocationSha256: fingerprint, backend: "fixture", timeoutMs: 1000, ...marker,
      before: null, after: null, exportBefore: false, exportAfter: false, copyBefore: false, copyAfter: false,
      process: { code: 1, signal: null, outcome: "exit", quiescent: true }, diagnostic: "client-failed" };
  };
  const replay = (legacy, marker, mode = "approach") => {
    const launch = makeLaunch(legacy, marker);
    return verifyDirectPacket({ request: { ...request, mode }, context: {}, prepared, index: 0, launch,
      stdout: Buffer.alloc(0), runtime, proofLevel });
  };
  const marker = { planningRubric: "lenses-v1" };
  assert.deepEqual(replay(true, {}), { failure: "client-failed" });
  assert.deepEqual(replay(false, marker), replay(true, {}));
  assert.throws(() => replay(true, marker), /invocation differs/);
  assert.throws(() => replay(false, {}), /invocation differs/);
  assert.throws(() => replay(false, { planningRubric: "unknown" }), /Invalid planning rubric/);
  assert.throws(() => replay(false, marker, "candidate"), /Invalid planning rubric/);

  const before = { head: "a".repeat(40), statusSha256: hash("status"), contentSha256: hash("content") };
  const launch = { ...makeLaunch(false, marker), before, after: before, exportBefore: true, exportAfter: true,
    copyBefore: true, copyAfter: true, diagnostic: "upstream-rate-limited",
    diagnosticEvidence: { schemaVersion: 1, kind: "upstream-diagnostic", message: "upstream 429 rate limited" },
    fallback: { ...makeLaunch(false, marker, randomUUID()), before } };
  const direct = createDirectPacket({ verifyDirectPacket, ReceiptFramingError, receiptContext: () => ({}) });
  const fallback = () => direct(request, { runtime, fallbackRuntime: runtime, proofLevel }, prepared, 0, launch, Buffer.alloc(0));
  assert.deepEqual(fallback(), { failure: "client-failed" });
  delete launch.fallback.planningRubric;
  assert.equal(fallback().failure, "invalid-receipt");
});

test("approach prompt ends with the exact clean charter template", () => {
  const identity = { change: "fixture-change", ledger: [{ id: "F1", status: "open" }] };
  const context = { identity };
  const reference = 'approach "ref"';
  const prompt = reviewPrompt({ mode: "approach" }, context, { paths: ["plan/a", "plan/b"] }, 0, 1, reference);
  const suffix = [beginReceipt, "Verdict: No findings", "Policy: charter-v1",
    `{"identity":${JSON.stringify(identity)},"readOnly":true,"reference":${JSON.stringify(reference)},"verdict":"Verdict: No findings","findings":[],"observations":[],"coverageLimitations":[],"ledgerChecks":[]}`, endReceipt].join("\n");
  assert.equal(prompt.slice(-suffix.length), suffix);
  const instructions = prompt.slice(0, -suffix.length);
  assert.match(instructions, /Batch whole-file Read calls/);
  assert.match(instructions, /file_path as the sole argument.*Read exactly these paths/);
  assert.deepEqual(instructions.split("\n").filter((line) => line.startsWith("/review/")), ["/review/plan/a", "/review/plan/b"]);
  assert.match(instructions, /one ledgerChecks entry for each open ledger item/);
  assert.match(instructions, /reReviewReference must equal the supplied native reference/);
  assert.match(instructions, /copy the verdict line/);
  assert.match(instructions, /Populate observations and coverageLimitations/);
  assert.match(instructions, /Every findings item must use scopeDisposition "in-scope" and a clause copied exactly from charter\.clauses\./);
  assert.match(instructions, /Every observations item must use scopeDisposition "outside-charter" and clause null\./);
  assert.match(instructions, /For declared-deferral, use class and exactly one of task \(copied exactly from charter\.tasks\) or gate \(copied exactly from charter\.gates\)\./);
  assert.match(instructions, /For containment-boundary, use class and boundary copied exactly from charter\.boundaries\./);
  assert.match(instructions, /For packet-gap, use class and detail\./);
  assert.ok(instructions.includes(`Packet: 1 of 1\nNative reference: ${reference}\n${JSON.stringify(context)}\n`));
});

const candidateTarget = "0123456789abcdef0123456789abcdef01234567";
const candidateValue = { target: candidateTarget, packet: 1, findings: [], coverageLimitations: [] };
const bareReceipt = ["Verdict: No findings", `Target: ${candidateTarget}`, JSON.stringify(candidateValue)].join("\n");
const block = (receipt) => [beginReceipt, receipt, endReceipt].join("\n");
const admitCandidate = (report) => admitReceipt({ mode: "candidate" }, { target: candidateTarget },
  report, 0, "candidate-ref", { paths: ["target/a"] });

test("candidate receipt admits terminal framing with prose and the legacy bare form", () => {
  const expected = { ...candidateValue, verdict: "Verdict: No findings" };
  assert.deepEqual(admitCandidate(bareReceipt), expected);
  assert.deepEqual(admitCandidate(`Reviewed the assigned files.\n\n${block(bareReceipt)}\n \t`), expected);
});

test("bound Direct-CLI receipts require one exact terminal frame and preserve packet binding", () => {
  const binding = { session: "fixture-reviewer", inventorySha256: "a".repeat(64) };
  const request = { mode: "candidate" };
  const context = { target: candidateTarget };
  const packet = { paths: ["target/a"] };
  const reference = "candidate-ref";
  const prompt = reviewPrompt(request, context, packet, 0, 1, reference, { binding });
  const frame = block(["Verdict: No findings", `Target: ${candidateTarget}`,
    JSON.stringify({ ...candidateValue, binding })].join("\n"));
  assert.ok(prompt.endsWith(frame));
  assert.match(prompt, /Ordinary prose may precede the block/);
  assert.match(prompt, /Do not use lines beginning with Verdict: outside the block, even if indented/);
  const admit = (report) => admitReceipt(request, context, report, 0, reference, packet,
    { framedOnly: true, strictFrame: true, binding });
  const expected = { ...candidateValue, verdict: "Verdict: No findings" };
  assert.deepEqual(admit(frame), expected);
  assert.deepEqual(admit(`Reviewed the assigned files.\n\n${frame}\n`), expected);
  for (const report of [
    ` ${beginReceipt}\n${frame}`,
    `\t${endReceipt}\n${frame}`,
    frame.replace(/^BEGIN_REVIEW_RECEIPT|END_REVIEW_RECEIPT$/g, (marker) =>
      marker === beginReceipt ? endReceipt : beginReceipt),
    `Verdict: No findings\n${frame}`,
    ` \tVerdict: Findings\n${frame}`,
    `${frame}\nTrailing text`,
    `${frame}\n\n`,
  ]) {
    assert.throws(() => admit(report), /receipt (markers|framing)/, report);
  }
  assert.throws(() => admit(frame.replace(binding.session, "wrong-session")), /inventory or session mismatch/);
  assert.throws(() => admit(frame.replace(binding.inventorySha256, "b".repeat(64))), /inventory or session mismatch/);
  assert.throws(() => admit(frame.replace('"packet":1', '"packet":1,"packet":1')), /JSON/);
});

test("prospective framing tolerates preamble verdicts without weakening the terminal frame", () => {
  const binding = { session: "fixture-reviewer", inventorySha256: "a".repeat(64) };
  const packet = { paths: ["target/a"] };
  const request = { mode: "candidate", reviewProtocol: "incremental-v1" };
  const context = { target: candidateTarget };
  const frame = block(["Verdict: No findings", `Target: ${candidateTarget}`,
    JSON.stringify({ ...candidateValue, binding })].join("\n"));
  const admit = (report, current = request) => admitReceipt(current, context, report, 0, "ref", packet,
    { framedOnly: true, strictFrame: true, binding });
  assert.deepEqual(admit(`Verdict: Findings\n  Verdict: prose\n${frame}\n`),
    { ...candidateValue, verdict: "Verdict: No findings" });
  assert.throws(() => admit(`Verdict: Findings\n${frame}`, { mode: "candidate" }), /framing/);
  for (const invalid of [`${beginReceipt}\n${frame}`, `${frame}\nextra`, `${frame}\n\n`,
    frame.replace(binding.session, "tampered"), frame.replace('"packet":1', '"packet":2')]) {
    assert.throws(() => admit(invalid));
  }
  assert.doesNotMatch(reviewPrompt(request, context, packet, 0, 1, "ref", { binding }),
    /Do not use lines beginning with Verdict:/);
});

test("approach receipt admits prose before the terminal block", () => {
  const change = "fixture-change";
  const inputs = Object.fromEntries(["openspec/config.yaml", ...[".openspec.yaml", "proposal.md", "tasks.md"]
    .map((name) => `openspec/changes/${change}/${name}`)].map((name) => [name, "a".repeat(64)]));
  const record = startConvergenceReview({ change, goal: "Review the fixture", passRule: "charter-v1", budget: 2,
    charter: { clauses: ["scope"], boundaries: ["fixture"], tasks: ["1.1"], gates: ["test"] },
    binding: { route: "terminal-adapter", client: "claude-code", model: "fixture", qualified: true,
      independent: true, readOnly: true, permissions: ["read"] } });
  const context = convergencePacket({ record, inputs, packetHashes: { "packet-1": "b".repeat(64) },
    authorSession: "fixture-author", reviewerSession: "fixture-reviewer" });
  const request = { mode: "approach", snapshot: { record }, worker: { identity: { inputs } } };
  const packet = { paths: ["plan/proposal.md"] };
  const reference = "approach-ref";
  const template = reviewPrompt(request, context, packet, 0, 1, reference).split("\n").slice(-5).join("\n");
  const result = admitReceipt(request, context, `Reviewed the fixture plan.\n${template}`, 0, reference, packet);
  assert.equal(result.admission.action, "freeze-ready");
});

test("candidate receipt rejects malformed blocks and outside verdict lines", () => {
  const validBlock = block(bareReceipt);
  for (const report of [
    `${validBlock}\nTrailing text`,
    `${beginReceipt}\n${validBlock}`,
    `${endReceipt}\n${validBlock}`,
    `${validBlock}\n${endReceipt}`,
    `${beginReceipt}\n${bareReceipt}`,
    `${bareReceipt}\n${endReceipt}`,
    `${endReceipt}\n${bareReceipt}\n${beginReceipt}`,
    ` ${validBlock}`,
    block(bareReceipt + "\nExtra interior line"),
    `Verdict:\n${validBlock}`,
    `Verdict: No findings\n${validBlock}`,
    ` \tVerdict: Findings\n${validBlock}`,
    `Verdict: contradictory prose\n${validBlock}`,
  ]) {
    assert.throws(() => admitCandidate(report), /Invalid native receipt framing/, report);
  }
});

test("candidate receipt validates JSON and verdict consistency inside the block", () => {
  assert.throws(() => admitCandidate(block(bareReceipt.slice(0, -1))), /JSON/);
  assert.throws(() => admitCandidate(block(bareReceipt.replace("Verdict: No findings", "Verdict: Findings"))),
    /Contradictory candidate receipt/);
});

test("strict JSON rejects decoded duplicate keys and trailing data", () => {
  assert.throws(() => parseStrictJson(Buffer.from('{"mode":1,"m\\u006fde":2}')), /JSON/);
  assert.throws(() => parseStrictJson(Buffer.from('{"mode":1} null')), /JSON/);
  assert.deepEqual(parseStrictJson(Buffer.from('{"mode": "candidate"}')), { mode: "candidate" });
});

test("oversized diff retains every hunk with file and rename/deletion context", () => {
  const header = "diff --git a/a b/b\nsimilarity index 72%\nrename from a\nrename to b\n";
  const hunks = ["@@ -1 +1 @@\n-old\n+new\n", "@@ -21 +21 @@\n-one\n+two\n"];
  const packets = packetize(header + hunks.join(""), [{ paths: ["base/a", "target/b"] }], 105);
  assert.deepEqual(packets.map((part) => part.diff), hunks.map((hunk) => header + hunk));
  assert.deepEqual(packets.map((part) => part.paths), [["base/a", "target/b"], ["base/a", "target/b"]]);
  assert.throws(() => packetize(header + hunks.join(""), [{ paths: ["base/a"] }], 12), /limit/);
});

const session = "fd844a0a-b0ce-439a-9f8b-f1e3fcee4721";
const runtime = { session, model: "claude-fixture", version: "2.1.330" };
const init = { type: "system", subtype: "init", session_id: session, model: runtime.model,
  claude_code_version: runtime.version, cwd: "/review", tools: ["Read"], permissionMode: "dontAsk",
  mcp_servers: [], skills: [], slash_commands: [], plugins: [] };
const answer = "REVIEW_PROBE_OK";
const assistant = (content, id) => ({ type: "assistant", session_id: session, message: { id, content } });
const end = { type: "result", subtype: "success", session_id: session, is_error: false,
  num_turns: 1, total_cost_usd: 0.01, permission_denials: [], result: answer };
const proc = (events) => ({ code: 0, signal: null, outcome: "exit", quiescent: true,
  stdout: Buffer.from(events.map(JSON.stringify).join("\n") + "\n") });

test("Claude proves an assigned empty regular file with an exact zero-line Read", () => {
  const filePath = "/review/target/empty.txt";
  const use = { type: "tool_use", id: "empty-read", name: "Read", input: { file_path: filePath } };
  const file = { filePath, content: "", startLine: 1, numLines: 0, totalLines: 0 };
  const reply = { type: "user", session_id: session, parent_tool_use_id: null,
    message: { role: "user", content: [{ type: "tool_result", tool_use_id: use.id, content: "" }] },
    tool_use_result: { type: "text", file } };
  const output = assistant([{ type: "text", text: answer }]);
  const audit = (response, bytes, assigned = ["target/empty.txt"]) => auditClaudeStream(
    proc([init, assistant([use]), response, output, end]), { ...runtime, direct: true, proofLevel: "whole-file-read" },
    assigned, false, new Map([["target/empty.txt", Buffer.from(bytes)]]));
  assert.equal(audit(reply, ""), answer);
  assert.throws(() => audit(reply, "nonempty"), /Read/);
  assert.throws(() => audit(reply, "", []), /Read/);
  assert.throws(() => audit({ ...reply, tool_use_result: { type: "text", file: { ...file, totalLines: 1 } } }, ""), /Read/);
});

test("probe requires matching native runtime, empty tool activity and terminal result", () => {
  assert.equal(auditClaudeStream(proc([init, assistant([{ type: "text", text: answer }]), end]), runtime, [], true), answer);
  assert.throws(() => auditClaudeStream(proc([init, assistant([{ type: "text", text: answer }]), null]), runtime, [], true),
    { message: "Native stream identity mismatch" });
  assert.equal(auditClaudeStream(proc([init, assistant([{ type: "text", text: answer }]),
    { ...end, total_cost_usd: 0.123456789 }]), runtime, [], true), answer);
  for (const cost of [-0.01, 1.000001, "0.1"]) {
    assert.throws(() => auditClaudeStream(proc([init, assistant([{ type: "text", text: answer }]),
      { ...end, total_cost_usd: cost }]), runtime, [], true), /terminal native stream result/);
  }
  assert.throws(() => auditClaudeStream(proc([{ ...init, skills: ["extra"] }, assistant([{ type: "text", text: answer }]), end]), runtime, [], true), /inventory/);
  assert.throws(() => auditClaudeStream(proc([init, end, end]), runtime, [], true), /stream/);
});

test("real stream requires a successful full-file Read for every assignment", () => {
  const use = { type: "tool_use", id: "r1", name: "Read", input: { file_path: "/review/a" }, caller: { type: "direct" } };
  const file = { filePath: "/review/a", content: "truncated is legitimate source text", startLine: 1, numLines: 1, totalLines: 1 };
  const toolResult = { type: "tool_result", tool_use_id: "r1", content: "1\t" + file.content };
  const reply = { type: "user", session_id: session, parent_tool_use_id: null,
    message: { role: "user", content: [toolResult] }, tool_use_result: { type: "text", file } };
  const output = assistant([{ type: "text", text: answer }]);
  const thinking = { type: "thinking", thinking: "fixture", signature: "fixture-signature" };
  const advisory = { type: "system", subtype: "thinking_tokens", session_id: session, estimated_tokens: 12, estimated_tokens_delta: 5 };
  const readRequest = assistant([thinking, use]);
  assert.equal(auditClaudeStream(proc([init, advisory, readRequest, reply, output, end]), runtime, ["a"], false), answer);
  const syntheticReply = { ...reply, isSynthetic: true };
  assert.throws(() => auditClaudeStream(proc([init, advisory, readRequest, syntheticReply, output, end]), runtime, ["a"], false),
    /Unpaired native Read result/);
  const metadata = (patch) => ({ ...reply, tool_use_result: { type: "text", file: { ...file, ...patch } } });
  assert.equal(auditClaudeStream(proc([init, { ...advisory, uuid: session, user_message_uuid: session },
    assistant([{ type: "redacted_thinking", data: "Zml4dHVyZQ==" }, use]), metadata({ totalLines: undefined }), output, end]),
  runtime, ["a"], false), answer);
  for (const events of [
    [init, output, end],
    [init, reply, output, end],
    [init, assistant([use]), { ...reply, tool_use_result: undefined }, output, end],
    [init, assistant([use]), { ...reply, tool_use_result: { ...reply.tool_use_result, type: "image" } }, output, end],
    [init, assistant([use]), { ...reply, message: { content: [toolResult, toolResult] } }, output, end],
    ...[{ filePath: "/review/b" }, { startLine: 2 }, { totalLines: 2 }, { numLines: "1" },
      { truncatedByTokenCap: true }].map((patch) => [init, assistant([use]), metadata(patch), output, end]),
    [init, assistant([{ ...use, caller: { type: "server_tool" } }]), reply, output, end],
    [init, assistant([{ ...thinking, signature: 42 }, use]), reply, output, end],
    [init, { ...advisory, subtype: "unknown" }, assistant([use]), reply, output, end],
    [init, { ...advisory, estimated_tokens_delta: -1 }, assistant([use]), reply, output, end],
    [init, { ...advisory, payload: "extra" }, assistant([use]), reply, output, end],
    [init, assistant([{ ...use, input: { ...use.input, limit: 1 } }]), reply, output, end],
    [init, assistant([use]), { ...reply, message: { content: [{ ...reply.message.content[0], is_error: true }] } }, output, end],
  ]) assert.throws(() => auditClaudeStream(proc(events), runtime, ["a"], false), /Read|coverage|stream|thinking/);
});

test("native stream allows parallel Reads only within the same identified message", () => {
  const read = (id, name) => {
    const filePath = "/review/" + name;
    const file = { filePath, content: "fixture", startLine: 1, numLines: 1, totalLines: 1 };
    return {
      use: { type: "tool_use", id, name: "Read", input: { file_path: filePath } },
      reply: { type: "user", session_id: session,
        message: { content: [{ type: "tool_result", tool_use_id: id, content: "1\tfixture" }] },
        tool_use_result: { type: "text", file } },
    };
  };
  const a = read("read-a", "a");
  const b = read("read-b", "b");
  const readMessageId = "message-reads";
  const request = assistant([a.use], readMessageId);
  const parallel = assistant([b.use], readMessageId);
  const finalBlock = { type: "text", text: answer };
  const output = assistant([finalBlock], "message-final");
  const audit = (events) => auditClaudeStream(proc([init, ...events, end]), runtime, ["a", "b"], false);
  assert.equal(audit([request, parallel, b.reply, a.reply, output]), answer);

  for (const [firstId, nextId] of [[readMessageId, "message-other"], [readMessageId, undefined],
    [readMessageId, ""], [undefined, undefined], ["", ""], [undefined, readMessageId], ["", readMessageId]]) {
    assert.throws(() => audit([assistant([a.use], firstId), assistant([b.use], nextId), b.reply, a.reply, output]),
      /Unexpected native stream assistant turn/);
  }
  assert.throws(() => audit([request, parallel, b.reply, output, a.reply]), /Unexpected native stream assistant turn/);
  const wrongModel = { ...parallel, message: { ...parallel.message, model: "other-model" } };
  assert.throws(() => audit([request, wrongModel, b.reply, a.reply, output]), /Unexpected native stream assistant turn/);

  const reread = assistant([finalBlock, { ...a.use, id: "read-again" }], readMessageId);
  assert.throws(() => audit([request, parallel, b.reply, a.reply, reread]), /Native Read coverage or final stream text mismatch/);
  const duplicate = { ...b.use, id: a.use.id };
  assert.throws(() => audit([request, assistant([duplicate], readMessageId)]), /Unexpected native Read/);
  assert.throws(() => audit([request, a.reply, assistant([duplicate], "message-other")]), /Unexpected native Read/);
  const unassigned = read("read-c", "c");
  assert.throws(() => audit([request, assistant([unassigned.use], readMessageId)]), /Unexpected native Read/);

  const mismatched = { ...b.reply, tool_use_result: a.reply.tool_use_result };
  const partial = { ...b.reply, tool_use_result: { ...b.reply.tool_use_result,
    file: { ...b.reply.tool_use_result.file, totalLines: 2 } } };
  for (const reply of [mismatched, partial]) {
    assert.throws(() => audit([request, parallel, reply, a.reply, output]), /Failed or partial Read result/);
  }
});

test("native stream compares only the final message text in fragment order", () => {
  const earlier = assistant([{ type: "text", text: "Earlier turn" }], "message-earlier");
  const prefix = assistant([{ type: "text", text: "REVIEW_" }, { type: "text", text: "PROBE_" }], "message-final");
  const suffix = assistant([{ type: "text", text: "OK" }], "message-final");
  const audit = (events, result = answer) => auditClaudeStream(proc([init, ...events, { ...end, result }]), runtime, [], true);
  assert.equal(audit([earlier, prefix, suffix]), answer);
  assert.throws(() => audit([earlier, suffix, prefix]), /final stream text mismatch/);
  assert.throws(() => audit([earlier, prefix, suffix], answer + "\n"), /final stream text mismatch/);
  assert.throws(() => audit([earlier, prefix, assistant(suffix.message.content, "message-other")]), /final stream text mismatch/);
});

test("CLI usage rejects a request-selected host override before filesystem reads", () => {
  const executable = new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs", import.meta.url);
  const run = spawnSync(process.execPath, [fileURLToPath(executable), "--check", "--command", "fixture"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /CLI option/);
});

for (const blocker of [1, 2, 0, "drift", "unobservable"]) {
  const failure = typeof blocker === "string";
  const scenario = failure ? "settles Stage 2 " + blocker : "preserves blocker at stage " + blocker;
  test("two-stage packet replay " + scenario, { skip: process.platform === "win32" }, async t => {
    const behavior = stage => stage === blocker ? "paired-local-findings" : "paired-ok";
    const proofLevel = "receipt-only";
    const f = await directFixture(t, behavior(1), { proofLevel });
    const next = await directFixture(t, behavior(2), { proofLevel, client: "codex" });
    f.env.PATH = next.file("bin") + path.delimiter + f.env.PATH;
    const host = JSON.parse(await readFile(f.file("host.json")));
    host.secondOpinionReviewer = { client: "codex", model: "gpt-5" };
    f.request.implementerFamily = "google";
    f.expect.requestSha256 = hash(jsonBytes(f.request));
    f.expect.configurationSha256 = hash(jsonBytes(host));
    const admission = JSON.parse(await readFile(f.file("admission.json")));
    admission.phaseGrant.requestSha256 = f.expect.requestSha256;
    admission.configurationSha256 = f.expect.configurationSha256;
    admission.nativeQualifications = [null, null];
    for (const [name, data] of Object.entries({ host, request: f.request, expect: f.expect, admission })) {
      await writeFile(f.file(name + ".json"), jsonBytes(data));
    }
    await prepareFixture(f);
    if (failure) {
      // Introduce drift exactly when the primary capture is sealed, before Stage 2 observes the checkout.
      const open = fsPromises.open;
      let captured = false;
      const extra = path.join(f.workspace, "untracked.txt");
      const hook = t.mock.method(fsPromises, "open", async (file, ...args) => {
        if (!captured && file === path.join(f.output, "raw", "1.jsonl")) {
          captured = true;
          if (blocker === "drift") await writeFile(extra, "changed");
        }
        if (captured && blocker === "unobservable" && file === extra) {
          hook.mock.restore();
          syncBuiltinESMExports();
          throw new Error("Synthetic worktree observation failure");
        }
        return open(file, ...args);
      });
      syncBuiltinESMExports();
      try {
        const { launch } = await replayFixture(f, "integrity-failed");
        assert.equal(launch.settled, true);
        const evidence = JSON.parse(await readFile(path.join(f.output, "launch.json")));
        const [packet] = evidence.launches;
        assert.notDeepEqual(packet.secondOpinion.before, packet.after);
        assert.equal(packet.secondOpinion.before === null, blocker === "unobservable");
        assert.equal(packet.secondOpinion.process.outcome, "not-started");
        for (const name of ["result.json", "status.json"]) await readFile(path.join(f.output, name));
        const ledger = f.file(path.join("ledger", f.request.worker.identity.change));
        const entry = (await readdir(ledger)).find(name => name.startsWith("settlement-"));
        assert.equal(JSON.parse(await readFile(path.join(ledger, entry))).statusSha256, launch.statusSha256);
        assert.ok(!(await readdir(f.file("ledger"))).some(name => name.startsWith(".direct-review-")));
      } finally {
        hook.mock.restore();
        syncBuiltinESMExports();
      }
      return;
    }
    const { verified } = await replayFixture(f, "complete");
    const aggregate = JSON.parse(await readFile(path.join(f.output, "receipt.json")));
    const [pair] = aggregate.pairs;
    assert.deepEqual(pair.stages.map(stage => stage.runtime.client), ["claude", "codex"]);
    assert.deepEqual(pair.findings.map(item => item.stage), blocker ? [blocker] : []);
    assert.equal(verified.result.verdict, blocker ? "findings" : "no_findings");
    const first = await readFile(f.file("captured-prompt"), "utf8");
    const [second, data] = (await readFile(next.file("captured-prompt"), "utf8")).split("\n\nPrimary review data:\n");
    const separator = "Assigned files encoded as JSON data:";
    assert.ok(first.includes(separator));
    assert.equal(second.split(separator)[1], first.split(separator)[1]);
    assert.deepEqual(JSON.parse(data), { primaryReceiptSha256: pair.stages[0].receiptSha256,
      findings: pair.stages[0].receipt.findings });
  });
}

async function fixture(t, mode = "approach", behavior = "valid") {
  const root = makePrivateTempDir("review-test-", t);
  const workspace = path.join(root, "workspace");
  const change = "fixture-change";
  const prefix = "openspec/changes/" + change + "/";
  const source = { "openspec/config.yaml": "schema: spec-driven\n", [prefix + ".openspec.yaml"]: "schema: spec-driven\n",
    [prefix + "proposal.md"]: "# Synthetic proposal\n", [prefix + "tasks.md"]: "- [ ] 1.1 Synthetic task\n" };
  for (const [name, value] of Object.entries(source)) {
    const location = path.join(workspace, name);
    await mkdir(path.dirname(location), { recursive: true });
    await writeFile(location, value);
  }
  const output = path.join(root, "output");
  const worker = {
    schemaVersion: 1, identity: { attempt: "attempt-1", predecessor: null, role: mode === "approach" ? "approach-reviewer" : "reviewer",
      change, group: "1", task: "1.1", action: "1.1", workspace, candidate: null, plan: null, planDigest: null,
      inputs: Object.fromEntries(Object.entries(source).map(([name, value]) => [name, hash(value)])),
      implementerSession: mode === "approach" ? null : "fixture-implementer" },
    outcome: "Synthetic review", acceptance: ["Complete review"], scope: ["Fixture"], nonGoals: ["Remote work"],
    authority: { orchestrator: "owner", writer: "owner", authorSession: "author", approvalReference: "fixture-approval", executionReference: "fixture-grant" },
    restrictions: ["no Git writes", "no tasks.md writes", "no profile writes", "no subagents", "no multiplexers", "read-only"],
    budget: { limit: 1, unit: "attempt" }, stop: "Stop on drift", evidenceRoots: [output], requiredEvidence: ["native.txt", "lifecycle.jsonl"], mutablePaths: [],
  };
  const request = { schemaVersion: 1, mode, session: randomUUID(), worker, attachments: {}, limits: { diffBytes: 256 } };
  return { root, workspace, source, output, request };
}

async function gitCandidate(t, behavior = "valid", concurrency) {
  const f = await fixture(t, "candidate", behavior);
  const windows = process.platform === "win32";
  const disabled = windows ? "NUL" : "/dev/null";
  const executable = windows ? resolveInstalledExecutable("git") : resolveInstalledExecutable("git", { searchPath: "/usr/bin" });
  const git = (...args) => {
    const result = spawnSync(executable, ["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
      "-c", "core.hooksPath=" + disabled, ...args], { cwd: f.workspace, encoding: "utf8",
      env: { ...(windows ? { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot } : { PATH: "/usr/bin:/bin" }),
        HOME: f.root, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: disabled, LC_ALL: "C" } });
    assert.equal(result.status, 0, result.error?.message ?? result.stderr);
    return result.stdout;
  };
  git("init", "-q");
  configureFixtureGit(f.workspace);
  if (windows) git("config", "core.longpaths", "true");
  const changeFiles = concurrency ? ["one.txt", "six.txt", "ten.txt", "two.txt"] : ["one.txt", "two.txt"];
  if (concurrency) {
    await writeFile(path.join(f.workspace, "AGENTS.md"), "<!-- openspec-low-touch: {} -->\n");
    git("add", "AGENTS.md");
    git("commit", "-qm", "adopt contained review policy");
    const parent = git("rev-parse", "HEAD").trim();
    f.request.policy = { parent, target: parent };
  }
  for (const name of changeFiles) await writeFile(path.join(f.workspace, name), "old " + name.repeat(14) + "\n");
  git("add", ".");
  git("commit", "-qm", "fixture planning and baseline");
  const base = git("rev-parse", "HEAD").trim();
  for (const name of changeFiles) await writeFile(path.join(f.workspace, name), "new " + name.repeat(14) + "\n");
  git("add", ".");
  git("commit", "-qm", "fixture implementation");
  const target = git("rev-parse", "HEAD").trim();
  const planBytes = Object.entries(f.source).sort(([a], [b]) => a < b ? -1 : 1).map(([name, value]) =>
    JSON.stringify([name, "100644", Buffer.byteLength(value)]) + "\0" + value + "\0").join("");
  const planDigest = hash(planBytes);
  const diff = (before, after) => git("diff", "--no-color", "--no-ext-diff", "--no-textconv", "--no-relative", "--find-renames=50%",
    "--diff-algorithm=myers", "--no-indent-heuristic", "--patch", "--text", "--full-index", "--unified=3",
    "--src-prefix=a/", "--dst-prefix=b/", before, after, "--");
  await writeFile(path.join(f.workspace, "gate.txt"), "synthetic test passed\n");
  f.request.attachments["gate.txt"] = hash("synthetic test passed\n");
  f.request.limits.diffBytes = 400;
  Object.assign(f.request.worker.identity, { candidate: target, plan: base, planDigest });
  f.request.snapshot = { base, target, plan: base, planDigest, diffSha256: hash(diff(base, target)),
    gates: [{ command: "synthetic test", commit: target, exitCode: 0, evidence: "gate.txt" }] };
  return { ...f, git, diff, base, target, changeFiles };
}

async function archivedCandidate(t, variant) {
  const f = await gitCandidate(t);
  const change = f.request.worker.identity.change;
  const active = "openspec/changes/" + change;
  const archive = "openspec/changes/archive/2026-11-23-" + change;
  const file = (p) => path.join(f.workspace, p);
  await writeFile(file(active + "/tasks.md"), "- [x] 1.1 Synthetic task\n");
  await mkdir(file(active + "/evidence"), { recursive: true });
  await writeFile(file(active + "/evidence/verified.txt"), "verified fixture record\n");
  f.git("add", active);
  f.git("commit", "-qm", "fixture verified predecessor with native tick");
  const parent = f.git("rev-parse", "HEAD").trim();
  await mkdir(file("openspec/changes/archive"));
  await rename(file(active), file(archive));
  if (variant === "bytes") await writeFile(file(archive + "/tasks.md"), "- [X] 1.1 Synthetic task\n");
  if (variant === "missing") await rm(file(archive + "/evidence/verified.txt"));
  if (variant === "addition") await writeFile(file(archive + "/evidence/extra.json"), "{}\n");
  if (variant === "duplicate") {
    await mkdir(file(active));
    await writeFile(file(active + "/tasks.md"), "- [x] 1.1 Synthetic task\n");
  }
  if (variant === "code") await writeFile(file("one.txt"), "unrelated change\n");
  if (variant === "bad-date") await rename(file(archive), file(archive.replace("11-23", "02-30")));
  if (variant === "authorized-receipt") {
    const relative = archive + "/evidence/closure.json";
    await writeFile(file(relative), "{}\n");
    f.request.attachments[relative] = hash("{}\n");
  }
  f.git("add", "-A", "openspec", "one.txt");
  if (variant === "mode") f.git("update-index", "--chmod=+x", archive + "/proposal.md");
  f.git("commit", "-qm", "fixture record-only closure");
  const target = f.git("rev-parse", "HEAD").trim();
  f.request.worker.identity.candidate = target;
  f.request.snapshot = { ...f.request.snapshot, base: parent, target, diffSha256: hash(f.diff(parent, target)),
    gates: f.request.snapshot.gates.map((gate) => ({ ...gate, commit: target })) };
  f.request.limits.diffBytes = 8192;
  return { ...f, active, archive, target };
}

test("candidate export removes redundant attachment bytes while preserving reviewed postimages", async (t) => {
  const f = await gitCandidate(t);
  const name = f.changeFiles[0];
  const content = "new " + name.repeat(14) + "\n";
  f.request.attachments[name] = hash(content);
  const { manifest, files } = await buildExport(f.request);
  assert.deepEqual(manifest.deduplicatedAttachments, [name]);
  assert.equal(files.has("context/" + name), false);
  assert.equal(files.get("target/" + name).toString(), content);
  assert.ok(manifest.packets.length > 1);
  assert.ok(manifest.packets.every((packet) => packet.paths.includes("target/" + name)));
  assert.ok(manifest.packets.every((packet) => packet.paths.includes("context/gate.txt")));
});

test("automatic detached workspace verifies candidate and quarantines only its own unchanged clone", async (t) => {
  const f = await gitCandidate(t);
  const destination = path.join(f.root, "detached-review");
  f.request.worker.identity.workspace = destination;
  const first = await autoDetachedWorkspace(f.request, f.workspace);
  assert.equal(first.target, f.target);
  assert.deepEqual(first.copiedAttachments, ["gate.txt"]);
  const exported = await buildExport(f.request);
  assert.equal(exported.files.get("context/gate.txt").toString(), "synthetic test passed\n");
  await autoDetachedWorkspace(f.request, f.workspace);
  const trash = path.join(f.root, "openspec-trash");
  assert.equal(privatePath(trash), true);
  assert.equal((await readdir(trash)).filter((name) => name.startsWith("obsolete-fixture-change-")).length, 2);
  await writeFile(path.join(destination, "unowned.txt"), "preserve");
  await assert.rejects(autoDetachedWorkspace(f.request, f.workspace), /unowned changes/);
  assert.equal((await stat(path.join(destination, "unowned.txt"))).isFile(), true);
  await assert.rejects(autoDetachedWorkspace({ ...f.request, mode: "approach" }, f.workspace), /identity/);
  await assert.rejects(autoDetachedWorkspace(f.request, destination), /identity/);
  await assert.rejects(autoDetachedWorkspace({ ...f.request, snapshot: { ...f.request.snapshot, target: "bad" } }, f.workspace), /identity/);
});

test("automatic workspace preserves unidentified paths and rejects changed attachments", async (t) => {
  const f = await gitCandidate(t);
  const destination = path.join(f.root, "unowned-workspace");
  f.request.worker.identity.workspace = destination;
  await mkdir(destination);
  await writeFile(path.join(destination, "keep.txt"), "preserve");
  await assert.rejects(autoDetachedWorkspace(f.request, f.workspace));
  assert.equal((await stat(path.join(destination, "keep.txt"))).isFile(), true);
  f.request.worker.identity.workspace = path.join(f.root, "another-workspace");
  f.request.attachments["gate.txt"] = "f".repeat(64);
  await assert.rejects(autoDetachedWorkspace(f.request, f.workspace), /attachment source differs/i);
});

test("archive closure checks and replays identical bytes and modes in logical planning coordinates", async (t) => {
  const f = await archivedCandidate(t, "authorized-receipt");
  const { manifest, files } = await buildExport(f.request);
  assert.equal(manifest.packets.length, 1);
  assert.equal(files.get("plan/" + f.active + "/tasks.md").toString(), "- [ ] 1.1 Synthetic task\n");
  assert.equal(files.get("target/" + f.archive + "/tasks.md").toString(), "- [x] 1.1 Synthetic task\n");
  const exported = path.join(f.root, "export");
  const expected = await prepareExport(exported, f.request, null);
  const verified = await checkExport(exported, expected, f.request);
  assert.equal(verified.manifest.requestSha256, hash(jsonBytes(f.request)));
  assert.deepEqual(verified.manifest, manifest);

});

test("archive rejects changed bytes or modes, additions, omissions, unsafe dates and out-of-scope changes", async (t) => {
  for (const [variant, message] of [
    ["bytes", /changed or omitted/], ["mode", /changed or omitted/], ["missing", /changed or omitted/],
    ["addition", /Unexpected archive addition/], ["duplicate", /Ambiguous active\/archive/],
    ["code", /record-only diff/], ["bad-date", /Noncanonical archive/],
  ]) {
    const f = await archivedCandidate(t, variant);
    await assert.rejects(buildExport(f.request), message, variant);
  }
});


test("compact approach receipts bind correction and reject mixed or changed inputs", () => {
  const change = "fixture-change";
  const inputs = Object.fromEntries(["openspec/config.yaml", ...[".openspec.yaml", "proposal.md", "tasks.md"]
    .map((name) => `openspec/changes/${change}/${name}`)].map((name) => [name, "a".repeat(64)]));
  const record = startConvergenceReview({ change, goal: "Review", passRule: "charter-v1", budget: 2,
    charter: { clauses: ["scope"], boundaries: ["fixture"], tasks: ["1.1"], gates: ["test"] },
    binding: { route: "terminal-adapter", client: "claude-code", model: "fixture", qualified: true,
      independent: true, readOnly: true, permissions: ["read"] } });
  const packet = { paths: ["plan/proposal.md"] };
  const first = convergencePacket({ record, inputs, packetHashes: { "packet-1": "b".repeat(64) },
    authorSession: "author", reviewerSession: "reviewer-1" });
  const firstRequest = { mode: "approach", snapshot: { record }, worker: { identity: { inputs } } };
  const initial = admitReceipt(firstRequest, first, reviewPrompt(firstRequest, first, packet, 0, 1, "ref-1").split("\n").slice(-5).join("\n"), 0, "ref-1", packet).admission.record;
  const amended = { ...inputs, "openspec/config.yaml": "c".repeat(64) };
  const correction = { verified: true, reference: "validation", strictExitCode: 0, metadataExitCode: 0, beforeInputs: inputs, amendedInputs: amended };
  const request = { mode: "approach", receiptSchemaVersion: 2, session: "reviewer-2", snapshot: { record: initial, correction },
    worker: { identity: { inputs: amended }, authority: { authorSession: "author" } } };
  const prepared = { manifest: { files: [], packets: [packet] }, files: new Map([["review-context.json", jsonBytes({ correction })]]) };
  const context = receiptContext(request, prepared);
  assert.equal(context.identity.correctionSha256, hash(jsonBytes(correction)));
  assert.equal(Object.hasOwn(context.identity, "correction"), false);
  const report = reviewPrompt(request, context, packet, 0, 1, "ref-2").split("\n").slice(-5).join("\n");
  assert.equal(admitReceipt(request, context, report, 0, "ref-2", packet).admission.action, "freeze-ready");
  assert.throws(() => admitReceipt(request, context, report.replace(context.identity.correctionSha256, "f".repeat(64)), 0, "ref-2", packet), /identity mismatch/);
  assert.throws(() => admitReceipt(request, context, report.replace('"correctionSha256":', '"correction":null,"correctionSha256":'), 0, "ref-2", packet), /identity mismatch/);
  prepared.files.set("review-context.json", jsonBytes({ correction: { ...correction, reference: "changed" } }));
  assert.throws(() => receiptContext(request, prepared), /Exported correction differs/);
});

test("ordinary Direct-CLI expectations cannot carry a copied amendment decision", async t => {
  const { directFixture } = await import("./review-direct-fixture.mjs");
  const { loadDirectInputs } = await import("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs");
  const f = await directFixture(t, "ok", { mode: "approach" });
  await writeFile(f.file("expect.json"), jsonBytes({ ...f.expect, amendmentAdmission: { verified: true } }));
  await assert.rejects(loadDirectInputs(f.file("request.json"), f.file("expect.json")), /Unexpected amendment/);
});
