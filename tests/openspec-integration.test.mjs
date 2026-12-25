import { fixtureTest as test } from "./test-shards.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { chmod, cp, mkdir, mkdtemp, realpath, readFile, rename, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { candidate, planning, repository, verifyArchive } from "../skills/software-development/openspec-delivery/scripts/change-guard.mjs";
import { gitEnvironment, inspectImmutableStore } from "../skills/software-development/openspec-delivery/scripts/git-environment.mjs";
import { copyGitTemplate } from "./git-fixture-template.mjs";

const guard = fileURLToPath(new URL("../skills/software-development/openspec-delivery/scripts/change-guard.mjs", import.meta.url));
const change = "fixture-change";
const changeRoot = `openspec/changes/${change}`;
const archived = `openspec/changes/archive/2026-10-29-${change}`;
const oneMiB = 1024 * 1024;
// Git for Windows accepts the Win32 device name, not Node's \\.\nul path.
const gitNullDevice = process.platform === "win32" ? "NUL" : os.devNull;
const env = { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: gitNullDevice };
const git = (cwd, ...args) => execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8", env, stdio: ["ignore", "pipe", "pipe"] }).trim();
const commit = (repo, message) => { git(repo, "add", "--", "."); git(repo, "commit", "-m", message); return git(repo, "rev-parse", "HEAD"); };

test("OpenSpec package documents explicit authority, writer separation and read-only evidence limits", async () => {
  const packageRoot = path.dirname(path.dirname(guard));
  const skill = await readFile(path.join(packageRoot, "SKILL.md"), "utf8");
  const planning = await readFile(path.join(packageRoot, "references/planning.md"), "utf8");
  const procedure = await readFile(path.join(packageRoot, "references/procedure.md"), "utf8");
  const deliveryDocs = `${skill}\n${planning}\n${procedure}`;
  const reference = await readFile(path.join(packageRoot, "references/guard.md"), "utf8");
  for (const pattern of [/explicitly selects/i, /never selects it/i, /operator-serialized/, /Driver owns planning, source, tests, documentation, Git and task progress/i, /eight cumulative automatic cycles or a narrower/, /planning-only/i, /not.*lock/i, /squash.*rebase/i, /post-merge/, /stock.*apply/i]) assert.match(deliveryDocs, pattern);
  for (const pattern of [/candidate --repo/, /review --repo/, /receipt --repo/, /schemaVersion/, /planDigest/, /exitCode/, /does not authenticate/, /fences/, /append-only/]) assert.match(reference, pattern);
  for (const pattern of [/valid UTF-8/, /refs\/replace/, /grafts/, /fsmonitor/, /Every commit in `verified\.\.target`/, /--receipt-path/, /duplicate/i, /raw blob bytes/]) assert.match(reference, pattern);
  assert.doesNotMatch(deliveryDocs, /adoption history|reviewer found|previously reported/i);
  assert.match(skill, /^version: \d+\.\d+\.\d+$/m);
  assert.doesNotMatch(deliveryDocs, /\/home\/|~\/.hermes/);
});

