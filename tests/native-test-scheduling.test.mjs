import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { privatePath, privateTemporaryDirectory } from "../skills/software-development/openspec-delivery/scripts/agent-configuration.mjs";
import {
  allocateNativeScratch, isolatedRunnerEnvironment, nativeFixtureConcurrency, nativeFixtureConcurrencyFromEnv,
  nativeScratchProbe, runNativeFixtures, selectNativeScratch,
} from "./test-shards.mjs";

const sharded = (options) => nativeFixtureConcurrency({ sharded: true, ...options });

test("sharded native runs keep the platform process limit bounded by the CPU count", () => {
  assert.equal(sharded({ platform: "darwin", parallelism: 3 }), 3);
  assert.equal(sharded({ platform: "darwin", parallelism: 8 }), 4);
  assert.equal(sharded({ platform: "linux", parallelism: 8 }), 4);
  assert.equal(sharded({ platform: "win32", parallelism: 4 }), 4);
  assert.equal(sharded({ platform: "win32", parallelism: 8 }), 8);
  assert.equal(sharded({ platform: "win32", parallelism: 16 }), 8);
});

test("a single available CPU still schedules one fixture process", () => {
  assert.equal(sharded({ platform: "darwin", parallelism: 1 }), 1);
  assert.equal(sharded({ platform: "win32", parallelism: 1 }), 1);
});

test("unsharded native runs keep the smaller of four processes and the CPU count and ignore the override", () => {
  assert.equal(nativeFixtureConcurrency({ platform: "win32", parallelism: 8 }), 4);
  assert.equal(nativeFixtureConcurrency({ platform: "darwin", parallelism: 2 }), 2);
  assert.equal(nativeFixtureConcurrency({ platform: "darwin", parallelism: 8, override: "12" }), 4);
  assert.equal(nativeFixtureConcurrency({ platform: "win32", parallelism: 8, override: "12" }), 4);
});

test("serial runs use exactly one process and ignore the override", () => {
  assert.equal(nativeFixtureConcurrency({ serial: true, parallelism: 8 }), 1);
  assert.equal(nativeFixtureConcurrency({ serial: true, parallelism: 8, override: "12" }), 1);
});

test("the override is bounded and malformed values fall back to the computed bound", () => {
  assert.equal(sharded({ platform: "win32", parallelism: 16, override: "1" }), 1);
  assert.equal(sharded({ platform: "darwin", parallelism: 3, override: "6" }), 6);
  assert.equal(sharded({ platform: "darwin", parallelism: 3, override: " 6 " }), 6);
  assert.equal(sharded({ platform: "darwin", parallelism: 3, override: "32" }), 32);
  assert.equal(sharded({ platform: "darwin", parallelism: 3, override: "33" }), 32);
  assert.equal(sharded({ platform: "darwin", parallelism: 3, override: "99" }), 32);
  assert.equal(sharded({ platform: "darwin", parallelism: 3, override: 6 }), 6);
  for (const override of ["", "abc", "0", "-4", "3.5", 0, -1, 3.5]) {
    assert.equal(sharded({ platform: "darwin", parallelism: 3, override }), 3,
      `override ${JSON.stringify(override)}`);
  }
  assert.equal(sharded({ platform: "win32", parallelism: 16, override: "abc" }), 8);
  assert.equal(sharded({ platform: "win32", parallelism: 16, override: "0" }), 8);
});

test("environment override wiring reads AI_SKILLS_TEST_CONCURRENCY only for sharded native runs", () => {
  const env = { AI_SKILLS_TEST_CONCURRENCY: "6" };
  assert.equal(nativeFixtureConcurrencyFromEnv({ sharded: true, platform: "darwin", parallelism: 3 }, env), 6);
  assert.equal(nativeFixtureConcurrencyFromEnv({ sharded: false, platform: "darwin", parallelism: 8 }, env), 4);
  assert.equal(nativeFixtureConcurrencyFromEnv({ sharded: true, serial: true, platform: "win32", parallelism: 8 }, env), 1);
  const moduleUrl = new URL("./test-shards.mjs", import.meta.url).href;
  const child = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", `import { nativeFixtureConcurrencyFromEnv } from ${JSON.stringify(moduleUrl)}; process.stdout.write(String(nativeFixtureConcurrencyFromEnv({ sharded: true, platform: "darwin", parallelism: 3 })));`],
    { env: { ...process.env, AI_SKILLS_TEST_CONCURRENCY: "6" }, encoding: "utf8" },
  );
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stdout, "6");
});

