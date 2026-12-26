import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { planningWorktree } from "../skills/software-development/openspec-delivery/scripts/change-guard.mjs";
import { nativeClosure } from "../skills/software-development/openspec-delivery/scripts/operator-planning.mjs";
import { sha256 } from "../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs";
import { historicalWaivedReceipt, waivedReceiptProvenance, verifyWaivedReceiptAuthority,
  verifyWaivedFindings } from "../skills/software-development/openspec-delivery/scripts/waived-receipt.mjs";

test("external store selectors reject overlapping and noncanonical roots before inventory", async (t) => {
  const { externalRoots, parseExternalGuardArguments } = await import("../skills/software-development/openspec-delivery/scripts/delivery-preflight.mjs");
  assert.strictEqual(
    (await import("../skills/software-development/openspec-delivery/scripts/delivery-preflight.mjs")).parseGuardArguments,
    (await import("../skills/software-development/openspec-delivery/scripts/change-workspace.mjs")).parseGuardArguments
  );
  const repo = await realpath(await mkdtemp(path.join(os.tmpdir(), "guard-roots-")));
  t.after(() => rm(repo, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const nested = path.join(repo, "nested");
  await mkdir(nested);
  const check = (repo, openspecStore) => externalRoots({ repo, openspecStore, change: "test" });
  assert.throws(() => check(repo, repo), /disjoint/);
  assert.throws(() => check(repo, nested), /disjoint/);
  assert.throws(() => check(nested, repo), /disjoint/);
  assert.throws(() => check(repo, nested + path.sep + ".."), /normalized/);
  assert.throws(() => check(repo, "../store"), /normalized/);
  assert.throws(() => parseExternalGuardArguments(["candidate", "--store-plan", "HEAD"]), /selection/);
  for (const command of ["candidate", "review"]) {
    const args = [command, "--openspec-store", repo, "--store-plan", "HEAD"];
    assert.throws(() => parseExternalGuardArguments(args), /--base is required/);
    assert.throws(() => parseExternalGuardArguments([...args, "--base", ""]), /--base is required/);
  }
  assert.throws(() => parseExternalGuardArguments(["candidate", "--openspec-store", repo, "--openspec-store", nested]), /duplicate/);
});

test("native Windows planning output maps to the exact POSIX inventory", () => {
  const change = "portable-plan";
  const workspace = "C:\\work\\project";
  const prefix = `openspec/changes/${change}`;
  const root = path.win32.join(workspace, prefix);
  const file = path.win32.join(root, "proposal.md");
  const key = `${prefix}/proposal.md`;
  const context = { change, inputs: { [key]: "retained-hash" }, modes: { [key]: "100644" } };
  const validation = {
    modes: context.modes,
    status: { changeName: change, changeRoot: root, isPlanningComplete: true,
      artifacts: [{ id: "proposal", status: "done" }], artifactPaths: { proposal: { existingOutputPaths: [file] } } },
    instructions: { changeName: change, changeDir: root.replaceAll("\\", "/"), state: "ready",
      contextFiles: { proposal: [file.replace(/^C:/, "c:").replaceAll("\\", "/")] } },
  };
  assert.equal(nativeClosure(validation, context, workspace, path.win32), true);
  for (const invalid of [
    file.replace(/^C:/, "D:"), `\\\\server\\share\\${prefix}\\proposal.md`,
    file.replace("project", "Project"),
    `${root}\\..\\${change}\\proposal.md`, `${root}\\unknown.md`,
    file.replace(/^C:/, ""), `${file}\\`,
  ]) {
    const changed = structuredClone(validation);
    changed.instructions.contextFiles.proposal = [invalid];
    assert.equal(nativeClosure(changed, context, workspace, path.win32), false, invalid);
  }
  assert.equal(nativeClosure({ ...validation, modes: { [key]: "100755" } }, context, workspace, path.win32), false);
});

test("the historical #132 waiver stays byte-bound to its original schema", async () => {
  const file = new URL("../openspec/changes/archive/2026-12-01-direct-driver-autopilot-zero-cost-closure-and-headroom-01m8pnzyp4eag523gd89mnyt4n/evidence/receipt.json", import.meta.url);
  const bytes = await readFile(file);
  const receipt = JSON.parse(bytes);
  assert.equal(receipt.custodyProof.operatorWaiver, "N1+O1");
  assert.equal(historicalWaivedReceipt(receipt, sha256(bytes)), true);
  assert.equal(historicalWaivedReceipt(receipt, sha256(Buffer.concat([bytes, Buffer.from(" ")]))), false);
  assert.throws(() => waivedReceiptProvenance(receipt), /schema/);
});

test("waived receipts bind inline deferred items and exact sealed findings", () => {
  const item = { source: "sealed-review", severity: "medium", path: "docs/runbook.md",
    line: 12, disposition: "deferred", rationale: "Approved follow-up", followUp: "issue-184" };
  const receipt = { schemaVersion: 3, recordKind: "operator-waived-closure-receipt",
    operatorWaiver: { reference: "operator-decision", obligation: "implementation-review-findings" }, deferredItems: [item] };
  const waiver = waivedReceiptProvenance(receipt);
  verifyWaivedReceiptAuthority(waiver, structuredClone(waiver));
  assert.throws(() => verifyWaivedReceiptAuthority(waiver, { ...waiver, deferredItems: [] }), /authority/);
  for (const deferredItems of [[], [item, item], [{ ...item, followUp: "" }]]) {
    assert.throws(() => waivedReceiptProvenance({ ...receipt, deferredItems }), /deferred-item/);
  }
  const proof = { reference: item.source, zeroWaiver: false };
  const findings = [{ path: item.path, severity: item.severity, line: item.line }];
  const result = { status: "completed", verdict: "findings", coverageLimitations: [], findings };
  verifyWaivedFindings(waiver, proof, result);
  assert.throws(() => verifyWaivedFindings(waiver, { ...proof, reference: "another-review" }, result), /exact reviewed findings/);
  assert.throws(() => verifyWaivedFindings(waiver, proof, { ...result, coverageLimitations: ["missing packet"] }), /exact reviewed findings/);
});

test("planning checkout rejects ignored files only in the selected planning paths", async (t) => {
  const repo = await realpath(await mkdtemp(path.join(os.tmpdir(), "guard-planning-scope-")));
  t.after(() => rm(repo, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const change = "scope-fixture";
  const directory = `openspec/changes/${change}`;
  execFileSync("git", ["-C", repo, "init", "-q"], { stdio: ["ignore", "pipe", "pipe"] });
  configureFixtureGit(repo);
  await mkdir(path.join(repo, directory), { recursive: true });
  await mkdir(path.join(repo, "node_modules"));
  const ignores = path.join(repo, ".gitignore");
  await Promise.all([
    writeFile(ignores, "/node_modules/\n"),
    writeFile(path.join(repo, "node_modules/fixture.json"), "{}\n"),
    writeFile(path.join(repo, "openspec/config.yaml"), "schema: spec-driven\n"),
    writeFile(path.join(repo, directory, ".openspec.yaml"), "schema: spec-driven\n"),
    writeFile(path.join(repo, directory, "proposal.md"), "# Fixture\n"),
    writeFile(path.join(repo, directory, "tasks.md"), "- [ ] 1.1 Test planning scope\n"),
    writeFile(path.join(repo, directory, "draft.md"), "# Draft\n"),
  ]);
  assert.equal(planningWorktree(repo, change, true).ok, true);

  await writeFile(ignores, `/node_modules/\n/${directory}/draft.md\n`);
  assert.throws(() => planningWorktree(repo, change, true), /unclassified ignored input: .*\/draft\.md/);

  await writeFile(ignores, "/node_modules/\n/openspec/config.yaml\n");
  assert.throws(() => planningWorktree(repo, change, true), /unclassified ignored input: openspec\/config\.yaml/);
});

test("foreign guard selectors preserve pins and refuse overrides", async t => {
  const { parseExternalGuardArguments } = await import("../skills/software-development/openspec-delivery/scripts/delivery-preflight.mjs");
  const dir = await realpath(await mkdtemp(path.join(os.tmpdir(), "guard-mode-")));
  t.after(() => rm(dir, { recursive: true, force: true, maxRetries: 6 }));
  const file = path.join(dir, "pins.json");
  const args = ["receipt", "--integration-mode", "external-upstream", "--foreign-input", file,
    "--openspec-store", dir, "--store-plan", "a".repeat(40), "--base", "b".repeat(40), "--change", "demo",
    "--receipt", "receipt.json", "--issue", "null"];
  await writeFile(file, '{"issue":null,"upstreamBranch":"main"}');
  const { options } = parseExternalGuardArguments(args);
  assert.equal(options.issue, null);
  assert.equal(options.integrationMode, "external-upstream");
  assert.equal(options.codeParentSha, "b".repeat(40));
  for (const body of ['{"repo":"other"}', '{"issue":null,"issue":null}', '{"issue":"other"}']) {
    await writeFile(file, body);
    assert.throws(() => parseExternalGuardArguments(args));
  }
});
