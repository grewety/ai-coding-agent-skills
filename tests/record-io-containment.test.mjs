import { execFileSync, spawn } from "node:child_process";
import { EventEmitter, once } from "node:events";
import { MessageChannel } from "node:worker_threads";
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

const system = "C:\\fixture\\Windows";
const testReader = run => recordIO.withWindowsAclTransportForTests(
  (directory, file, verify) => verify(directory, file), run);

function fakeServer(serve, respond = () => {}, retired) {
  const port = new EventEmitter();
  port.close = () => { port.closed = true; };
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stdin = new EventEmitter();
  child.stdin.end = () => { child.ended = true; };
  child.kill = () => { child.killed = true; };
  child.stdin.write = line => {
    const [id, ...paths] = line.trimEnd().split(" ");
    assert.match(id, /^[0-9a-f-]{36}$/);
    respond(id, paths.map(field => Buffer.from(field, "base64").toString()), reply);
  };
  const reply = text => child.stdout.emit("data", Buffer.from(text));
  serve(system, port, (exe, args, options) => {
    assert.equal(exe, path.win32.join(system, "System32", "WindowsPowerShell", "v1.0", "powershell.exe"));
    assert.deepEqual(options.env, {
      SystemRoot: system, WINDIR: system, PSModulePath: path.win32.join(path.win32.dirname(exe), "Modules"),
    });
    assert.ok(args.includes("-NoProfile") && args.includes("-NonInteractive"));
    return child;
  }, retired);
  const request = (timeout = 1000) => {
    const status = new Int32Array(new SharedArrayBuffer(4));
    port.emit("message", { status, directory: "C:\\fixture\\α β", file: "", timeout });
    return status;
  };
  return { child, port, request, reply };
}

test("ACL protocol isolates warm requests, revoked access, old replies and replaced roots", () =>
  testReader(({ createReader, serveWindowsAcl }) => {
    const generations = [];
    const calls = [];
    const probe = createReader(root => {
      const worker = new EventEmitter();
      worker.unref = () => { worker.idle = true; };
      const server = fakeServer(serveWindowsAcl, (id, fields, reply) => {
        calls.push(fields);
        if (calls.length === 3) return reply("bad\n");
        reply(id + " ");
        reply(calls.length === 2 ? "deny\r\n" : "allow\n");
      });
      worker.postMessage = message => {
        if (message.stop) {
          server.port.emit("close");
          server.child.emit("close");
          worker.emit("exit");
          return;
        }
        assert.equal(message.timeout, worker.used ? 10000 : 20000);
        worker.used = true;
        server.port.emit("message", message);
      };
      generations.push({ root, worker, server });
      return worker;
    });
    const dir = "C:\\fixture\\α β";
    const file = dir + "\\a $'_.json";
    assert.ok(probe(dir, file, system));
    assert.equal(probe(dir, file, system), false);
    assert.equal(probe(dir, "", system), false);
    assert.deepEqual(calls, [[dir, file], [dir, file], [dir]]);
    assert.equal(generations.length, 1);
    assert.ok(generations[0].worker.idle && generations[0].server.child.ended);
    assert.ok(probe(dir, "", system));
    generations[0].server.reply("allow\n");
    generations[0].worker.emit("error", new Error("old worker"));
    assert.ok(probe(dir, "", system));
    assert.equal(generations.length, 2);
    assert.equal(probe(dir, "", "D:\\fixture\\Windows"), false);
    assert.ok(generations[1].server.child.ended);
    assert.ok(probe(dir, "", "D:\\fixture\\Windows"));
    assert.equal(generations[2].root, "D:\\fixture\\Windows");
    generations[2].worker.emit("error", new Error("lost worker"));
    assert.ok(generations[2].server.child.ended);
    assert.equal(probe(dir, "", "relative"), false);
  }));

test("idle ACL child exit is visible to the next synchronous probe before worker exit dispatch", () =>
  testReader(({ createReader, serveWindowsAcl }) => {
    const servers = [];
    let stalePosts = 0;
    let stalls = 0;
    const probe = createReader((root, retired) => {
      const worker = new EventEmitter();
      const server = fakeServer(serveWindowsAcl, (id, fields, reply) => reply(id + " allow\n"), retired);
      servers.push(server);
      worker.unref = () => {};
      worker.terminate = () => {};
      worker.postMessage = message => {
        if (message.stop) return;
        if (server.port.closed) stalePosts++;
        else server.port.emit("message", message);
      };
      return worker;
    }, status => {
      if (Atomics.load(status, 0) !== 0) return "not-equal";
      stalls++;
      return "timed-out";
    });
    assert.ok(probe(system, "", system));
    servers[0].child.emit("exit");
    const recovered = probe(system, "", system);
    servers[0].child.emit("close");
    assert.equal(stalePosts, 0);
    assert.equal(stalls, 0);
    assert.ok(recovered);
    assert.equal(servers.length, 2);
    servers[1].child.emit("close");
  }));