test("native scratch nomination falls through safely and deduplicates normalized Windows paths", () => {
  const attempts = [];
  const fallback = prefix => prefix + "fallback";
  const options = {
    sharded: true, platform: "win32", fallback,
    env: { AI_SKILLS_TEST_SCRATCH_ROOT: "D:\\Scratch", RUNNER_TEMP: "E:\\Scratch" },
    probe(platform, file) {
      attempts.push([platform, file]);
      return { parent: file };
    },
    allocate(platform, { parent }) {
      if (parent.startsWith("E:")) return { root: parent + "\\st-new" };
      return null;
    },
  };
  assert.deepEqual(selectNativeScratch(options), { root: "E:\\Scratch\\st-new", source: "RUNNER_TEMP" });
  assert.deepEqual(attempts, [["win32", "D:\\Scratch"], ["win32", "E:\\Scratch"]]);
  attempts.length = 0;
  assert.deepEqual(selectNativeScratch({ ...options, env: { ...options.env, RUNNER_TEMP: "d:\\SCRATCH\\" } }), { root: "st-fallback" });
  assert.equal(attempts.length, 1);
  for (const mode of [{ sharded: false }, { platform: "linux" }]) {
    assert.deepEqual(selectNativeScratch({ ...options, ...mode, probe: assert.fail }), { root: "st-fallback" });
  }
  assert.deepEqual(selectNativeScratch({ ...options, probe() { throw new Error("unavailable"); } }), { root: "st-fallback" });
  assert.deepEqual(selectNativeScratch({ ...options, env: { RUNNER_TEMP: "relative" }, probe: assert.fail }), { root: "st-fallback" });
  assert.deepEqual(selectNativeScratch({ ...options, probe: () => null, allocate: assert.fail }), { root: "st-fallback" });
  const diagnostics = [];
  assert.deepEqual(selectNativeScratch({
    ...options,
    probe(_platform, _file, { reject }) {
      reject("untrusted owner");
      return null;
    },
    diagnose: (source, reason) => diagnostics.push([source, reason]),
  }), { root: "st-fallback" });
  assert.deepEqual(diagnostics, [
    ["AI_SKILLS_TEST_SCRATCH_ROOT", "untrusted owner"],
    ["RUNNER_TEMP", "untrusted owner"],
  ]);
  assert.throws(() => selectNativeScratch({ ...options, allocate() { throw new Error("teardown failed"); } }), /teardown failed/);
  assert.deepEqual(selectNativeScratch({ ...options, allocate: () => ({ root: "explicit" }) }),
    { root: "explicit", source: "AI_SKILLS_TEST_SCRATCH_ROOT" });
});

const fakeDirectory = (dev = 1n, uid = 0n, mode = 0o755n) => ({ dev, uid, mode, isDirectory: () => true });
const oneGiB = () => ({ bavail: 262144n, bsize: 4096n });
const mockStat = (_file, allowMissing) => allowMissing ? undefined : fakeDirectory();

test("Windows scratch probe rejects aliases, ambient markers, profiles, same volumes and low space", () => {
  const candidate = "D:\\a\\_temp";
  const options = {
    stat: mockStat, space: oneGiB, canonical: file => file, defaultTemp: "C:\\Temp", profile: "C:\\Users\\runner",
    environmentProfile: "E:\\Profile",
    windows(request) {
      assert.deepEqual(request.components, ["D:\\", "D:\\a", candidate]);
      assert.equal(request.defaultTemp, "C:\\Temp");
      assert.equal(request.localTemp, "C:\\Users\\runner\\AppData\\Local");
      return { candidate: "volume:d", baseline: "volume:c" };
    },
  };
  assert.equal(nativeScratchProbe("win32", candidate, options).parent, candidate);
  for (const file of ["\\\\server\\share\\tmp", "D:tmp", "D:\\a\\..\\tmp", "D:\\tmp.", "D:\\NUL", "D:\\x:y",
    "e:\\PROFILE\\Temp", "c:\\users\\RUNNER\\Temp", "D:\\", "D:\\a\\bad\nname"]) {
    assert.equal(nativeScratchProbe("win32", file, options), null, file);
  }
  for (const unusable of [
    { canonical: () => "D:\\aliased" },
    { stat: (file, missing) => file.endsWith(".grok") ? fakeDirectory() : mockStat(file, missing) },
    { stat: (file, missing) => file === "D:\\a" ? { isDirectory: () => false } : mockStat(file, missing) },
    { windows: () => null },
    { windows: () => ({ candidate: "volume:c", baseline: "volume:c" }) },
    { windows: () => ({ candidate: "volume:d" }) },
    { environmentProfile: "relative" },
    { space: () => ({ bavail: 262143n, bsize: 4096n }) },
  ]) {
    assert.equal(nativeScratchProbe("win32", candidate, { ...options, ...unusable }), null);
  }
  const rejections = [];
  assert.equal(nativeScratchProbe("win32", candidate, {
    ...options,
    windows: () => ({ rejected: "drive root at depth 0: unsupported ACE" }),
    reject: reason => rejections.push(reason),
  }), null);
  assert.deepEqual(rejections, ["drive root at depth 0: unsupported ACE"]);
});