async function fixture(t, options = {}) {
  const name = options.name ?? change;
  const changeRoot = `openspec/changes/${name}`;
  const scratch = await mkdtemp(path.join(await realpath(os.tmpdir()), "openspec-guard-"));
  t.after(() => rm(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const repo = path.join(scratch, "source");
  await copyGitTemplate(JSON.stringify(["openspec-empty", options.objectFormat ?? "sha1"]), repo, async (template) => {
    git(template, "init", "-b", "main", ...(options.objectFormat ? [`--object-format=${options.objectFormat}`] : []));
    git(template, "config", "user.name", "Fixture");
    git(template, "config", "user.email", "fixture@example.invalid");
    git(template, "config", "commit.gpgsign", "false");
    git(template, "config", "core.hooksPath", gitNullDevice);
    return null;
  });
  await mkdir(path.join(repo, changeRoot, "specs/example"), { recursive: true });
  await writeFile(path.join(repo, "openspec/config.yaml"), "schema: spec-driven\n");
  await writeFile(path.join(repo, changeRoot, ".openspec.yaml"), "schema: spec-driven\n");
  await writeFile(path.join(repo, changeRoot, "proposal.md"), "# Scope\nOne bounded change.\n");
  await writeFile(path.join(repo, changeRoot, "tasks.md"), options.planTasks ?? "# Tasks\n- [ ] 1.1 Implement and test\n");
  await writeFile(path.join(repo, changeRoot, "specs/example/spec.md"), "## ADDED Requirements\nFixture behavior.\n");
  await writeFile(path.join(repo, "implementation.txt"), "baseline\n");
  const base = commit(repo, "Baseline and plan");
  git(repo, "switch", "-c", "change/fixture");
  await writeFile(path.join(repo, "implementation.txt"), "implemented\n");
  await writeFile(path.join(repo, changeRoot, "tasks.md"), options.headTasks ?? "# Tasks\n- [x] 1.1 Implement and test\n");
  const head = commit(repo, "Implement");
  return { scratch, repo, base, head, name };
}

async function externalStoreLifecycle(t) {
  const { deliveryCommand } = await import("../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs");
  const { scratch, repo: store } = await fixture(t, { name: "prior-change" });
  const repo = path.join(scratch, "product");
  await mkdir(repo);
  git(repo, "init", "-b", "main");
  git(repo, "config", "user.name", "Fixture");
  git(repo, "config", "user.email", "fixture@example.invalid");
  await writeFile(path.join(repo, "product.txt"), "old");
  const base = commit(repo, "Product parent");
  const initial = git(store, "rev-parse", "HEAD");
  const { externalRoots } = await import("../skills/software-development/openspec-delivery/scripts/delivery-preflight.mjs");
  const check = openspecStore => externalRoots({ repo, change, openspecStore });
  const empty = path.join(scratch, "empty");
  await mkdir(empty);
  assert.throws(() => check(empty), /git|repository/i);
  const linked = path.join(scratch, "linked");
  git(repo, "worktree", "add", "--detach", linked, base);
  assert.throws(() => check(linked), /separate Git history/);
  await t.test("store root cannot be a directory link", async t => {
    const alias = path.join(scratch, "alias");
    try { await symlink(store, alias, process.platform === "win32" ? "junction" : "dir"); }
    catch (error) {
      if (error.code === "EPERM") return t.skip("Directory link privilege unavailable");
      throw error;
    }
    assert.throws(() => check(alias), /canonical|Linked external/);
  });
  await mkdir(path.join(repo, changeRoot), { recursive: true });
  assert.throws(() => check(store), /Conflicting active change/);
  await rename(path.join(repo, changeRoot), path.join(scratch, "conflict"));
  const request = { repo, change, openspecStore: store, base, storeParentSha: initial, storeTarget: initial };
  await assert.rejects(deliveryCommand("proposal", request), /store identity/);
  await mkdir(path.join(store, ".openspec-store"));
  const metadata = path.join(store, ".openspec-store/store.yaml");
  await writeFile(metadata, "id: bad--id\n");
  const bad = commit(store, "Invalid identity");
  request.storeParentSha = request.storeTarget = bad;
  await assert.rejects(deliveryCommand("proposal", request), /store ID/);
  await writeFile(metadata, "id: fork-store\nid: fork-store\n");
  request.storeParentSha = request.storeTarget = commit(store, "Duplicate identity");
  await assert.rejects(deliveryCommand("proposal", request), /store ID/);
  await writeFile(metadata, "id: fork-store\n");
  request.storeParentSha = commit(store, "Store parent");
  await assert.rejects(deliveryCommand("proposal", request), /ancestry/);
  await assert.rejects(deliveryCommand("proposal", { ...request, storeTarget: undefined }), /store-target/);
  git(store, "branch", "integrated");
  request.storeTarget = "refs/heads/integrated";
  const contract = { schemaVersion: 1, outcome: "Update product", scope: ["product.txt", "sub"], gates: [["node", "check.mjs"]],
    invariants: ["Keep existing API"], nonGoals: ["No release"], acceptance: ["Product updated"], adaptableAssumptions: [],
    localAuthority: { commits: true, stop: "Stop before publication" }, budgets: { minutes: 30, corrections: 2 } };
  const proposal = ["# Proposal", "```openspec-goal-contract", JSON.stringify(contract), "```", ""].join("\n");
  const requirement = "### Requirement: Product\nThe product SHALL change.\n\n#### Scenario: Update\n- **WHEN** requested\n- **THEN** update\n";
  const active = path.join(store, changeRoot);
  await mkdir(path.join(active, "specs/example"), { recursive: true });
  await writeFile(path.join(active, ".openspec.yaml"), "schema: spec-driven\n");
  await writeFile(path.join(active, "proposal.md"), proposal);
  await writeFile(path.join(active, "specs/example/spec.md"), "## ADDED Requirements\n\n" + requirement);
  const tasks = path.join(active, "tasks.md");
  await writeFile(tasks, "- [ ] 1.1 Update product\n");
  assert.equal((await deliveryCommand("proposal", request)).mode, "goal-first");
  request.storePlan = commit(store, "Freeze plan");
  await assert.rejects(deliveryCommand("proposal", { ...request, storePlan: undefined,
    storeParentSha: request.storePlan, storeTarget: request.storePlan }), /already exists/);
  const frozen = await deliveryCommand("freeze", request);
  const clone = (root, name) => {
    const destination = path.join(scratch, name);
    git(scratch, "clone", "--no-local", root, destination);
    return destination;
  };
  const relocated = { repo: clone(repo, "code-plan"), openspecStore: clone(store, "store-plan"),
    storeTarget: request.storeParentSha };
  assert.equal((await deliveryCommand("freeze", { ...request, ...relocated })).planDigest, frozen.planDigest);
  assert.equal(frozen.store.storeId, "fork-store");
  request.planDigest = frozen.planDigest;
  await writeFile(path.join(repo, "product.txt"), "new");
  assert.throws(() => candidate({ ...request, head: base }), /Dirty checkout/);
  request.head = commit(repo, "Implement");
  assert.throws(() => candidate({ ...request, codeParentSha: request.head }), /parent mismatch/);
  assert.throws(() => candidate({ ...request, storeId: "other" }), /ID mismatch/);
  assert.equal((await deliveryCommand("status", request)).tasksComplete, false);
  assert.throws(() => candidate({ ...request, planDigest: "0".repeat(64) }), /digest mismatch/);
  assert.throws(() => candidate({ ...request, storePlan: "HEAD" }), /literal commit/);
  await writeFile(tasks, "- [x] 1.1 Update product\n");
  assert.throws(() => candidate(request), /Dirty checkout/);
  commit(store, "Accept task");
  assert.equal((await deliveryCommand("evaluate", request)).tasksComplete, true);
  const input = path.join(scratch, "input.json");
  const { openspecStore, storePlan, storeTarget, ...fields } = request;
  await writeFile(input, JSON.stringify(fields));
  const cli = path.join(path.dirname(guard), "delivery-cli.mjs");
  const run = (...args) => JSON.parse(execFileSync(process.execPath, args, { env, encoding: "utf8" }));
  const flags = ["--openspec-store", store, "--store-plan", storePlan, "--store-target", storeTarget];
  assert.equal(run(cli, "evaluate", "--input", input, ...flags).planDigest, frozen.planDigest);
  const guardArgs = ["--repo", repo, "--change", change, ...flags, "--store-parent", request.storeParentSha,
    "--base", base, "--head", request.head, "--expect-plan", request.planDigest];
  assert.equal(run(guard, "candidate", ...guardArgs).tasksComplete, true);
  const { archiveChange, pruneRecords } = await import("../skills/software-development/openspec-delivery/scripts/records-maintenance.mjs");
  const records = { ...request, configRoot: path.join(scratch, "config"), recordsRoot: path.join(scratch, "state"),
    cacheRoot: path.join(scratch, "cache") };
  const layout = await deliveryCommand("records-paths", records);
  assert.equal(layout.store.storeId, "fork-store");
  assert.equal(layout.codeHeadSha, request.head);
  for (const command of ["records-paths", "gate-capture"]) {
    await assert.rejects(deliveryCommand(command, { ...records, storeTarget: "" }), /--store-target/);
  }
  await assert.rejects(deliveryCommand("records-paths", { ...records, recordsRoot: store }), /overlaps delivery records/);
  await assert.rejects(deliveryCommand("gate-capture", { ...records, gates: [{ argv: ["node", "other.mjs"] }] }),
    /External gates differ from approved commands/);
  for (const selector of [{ openspecStore: store }, { storePlan }, { storeTarget: "" }]) {
    assert.throws(() => pruneRecords({ repo, dryRun: true, ...selector }), /Preserve external records/);
  }
  const { createRepresentation } = await import("../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs");
  const spec = path.join(store, "openspec/specs/example/spec.md");
  const issue = "https://github.com/example/product/issues/1";
  const gates = [{ command: "node check.mjs", argv: contract.gates[0], commit: request.head, exitCode: 0, evidence: "report" }];
  const review = { schemaVersion: 1, change, issueUrl: issue, head: request.head, planDigest: request.planDigest,
    verdict: "pass", findings: [], reviewer: "independent", reference: "review", gates };
  const reviewFile = path.join(scratch, "review.json");
  await writeFile(reviewFile, JSON.stringify(review));
  const reviewArgs = [guard, "review", ...guardArgs, "--issue", issue, "--review", reviewFile];
  assert.equal(run(...reviewArgs).ok, true);
  await writeFile(reviewFile, JSON.stringify({ ...review, head: base }));
  const stale = spawnSync(process.execPath, reviewArgs, { env, encoding: "utf8" });
  assert.equal(stale.status, 1);
  assert.match(JSON.parse(stale.stdout).error, /stale candidate or plan/);
  const finish = { ...request, issue, target: request.head, integrated: request.head, verified: request.head,
    integrationReference: "https://github.com/example/product/pull/2", review, gates };
  const archive = await archiveChange(finish, async ({ cwd, argv, revision }) => {
    assert.equal(cwd, store);
    if (argv[1] === "context") {
      const stdout = createRepresentation({
        original: Buffer.from(JSON.stringify({ root: { path: store, source: "nearest", role: "openspec_root" } })),
        provenance: { source: "stdout", command: argv, environmentScope: "local", exitStatus: 0,
          observedAt: new Date().toISOString(), revision, scope: "archive", pagination: "complete",
          readbackType: "lossless-representation" },
        labels: { representation: "lossless-representation", completeness: "complete", confidentiality: "restricted" },
      });
      return { exitStatus: 0, stdout };
    }
    if (argv[1] === "archive") {
      await mkdir(path.dirname(path.join(store, archived)), { recursive: true });
      await rename(active, path.join(store, archived));
      await mkdir(path.dirname(spec), { recursive: true });
      await writeFile(spec, "# Example\n## Requirements\n" + requirement);
    }
    return { exitStatus: 0 };
  });
  assert.equal(archive.archive, archived);
  assert.deepEqual(archive.stamped, ["openspec/specs/example/spec.md"]);
  const promoted = await readFile(spec, "utf8");
  git(store, "switch", "-c", "invalid-promotion");
  await writeFile(spec, promoted.replace("SHALL change", "SHALL differ"));
  const invalid = commit(store, "Incorrect promotion");
  await assert.rejects(deliveryCommand("finish", { ...finish, storeArchiveSha: invalid, storeTarget: invalid }), /differs from the delta/);
  git(store, "switch", "change/fixture");
  git(store, "restore", "--source", invalid, "--staged", "--worktree", "--", "openspec");
  await writeFile(spec, promoted);
  finish.storeArchiveSha = request.storeArchiveSha = commit(store, "Archive and promote");
  await t.test("reject an archive confined to the change branch", async () => {
    await assert.rejects(deliveryCommand("finish", finish), /ancestry/);
  });
  git(store, "update-ref", storeTarget, request.storeArchiveSha, request.storeParentSha);
  await assert.rejects(deliveryCommand("finish", { ...finish, gates: [] }), /gate evidence/);
  const result = await deliveryCommand("finish", finish);
  await assert.rejects(deliveryCommand("finish", { ...finish, review: { ...review, reference: path.join(repo, "review") } }),
    /Local checkout path/);
  assert.equal(result.receipt.store.storeArchiveSha, request.storeArchiveSha);
  for (const root of [repo, store]) assert.ok(!JSON.stringify(result.receipt).includes(JSON.stringify(root).slice(1, -1)));
  const file = path.join(store, result.receiptPath);
  await mkdir(path.dirname(file));
  await writeFile(file, JSON.stringify(result.receipt));
  const published = commit(store, "Publish receipt");
  const replay = { ...request, issue, target: request.head, receipt: file, "receipt-path": result.receiptPath };
  await assert.rejects(deliveryCommand("finish", replay), /ancestry/);
  git(store, "update-ref", storeTarget, published, request.storeArchiveSha);
  const { receiptSha256 } = await deliveryCommand("finish", replay);
  assert.equal(receiptSha256.length, 64);
  const copy = { ...request, repo: clone(repo, "code-replay"), openspecStore: clone(store, "store-replay"),
    storeTarget: "refs/remotes/origin/integrated", issue, verified: request.head, archive: archived,
    receiptSha256, committedReceiptPath: result.receiptPath };
  const receiptFile = path.join(copy.openspecStore, result.receiptPath);
  git(copy.repo, "switch", "--detach", request.head);
  git(copy.openspecStore, "switch", "--detach", "HEAD");
  assert.deepEqual((await verifyArchive({ ...copy, receiptFile })).receipt, result.receipt);
  assert.equal(run(guard, "receipt", "--repo", repo, "--change", change, ...flags, "--store-parent", request.storeParentSha,
    "--base", base, "--code-head", request.head, "--expect-plan", request.planDigest, "--store-archive", request.storeArchiveSha,
    "--issue", issue, "--target", request.head, "--receipt", file, "--receipt-path", result.receiptPath).archive, archived);
  await writeFile(input, JSON.stringify({ ...result.receipt, codeRepo: store }));
  await assert.rejects(deliveryCommand("finish", { ...replay, receipt: input }), /published bytes/);
  assert.equal(git(repo, "ls-files"), "product.txt");
  git(store, "switch", "-c", "tampered", request.storeArchiveSha);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify({ ...result.receipt, codeParentSha: request.head }));
  const tampered = commit(store, "Commit a receipt with false lineage");
  assert.equal(git(store, "status", "--porcelain"), "");
  await assert.rejects(deliveryCommand("finish", { ...replay, storeTarget: tampered }), /differs from verified bindings/);
  git(store, "switch", "change/fixture");
  await mkdir(path.join(repo, "sub"));
  await writeFile(path.join(repo, "sub/AGENTS.md"), "invalid");
  const nested = { ...fields, openspecStore, storePlan, storeTarget };
  assert.throws(() => candidate(nested), /Dirty checkout/);
  git(repo, "switch", "-c", "nested");
  assert.throws(() => candidate({ ...nested, head: commit(repo, "Nested policy") }), /outside external/);
  git(repo, "switch", "main");
  await writeFile(path.join(repo, ".openspec.yaml"), "invalid");
  commit(repo, "Forbidden intermediate file");
  git(repo, "rm", ".openspec.yaml");
  const head = commit(repo, "Remove forbidden file");
  assert.throws(() => candidate({ ...fields, openspecStore, storePlan, storeTarget, head }), /outside external/);
}

test("repeated immutable planning reads retain live topology checks", async (t) => {
  const f = await fixture(t);
  const previous = process.env;
  try {
    process.env = { ...env, ...(process.platform === "win32" ? {} : { PATH: "/usr/bin:/bin" }), GIT_CONFIG_GLOBAL: gitNullDevice };
    // Use a simple fixture config even when Git detected a case-insensitive disk.
    const fixtureConfig = await readFile(path.join(f.repo, ".git/config"), "utf8");
    const bareConfig = fixtureConfig.replace(/^[ \t]*(?:ignorecase|precomposeunicode)[ \t]*=.*\n/gm, "");
    if (bareConfig !== fixtureConfig) {
      await writeFile(path.join(f.repo, ".git/config"), bareConfig);
    }
    repository(f.repo);
    if (process.platform !== "win32") assert.ok(inspectImmutableStore(f.repo, gitEnvironment(process.env)));
    const first = planning(f.repo, f.base, f.name);
    assert.deepEqual(planning(f.repo, f.base, f.name), first);
    git(f.repo, "update-ref", `refs/replace/${f.base}`, f.head);
    assert.throws(() => repository(f.repo), /replace refs/i);
    git(f.repo, "update-ref", "-d", `refs/replace/${f.base}`);
    const grafts = path.join(f.repo, ".git/info/grafts");
    await writeFile(grafts, `${f.base}\n`);
    assert.throws(() => repository(f.repo), /graft/i);
    await rm(grafts);
    assert.deepEqual(planning(f.repo, f.base, f.name), first);
    const config = path.join(f.repo, ".git/config");
    const original = await readFile(config, "utf8");
    await writeFile(config, original + "\n[core]\n  filemode = invalid\n");
    assert.equal(inspectImmutableStore(f.repo, gitEnvironment(process.env)), null);
    assert.throws(() => repository(f.repo));
    await writeFile(config, original + "\n[user]\n  name = bad\0value\n");
    assert.equal(inspectImmutableStore(f.repo, gitEnvironment(process.env)), null);
    repository(f.repo);
  } finally { process.env = previous; }
});

function invoke(f, command = "candidate", extra = []) {
  if (command === "candidate" && extra.length === 0 && !f.env) {
    const previous = process.env;
    try {
      process.env = env;
      gitEnvironment(env);
      return { status: 0, ok: true, ...candidate({ repo: f.repo, change: f.name ?? change, base: f.base, head: f.head, plan: f.plan ?? f.base }) };
    } catch (error) {
      return { status: 1, ok: false, error: error.message };
    } finally {
      process.env = previous;
    }
  }
  const common = command === "receipt" ? ["--target", f.target ?? f.head] : ["--base", f.base, "--head", f.head, "--plan", f.plan ?? f.base];
  const identity = command === "candidate" ? [] : ["--issue", "https://github.com/example/project/issues/1"];
  const result = spawnSync(process.execPath, [guard, command, "--repo", f.repo, "--change", f.name ?? change, ...common, ...identity, ...extra], { encoding: "utf8", env: { ...env, ...f.env } });
  return { status: result.status, ...(result.stdout.trim() ? JSON.parse(result.stdout) : { error: result.stderr }) };
}

test("planning inventory exposes exact raw hashes separately from the normalized approved digest", async (t) => {
  const f = await fixture(t);
  const inventory = (head) => {
    const result = spawnSync(process.execPath, [guard, "planning", "--repo", f.repo, "--change", change, "--head", head], { encoding: "utf8", env });
    assert.equal(result.status, 0, result.stdout || result.stderr);
    return JSON.parse(result.stdout);
  };
  const before = [git(f.repo, "rev-parse", "HEAD"), await readFile(path.join(f.repo, ".git/index")), git(f.repo, "status", "--porcelain")];
  const plan = inventory(f.base);
  const current = inventory(f.head);
  assert.deepEqual(Object.keys(plan.inputs).sort(), ["openspec/config.yaml", `${changeRoot}/.openspec.yaml`, `${changeRoot}/proposal.md`, `${changeRoot}/tasks.md`, `${changeRoot}/specs/example/spec.md`].sort());
  for (const [file, hash] of Object.entries(plan.inputs)) {
    const bytes = execFileSync("git", ["-C", f.repo, "show", `${f.base}:${file}`], { env, stdio: ["ignore", "pipe", "pipe"] });
    assert.equal(hash, createHash("sha256").update(bytes).digest("hex"));
  }
  assert.equal(plan.planDigest, current.planDigest);
  assert.notEqual(plan.inputs[`${changeRoot}/tasks.md`], current.inputs[`${changeRoot}/tasks.md`]);
  assert.deepEqual([git(f.repo, "rev-parse", "HEAD"), await readFile(path.join(f.repo, ".git/index")), git(f.repo, "status", "--porcelain")], before);
});

test("draft inventory includes uncommitted planning files and every spec without writing Git or following symlinks", async (t) => {
  const f = await fixture(t);
  const draft = () => {
    const result = spawnSync(process.execPath, [guard, "planning-worktree", "--repo", f.repo, "--change", change], { encoding: "utf8", env });
    return { status: result.status, ...JSON.parse(result.stdout) };
  };
  await writeFile(path.join(f.repo, changeRoot, "design.md"), "# Draft design\n");
  await writeFile(path.join(f.repo, changeRoot, "specs/example/acceptance.txt"), "Uncommitted acceptance\n");
  await mkdir(path.join(f.repo, changeRoot, "evidence"));
  await writeFile(path.join(f.repo, changeRoot, "evidence/approach-review.json"), "{}\n");
  const before = [git(f.repo, "status", "--porcelain"), await readFile(path.join(f.repo, ".git/index")), git(f.repo, "rev-parse", "HEAD")];
  const result = draft();
  assert.equal(result.status, 0, result.error);
  assert.equal(result.inputs[`${changeRoot}/design.md`], createHash("sha256").update("# Draft design\n").digest("hex"));
  assert.equal(result.inputs[`${changeRoot}/specs/example/acceptance.txt`], createHash("sha256").update("Uncommitted acceptance\n").digest("hex"));
  assert.equal(Object.hasOwn(result.inputs, `${changeRoot}/evidence/approach-review.json`), false);
  assert.equal(Object.hasOwn(result, "planDigest"), false, "draft raw hashes are not a normalized approved digest");
  assert.deepEqual([git(f.repo, "status", "--porcelain"), await readFile(path.join(f.repo, ".git/index")), git(f.repo, "rev-parse", "HEAD")], before);
  await rm(path.join(f.repo, changeRoot, "design.md"));
  await symlink(path.join(f.repo, "implementation.txt"), path.join(f.repo, changeRoot, "design.md"));
  assert.equal(draft().status, 1);
  assert.match(draft().error, /regular|symlink/);
});

test("policy context proves the plan parent belongs to the integrated target before selecting contracts", async (t) => {
  const f = await fixture(t);
  const invokeContext = (plan, target) => {
    const result = spawnSync(process.execPath, [guard, "policy-context", "--repo", f.repo, "--change", change, "--plan", plan, "--target", target], { encoding: "utf8", env });
    return { status: result.status, ...JSON.parse(result.stdout) };
  };
  const context = invokeContext(f.head, f.base);
  assert.equal(context.status, 0, context.error);
  assert.equal(context.parent, f.base);
  assert.equal(context.target, f.base);
  assert.equal(context.plan, f.head);
  assert.equal(context.planDigest, invoke(f).planDigest);
  assert.deepEqual(context.changedPaths, ["implementation.txt", `${changeRoot}/tasks.md`].sort());
  await writeFile(path.join(f.repo, "AGENTS.md"), "New policy on an unintegrated branch\n");
  const unintegrated = commit(f.repo, "Unintegrated contributor contract");
  await writeFile(path.join(f.repo, changeRoot, "proposal.md"), "# Later plan\n");
  const laterPlan = commit(f.repo, "Plan on unintegrated contract");
  const refused = invokeContext(laterPlan, f.base);
  assert.equal(refused.status, 1);
  assert.match(refused.error, /ancestry|integrated/);
  const integrated = invokeContext(laterPlan, unintegrated);
  assert.equal(integrated.status, 0, integrated.error);
  assert.equal(integrated.contractInputs["AGENTS.md"], createHash("sha256").update("New policy on an unintegrated branch\n").digest("hex"));
});

test("OpenSpec candidate binds committed planning and supports an independent clone without Git writes", async (t) => {
  const f = await fixture(t);
  const result = invoke(f);
  assert.equal(result.status, 0, result.error);
  assert.equal(result.head, f.head);
  assert.match(result.planDigest, /^[a-f0-9]{64}$/);
  const clone = path.join(f.scratch, "independent");
  git(f.scratch, "clone", "--no-local", f.repo, clone);
  const before = [git(clone, "rev-parse", "HEAD"), git(clone, "status", "--porcelain=v1"), await readFile(path.join(clone, ".git/index"))];
  const other = invoke({ ...f, repo: clone });
  assert.equal(other.status, 0, other.error);
  assert.equal(other.planDigest, result.planDigest);
  assert.equal(other.tree, result.tree);
  assert.deepEqual([git(clone, "rev-parse", "HEAD"), git(clone, "status", "--porcelain=v1"), await readFile(path.join(clone, ".git/index"))], before);
});

test("OpenSpec candidate rejects changed plans, dirty work, symbolic SHAs and missing objects", async (t) => {
  const f = await fixture(t);
  assert.match(invoke({ ...f, head: "HEAD" }).error, /full literal/);
  assert.notEqual(invoke({ ...f, head: "a".repeat(40) }).status, 0);
  assert.match(invoke({ ...f, name: "../escape" }).error, /literal/);
  await writeFile(path.join(f.repo, "untracked.txt"), "preserve\n");
  assert.match(invoke(f).error, /Dirty/);
  await rm(path.join(f.repo, "untracked.txt"));
  await writeFile(path.join(f.repo, changeRoot, "tasks.md"), "# Tasks\n- [x] 1.1 Different scope\n");
  f.head = commit(f.repo, "Alter the approved task");
  assert.match(invoke(f).error, /Planning content changed/);
});

test("OpenSpec guard binds a generated full name and rejects the short slug", async (t) => {
  const { generateName } = await import("../skills/software-development/openspec-delivery/scripts/change-name.mjs");
  const identity = generateName("add-dark-mode");
  const f = await fixture(t, { name: identity.name });
  git(f.repo, "branch", "-m", identity.branch);
  const before = [git(f.repo, "status", "--porcelain=v1"), await readFile(path.join(f.repo, ".git/index"))];
  const result = invoke(f);
  assert.equal(result.status, 0, result.error);
  assert.match(result.planDigest, /^[a-f0-9]{64}$/);
  assert.notEqual(invoke({ ...f, name: "add-dark-mode" }).status, 0);
  assert.deepEqual([git(f.repo, "status", "--porcelain=v1"), await readFile(path.join(f.repo, ".git/index"))], before);
});

test("OpenSpec plan digest preserves checkbox progress but not examples inside fences", async (t) => {
  const f = await fixture(t);
  await writeFile(path.join(f.repo, changeRoot, "tasks.md"), "# Tasks\n- [x] 1.1 Implement and test\n```md\n- [ ] example\n```\n");
  f.head = commit(f.repo, "Planning example");
  f.base = f.head;
  const before = invoke(f);
  assert.equal(before.status, 0, before.error);
  await writeFile(path.join(f.repo, changeRoot, "tasks.md"), "# Tasks\n- [x] 1.1 Implement and test\n```md\n- [x] example\n```\n");
  f.head = commit(f.repo, "Changed fenced definition");
  assert.match(invoke(f).error, /Planning content changed/);
});

test("identity frontmatter remains bound while task checkbox progress is allowed", async (t) => {
  const metadata = "---\nmetadata_version: 1\nartifact: tasks\nchange: fixture-change\n---\n";
  const f = await fixture(t, {
    planTasks: `${metadata}# Tasks\n- [ ] 1.1 Implement and test\n`,
    headTasks: `${metadata}# Tasks\n- [x] 1.1 Implement and test\n`,
  });
  const before = invoke(f);
  assert.equal(before.status, 0, before.error);
  const issueHeader = "---\nmetadata_version: 1\nartifact: proposal\nchange: fixture-change\ngithub_issue: https://github.com/example/project/issues/1\n---\n";
  await writeFile(path.join(f.repo, changeRoot, "proposal.md"), `${issueHeader}# Scope\nOne bounded change.\n`);
  f.head = commit(f.repo, "Bind issue before approval");
  f.plan = f.head;
  assert.equal(invoke(f).status, 0);
  await writeFile(path.join(f.repo, changeRoot, "proposal.md"), `${issueHeader.replace("issues/1", "issues/2")}# Scope\nOne bounded change.\n`);
  f.head = commit(f.repo, "Change issue after approval");
  assert.match(invoke(f).error, /Planning content changed/);
});

test("OpenSpec candidate refuses duplicate CLI options instead of taking the last value", async (t) => {
  const f = await fixture(t);
  const result = invoke(f, "candidate", ["--head", f.base]);
  assert.notEqual(result.status, 0);
  assert.match(result.error, /duplicate/i);
  assert.equal(invoke(f).status, 0);
});

test("OpenSpec candidate refuses Git replace refs and graft overrides", async (t) => {
  const replaced = await fixture(t);
  git(replaced.repo, "replace", replaced.base, replaced.head);
  const result = invoke(replaced);
  assert.notEqual(result.status, 0);
  assert.match(result.error, /replace refs?/i);

  const grafted = await fixture(t);
  git(grafted.repo, "checkout", "--orphan", "orphan-head");
  git(grafted.repo, "rm", "-r", "-q", "--cached", "--", ".");
  await writeFile(path.join(grafted.repo, "implementation.txt"), "implemented\n");
  await writeFile(path.join(grafted.repo, changeRoot, "tasks.md"), "# Tasks\n- [x] 1.1 Implement and test\n");
  const orphan = commit(grafted.repo, "Unrelated root");
  await mkdir(path.join(grafted.repo, ".git/info"), { recursive: true });
  await writeFile(path.join(grafted.repo, ".git/info/grafts"), `${orphan} ${grafted.base}\n`);
  grafted.head = orphan;
  const graftResult = invoke(grafted);
  assert.notEqual(graftResult.status, 0);
  assert.match(graftResult.error, /graft/i);

  const override = await fixture(t);
  const graftFile = path.join(override.scratch, "grafts");
  await writeFile(graftFile, `${override.head} ${override.base}\n`);
  const overrideResult = invoke({ ...override, env: { GIT_GRAFT_FILE: graftFile } });
  assert.notEqual(overrideResult.status, 0);
  assert.match(overrideResult.error, /graft|override/i);
});

test("OpenSpec planning bytes are hashed raw and must be valid UTF-8", async (t) => {
  for (const file of ["proposal.md", "tasks.md"]) {
    const f = await fixture(t);
    await writeFile(path.join(f.repo, changeRoot, file), Buffer.from([0x23, 0x20, 0x80, 0x0a]));
    f.head = commit(f.repo, `Invalid bytes in ${file}`);
    f.base = f.head;
    const invalid = invoke(f);
    assert.notEqual(invalid.status, 0, `${file} accepted invalid UTF-8`);
    assert.match(invalid.error, /UTF-8/);
  }
  const valid = await fixture(t);
  await writeFile(path.join(valid.repo, changeRoot, "proposal.md"), Buffer.from([0x23, 0x20, 0xc3, 0xa9, 0x0a]));
  valid.head = commit(valid.repo, "Accented scope");
  valid.base = valid.head;
  const accepted = invoke(valid);
  assert.equal(accepted.status, 0, accepted.error);
});

test("OpenSpec task parsing preserves UTF-8 BOM identity and counts a first-line task", async (t) => {
  const f = await fixture(t);
  const file = path.join(f.repo, changeRoot, "tasks.md");
  const content = await readFile(file);
  await writeFile(file, Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), content]));
  f.head = commit(f.repo, "Add a BOM after approval");
  const changed = invoke(f);
  assert.notEqual(changed.status, 0, "Adding a BOM must change the approved digest");
  assert.match(changed.error, /Planning content changed/);
  const tasks = "\ufeff- [ ] 1.1 Pending first task\n- [x] 1.2 Finished second task\n";
  const pending = await fixture(t, { planTasks: tasks, headTasks: tasks });
  const result = invoke(pending);
  assert.equal(result.status, 0, result.error);
  assert.equal(result.tasksComplete, false);
});