test("ACL launch failure retires the port and settles every queued probe", () =>
  testReader(({ serveWindowsAcl }) => {
    const { port1, port2 } = new MessageChannel();
    const word = () => new Int32Array(new SharedArrayBuffer(4));
    const retired = word();
    const queued = [word(), word()];
    try {
      for (const status of queued) port1.postMessage({ status });
      serveWindowsAcl(system, port2, () => { throw new Error("spawn failed"); }, retired);
      assert.equal(Atomics.load(retired, 0), 1);
      for (const status of queued) assert.equal(Atomics.load(status, 0), -2);
    } finally {
      port1.close();
      port2.close();
    }
  }));

test("ACL retirement during post fails closed without waiting on a closed port", () =>
  testReader(({ createReader }) => {
    let waits = 0;
    const probe = createReader((root, retired = new Int32Array(new SharedArrayBuffer(4))) => {
      const worker = new EventEmitter();
      worker.unref = () => {};
      worker.terminate = () => {};
      worker.postMessage = () => Atomics.store(retired, 0, 1);
      return worker;
    }, () => { waits++; return "timed-out"; });
    assert.equal(probe(system, "", system), false);
    assert.equal(waits, 0);
  }));

test("ACL server retires on malformed, mismatched, duplicate or unsolicited output and pipe failures", () =>
  testReader(({ serveWindowsAcl }) => {
    for (const fault of ["bad", "stale", "duplicate", "oversize", "idle", "child", "stdin", "stdout"]) {
      const server = fakeServer(serveWindowsAcl, (id, fields, reply) => {
        if (fault === "bad") reply(id + " maybe\n");
        if (fault === "stale") reply(randomUUID() + " allow\n");
        if (fault === "duplicate") reply((id + " allow\n").repeat(2));
        if (fault === "oversize") reply("x".repeat(65));
      });
      if (fault === "idle") server.reply("allow\n");
      const status = server.request();
      if (["child", "stdin", "stdout"].includes(fault)) {
        const source = fault === "child" ? server.child : server.child[fault];
        source.emit("error", new Error("lost connection"));
      }
      assert.equal(status[0], -2, fault);
      assert.ok(server.port.closed && server.child.ended);
      server.child.emit("close");
    }
  }));

test("ACL server bounds stalled requests and kills unresponsive children on parent close", t =>
  testReader(({ serveWindowsAcl }) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const stalled = fakeServer(serveWindowsAcl);
    const idle = fakeServer(serveWindowsAcl);
    const status = stalled.request(10000);
    t.mock.timers.tick(10000);
    assert.equal(status[0], -2);
    idle.port.emit("close");
    assert.ok(stalled.child.ended && idle.child.ended);
    stalled.reply("late allow\n");
    t.mock.timers.tick(500);
    assert.ok(stalled.child.killed && idle.child.killed);
    assert.equal(status[0], -2);
  }));

test("caller timeout retires a stuck worker and isolates the next status word", t =>
  testReader(({ createReader }) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const requests = [];
    let terminated = 0;
    const probe = createReader(() => {
      const worker = new EventEmitter();
      worker.unref = () => {};
      worker.terminate = () => { terminated++; };
      worker.postMessage = message => {
        if (message.stop) return;
        requests.push(message.status);
        if (requests.length === 2) {
          assert.equal(requests[0][0], -2);
          Atomics.store(requests[0], 0, 1);
          Atomics.store(message.status, 0, -1);
        }
      };
      return worker;
    }, status => status[0] === 0 ? "timed-out" : "not-equal");
    assert.equal(probe(system, "", system), false);
    t.mock.timers.tick(1000);
    assert.equal(terminated, 1);
    assert.equal(probe(system, "", system), false);
    assert.equal(requests.length, 2);
  }));

test("ACL transport restores after exceptions and refuses overlapping overrides", async () => {
  await assert.rejects(testReader(() => testReader(assert.fail)), /overlapping/);
  await assert.rejects(testReader(() => { throw new Error("restore"); }), /restore/);
  await testReader(() => {});
});

const moduleUrl = new URL("release-train-supervisor/scripts/record-io.mjs", operations).href;
test("import and POSIX custody start no worker or subprocess and exit promptly", async t => {
  const { directory } = await fixture(t);
  const source = [
    'import workers from "node:worker_threads"; import children from "node:child_process";',
    'import { syncBuiltinESMExports } from "node:module";',
    'workers.Worker = children.spawn = children.execFileSync = function () { throw Error("unexpected launch") };',
    'syncBuiltinESMExports();',
    'const io = await import(process.argv[1]);',
    'if (process.platform !== "win32") io.verifyPrivateDirectory(process.argv[2]);',
  ].join("\n");
  execFileSync(process.execPath, ["--input-type=module", "-e", source, moduleUrl, directory], { timeout: 10000 });
});

const ntfs = { skip: !windows && "Requires Windows PowerShell and NTFS" };
const icacls = (...args) => execFileSync("icacls.exe", args, { stdio: "pipe" });

