import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { lstatSync, readdirSync, writeFileSync } from "node:fs";
import { chmod, link, lstat, mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import * as recordIO from "../skills/delivery-operations/release-train-supervisor/scripts/record-io.mjs";
import { gitIn, privateFixtureDirectory } from "./delivery-operations-fixture.mjs";

const operations = new URL("../skills/delivery-operations/", import.meta.url);
const root = path.resolve("record-root");
const windows = process.platform === "win32";
const pending = directory => path.join(directory, `.${randomUUID()}.pending`);

async function fixture(t) {
  const scratch = await realpath(await mkdtemp(path.join(tmpdir(), "record-io-")));
  t.after(() => rm(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const directory = path.join(scratch, "records");
  await mkdir(directory, { mode: 0o700 });
  return { scratch, directory, file: path.join(directory, "record.json") };
}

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

test("record entry points reject invalid paths before touching the filesystem", async (t) => {
  const { publishBytes, readBytes, readPrivateJson, recoverPublishedStage, withPrivateRecordUpdate } = recordIO;
  const { scratch, directory, file } = await fixture(t);
  const escape = [directory, "..", "escaped.json"].join(path.sep);
  for (const invalid of [escape, "", "  ", file + "\0", null, "relative.json", path.parse(directory).root]) {
    const error = /absolute normalized record path|contained path/;
    assert.throws(() => readBytes(invalid, 64, { missing: true }), error);
    assert.throws(() => readPrivateJson(invalid, 64), error);
    assert.throws(() => publishBytes(invalid, Buffer.from("record")), error);
    assert.throws(() => recoverPublishedStage(invalid), error);
    assert.throws(() => withPrivateRecordUpdate(invalid, assert.fail), error);
  }
  assert.deepEqual(await readdir(scratch), ["records"]);
  assert.deepEqual(await readdir(directory), []);
});

test("readBytes checks the size limit, missing policy and single-link custody", async (t) => {
  const { readBytes } = recordIO;
  const { directory, file } = await fixture(t);
  assert.throws(() => readBytes(file, 4), /Missing or oversized/);
  assert.equal(readBytes(file, 4, { missing: true }), null);
  for (const limit of [-1, 0.5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1, "4", 4n, undefined]) {
    assert.throws(() => readBytes(file, limit, { missing: true }), /non-negative safe integer read limit/);
  }
  await writeFile(file, "data");
  assert.deepEqual(readBytes(file, 4), Buffer.from("data"));
  assert.throws(() => readBytes(file, 3, { missing: true }), /Missing or oversized/);
  await link(file, path.join(directory, "second-link"));
  assert.throws(() => readBytes(file, 4), /confined regular file/);
  const empty = path.join(directory, "empty");
  await writeFile(empty, "");
  assert.deepEqual(readBytes(empty, 0), Buffer.alloc(0));
});

test("readPrivateJson accepts valid UTF-8 and rejects duplicate keys, invalid UTF-8 and oversized records", async (t) => {
  const { readPrivateJson } = recordIO;
  const { file } = await fixture(t);
  assert.equal(readPrivateJson(file, 64), undefined);
  await writeFile(file, '{"label":"café","items":[{"id":1},{"id":2}]}');
  assert.deepEqual(readPrivateJson(file, 64), { label: "café", items: [{ id: 1 }, { id: 2 }] });
  assert.throws(() => readPrivateJson(file, 4), /Missing or oversized/);
  await writeFile(file, String.raw`{"outer":{"name":1,"\u006eame":2}}`);
  assert.throws(() => readPrivateJson(file, 64), /Duplicate JSON field/);
  await writeFile(file, Buffer.from([0x22, 0xff, 0x22]));
  assert.throws(() => readPrivateJson(file, 64), { code: "ERR_ENCODING_INVALID_ENCODED_DATA" });
});

test("record operations reject a redirected parent before reading or writing", async (t) => {
  const { readBytes, publishBytes, recoverPublishedStage, unlinkPublishedStage,
    verifyPrivateDirectory, withPrivateRecordUpdate } = recordIO;
  const { scratch, directory, file } = await fixture(t);
  const alias = path.join(scratch, "redirected");
  await symlink(directory, alias, windows ? "junction" : "dir");
  await writeFile(file, "record");
  const stage = pending(directory);
  await link(file, stage);
  const identity = await lstat(file, { bigint: true });
  const redirected = path.join(alias, path.basename(file));
  const redirectedStage = path.join(alias, path.basename(stage));
  const error = /Redirected or missing directory/;
  assert.throws(() => readBytes(redirected, 64), error);
  assert.throws(() => publishBytes(redirected, Buffer.from("new"), { replace: true }), error);
  assert.throws(() => recoverPublishedStage(redirected), error);
  assert.throws(() => unlinkPublishedStage(redirectedStage, redirected, identity), error);
  assert.throws(() => verifyPrivateDirectory(alias, assert.fail), error);
  assert.throws(() => withPrivateRecordUpdate(redirected, assert.fail), error);
  assert.equal(await readFile(stage, "utf8"), "record");
  assert.equal((await lstat(file)).nlink, 2);
});

test("file symlinks are rejected as record leaves", async (t) => {
  const { readBytes, publishBytes, recoverPublishedStage } = recordIO;
  const { directory, file } = await fixture(t);
  const alias = path.join(directory, "alias.json");
  await writeFile(file, "record");
  try { await symlink(file, alias, "file"); }
  catch (error) {
    if (windows && error.code === "EPERM") return t.skip("Windows file symlink permission is unavailable");
    throw error;
  }
  assert.throws(() => readBytes(alias, 64, { missing: true }), /confined regular file/);
  assert.throws(() => publishBytes(alias, Buffer.from("new"), { replace: true }), /confined regular file/);
  assert.throws(() => recoverPublishedStage(alias), /confined regular file/);
  assert.equal(await readFile(file, "utf8"), "record");
});

test("publishBytes creates and replaces records, rejecting existing destinations and staged tampering", async (t) => {
  const { publishBytes, readBytes } = recordIO;
  const { directory, file } = await fixture(t);
  publishBytes(file, Buffer.from("first"));
  assert.throws(() => publishBytes(file, Buffer.from("rejected")), { code: "EEXIST" });
  assert.equal(readBytes(file, 64).toString(), "first");
  const first = await lstat(file, { bigint: true });
  publishBytes(file, Buffer.from("second"), { replace: true });
  assert.equal(readBytes(file, 64).toString(), "second");
  assert.equal(recordIO.sameNode(first, await lstat(file, { bigint: true })), false);

  assert.throws(() => publishBytes(file, Buffer.from("third"), {
    replace: true,
    beforePublish() {
      const staged = readdirSync(directory).find(name => name.endsWith(".pending"));
      assert.ok(staged);
      writeFileSync(path.join(directory, staged), "changed staged bytes");
    },
  }), /Staged record changed before publication/);
  assert.equal(await readFile(file, "utf8"), "second");
  assert.deepEqual(await readdir(directory), [path.basename(file)]);

  assert.throws(() => publishBytes(file, Buffer.from("third"), {
    replace: true,
    beforePublish() { writeFileSync(file, "changed by callback"); },
  }), /Destination changed/);
  assert.equal(await readFile(file, "utf8"), "changed by callback");
  assert.deepEqual(await readdir(directory), [path.basename(file)]);
});

test("recoverPublishedStage removes only a uniquely verified pending link", async (t) => {
  const { recoverPublishedStage } = recordIO;
  const { directory, file } = await fixture(t);
  privateFixtureDirectory(directory);
  assert.equal(recoverPublishedStage(file), false);
  await writeFile(file, "record");
  assert.equal(recoverPublishedStage(file), false);
  const stage = pending(directory);
  const other = path.join(directory, "unrecognized-link");
  await link(file, other);
  assert.throws(() => recoverPublishedStage(file), /Cannot verify the interrupted publication staging link/);
  assert.equal((await lstat(other)).nlink, 2);
  await rm(other);
  await link(file, stage);
  const ambiguous = pending(directory);
  await link(file, ambiguous);
  assert.throws(() => recoverPublishedStage(file), /Cannot verify the interrupted publication staging link/);
  assert.equal((await lstat(ambiguous)).nlink, 3);
  await rm(ambiguous);
  assert.equal(recoverPublishedStage(file), true);
  assert.equal((await lstat(file)).nlink, 1);
  assert.equal(await readFile(file, "utf8"), "record");
  await assert.rejects(() => lstat(stage), { code: "ENOENT" });
  assert.equal(recoverPublishedStage(file), false);
});

test("unlinkPublishedStage preserves links outside its verified same-directory pair", async (t) => {
  const { unlinkPublishedStage } = recordIO;
  const { scratch, directory, file } = await fixture(t);
  const bytes = Buffer.from("record bytes");
  const outsideStage = pending(scratch);
  await writeFile(file, bytes);
  await link(file, outsideStage);
  const identity = await lstat(file, { bigint: true });
  assert.throws(() => unlinkPublishedStage(outsideStage, file, identity), /contained path/);
  assert.throws(() => unlinkPublishedStage(file, file, identity), /distinct staging link/);
  assert.deepEqual(await readFile(outsideStage), bytes);
  await rm(outsideStage);
  const stage = pending(directory);
  await writeFile(stage, "different inode");
  assert.throws(() => unlinkPublishedStage(stage, file, identity), /Staging link identity changed/);
  assert.equal(await readFile(stage, "utf8"), "different inode");
  await rm(stage);
  await link(file, stage);
  unlinkPublishedStage(stage, file, identity);
  await assert.rejects(() => lstat(stage), { code: "ENOENT" });
  assert.deepEqual(await readFile(file), bytes);
  assert.equal((await lstat(file)).nlink, 1);
  unlinkPublishedStage(stage, file, identity);
});

test("private record updates verify directory custody and reject an outstanding guard", async (t) => {
  const { verifyPrivateDirectory, withPrivateRecordUpdate } = recordIO;
  const { directory, file } = await fixture(t);
  const nonNormalized = [directory, "..", "records"].join(path.sep);
  assert.throws(() => verifyPrivateDirectory(nonNormalized, assert.fail), /absolute normalized directory/);
  assert.throws(() => verifyPrivateDirectory(directory + "\0", assert.fail), /absolute normalized directory/);
  if (windows) {
    assert.throws(() => verifyPrivateDirectory(directory, () => false), /Windows directory custody/);
    const identity = verifyPrivateDirectory(directory, candidate => {
      assert.equal(candidate, directory);
      return true;
    });
    assert.ok(recordIO.sameNode(identity, await lstat(directory, { bigint: true })));
    privateFixtureDirectory(directory);
  } else {
    await chmod(directory, 0o755);
    assert.throws(() => verifyPrivateDirectory(directory, assert.fail), /owner-private directory/);
    await chmod(directory, 0o700);
    assert.ok(verifyPrivateDirectory(directory, assert.fail).isDirectory());
  }
  const guard = file + ".update";
  await mkdir(guard, { mode: 0o700 });
  assert.throws(() => withPrivateRecordUpdate(file, assert.fail), /outstanding private record update/);
  assert.ok((await lstat(guard)).isDirectory());
  await rm(guard, { recursive: true, maxRetries: 6, retryDelay: 50 });
  assert.equal(withPrivateRecordUpdate(file, () => {
    assert.ok(lstatSync(guard).isDirectory());
    return "updated";
  }), "updated");
  assert.throws(() => withPrivateRecordUpdate(file, () => { throw new Error("fixture update failed"); }),
    /fixture update failed/);
  await assert.rejects(() => lstat(guard), { code: "ENOENT" });
});

test("privateRecordsRoot requires an absolute owner-private directory outside Git", async (t) => {
  const { privateRecordsRoot } = recordIO;
  const { scratch, directory } = await fixture(t);
  privateFixtureDirectory(directory);
  assert.throws(() => privateRecordsRoot("relative"), /absolute RECORDS_ROOT/);
  assert.equal(privateRecordsRoot(directory), directory);
  gitIn(scratch, "init", "-q");
  assert.throws(() => privateRecordsRoot(directory), /RECORDS_ROOT must be outside Git/);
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