test("OpenSpec task grammar counts every canonical list form and rejects ambiguous task-like lines", async (t) => {
  for (const pending of ["+ [ ] 1.2 Later", "* [ ] 1.2 Later", "1. [ ] 1.2 Later", "1) [ ] 1.2 Later", "> - [ ] 1.2 Later", "  - [ ] 1.2 Later", "- [ ]"]) {
    const f = await fixture(t, { planTasks: `# Tasks\n- [ ] 1.1 First\n${pending}\n`, headTasks: `# Tasks\n- [x] 1.1 First\n${pending}\n` });
    const result = invoke(f);
    assert.equal(result.status, 0, `${pending}: ${result.error}`);
    assert.equal(result.tasksComplete, false, `pending task ignored: ${pending}`);
  }
  for (const [line, pattern] of [["- [ ]no-space", /whitespace after/], ["- [!] 1.2 Later", /checkbox state/], ["- [x ] 1.2 Later", /checkbox state/], ["- [xx] 1.2 Later", /checkbox state/], ["- [?!] 1.2 Later", /checkbox state/], ["    - [ ] 1.2 Later", /indented/i], ["\t- [ ] 1.2 Later", /indented/i]]) {
    const f = await fixture(t, { planTasks: `# Tasks\n- [ ] 1.1 First\n${line}\n`, headTasks: `# Tasks\n- [x] 1.1 First\n${line}\n` });
    const result = invoke(f);
    assert.notEqual(result.status, 0, `ambiguous task accepted: ${line}`);
    assert.match(result.error, pattern, line);
  }
});

