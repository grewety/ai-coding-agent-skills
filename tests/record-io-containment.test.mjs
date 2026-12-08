import assert from "node:assert/strict";
import { link, lstat, mkdir, mkdtemp, readFile, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import * as recordIO from "../skills/delivery-operations/release-train-supervisor/scripts/record-io.mjs";

const operations = new URL("../skills/delivery-operations/", import.meta.url);
const root = path.resolve("record-root");

test("assertContainedPath resolves descendants and admits the root only explicitly", () => {
  const { assertContainedPath } = recordIO;
  for (const target of ["child.json", "sub/child.json", path.join(root, "sub", "child.json")]) {
    assert.equal(assertContainedPath(root, target), path.resolve(root, target));
  }
  assert.throws(() => assertContainedPath(root, "."));
  assert.throws(() => assertContainedPath(root, root, { allowRoot: false }));
  assert.equal(assertContainedPath(root, ".", { allowRoot: true }), root);
});

test("assertContainedPath rejects invalid inputs and escapes", () => {
  const { assertContainedPath } = recordIO;
  for (const invalid of ["", " \t", "name\0.json", null, undefined, 7, {}]) {
    assert.throws(() => assertContainedPath(root, invalid), /valid paths/);
    assert.throws(() => assertContainedPath(invalid, "child.json"), /valid paths/);
  }
  for (const target of ["../secret.json", "sub/../../secret.json", root + "2/file.json",
    path.resolve(root, "../outside/file.json")]) {
    assert.throws(() => assertContainedPath(root, target), /contained path/);
  }
  if (process.platform === "win32") {
    const otherDrive = path.parse(root).root.toUpperCase().startsWith("D:") ? "C:" : "D:";
    const otherFile = path.join(otherDrive + path.sep, "file.json");
    assert.throws(() => assertContainedPath(root, otherFile), /contained path/);
  }
});

test("record I/O publishes and reads records while rejecting invalid destinations", async (t) => {
  const { publishBytes, readBytes, recoverPublishedStage, unlinkPublishedStage } = recordIO;
  const scratch = await realpath(await mkdtemp(path.join(tmpdir(), "record-io-")));
  t.after(() => rm(scratch, { recursive: true, force: true }));
  const directory = path.join(scratch, "records");
  await mkdir(directory);
  const file = path.join(directory, "record.json");
  const bytes = Buffer.from("record bytes");
  publishBytes(file, bytes);
  assert.deepEqual(readBytes(file, 64), bytes);
  assert.equal(readBytes(path.join(directory, "missing.json"), 64, { missing: true }), null);

  const escape = [directory, "..", "escaped.json"].join(path.sep);
  for (const invalid of [escape, "", "  ", file + "\0", null, "relative.json"]) {
    assert.throws(() => readBytes(invalid, 64, { missing: true }));
    assert.throws(() => publishBytes(invalid, bytes));
    assert.throws(() => recoverPublishedStage(invalid));
  }
  await assert.rejects(() => readFile(path.join(scratch, "escaped.json")), { code: "ENOENT" });

  const outsideStage = path.join(scratch, ".outside.pending");
  await link(file, outsideStage);
  const identity = await lstat(file, { bigint: true });
  assert.throws(() => unlinkPublishedStage(outsideStage, file, identity), /contained path/);
  assert.deepEqual(await readFile(outsideStage), bytes);
});

test("both operations packages ship identical record I/O", async () => {
  const copies = await Promise.all(["release-train-supervisor", "wiki-delivery-sync"].map(name =>
    readFile(new URL(`${name}/scripts/record-io.mjs`, operations))));
  assert.deepEqual(copies[0], copies[1]);
});

test("Supervisor ships the zero-confirmation policy and all seven retrospective dimensions", async () => {
  const policy = await readFile(new URL("release-train-supervisor/references/self-improvement-loop.md",
    operations), "utf8");
  assert.match(policy, /^## Zero-Confirmation Approach Default$/m);
  assert.deepEqual([...policy.matchAll(/^\d+\. \*\*(.+?)\*\*/gm)].map(match => match[1]), [
    "Speed & Critical Path",
    "Preventable Roundtrips & Rework",
    "Token, Context & Session-Rotation Efficiency",
    "Unexpected Behaviors & Footguns",
    "Headroom & Cap Pressure",
    "Unnecessary Human Interruptions",
    "Plan Overhaul & Re-Prioritization",
  ]);
});