test("macOS scratch probe requires ownership, local HFS/APFS and distinct physical disks", () => {
  const candidate = "/Volumes/Fast/scratch";
  const baseline = "/private/var/folders/default";
  const volume = (store, type = "apfs") => ({
    GlobalPermissionsEnabled: true, FilesystemType: type, DeviceIdentifier: store,
    APFSPhysicalStores: [{ APFSPhysicalStore: store }],
  });
  const records = {
    "/dev/disk1s2": volume("disk0s2"),
    "/dev/disk3s1": volume("disk2s1"),
    disk0s2: { ParentWholeDisk: "disk0" },
    disk2s1: { ParentWholeDisk: "disk2" },
    disk0: { VirtualOrPhysical: "Physical" },
    disk2: { VirtualOrPhysical: "Physical" },
  };
  const command = (file, args, { input } = {}) => {
    if (file === "/bin/ls") return "drwx------ owner root 0 /dir\n 0: group:everyone deny delete";
    if (file === "/bin/df") return `header\n${args.at(-1) === candidate ? "/dev/disk3s1" : "/dev/disk1s2"} 1 1 1 1% /dir`;
    if (file === "/usr/sbin/diskutil") return JSON.stringify(records[args.at(-1)]);
    assert.equal(file, "/usr/bin/plutil");
    return input;
  };
  const options = {
    stat: (file, missing) => missing ? undefined : fakeDirectory(file === baseline ? 1n : 2n),
    space: oneGiB, canonical: file => file, defaultTemp: baseline, uid: 501, command,
  };
  assert.equal(nativeScratchProbe("darwin", candidate, options).parent, candidate);
  records["/dev/disk3s1"] = volume("disk2s1", "hfs");
  assert.equal(nativeScratchProbe("darwin", candidate, options).parent, candidate);
  for (const info of [
    volume("disk0s2"), volume("disk2s1", "smbfs"), { ...volume("disk2s1"), GlobalPermissionsEnabled: false },
    { ...volume("disk2s1"), APFSPhysicalStores: [] },
  ]) {
    records["/dev/disk3s1"] = info;
    assert.equal(nativeScratchProbe("darwin", candidate, options), null);
  }
  records["/dev/disk3s1"] = volume("disk2s1");
  records["/dev/disk3s1"].APFSPhysicalStores = undefined;
  assert.equal(nativeScratchProbe("darwin", candidate, options), null);
  records["/dev/disk3s1"].APFSContainerReference = "disk3";
  records.disk3 = volume("disk2s1");
  assert.equal(nativeScratchProbe("darwin", candidate, options).parent, candidate);
  records.disk2.VirtualOrPhysical = "Virtual";
  assert.equal(nativeScratchProbe("darwin", candidate, options), null);
  records.disk2.VirtualOrPhysical = "Physical";
  for (const unusable of [
    { stat: mockStat, command: (file, ...args) => file === "/bin/ls" ? command(file, ...args) : assert.fail("same device") },
    { stat: (file, missing) => missing ? undefined : fakeDirectory(2n, 123n) },
    { stat: (file, missing) => missing ? undefined : fakeDirectory(2n, 501n, 0o777n) },
    { command: () => "directory\n 0: group:everyone allow delete" },
    { command: (file, ...args) => file === "/bin/df" ? "header\n//server/share 1 1 1 1% /dir" : command(file, ...args) },
  ]) {
    assert.equal(nativeScratchProbe("darwin", candidate, { ...options, ...unusable }), null);
  }
});