test("OpenSpec task files ignore fenced, indented and commented examples but reject unclosed state", async (t) => {
  for (const [label, example] of [
    ["comment", "<!--\n- [ ] hidden example\n-->\n"],
    ["nested fence", "````md\n```md\n- [ ] hidden example\n```\n- [x] nested example\n````\n"],
    ["tilde fence", "~~~\n- [ ] hidden example\n~~~\n"],
  ]) {
    const body = `# Tasks\n- [x] 1.1 First\n${example}`;
    const f = await fixture(t, { planTasks: body, headTasks: body });
    const result = invoke(f);
    assert.equal(result.status, 0, `${label}: ${result.error}`);
    assert.equal(result.tasksComplete, true, `${label} counted an example as a task`);
  }
  for (const [label, body, pattern] of [
    ["unclosed comment", "# Tasks\n- [x] 1.1 First\n<!--\n- [ ] hidden\n", /unclosed .*comment/i],
    ["unclosed fence", "# Tasks\n- [x] 1.1 First\n```\n- [ ] hidden\n", /unclosed .*fence/i],
    ["empty tasks", "# Tasks\nNothing to do.\n", /at least one real/i],
  ]) {
    const f = await fixture(t, { planTasks: body, headTasks: body });
    assert.match(invoke(f).error, pattern, label);
  }
});

test("OpenSpec planning requires regular non-symlink inputs, object formats and exact optional digests", async (t) => {
  const missing = await fixture(t);
  await rm(path.join(missing.repo, "openspec/config.yaml"));
  missing.head = commit(missing.repo, "Remove project config");
  missing.base = missing.head;
  assert.match(invoke(missing).error, /Missing planning file/);

  const linked = await fixture(t);
  await rm(path.join(linked.repo, changeRoot, "proposal.md"));
  await symlink("tasks.md", path.join(linked.repo, changeRoot, "proposal.md"));
  linked.head = commit(linked.repo, "Symlink planning input");
  linked.base = linked.head;
  assert.match(invoke(linked).error, /regular files/);

  const f = await fixture(t);
  assert.match(invoke(f, "candidate", ["--expect-plan", "0".repeat(64)]).error, /Approved plan digest mismatch/);

  const orphan = await fixture(t);
  git(orphan.repo, "checkout", "--orphan", "unrelated");
  git(orphan.repo, "rm", "-r", "-q", "--cached", "--", ".");
  await writeFile(path.join(orphan.repo, "unrelated.txt"), "root\n");
  const unrelated = commit(orphan.repo, "Unrelated root");
  assert.match(invoke({ ...orphan, base: unrelated }).error, /ancestry/);
});