test("Windows parent close kills a stalled PowerShell child", ntfs, async t => {
  await testReader(async ({ serveWindowsAcl }) => {
    const port = new EventEmitter();
    port.close = () => {};
    let child;
    serveWindowsAcl(process.env.SystemRoot, port, (exe, args, options) => {
      child = spawn(exe, [...args.slice(0, -1), "[Threading.Thread]::Sleep(60000)"], options);
      return child;
    });
    t.after(() => { if (child.exitCode === null && !child.killed) child.kill(); });
    const closed = once(child, "close", { signal: AbortSignal.timeout(5000) });
    await once(child, "spawn");
    port.emit("close");
    await closed;
    assert.ok(child.killed);
  });
});

test("warm ACL reader detects explicit and inherited grants and recovery", ntfs, async t => {
  const { directory, file } = await fixture(t);
  privateFixtureDirectory(directory);
  await writeFile(file, "private");
  await testReader(({ verifyWindowsAcl: check }) => {
    const everyone = "*S-1-1-0";
    assert.ok(check(directory));
    assert.ok(check(directory, file));
    icacls(file, "/grant", everyone + ":(RA)");
    assert.equal(check(directory, file), false);
    assert.ok(check(directory));
    icacls(file, "/remove:g", everyone);
    assert.ok(check(directory, file));
    icacls(directory, "/grant", everyone + ":(OI)(CI)(RA)");
    assert.equal(check(directory), false);
    assert.equal(check(directory, file), false);
    icacls(directory, "/remove:g", everyone);
    assert.ok(check(directory));
    assert.ok(check(directory, file));
  });
});

test("Windows rejects an unexpected owner even with a private DACL", ntfs, async t => {
  const { directory, file } = await fixture(t);
  privateFixtureDirectory(directory);
  await writeFile(file, "private");
  await testReader(({ verifyWindowsAcl: check }) => {
    assert.ok(check(directory, file));
    try {
      icacls(file, "/setowner", "*S-1-5-18");
    } catch (error) {
      if (error.status !== 1) throw error;
      return t.skip("Requires Windows privilege to assign SYSTEM ownership");
    }
    assert.equal(check(directory, file), false);
  });
});

test("native ACL probe walks past the checked directory to a junction", ntfs, async t => {
  const { directory, scratch } = await fixture(t);
  privateFixtureDirectory(directory);
  await mkdir(path.join(directory, "child"));
  const alias = path.join(scratch, "alias");
  await symlink(directory, alias, "junction");
  await testReader(({ verifyWindowsAcl: check }) => {
    assert.ok(check(path.join(directory, "child")));
    assert.equal(check(path.join(alias, "child")), false);
  });
});

test("native ACL probe rejects a redirected private leaf", ntfs, async t => {
  const { directory, file } = await fixture(t);
  privateFixtureDirectory(directory);
  await writeFile(file, "private");
  const alias = file + ".link";
  try {
    await symlink(file, alias, "file");
  } catch (error) {
    if (error.code === "EPERM") return t.skip("Requires Windows file symlink permission");
    throw error;
  }
  await testReader(({ verifyWindowsAcl: check }) => {
    assert.ok(check(directory, file));
    assert.equal(check(directory, alias), false);
  });
});

test("Windows idle and explicitly exiting callers leave no PowerShell reader", ntfs, async t => {
  const { directory } = await fixture(t);
  privateFixtureDirectory(directory);
  const source = [
    'import { execFileSync } from "node:child_process";',
    'import { writeSync } from "node:fs";',
    'const io = await import(process.argv[1]);',
    'const children = () => execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",',
    '  "Get-CimInstance Win32_Process -Filter \\"ParentProcessId=" + process.pid +',
    '  "\\" | Where-Object { $_.CommandLine -like \\"*function Assert-PrivateRecord*\\" -and $_.ProcessId -ne $PID } | ForEach-Object { $_.ProcessId }"],',
    '  { encoding: "utf8" }).trim();',
    'io.verifyPrivateDirectory(process.argv[2]);',
    'const first = children();',
    'io.verifyPrivateDirectory(process.argv[2]);',
    'if (!first || first !== children()) throw Error("reader not reused");',
    'writeSync(1, first);',
    'if (process.argv[3] === "exit") process.exit(0);',
  ].join("\n");
  for (const mode of ["idle", "exit"]) {
    const pid = execFileSync(process.execPath, ["--input-type=module", "-e", source, moduleUrl, directory, mode],
      { timeout: 45000, encoding: "utf8" });
    assert.match(pid, /^\d+$/);
    const deadline = Date.now() + 5000;
    for (;;) {
      try {
        process.kill(Number(pid), 0);
      } catch (error) {
        if (error.code === "ESRCH") break;
        throw error;
      }
      assert.ok(Date.now() < deadline, "PowerShell reader survived parent exit");
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }
});
