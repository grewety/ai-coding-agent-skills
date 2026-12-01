import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { planningWorktree } from "../skills/software-development/openspec-delivery/scripts/change-guard.mjs";

test("planning checkout rejects ignored files only in the selected planning paths", async (t) => {
  const repo = await realpath(await mkdtemp(path.join(os.tmpdir(), "guard-planning-scope-")));
  t.after(() => rm(repo, { recursive: true, force: true }));
  const change = "scope-fixture";
  const directory = `openspec/changes/${change}`;
  execFileSync("git", ["-C", repo, "init", "-q"], { stdio: ["ignore", "pipe", "pipe"] });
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