test("OpenSpec candidate supports Git SHA-256 repositories", async (t) => {
  const f = await fixture(t, { objectFormat: "sha256" });
  assert.match(f.head, /^[a-f0-9]{64}$/);
  const result = invoke(f);
  assert.equal(result.status, 0, result.error);
  assert.match(result.planDigest, /^[a-f0-9]{64}$/);
});

function reviewFor(f, snapshot) {
  return { schemaVersion: 1, change,
    issueUrl: "https://github.com/example/project/issues/1", head: f.head,
    planDigest: snapshot.planDigest, verdict: "pass", findings: [],
    reviewer: "independent-fixture", reference: "https://example.invalid/review/1",
    gates: [{ command: "fixture-test", commit: f.head, exitCode: 0, evidence: "https://example.invalid/run/1" }] };
}

test("synthetic successor procedure retains rejected bytes after fresh exact-candidate review", async (t) => {
  const f = await fixture(t);
  const original = invoke(f);
  assert.equal(original.status, 0, original.error);
  const rejectedHead = f.head;
  const rejectedReview = { ...reviewFor(f, original), verdict: "fail", findings: [{ severity: "high", message: "synthetic correction required" }] };
  const candidateFile = path.join(f.scratch, "rejected-candidate.json");
  const rejectedFile = path.join(f.scratch, "rejected-review.json");
  await writeFile(candidateFile, JSON.stringify(original), { flag: "wx" });
  await writeFile(rejectedFile, JSON.stringify(rejectedReview), { flag: "wx" });
  assert.notEqual(invoke(f, "review", ["--review", rejectedFile]).status, 0);
  await writeFile(path.join(f.repo, "implementation.txt"), "synthetic corrected successor\n");
  f.head = commit(f.repo, "Synthetic successor correction");
  assert.notEqual(f.head, rejectedHead);
  const successor = invoke(f);
  assert.equal(successor.status, 0, successor.error);
  assert.equal(successor.planDigest, original.planDigest);
  const staleFile = path.join(f.scratch, "stale-binding.json");
  const oldBinding = reviewFor({ ...f, head: rejectedHead }, original);
  await writeFile(staleFile, JSON.stringify(oldBinding));
  assert.notEqual(invoke(f, "review", ["--review", staleFile]).status, 0, "old head cannot bind the exact successor");
  await writeFile(staleFile, JSON.stringify({ ...oldBinding, head: f.head }));
  assert.notEqual(invoke(f, "review", ["--review", staleFile]).status, 0, "old gate cannot be relabeled as a successor gate");
  const fresh = reviewFor(f, successor);
  const freshFile = path.join(f.scratch, "successor-review.json");
  await writeFile(freshFile, JSON.stringify(fresh), { flag: "wx" });
  const dispositionFile = path.join(f.scratch, "successor-disposition.json");
  // Procedure data, not a persistent ledger or a product correction-budget validator.
  await writeFile(dispositionFile, JSON.stringify({ rejectedCandidate: rejectedHead, rejectedReview: rejectedFile, successor: f.head, consumedCycles: 1, gates: fresh.gates, review: freshFile }), { flag: "wx" });
  const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
  const retained = await Promise.all([candidateFile, rejectedFile, dispositionFile].map(async (file) => {
    const bytes = await readFile(file);
    return { file, bytes, sha256: hash(bytes) };
  }));
  const pass = invoke(f, "review", ["--review", freshFile]);
  assert.equal(pass.status, 0, pass.error);
  assert.equal(fresh.head, f.head);
  assert.equal(fresh.gates[0].commit, f.head);
  for (const record of retained) {
    const after = await readFile(record.file);
    assert.deepEqual(after, record.bytes);
    assert.equal(hash(after), record.sha256, "a later synthetic pass must not rewrite rejected history or disposition");
  }
  assert.equal(JSON.parse(await readFile(rejectedFile, "utf8")).verdict, "fail");
  // A passing structural fixture does not authenticate an independent real reviewer.
});

test("synthetic plan procedure distinguishes evidence, actual checkbox progress and separately approved drift recovery", async (t) => {
  const pending = "# Tasks\n- [ ] 1.1 Implement and test\n";
  const f = await fixture(t, { planTasks: pending, headTasks: pending });
  const approved = invoke(f);
  assert.equal(approved.status, 0, approved.error);
  assert.equal(approved.tasksComplete, false);
  await mkdir(path.join(f.repo, changeRoot, "evidence"));
  await writeFile(path.join(f.repo, changeRoot, "evidence/synthetic.log"), "evidence is not approval\n");
  f.head = commit(f.repo, "Evidence-only addition");
  const evidenceOnly = invoke(f);
  assert.equal(evidenceOnly.status, 0, evidenceOnly.error);
  assert.equal(evidenceOnly.planDigest, approved.planDigest);
  assert.equal(evidenceOnly.tasksComplete, false);
  await writeFile(path.join(f.repo, changeRoot, "tasks.md"), pending.replace("[ ]", "[x]"));
  f.head = commit(f.repo, "Actual checkbox-only progress");
  const checkboxOnly = invoke(f);
  assert.equal(checkboxOnly.status, 0, checkboxOnly.error);
  assert.equal(checkboxOnly.planDigest, approved.planDigest);
  assert.equal(checkboxOnly.tasksComplete, true);
  await writeFile(path.join(f.repo, changeRoot, "proposal.md"), "# Scope\nSeparately approved synthetic recovery scope.\n");
  f.head = commit(f.repo, "Covered planning-text drift");
  assert.match(invoke(f).error, /Planning content changed/);
  const identityOnly = invoke({ ...f, plan: f.head });
  assert.equal(identityOnly.status, 0, identityOnly.error);
  assert.notEqual(identityOnly.planDigest, approved.planDigest);
  // Separate synthetic operator decision, not authority produced by --plan == --head.
  // It neither approves this real change nor authenticates a reviewer or enforces policy.
  const recoveryApproval = { plan: f.head, digest: identityOnly.planDigest, approvedBy: "synthetic-operator", restrictions: ["no publication"], consumedCycles: 1 };
  assert.equal(recoveryApproval.plan, f.head);
  const recovered = invoke({ ...f, plan: recoveryApproval.plan }, "candidate", ["--expect-plan", recoveryApproval.digest]);
  assert.equal(recovered.status, 0, recovered.error);
  assert.deepEqual(recoveryApproval.restrictions, ["no publication"]);
  assert.equal(recoveryApproval.consumedCycles, 1, "recovery does not reset inherited restrictions or budget");
});

test("OpenSpec review binds exact candidate, plan and successful gate evidence", async (t) => {
  const f = await fixture(t);
  const snapshot = invoke(f);
  const file = path.join(f.scratch, "review.json");
  const review = reviewFor(f, snapshot);
  await writeFile(file, JSON.stringify(review));
  assert.equal(invoke(f, "review", ["--review", file]).status, 0);
  for (const mutate of [
    (r) => { r.head = f.base; },
    (r) => { r.planDigest = "0".repeat(64); },
    (r) => { r.findings = [{ severity: "high", message: "unresolved" }]; },
    (r) => { r.gates[0].exitCode = 1; },
    (r) => { r.gates[0].commit = f.base; },
    (r) => { r.change = "other-change"; },
    (r) => { r.issueUrl = "https://github.com/example/project/pull/1"; },
    (r) => { r.issueUrl = "https://github.com/other/project/issues/1"; },
    (r) => { r.gates = []; },
    (r) => { r.reference = ""; },
    (r) => { r.schemaVersion = 2; },
  ]) {
    const invalid = structuredClone(review);
    mutate(invalid);
    await writeFile(file, JSON.stringify(invalid));
    const result = invoke(f, "review", ["--review", file]);
    assert.notEqual(result.status, 0, JSON.stringify(invalid));
  }
});

async function integrated(t, options = {}) {
  const f = await fixture(t, options);
  const snapshot = invoke(f);
  git(f.repo, "switch", "main");
  git(f.repo, "merge", "--no-ff", "change/fixture", "-m", "Integrate candidate");
  f.target = git(f.repo, "rev-parse", "HEAD");
  const receipt = { schemaVersion: 1, change,
    issueUrl: "https://github.com/example/project/issues/1", base: f.base, head: f.head,
    plan: f.base, planDigest: snapshot.planDigest, integrated: f.target, verified: f.target,
    integrationReference: "https://github.com/example/project/pull/2", review: reviewFor(f, snapshot),
    gates: [{ command: "fixture-integration-test", commit: f.target, exitCode: 0, evidence: "https://example.invalid/integrated-run/1" }] };
  const file = path.join(f.scratch, "receipt.json");
  await writeFile(file, JSON.stringify(receipt));
  return { ...f, receipt, file, archived };
}

test("OpenSpec receipt requires real integration ancestry and exact successful target evidence", async (t) => {
  const f = await integrated(t);
  const result = invoke(f, "receipt", ["--receipt", f.file]);
  assert.equal(result.status, 0, result.error);
  assert.match(result.receiptSha256, /^[a-f0-9]{64}$/);
  for (const mutate of [
    (r) => { r.gates[0].exitCode = 1; },
    (r) => { r.gates[0].commit = f.head; },
    (r) => { r.verified = f.base; },
    (r) => { r.integrated = f.base; },
    (r) => { r.head = f.base; },
    (r) => { r.review.verdict = "fail"; },
    (r) => { r.integrationReference = ""; },
  ]) {
    const invalid = structuredClone(f.receipt);
    mutate(invalid);
    await writeFile(f.file, JSON.stringify(invalid));
    assert.notEqual(invoke(f, "receipt", ["--receipt", f.file]).status, 0, JSON.stringify(invalid));
  }
});