test("only the explicit scratch nomination is removed from the fixture environment", () => {
  assert.deepEqual(isolatedRunnerEnvironment({
    ai_skills_test_scratch_root: "D:\\private", RUNNER_TEMP: "D:\\runner", PATH: "tools", NODE_OPTIONS: "--require preload",
  }), { RUNNER_TEMP: "D:\\runner", PATH: "tools" });
});

test("native runner retains fixture isolation and cleans up on success, failed launch, and nonzero exit", async () => {
  for (const outcome of [0, 7, new Error("failed launch")]) {
    const root = privateTemporaryDirectory("st-");
    const invocation = runNativeFixtures(["native-test-scheduling.test.mjs"], [], {
      serial: true,
      selectScratch: () => ({ root, assertOwned() { assert.ok(existsSync(root)); } }),
      run(args) {
        assert.equal(args[0], "--test-concurrency=1");
        const wrapper = readFileSync(args[1], "utf8");
        const env = JSON.parse(wrapper.split("\n")[0].slice("Object.assign(process.env, ".length, -2));
        assert.equal(env.USERPROFILE, path.join(root, "000", "home"));
        assert.equal(env.TEMP, path.join(root, "000", "tmp"));
        assert.equal(env.GIT_CONFIG_GLOBAL, path.join(root, "gitconfig"));
        if (outcome instanceof Error) throw outcome;
        return outcome;
      },
    });
    if (outcome instanceof Error) await assert.rejects(invocation, /failed launch/);
    else assert.equal(await invocation, outcome);
    assert.equal(existsSync(root), false);
  }
});

test("sharded native scheduling keeps distinct ordinal wrappers and fixture paths", async () => {
  const root = privateTemporaryDirectory("st-");
  const files = ["native-test-scheduling.test.mjs", "agent-setup.test.mjs", "delivery-runtime.test.mjs"];
  const code = await runNativeFixtures(files, [], {
    sharded: true,
    selectScratch: () => ({ root }),
    run(args) {
      assert.match(args[0], /^--test-concurrency=\d+$/);
      assert.deepEqual(args.slice(1).map(file => file.slice(root.length + 1, root.length + 4)),
        args.slice(1).map((_, index) => String(index).padStart(3, "0")));
      for (const [ordinal, file] of args.slice(1).entries()) {
        const wrapper = readFileSync(file, "utf8");
        const env = JSON.parse(wrapper.split("\n")[0].slice("Object.assign(process.env, ".length, -2));
        assert.equal(env.TMP, path.join(root, String(ordinal).padStart(3, "0"), "tmp"));
        assert.equal(env.GIT_CONFIG_GLOBAL, path.join(root, "gitconfig"));
      }
      return 0;
    },
  });
  assert.equal(code, 0);
  assert.equal(existsSync(root), false);
});