test("receipt accepts an exact clean detached verification worktree but candidates still need a branch", async (t) => {
  const f = await integrated(t);
  const verification = path.join(f.scratch, "verification");
  git(f.repo, "worktree", "add", "--detach", verification, f.target);
  const detached = { ...f, repo: verification };
  const result = invoke(detached, "receipt", ["--receipt", f.file]);
  assert.equal(result.status, 0, result.error);
  await writeFile(path.join(verification, "unfinished.txt"), "preserve\n");
  assert.match(invoke(detached, "receipt", ["--receipt", f.file]).error, /Dirty/);
  await rm(path.join(verification, "unfinished.txt"));
  git(verification, "checkout", "--detach", f.head);
  assert.match(invoke(detached, "receipt", ["--receipt", f.file]).error, /HEAD changed/);
  assert.notEqual(invoke(detached).status, 0, "Candidate validation must still reject detached HEAD");
});

test("OpenSpec receipt refuses evidence that is not one regular bounded JSON object", async (t) => {
  const f = await integrated(t);
  const candidates = [
    ["malformed", "{", /JSON/],
    ["array", "[]", /schema/],
    ["empty", "", /JSON/],
    ["unsupported", JSON.stringify({ ...f.receipt, schemaVersion: 2 }), /schema/],
    ["oversize", JSON.stringify({ ...f.receipt, padding: "x".repeat(oneMiB) }), /regular bounded/],
  ];
  for (const [label, content, pattern] of candidates) {
    const file = path.join(f.scratch, `${label}.json`);
    await writeFile(file, content);
    const result = invoke(f, "receipt", ["--receipt", file]);
    assert.notEqual(result.status, 0, label);
    assert.match(result.error, pattern, label);
  }
  const link = path.join(f.scratch, "link.json");
  await symlink(f.file, link);
  assert.match(invoke(f, "receipt", ["--receipt", link]).error, /regular bounded/);
  const directory = path.join(f.scratch, "directory.json");
  await mkdir(directory);
  assert.match(invoke(f, "receipt", ["--receipt", directory]).error, /regular bounded/);
});

test("OpenSpec receipt permits exact archival plus new evidence, never unverified product changes", async (t) => {
  await t.test("foreign contributions renew and replay across independent histories", foreignLifecycle);
  await t.test("external store binds goal, product commits, task completion, promotion and published receipt", externalStoreLifecycle);
  const f = await integrated(t);
  const originalReceipt = await readFile(f.file);
  const planFiles = [".openspec.yaml", "proposal.md", "tasks.md", "specs/example/spec.md"];
  const originalPlan = await Promise.all(planFiles.map((file) => readFile(path.join(f.repo, changeRoot, file))));
  await mkdir(path.join(f.repo, "openspec/changes/archive"), { recursive: true });
  await rename(path.join(f.repo, changeRoot), path.join(f.repo, archived));
  await mkdir(path.join(f.repo, archived, "evidence"));
  await writeFile(path.join(f.repo, archived, "evidence/receipt.json"), JSON.stringify(f.receipt));
  f.target = commit(f.repo, "Archive with actual fixture evidence");
  let result = invoke(f, "receipt", ["--receipt", f.file]);
  assert.equal(result.status, 0, result.error);
  assert.equal(f.receipt.change, change, "archive movement preserves full change identity");
  assert.deepEqual(await readFile(path.join(f.repo, archived, "evidence/receipt.json")), originalReceipt);
  for (const [index, file] of planFiles.entries()) assert.deepEqual(await readFile(path.join(f.repo, archived, file)), originalPlan[index]);
  // Synthetic representation/procedure illustration, not a packaged-helper call,
  // reviewer authentication, lifecycle validator or publication authorization.
  const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
  const wrapperBytes = Buffer.from(JSON.stringify({ originalUtf8: originalReceipt.toString("utf8"), originalSha256: hash(originalReceipt) }));
  const wrapper = JSON.parse(wrapperBytes.toString("utf8"));
  const decoded = Buffer.from(wrapper.originalUtf8, "utf8");
  assert.deepEqual(decoded, originalReceipt);
  assert.equal(hash(decoded), wrapper.originalSha256);
  assert.notEqual(hash(wrapperBytes), hash(originalReceipt), "stored wrapper and original have distinct identities");
  const implementation = { head: f.head, session: "synthetic-implementation-review", gates: f.receipt.review.gates };
  const integratedVerification = { verified: f.receipt.verified, gates: f.receipt.gates };
  const localClosure = { head: f.target, gates: [{ command: "synthetic-local-closure-gate", commit: f.target, exitCode: 0 }] };
  const factualReview = { head: f.target, session: "synthetic-fresh-closure-review", sources: [f.file], claims: [{ source: f.file, originalSha256: hash(originalReceipt), storedWrapperSha256: hash(wrapperBytes), archive: archived }] };
  assert.notEqual(implementation.head, integratedVerification.verified);
  assert.notEqual(integratedVerification.verified, localClosure.head);
  assert.equal(localClosure.gates[0].commit, factualReview.head);
  assert.notEqual(factualReview.session, implementation.session);
  assert.notDeepEqual(localClosure.gates, implementation.gates);
  assert.notDeepEqual(localClosure.gates, integratedVerification.gates);
  assert.ok(factualReview.claims.every((claim) => factualReview.sources.includes(claim.source)));
  assert.ok(factualReview.sources.every((source) => factualReview.claims.some((claim) => claim.source === source)));
  assert.equal(factualReview.claims[0].archive, archived);
  // Ordering, completeness and no-reuse policy are asserted textually in delivery tests;
  // these distinct synthetic records do not prove any real closure gate/reviewer ran.
  await writeFile(path.join(f.repo, "implementation.txt"), "changed after verification\n");
  f.target = commit(f.repo, "Unverified product change");
  result = invoke(f, "receipt", ["--receipt", f.file]);
  assert.match(result.error, /Unverified target content/);
});

test("OpenSpec receipt refuses archive rewrites and evidence-prefix lookalikes", async (t) => {
  const f = await integrated(t);
  await mkdir(path.join(f.repo, changeRoot, "evidence-other"));
  await writeFile(path.join(f.repo, changeRoot, "evidence-other/bypass.md"), "not evidence\n");
  f.target = commit(f.repo, "Not an allowed evidence path");
  assert.match(invoke(f, "receipt", ["--receipt", f.file]).error, /Unverified target content/);
});

test("OpenSpec receipt refuses both a second archive and an active copy beside the archive", async (t) => {
  const duplicate = await integrated(t);
  await mkdir(path.join(duplicate.repo, "openspec/changes/archive"), { recursive: true });
  for (const day of ["2026-10-28", "2026-10-29"]) {
    await cp(path.join(duplicate.repo, changeRoot), path.join(duplicate.repo, `openspec/changes/archive/${day}-${change}`), { recursive: true });
  }
  duplicate.target = commit(duplicate.repo, "Two archives");
  assert.match(invoke(duplicate, "receipt", ["--receipt", duplicate.file]).error, /Duplicate canonical change archives/);

  const both = await integrated(t);
  await mkdir(path.join(both.repo, "openspec/changes/archive"), { recursive: true });
  await cp(path.join(both.repo, changeRoot), path.join(both.repo, archived), { recursive: true });
  both.target = commit(both.repo, "Active and archived");
  assert.match(invoke(both, "receipt", ["--receipt", both.file]).error, /Both active and archived/);
});

test("OpenSpec receipt enforces append-only evidence across every closure commit", async (t) => {
  const f = await integrated(t);
  await mkdir(path.join(f.repo, "openspec/changes/archive"), { recursive: true });
  await rename(path.join(f.repo, changeRoot), path.join(f.repo, archived));
  await mkdir(path.join(f.repo, archived, "evidence"));
  const published = path.join(f.repo, archived, "evidence/receipt.json");
  await writeFile(published, JSON.stringify(f.receipt));
  commit(f.repo, "Archive and publish evidence");
  await writeFile(published, JSON.stringify({ ...f.receipt, rewritten: true }));
  f.target = commit(f.repo, "Rewrite published evidence");
  const result = invoke(f, "receipt", ["--receipt", f.file]);
  assert.notEqual(result.status, 0);
  assert.match(result.error, /Unverified target content/);
});

test("OpenSpec receipt binds published bytes when an in-tree receipt path is given", async (t) => {
  const f = await integrated(t);
  await mkdir(path.join(f.repo, "openspec/changes/archive"), { recursive: true });
  await rename(path.join(f.repo, changeRoot), path.join(f.repo, archived));
  await mkdir(path.join(f.repo, archived, "evidence"));
  const published = path.join(f.repo, archived, "evidence/receipt.json");
  const bytes = await readFile(f.file, "utf8");
  await writeFile(published, bytes);
  f.target = commit(f.repo, "Archive with published receipt");
  const receiptPath = `${archived}/evidence/receipt.json`;
  const result = invoke(f, "receipt", ["--receipt", f.file, "--receipt-path", receiptPath]);
  assert.equal(result.status, 0, result.error);

  await writeFile(published, JSON.stringify({ ...f.receipt, reviewer: "someone else" }));
  git(f.repo, "add", "--", ".");
  git(f.repo, "commit", "--amend", "-m", "Archive with a different published receipt");
  f.target = git(f.repo, "rev-parse", "HEAD");
  assert.match(invoke(f, "receipt", ["--receipt", f.file, "--receipt-path", receiptPath]).error, /Published receipt bytes/);

  for (const invalid of ["../receipt.json", `${archived}/proposal.md`, `${archived}/evidence/receipt.json/../../proposal.md`]) {
    const rejected = invoke(f, "receipt", ["--receipt", f.file, "--receipt-path", invalid]);
    assert.notEqual(rejected.status, 0, invalid);
    assert.match(rejected.error, /receipt path/i, invalid);
  }
});

test("OpenSpec receipt rejects a closure history too large to inspect", async (t) => {
  const f = await integrated(t);
  await mkdir(path.join(f.repo, "openspec/changes/archive"), { recursive: true });
  await rename(path.join(f.repo, changeRoot), path.join(f.repo, archived));
  await mkdir(path.join(f.repo, archived, "evidence"));
  for (let index = 0; index < 3; index += 1) {
    await writeFile(path.join(f.repo, archived, `evidence/run-${index}.log`), `run ${index}\n`);
    f.target = commit(f.repo, `Evidence ${index}`);
  }
  const result = invoke(f, "receipt", ["--receipt", f.file, "--max-closure-commits", "2"]);
  assert.notEqual(result.status, 0);
  assert.match(result.error, /closure history/i);
});

test("OpenSpec receipt refuses plans changed on the integrated branch after candidate review", async (t) => {
  const f = await integrated(t);
  await writeFile(path.join(f.repo, changeRoot, "proposal.md"), "# Replaced scope\nDifferent approval required.\n");
  f.target = commit(f.repo, "Change plan after candidate review");
  f.receipt.integrated = f.target;
  f.receipt.verified = f.target;
  f.receipt.gates[0].commit = f.target;
  await writeFile(f.file, JSON.stringify(f.receipt));
  const result = invoke(f, "receipt", ["--receipt", f.file]);
  assert.notEqual(result.status, 0);
  assert.match(result.error, /Integrated planning content changed/);
});

test("OpenSpec receipt refuses completion while implementation tasks are still open", async (t) => {
  const tasks = "# Tasks\n- [ ] 1.1 Implement and test\n";
  const f = await integrated(t, { planTasks: tasks, headTasks: tasks });
  const result = invoke(f, "receipt", ["--receipt", f.file]);
  assert.notEqual(result.status, 0);
  assert.match(result.error, /Incomplete implementation tasks/);
});

test("OpenSpec candidate checks the requested repository, not inherited Git topology overrides", async (t) => {
  const f = await fixture(t);
  const clone = path.join(f.scratch, "other-repository");
  git(f.scratch, "clone", "--no-local", f.repo, clone);
  await writeFile(path.join(f.repo, "preserve-untracked.txt"), "dirty requested checkout\n");
  const result = invoke({ ...f, env: { GIT_DIR: path.join(clone, ".git"), GIT_WORK_TREE: clone } });
  assert.notEqual(result.status, 0);
});

test("OpenSpec freshness inspection never executes repository fsmonitor configuration", { skip: process.platform === "win32" }, async (t) => {
  const f = await fixture(t);
  const marker = path.join(f.scratch, "fsmonitor-ran");
  const hook = path.join(f.scratch, "fsmonitor.sh");
  await writeFile(hook, `#!/bin/sh\necho ran >> "${marker}"\necho ""\n`);
  await chmod(hook, 0o755);
  git(f.repo, "config", "core.fsmonitor", hook);
  const result = invoke(f);
  assert.equal(result.status, 0, result.error);
  await assert.rejects(readFile(marker), /ENOENT/);
});