test("native scratch allocation verifies and deletes owned entries", { skip: !["win32", "darwin"].includes(process.platform) }, t => {
  const ownerRoot = privateTemporaryDirectory("st-");
  t.after(() => rmSync(ownerRoot, { recursive: true, force: true }));
  const ancestor = path.join(ownerRoot, "ancestor");
  const parent = path.join(ancestor, "parent");
  mkdirSync(parent, { recursive: true, mode: 0o700 });
  // Use the fixture-owned boundary for this ACL test. The production probe
  // independently constructs and verifies the entire chain from the drive root.
  const components = [ownerRoot, ancestor, parent];
  const entry = { parent, components, identity: lstatSync(parent, { bigint: true }) };
  const grant = (file, right) => {
    const result = spawnSync(path.join(process.env.SystemRoot, "System32", "icacls.exe"),
      [file, "/grant:r", `*S-1-1-0:(${right})`], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
  };
  if (process.platform === "win32") grant(ancestor, "AD");
  const scratch = allocateNativeScratch(process.platform, entry);
  assert.ok(scratch, "an ancestor's add-sibling grant must allow creation");
  assert.ok(privatePath(scratch.root));
  scratch.assertOwned();
  rmSync(scratch.root, { recursive: true });
  assert.throws(scratch.assertOwned);
  if (process.platform === "win32") {
    for (const rights of ["DC", "DE", "WDAC", "WO"]) {
      grant(ancestor, rights);
      assert.equal(allocateNativeScratch("win32", entry), null, rights);
    }
    grant(ancestor, "AD");
    grant(parent, "AD");
    const rejections = [];
    assert.equal(allocateNativeScratch("win32", entry, { reject: reason => rejections.push(reason) }), null);
    assert.deepEqual(rejections, ["scratch parent at depth 2: untrusted write or replacement rights"]);
    const unavailable = { ...entry, components: [...components, path.join(parent, "unavailable")] };
    assert.equal(allocateNativeScratch("win32", unavailable, { reject: reason => rejections.push(reason) }), null);
    assert.equal(rejections.at(-1), "scratch parent at depth 3: directory or ACL readback failed");
  }
  const link = path.join(ownerRoot, "link");
  symlinkSync(parent, link, process.platform === "win32" ? "junction" : "dir");
  assert.equal(nativeScratchProbe(process.platform, link, { command: assert.fail, windows: assert.fail }), null);
  writeFileSync(path.join(parent, ".mcp.json"), "{}");
  assert.equal(nativeScratchProbe(process.platform, parent, { command: assert.fail, windows: assert.fail }), null);
});

test("Windows allocation discards failed readback and aborts on lost ownership evidence", { skip: process.platform !== "win32" }, t => {
  const parent = privateTemporaryDirectory("st-");
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const entry = { parent, components: [parent], identity: lstatSync(parent, { bigint: true }) };
  let child;
  assert.equal(allocateNativeScratch("win32", entry, {
    windows(request) {
      child = request.child;
      mkdirSync(child);
      return { private: false };
    },
  }), null);
  assert.equal(existsSync(child), false);
  assert.throws(() => allocateNativeScratch("win32", entry, {
    windows(request) {
      child = request.child;
      mkdirSync(child);
      throw new Error("readback was lost");
    },
  }), /ownership is ambiguous/);
  assert.ok(existsSync(child));
  assert.equal(allocateNativeScratch("win32", entry, {
    windows() { throw new Error("creator unavailable"); },
  }), null);
  assert.equal(allocateNativeScratch("win32", entry, {
    windows: () => ({ private: "invalid" }),
  }), null);
  const moved = { ...entry, identity: { ...entry.identity, ino: -1n, isDirectory: () => true } };
  assert.equal(allocateNativeScratch("win32", moved, { windows: assert.fail }), null);
  assert.equal(allocateNativeScratch("win32", entry, {
    stat: (file, allowMissing) => allowMissing ? entry.identity : lstatSync(file, { bigint: true }),
    windows: assert.fail,
  }), null, "existing allocations are never adopted");
});

test("injected macOS allocation verifies owner, mode and ACL before use", t => {
  const parent = privateTemporaryDirectory("st-");
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const entry = { parent, components: [parent], identity: lstatSync(parent, { bigint: true }) };
  const inspect = (owner, mode) => (file, allowMissing) => {
    const stat = lstatSync(file, { bigint: true, throwIfNoEntry: !allowMissing });
    if (!stat || file === parent) return stat;
    stat.uid = owner;
    stat.mode = (stat.mode & ~0o7777n) | mode;
    return stat;
  };
  const options = { uid: 501, stat: inspect(501n, 0o700n), command: () => "private directory" };
  const scratch = allocateNativeScratch("darwin", entry, options);
  scratch.assertOwned();
  rmSync(scratch.root, { recursive: true });
  for (const invalid of [
    { stat: inspect(502n, 0o700n) },
    { stat: inspect(501n, 0o755n) },
    { command: () => "directory\n 0: group:everyone allow read" },
    { command() { throw new Error("ACL readback unavailable"); } },
  ]) {
    assert.equal(allocateNativeScratch("darwin", entry, { ...options, ...invalid }), null);
  }
  assert.equal(allocateNativeScratch("darwin", entry, {
    ...options, makeTemp() { throw new Error("creation failed"); },
  }), null);
  let changed = false;
  assert.throws(() => allocateNativeScratch("darwin", entry, {
    ...options,
    stat(file) {
      if (changed) return { ...entry.identity, ino: -1n, isDirectory: () => true };
      return lstatSync(file, { bigint: true });
    },
    makeTemp() {
      changed = true;
      throw new Error("creation interrupted");
    },
  }), /parent changed/);
  let rejected;
  assert.throws(() => allocateNativeScratch("darwin", entry, {
    ...options,
    stat(file, allowMissing) {
      if (file === rejected && allowMissing) return entry.identity;
      return inspect(501n, 0o755n)(file, allowMissing);
    },
    makeTemp(prefix) {
      rejected = mkdtempSync(prefix);
      return rejected;
    },
  }), /still exists after cleanup/);
  assert.equal(existsSync(rejected), false);
  assert.throws(scratch.assertOwned);
});