async function foreignLifecycle(t) {
  const { deliveryCommand: run } = await import("../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs");
  const { verifyReceiptEvidence } = await import("../skills/software-development/openspec-delivery/scripts/change-guard.mjs");
  const { verifyLanding } = await import("../skills/software-development/openspec-delivery/scripts/delivery-evaluation.mjs");
  const { sha256, stableJson } = await import("../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs");
  const { privateTemporaryDirectory } = await import("../skills/software-development/openspec-delivery/scripts/agent-configuration.mjs");
  const scratch = privateTemporaryDirectory("foreign-");
  t.after(() => rm(scratch, { recursive: true, force: true, maxRetries: 6 }));
  const { repo: store } = await fixture(t, { name: "prior" });
  const repo = path.join(scratch, "fork");
  await mkdir(repo);
  git(repo, "init", "-b", "main");
  git(repo, "config", "user.name", "Fixture");
  git(repo, "config", "user.email", "fixture@example.invalid");
  git(repo, "config", "core.longpaths", "true");
  const put = (name, value) => writeFile(path.join(repo, name), value);
  await put("AGENTS.md", "inherited");
  await put("product", "old");
  const originalCodeParentSha = commit(repo, "parent");
  await mkdir(path.join(store, ".openspec-store"));
  await writeFile(path.join(store, ".openspec-store/store.yaml"), "id: fork-store\n");
  const storeParentSha = commit(store, "store parent");
  const active = path.join(store, changeRoot);
  await mkdir(path.join(active, "specs/example"), { recursive: true });
  const argv = ["git", "--version"];
  const contract = { schemaVersion: 1, outcome: "Update product", scope: ["product", "sub"], gates: [argv],
    invariants: ["Stable API"], nonGoals: ["No release"], acceptance: ["Product updated"], adaptableAssumptions: [],
    localAuthority: { commits: true, stop: "Stop" }, budgets: { minutes: 30, corrections: 2 } };
  const proposal = ["---", "metadata_version: 1", "artifact: proposal", "change: " + change, "github_issue: null",
    "---", "# Proposal", "```openspec-goal-contract", JSON.stringify(contract), "```", ""].join("\n");
  const requirement = "### Requirement: Product\nThe product SHALL change.\n\n#### Scenario: Update\n- **WHEN** requested\n- **THEN** update\n";
  await writeFile(path.join(active, ".openspec.yaml"), "schema: spec-driven\n");
  await writeFile(path.join(active, "proposal.md"), proposal);
  await writeFile(path.join(active, "specs/example/spec.md"), "## ADDED Requirements\n\n" + requirement);
  const tasks = path.join(active, "tasks.md");
  await writeFile(tasks, "- [ ] 1.1 Update product\n");
  const integrationMode = "external-upstream", upstreamBranch = "main", forkRepository = "fork/project";
  const upstreamRepository = "owner/project", upstreamPrUrl = "https://github.com/owner/project/pull/42";
  const request = { repo, change, openspecStore: store, originalCodeParentSha, codeParentSha: originalCodeParentSha,
    storeParentSha, storeTarget: storeParentSha, integrationMode, upstreamRepository, upstreamBranch, forkRepository, issue: null };
  await run("proposal", request);
  const issue = "https://github.com/owner/project/issues/1";
  const issueStore = path.join(scratch, "issue-store");
  await cp(store, issueStore, { recursive: true });
  await writeFile(path.join(issueStore, changeRoot, "proposal.md"), proposal.replace("github_issue: null", "github_issue: " + issue));
  const issuePlan = commit(issueStore, "foreign plan with issue");
  const frozenIssue = await run("freeze", { ...request, openspecStore: issueStore, storePlan: issuePlan, issue });
  request.storePlan = commit(store, "plan");
  const { planDigest } = await run("freeze", request);
  await assert.rejects(run("freeze", { ...request, issue: "https://github.com/owner/project/issues/1" }), /issue/);
  const evidenceDirectory = path.join(scratch, "proof");
  await mkdir(evidenceDirectory);
  const retain = async value => {
    const bytes = Buffer.isBuffer(value) ? value : Buffer.from(stableJson(value) + "\n");
    const id = sha256(bytes);
    await writeFile(path.join(evidenceDirectory, id), bytes);
    return { sha256: id, bytes: bytes.length };
  };
  Object.assign(request, { planDigest, evidenceDirectory, upstreamPrUrl });
  const authority = { change, planDigest, forkRepository, upstreamPrUrl, latest: null,
    observation: null, gateRun: null, handoff: null, mergeEvidence: null, integratedRun: null };
  const capture = async (input, head) => {
    const output = path.join(scratch, head + ".json");
    const result = await run("gate-capture", { ...input, output, gates: [{ argv, timeoutMs: 20000 }],
      recordsRoot: path.join(scratch, "state"), cacheRoot: path.join(scratch, "cache"), configRoot: path.join(scratch, "config") });
    assert.equal(result.ok, true, JSON.stringify(result));
    return retain(await readFile(output));
  };
  const treeOf = sha => git(repo, "rev-parse", sha + "^{tree}");
  const rows = (head, run) => [{ argv, commit: head, tree: treeOf(head), exitCode: 0, run }];
  const submit = async (base, head, day) => {
    Object.assign(request, { codeParentSha: base, codeHeadSha: head });
    const tree = treeOf(head);
    authority.gateRun = await capture(request, head);
    const identity = { base, head, tree, planDigest, verdict: "pass" };
    authority.handoff = await retain({ ...identity, session: "session-" + day, reviewerFamily: "anthropic",
      implementerFamily: "openai", verifierSha256: "a".repeat(64), change, issue: null, kind: "worktree-review",
      full: true, readOnly: true, independent: true, findings: [], coverageLimitations: [], waivers: [] });
    authority.observation = await retain({ upstreamPrUrl, baseBranch: upstreamBranch, baseSha: base, headSha: head,
      state: "OPEN", draft: false, requiredChecks: [{ name: "ci", headSha: head, status: "PENDING" }],
      observedAt: "2026-12-0" + day + "T00:00:00.000Z" });
    const input = { ...request, contributionAuthority: await retain(authority), observation: authority.observation,
      gateEvidence: rows(head, authority.gateRun), reviewEvidence: { ...identity, handoff: authority.handoff } };
    const command = day === 1 ? "contribute" : "renew-contribution";
    if (day > 1) Object.assign(input, { previous: authority.latest, reason: "upstream-advance" });
    for (const patch of [{ gateEvidence: [] }, { reviewEvidence: null }, { upstreamPrUrl: upstreamPrUrl + "/bad" },
      { planDigest: "b".repeat(64) }, ...(day === 1 ? [] : [{ previous: null }])]) {
      await assert.rejects(run(command, { ...input, ...patch }));
    }
    const result = await run(command, input);
    assert.equal(result.stage, "contributed");
    assert.equal(result.checkpoint.planDigest, planDigest);
    assert.equal(result.checkpoint.lineage?.previous.sha256 ?? null, authority.latest?.sha256 ?? null);
    authority.latest = await retain(result.checkpoint);
    assert.deepEqual(result.submission, authority.latest);
    return result.checkpoint;
  };
  git(repo, "switch", "-c", "topic");
  await put("product", "first");
  const first = commit(repo, "first");
  await t.test("a foreign review must include the frozen documentation issue", async () => {
    const selectors = path.join(scratch, "issue-selectors.json");
    await writeFile(selectors, JSON.stringify({ forkRepository, upstreamRepository, upstreamBranch, originalCodeParentSha }));
    const reviewFile = path.join(scratch, "issue-review.json");
    const review = { schemaVersion: 1, change, head: first, planDigest: frozenIssue.planDigest, verdict: "pass",
      findings: [], reviewer: "independent", reference: "accepted", gates: [
        { argv, command: argv.join(" "), commit: first, exitCode: 0, evidence: "report" },
      ] };
    const check = () => spawnSync(process.execPath, [guard, "review", "--repo", repo, "--change", change,
      "--integration-mode", integrationMode, "--foreign-input", selectors, "--openspec-store", issueStore,
      "--store-plan", issuePlan, "--store-target", storeParentSha, "--store-parent", storeParentSha,
      "--base", originalCodeParentSha, "--head", first, "--expect-plan", frozenIssue.planDigest,
      "--issue", issue, "--review", reviewFile], { env, encoding: "utf8" });
    await writeFile(reviewFile, JSON.stringify({ ...review, issueUrl: issue }));
    const accepted = check();
    assert.equal(accepted.status, 0, accepted.stdout + accepted.stderr);
    await writeFile(reviewFile, JSON.stringify(review));
    const missing = check();
    assert.equal(missing.status, 1);
    assert.match(JSON.parse(missing.stdout).error, /issue identity mismatch/);
  });
  await submit(originalCodeParentSha, first, 1);
  git(repo, "switch", "main");
  await put("readme", "unrelated");
  const base = commit(repo, "advance");
  git(repo, "switch", "-c", "renewed");
  await put("product", "reviewed");
  const head = commit(repo, "feedback");
  for (const [file, name] of [["sub/AGENTS.md", "forbidden"], ["outside.txt", "out-of-scope"]]) {
    await t.test("renew-contribution rejects " + name + " changes", async () => {
      git(repo, "switch", "-c", name, head);
      await mkdir(path.dirname(path.join(repo, file)), { recursive: true });
      await put(file, "unapproved");
      const codeHeadSha = commit(repo, name);
      await assert.rejects(run("renew-contribution", { ...request, codeParentSha: base, codeHeadSha,
        contributionAuthority: await retain(authority), previous: authority.latest, reason: "upstream-advance" }),
      /Product commit outside external Goal Contract scope|Forbidden or out-of-delta contribution path/);
      git(repo, "switch", "renewed");
    });
  }
  const latest = await submit(base, head, 2);
  await writeFile(tasks, "- [x] 1.1 Update product\n");
  commit(store, "complete");
  git(repo, "switch", "main");
  await put("readme", "upstream drift");
  const integrationBase = commit(repo, "before landing");
  const landing = (integrationStrategy, integrated) => ({ integrationStrategy, integrationBase, integrated, verified: integrated });
  git(repo, "switch", "-c", "extra");
  await put("readme", "maintainer edit");
  await put("product", "reviewed");
  assert.throws(() => verifyLanding(repo, latest, landing("squash", commit(repo, "extra"))), /submitted delta/);
  git(repo, "switch", "-c", "transient", integrationBase);
  await mkdir(path.join(repo, "sub"));
  await put("sub/AgEnTs.md", "transient");
  commit(repo, "forbidden intermediate");
  await rm(path.join(repo, "sub/AgEnTs.md"));
  await put("product", "reviewed");
  const transient = commit(repo, "remove forbidden file");
  assert.throws(() => verifyLanding(repo, latest, landing("rebase", transient)), /Forbidden/);
  const { submittedPaths } = await import("../skills/software-development/openspec-delivery/scripts/delivery-evaluation.mjs");
  assert.throws(() => submittedPaths(repo, integrationBase, transient, contract.scope), /Forbidden/);
  git(repo, "switch", "-c", "rebased", integrationBase);
  await put("product", "intermediate");
  commit(repo, "first replay");
  await put("product", "reviewed");
  const rebase = commit(repo, "second replay");
  git(repo, "switch", "-c", "merge", integrationBase);
  git(repo, "merge", "--no-ff", "renewed", "-m", "merge");
  const merge = git(repo, "rev-parse", "HEAD");
  git(repo, "switch", "main");
  await put("product", "reviewed");
  const integrated = commit(repo, "squash");
  await put("readme", "after");
  const verified = commit(repo, "verified");
  const prepareFinish = async (integrationStrategy, integrated, verified) => {
    const mergeEvidence = await retain({ upstreamPrUrl, baseBranch: upstreamBranch, headSha: head, state: "MERGED",
      integrationStrategy, integrationBase, integrated, verified, observedAt: "2026-12-03T00:00:00.000Z" });
    const pins = { ...authority, mergeEvidence };
    const input = { ...request, target: verified, integrationStrategy, integrated, verified, submission: authority.latest,
      integrationReference: upstreamPrUrl, mergeEvidence, contributionAuthority: await retain(pins) };
    pins.integratedRun = await capture(input, verified);
    return { ...input, integratedGates: rows(verified, pins.integratedRun), contributionAuthority: await retain(pins) };
  };
  const finish = await prepareFinish("squash", integrated, verified);
  const variants = [];
  for (const [strategy, landingHead] of [["merge", merge], ["rebase", rebase]]) {
    git(repo, "switch", "--detach", landingHead);
    variants.push(await prepareFinish(strategy, landingHead, landingHead));
  }
  await mkdir(path.dirname(path.join(store, archived)), { recursive: true });
  await rename(active, path.join(store, archived));
  await mkdir(path.join(store, "openspec/specs/example"), { recursive: true });
  await writeFile(path.join(store, "openspec/specs/example/spec.md"),
    "---\nmetadata_version: 1\nartifact: spec\ncapability: example\n---\n# Example\n## Requirements\n" + requirement);
  const archive = commit(store, "archive");
  const archiveBranch = git(store, "branch", "--show-current");
  for (const input of variants) {
    await t.test(input.integrationStrategy + " finish and offline receipt replay", async () => {
      git(repo, "switch", "--detach", input.verified);
      git(store, "switch", "-c", "receipt-" + input.integrationStrategy, archive);
      const closing = { ...input, storeArchiveSha: archive, storeTarget: archive };
      const sealed = await run("finish", closing);
      assert.equal(sealed.receipt.integrationStrategy, input.integrationStrategy);
      assert.equal(sealed.receipt.integrated, input.integrated);
      assert.equal(sealed.receipt.codeHeadSha, head);
      const receipt = path.join(store, sealed.receiptPath);
      await mkdir(path.dirname(receipt));
      await writeFile(receipt, stableJson(sealed.receipt) + "\n");
      const storeTarget = commit(store, "receipt " + input.integrationStrategy);
      const replayed = await run("finish", { ...closing, storeTarget, receipt,
        "receipt-path": sealed.receiptPath, receiptSha256: sealed.receiptSha256 });
      assert.deepEqual(replayed.receipt, sealed.receipt);
      assert.equal(replayed.receiptSha256, sealed.receiptSha256);
    });
  }
  git(repo, "switch", "main");
  git(store, "switch", archiveBranch);
  finish.storeArchiveSha = finish.storeTarget = archive;
  for (const patch of [{ integrationStrategy: undefined }, { integratedGates: [] }, { verified: first },
    { integrated: head }, { integrationReference: upstreamPrUrl + "0" }]) {
    await assert.rejects(run("finish", { ...finish, ...patch }));
  }
  const result = await run("finish", finish);
  assert.equal(result.receipt.codeHeadSha, head);
  assert.equal(result.receipt.issue, null);
  const file = path.join(store, result.receiptPath);
  await mkdir(path.dirname(file));
  await writeFile(file, stableJson(result.receipt) + "\n");
  const storeTarget = commit(store, "receipt");
  const replay = { ...finish, storeTarget, receipt: file, receiptSha256: result.receiptSha256, "receipt-path": result.receiptPath };
  assert.deepEqual((await run("finish", replay)).receipt, result.receipt);
  const copy = { repo: path.join(scratch, "moved-code"), openspecStore: path.join(scratch, "moved-store"),
    evidenceDirectory: path.join(scratch, "moved-proof") };
  for (const [from, to] of [[repo, copy.repo], [store, copy.openspecStore], [evidenceDirectory, copy.evidenceDirectory]]) {
    await cp(from, to, { recursive: true });
  }
  const pins = path.join(scratch, "foreign.json");
  await writeFile(pins, JSON.stringify({ forkRepository, upstreamRepository, upstreamBranch, originalCodeParentSha,
    upstreamPrUrl, integrationReference: upstreamPrUrl, contributionAuthority: finish.contributionAuthority,
    evidenceDirectory: copy.evidenceDirectory, receiptSha256: result.receiptSha256 }));
  const cli = spawnSync(process.execPath, [guard, "receipt", "--repo", copy.repo, "--change", change,
    "--integration-mode", integrationMode, "--foreign-input", pins, "--openspec-store", copy.openspecStore,
    "--store-plan", request.storePlan, "--store-target", storeTarget, "--store-parent", storeParentSha,
    "--store-archive", finish.storeArchiveSha, "--base", base, "--code-head", head, "--expect-plan", planDigest,
    "--issue", "null", "--target", verified, "--receipt", path.join(copy.openspecStore, result.receiptPath),
    "--receipt-path", result.receiptPath], { env, encoding: "utf8" });
  assert.equal(cli.status, 0, cli.stdout + cli.stderr);
  assert.deepEqual(JSON.parse(cli.stdout).receipt, result.receipt);
  const ordinary = { repo, openspecStore: store, storeTarget, change, receipt: file };
  for (const mode of ["operator", undefined]) {
    await assert.rejects(run("finish", { ...ordinary, integrationMode: mode }), /Foreign receipt/);
  }
  await assert.rejects(verifyReceiptEvidence({ repo, change, receipt: file, directEditCustody: {} }), /Foreign receipt/);
  const direct = Buffer.from(JSON.stringify({ schemaVersion: 2, directEditCustody: {} }));
  const other = path.join(scratch, "direct.json");
  await writeFile(other, direct);
  await assert.rejects(run("finish", { ...replay, receipt: other, receiptSha256: sha256(direct) }), /Foreign receipt/);
  await writeFile(path.join(evidenceDirectory, latest.reviewEvidence.handoff.sha256), "{}");
  await assert.rejects(run("finish", replay), /digest mismatch/);
}
