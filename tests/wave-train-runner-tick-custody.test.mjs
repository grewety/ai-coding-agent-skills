import { test as nodeTest } from "node:test";
import { withWindowsAclTransportForTests } from "../skills/delivery-operations/release-train-supervisor/scripts/record-io.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { syncBuiltinESMExports } from "node:module";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { acquireTick, assertLegacy, intent, newSlot, runTick, reap, inspectDiff, observeSlots, supervisorExited }
  from "../skills/delivery-operations/release-train-supervisor/scripts/runner-tick.mjs";
import { adapterWorkload, containment, validCore, claimLaunch, launchDir, nativeWorkload, machine, mono, record, save, terminate }
  from "../skills/delivery-operations/release-train-supervisor/scripts/runner-wrapper.mjs";
import { processIdentity } from "../skills/delivery-operations/release-train-supervisor/scripts/agent-adapters.mjs";
import { ownerObservation, readCheckpoint, writeCheckpoint }
  from "../skills/delivery-operations/release-train-supervisor/scripts/runner-custody.mjs";
import { grantDigest } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-lifecycle.mjs";
import { hash } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-recap-proof.mjs";
import { closeWave, finishRebase, publish, reconcileEffect, reconcileMember, tickPosition }
  from "../skills/delivery-operations/release-train-supervisor/scripts/runner-integration.mjs";
import { verifiedHost, wavePolicy } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-runner.mjs";
import { refinery } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train.mjs";
import { tickCases, scripts, cli, native, head, wave, mkdir, initial, removeScratch, scratch,
  until, repository, tickPipeline, integrationFixture }
  from "./wave-train-runner-tick-helpers.mjs";

const { test, isolated, runIsolated } = tickCases(nodeTest, import.meta.url);

test("scratch removal retries only temporary Windows locks and surfaces terminal errors", async () => {
  const busy = Object.assign(new Error("locked"), { code: "EBUSY" });
  const denied = Object.assign(new Error("denied"), { code: "EACCES" });
  const delays = [];
  const pause = async ms => { delays.push(ms); };
  for (const code of ["EBUSY", "EPERM", "ENOTEMPTY"]) {
    let calls = 0;
    await removeScratch("fixture", true, () => {
      if (++calls < 3) throw Object.assign(new Error(code), { code });
    }, pause);
    assert.equal(calls, 3);
    assert.ok(delays[0] > 0 && delays[1] > delays[0]);
    delays.length = 0;
  }
  for (const [windows, error] of [[false, busy], [true, denied], [true, busy]]) {
    let calls = 0;
    await assert.rejects(removeScratch("fixture", windows, () => {
      assert.ok(++calls <= 5);
      throw error;
    }, pause), cause => cause === error);
    assert.equal(calls, windows && error === busy ? 4 : 1);
  }
});

isolated("guard publication races and a missing first read require fresh validation", async t => {
  const link = fs.linkSync;
  const stat = fs.lstatSync;
  for (const failure of ["Expected a confined regular file. If publication was interrupted",
    "Redirected or missing directory", "EEXIST", "missing read"]) {
    const root = scratch(t);
    const guard = path.join(root, "portfolio.guard");
    let injected = false;
    const competing = t.mock.method(fs, "linkSync", (stage, file) => {
      if (file !== guard || injected || failure === "missing read") return link(stage, file);
      injected = true;
      save(guard, { version: 1 });
      throw Object.assign(new Error(failure), { code: failure === "EEXIST" ? failure : undefined });
    });
    syncBuiltinESMExports();
    // Only the wrapper's first read misses the newly published file.
    const read = t.mock.method(fs, "lstatSync", (file, options) => {
      const info = stat(file, options);
      if (file === guard && info && !injected && failure === "missing read") {
        injected = true;
        return undefined;
      }
      return info;
    });
    try {
      const lease = await acquireTick(root, "portfolio");
      assert.ok(injected && lease, failure);
      await lease.release();
    } finally {
      read.mock.restore();
      competing.mock.restore();
      syncBuiltinESMExports();
    }
  }
});

isolated("unsafe tick guards never admit a lock or alter the guard", async t => {
  for (const kind of ["corrupt", "version", "null", "redirect", "linked"]) {
    const root = scratch(t);
    const guard = path.join(root, "tick.guard");
    const other = path.join(root, "other");
    if (kind === "redirect") {
      mkdir(other);
      fs.symlinkSync(other, guard, "junction");
    } else {
      save(guard, kind === "null" ? null : { version: kind === "version" ? "1" : 1 });
      if (kind === "corrupt") fs.writeFileSync(guard, "{");
      if (kind === "linked") fs.linkSync(guard, other);
    }
    const before = fs.lstatSync(guard, { bigint: true });
    const contents = kind === "redirect" ? fs.readlinkSync(guard) : fs.readFileSync(guard);
    await assert.rejects(acquireTick(root), undefined, kind);
    assert.ok(!fs.existsSync(path.join(root, "tick.lock")));
    const after = fs.lstatSync(guard, { bigint: true });
    assert.equal(after.ino, before.ino);
    assert.equal(after.nlink, before.nlink);
    assert.deepEqual(kind === "redirect" ? fs.readlinkSync(guard) : fs.readFileSync(guard), contents);
  }
});

isolated("one process holds a cold tick guard until every peer reports busy", async t => {
  const root = scratch(t);
  const code = `
    import { once } from "node:events";
    import { acquireTick } from ${JSON.stringify(new URL("runner-tick.mjs", scripts).href)};
    process.send("ready");
    await once(process, "message");
    const lease = await acquireTick(process.argv[1]);
    process.send(lease === null ? "busy" : "owner");
    await once(process, "message");
    if (lease) await lease.release();
    process.disconnect();
  `;
  const children = [];
  const exits = [];
  try {
    for (let i = 0; i < 6; i++) {
      const child = spawn(process.execPath, ["--input-type=module", "-e", code, root],
        { stdio: ["ignore", "ignore", "inherit", "ipc"], timeout: 60000 });
      children.push(child);
      exits.push(new Promise((resolve, reject) => {
        child.once("error", reject);
        child.once("close", status => status === 0 ? resolve() : reject(new Error("Contender exit " + status)));
      }));
    }
    const reports = () => Promise.all(children.map((child, i) => Promise.race([
      new Promise(resolve => child.once("message", resolve)),
      exits[i].then(() => assert.fail("Contender exited before reporting"))
    ])));
    assert.deepEqual(await reports(), children.map(() => "ready"));
    assert.ok(!fs.existsSync(path.join(root, "tick.guard")));
    const results = reports();
    for (const child of children) child.send("start");
    assert.deepEqual((await results).sort(), ["busy", "busy", "busy", "busy", "busy", "owner"]);
    assert.ok(fs.existsSync(path.join(root, "tick.lock")));
    for (const child of children) child.send("release");
    await Promise.all(exits);
  } finally {
    for (const child of children) if (child.exitCode === null && !child.signalCode) child.kill();
    await Promise.allSettled(exits);
  }
  const next = await acquireTick(root);
  assert.ok(next);
  await next.release();
});

function abandoned(root) {
  const code = 'import { acquireTick } from ' + JSON.stringify(new URL("runner-tick.mjs", scripts).href) +
    '; await acquireTick(process.argv[1]); process.exit(0)';
  execFileSync(process.execPath, ["--input-type=module", "-e", code, root]);
}

isolated("manual and scheduled ticks serialize, including a two-contender stale takeover", async t => {
  const root = scratch(t);
  abandoned(root);
  const contenders = await Promise.all([acquireTick(root), acquireTick(root)]);
  assert.equal(contenders.filter(Boolean).length, 1);
  const manual = spawnSync(process.execPath, [cli, "tick", "--once", "--json", "--records-root", root], { encoding: "utf8" });
  assert.equal(manual.status, 0, manual.stderr);
  assert.deepEqual(JSON.parse(manual.stdout), { status: "busy" });
  assert.throws(() => assertLegacy(root, wave));
  await contenders.find(Boolean).release();
  assertLegacy(root, wave);
});

isolated("guard death before and after no-replace publication leaves recoverable custody", async t => {
  for (const point of ["guard", "removed", "published"]) {
    const root = scratch(t);
    if (point === "removed") abandoned(root);
    const code = 'import { acquireTick } from ' + JSON.stringify(new URL("runner-tick.mjs", scripts).href) +
      '; await acquireTick(process.argv[1],"tick",process.argv[2])';
    const result = spawnSync(process.execPath, ["--input-type=module", "-e", code, root, point]);
    assert.notEqual(result.status, 0);
    const lease = await acquireTick(root);
    assert.ok(lease);
    await lease.release();
  }
});

test("pause still reaps a hung setsid grandchild after leader exit", native, async t => {
  const root = scratch(t);
  mkdir(path.join(root, "sample"));
  const slot = intent(initial("sample"), "phase1-propose", 1, 5, machine(), false, Date.now() - 1000);
  const directory = launchDir(root, slot);
  mkdir(directory);
  save(path.join(root, "wave-train.pause"), {});
  writeCheckpoint(root, slot);
  claimLaunch(directory, { ...machine(), launch_id: slot.launch_id, pid: process.pid,
    start_token: processIdentity(process.pid).start });
  const marker = path.join(directory, "child");
  const script = 'const c=require("child_process").spawn(process.execPath,["-e","setTimeout(()=>{},30000)"],' +
    '{detached:true,stdio:"ignore"});c.unref();require("fs").writeFileSync(process.argv[1],String(c.pid))';
  const work = nativeWorkload(directory, { argv: [process.execPath, "-e", script, marker], cwd: root }, async () => {});
  await until(() => fs.existsSync(marker));
  const pid = Number(fs.readFileSync(marker));
  assert.equal(processIdentity(pid).group, pid);
  assert.equal((await runTick(root)).status, "held");
  const proof = await work;
  assert.ok(proof.stopped);
  assert.equal(processIdentity(pid), null);
  assert.equal(readCheckpoint(root, "slot", "sample").state, "running");
});

test("normal subreaper completion waits for a new session and verifies exit", native, async t => {
  const root = scratch(t);
  const script = 'require("child_process").spawn(process.execPath,["-e","setTimeout(()=>require(\'fs\').writeFileSync(\'done\',\'yes\'),100)"],' +
    '{detached:true,stdio:"ignore"}).unref()';
  const proof = await nativeWorkload(root, { argv: [process.execPath, "-e", script], cwd: root }, async () => {});
  assert.equal(proof.code, 0);
  assert.equal(fs.readFileSync(path.join(root, "done"), "utf8"), "yes");
});

isolated("dirty recovery snapshots binary changes once and preserves ambiguous edits", t => {
  const root = scratch(t);
  const m = repository(root, "sample");
  const slot = intent({ ...initial("sample"), head: m.initial_head }, "phase2-apply", 1, 20000, machine(), false);
  const file = path.join(m.worktree, "sample");
  fs.writeFileSync(file, Buffer.from([0, 1, 2]));
  inspectDiff(m, slot, root, true);
  const snapshot = record(path.join(root, fs.readdirSync(root).find(f => f.startsWith("recovery-"))));
  assert.match(snapshot.unstaged, /GIT binary patch/);
  const retry = intent(slot, "phase2-apply", 1, 20000, machine(), true);
  assert.throws(() => intent(retry, "phase2-apply", 1, 20000, machine(), true));
  assert.ok(retry.tick.recovery_launch);
  const gates = intent(retry, "run-gates", 1, 20000, machine(), false);
  assert.ok(gates.tick.recovery_consumed);
  assert.equal(gates.tick.recovery_launch, false);
  assert.throws(() => inspectDiff(m, gates, root, gates.tick.recovery_launch && "verify"));
  fs.writeFileSync(path.join(m.worktree, "escape"), "keep");
  assert.throws(() => inspectDiff(m, slot, root, true));
  assert.deepEqual(fs.readFileSync(file), Buffer.from([0, 1, 2]));
});

test("wrapper crash leaves subreaper supervising a setsid child until verified shutdown", native, async t => {
  const directory = scratch(t);
  const marker = path.join(directory, "orphan");
  const program = 'const c=require("child_process").spawn(process.execPath,["-e","setTimeout(()=>{},30000)"],' +
    '{detached:true,stdio:"ignore"});c.unref();require("fs").writeFileSync(process.argv[1],String(c.pid))';
  const command = { argv: [process.execPath, "-e", program, marker], cwd: directory };
  const code = 'import { nativeWorkload } from ' + JSON.stringify(new URL("runner-wrapper.mjs", scripts).href) +
    '; await nativeWorkload(process.argv[1],JSON.parse(process.argv[2]),async()=>{})';
  const wrapper = spawn(process.execPath, ["--input-type=module", "-e", code, directory, JSON.stringify(command)]);
  await until(() => fs.existsSync(marker));
  const child = Number(fs.readFileSync(marker));
  wrapper.kill("SIGKILL");
  const handle = record(path.join(directory, "containment.json"));
  await terminate(directory, handle);
  await until(() => record(path.join(directory, "empty.json")));
  assert.equal(processIdentity(child), null);
  assert.equal(record(path.join(directory, "result.json")), null);
});

isolated("Tick reaps only proven owners", async t => {
  for (const foreign of [true, false]) {
    const root = scratch(t);
    const here = machine();
    const identity = foreign ? { ...here, boot_id: "other", host_id: "elsewhere" } : here;
    const slot = intent(initial("sample"), "run-gates", 1, 5, identity, false, Date.now() - 1500);
    mkdir(path.join(root, slot.change_id));
    const directory = launchDir(root, slot);
    mkdir(directory);
    writeCheckpoint(root, slot);
    claimLaunch(directory, { ...identity, launch_id: slot.launch_id, pid: process.pid,
      start_token: foreign ? processIdentity(process.pid).start : "f".repeat(64) });
    save(path.join(directory, "containment.json"), { kind: "core", terminal: "t22q", server: "demo", space: "s1", attempt: slot.launch_id });
    let calls = 0;
    await reap(root, slot, here, "demo", () => { calls++; });
    assert.equal(calls, 0);
    const retained = readCheckpoint(root, "slot", "sample");
    assert.ok(retained.tick.hold);
    assert.equal(retained.tick.consumed, false);
  }
});

test("private lock ACL failure is contention only when the observed node disappeared or changed", async t => {
  for (const action of ["removed", "replaced", "unchanged"]) {
    const root = scratch(t);
    const target = path.join(root, "tick.lock");
    const replacement = path.join(root, "replacement");
    save(target, { original: true });
    save(replacement, { replacement: true });
    const turnover = () => {
      if (action !== "unchanged") fs.unlinkSync(target);
      if (action === "replaced") fs.renameSync(replacement, target);
    };
    const check = async () => {
      if (action === "unchanged") await assert.rejects(acquireTick(root), /Unsafe claimant key permissions/);
      else assert.equal(await acquireTick(root), null);
    };
    if (process.platform === "win32") {
      await withWindowsAclTransportForTests((directory, file, verify) => {
        if (file !== target) return verify(directory, file);
        turnover();
        return false;
      }, check);
    } else {
      fs.chmodSync(target, 0o644);
      const nativePath = fs.realpathSync.native;
      const probe = t.mock.method(fs.realpathSync, "native", file => {
        const resolved = nativePath(file);
        if (file === target) turnover();
        return resolved;
      });
      try {
        await check();
      } finally {
        probe.mock.restore();
      }
    }
    if (action === "unchanged" && process.platform !== "win32") fs.chmodSync(target, 0o600);
    assert.deepEqual(record(target), action === "removed" ? null :
      action === "replaced" ? { replacement: true } : { original: true });
  }
});

isolated("a boot clock step cannot displace a live owner with the same native start token", async t => {
  const root = scratch(t);
  const here = machine();
  const owner = { ...here, boot_id: "prior", host_id: hash(here.machine_id + ":prior"),
    pid: process.pid, start_token: processIdentity(process.pid).start, nonce: "live" };
  const file = path.join(root, "tick.lock");
  save(file, owner);
  assert.equal(await acquireTick(root), null);
  assert.deepEqual(record(file), owner);
});

isolated("same-machine reboot retires a stale lock and preserves consumed slot bytes", async t => {
  const root = scratch(t);
  const here = machine();
  const prior = { ...here, boot_id: "prior", host_id: hash(here.machine_id + ":prior") };
  save(path.join(root, "tick.lock"), { ...prior, pid: process.pid, start_token: "0".repeat(64), nonce: "old" });
  const lease = await acquireTick(root);
  await lease.release();
  mkdir(path.join(root, "sample"));
  const slot = intent(initial("sample"), "phase1-propose", 1, 1000, prior, false, Date.now() - 300000);
  slot.tick.consumed = true;
  slot.state = "exited";
  writeCheckpoint(root, slot);
  const file = path.join(root, "sample", "runner-slot.json");
  const before = fs.readFileSync(file);
  assert.equal(ownerObservation(slot), "exited");
  await reap(root, slot, here, "demo");
  assert.deepEqual(fs.readFileSync(file), before);
  const proof = { pid: 3, stopped: false, code: 0 };
  const handle = { pid: 3, start: "old" };
  assert.ok(supervisorExited(handle, proof, () => ({ start: "other" })));
  assert.ok(!supervisorExited(handle, proof, () => handle));
  assert.ok(!supervisorExited(handle, null, () => null));
});

test("turnover under process contention leaves the lock reusable", async t => {
  const root = scratch(t);
  const code = 'import { acquireTick } from ' + JSON.stringify(new URL("runner-tick.mjs", scripts).href) +
    '; for(let i=0;i<3;i++){const lease=await acquireTick(process.argv[1]); if(lease)await lease.release()}';
  await Promise.all(Array.from({ length: 4 }, () => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--input-type=module", "-e", code, root], { stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", status => status === 0 ? resolve() : reject(new Error("Contender failed " + status)));
  })));
  const lease = await acquireTick(root);
  assert.ok(lease);
  await lease.release();
  assert.ok(!fs.existsSync(path.join(root, "tick.lock")));
});

test("an OS guard holder yields busy and release retries transient contention", async t => {
  const root = scratch(t);
  const marker = path.join(root, "held");
  const windows = process.platform === "win32";
  const holder = () => spawn(windows ?
    path.join(process.env.SystemRoot, "System32/WindowsPowerShell/v1.0/powershell.exe") : "/usr/bin/python3",
  windows ? ["-NoProfile", "-NonInteractive", "-Command",
    "$f=[IO.File]::Open($env:GUARD,'Open','ReadWrite','ReadWrite');$f.Lock(0,1);" +
    "[IO.File]::WriteAllText($env:MARKER,'');Start-Sleep -Seconds 30"] :
    ["-I", "-c", 'import fcntl,os,time; f=open(os.environ["GUARD"],"r+");fcntl.flock(f,2);open(os.environ["MARKER"],"w");time.sleep(30)'],
  { env: { ...process.env, GUARD: path.join(root, "tick.guard"), MARKER: marker } });
  const lease = await acquireTick(root);
  const child = holder();
  t.after(() => child.kill("SIGKILL"));
  await until(() => fs.existsSync(marker));
  assert.equal(await acquireTick(root), null);
  const timer = setTimeout(() => child.kill("SIGKILL"), 100);
  await lease.release();
  clearTimeout(timer);
  assert.ok(!fs.existsSync(path.join(root, "tick.lock")));
});

test("Windows lock transitions allow slow PowerShell startup without waiting for stdin", async () => {
  const { windowsLockOptions } = await import(new URL("runner-tick.mjs", scripts));
  const input = JSON.stringify({ target: "lock with spaces", expected: "exact bytes", stage: null });
  const options = windowsLockOptions(path.win32.join("fixture", "powershell.exe"), input);
  assert.equal(options.env.PSModulePath, path.win32.join("fixture", "Modules"));
  assert.equal(options.input, undefined);
  assert.equal(options.env.TICK_TRANSITION, input);
  assert.equal(options.timeout, 30000);
});

test("pre-work denial publishes empty evidence and never executes the native workload", {
  skip: !["linux", "win32"].includes(process.platform) && "native Linux and Windows supervisors",
}, async t => {
  const root = scratch(t);
  const marker = path.join(root, "bad");
  const kind = await containment({ prepareTick() {}, captureTick() {} }, root);
  assert.equal(kind, process.platform === "win32" ? "job" : "subreaper");
  const receipt = await nativeWorkload(root, { cwd: root, argv: [process.execPath, "-e",
    'require("fs").writeFileSync(process.argv[1],"bad")', marker] }, async () => { throw Error("paused"); });
  assert.equal(receipt.started, false);
  assert.ok(receipt.stopped);
  assert.ok(!fs.existsSync(marker));
  assert.ok(!fs.existsSync(path.join(root, "go.json")));
});

test("Windows job drains the whole native workload and reports its leader exit", {
  skip: process.platform !== "win32" && "Windows Job Object",
}, async t => {
  const root = scratch(t);
  const body = 'require("child_process").spawn(process.execPath,["-e","setTimeout(()=>{},30000)"],' +
    '{detached:true,stdio:"ignore"}).unref();require("fs").writeFileSync("ready","yes")';
  const work = nativeWorkload(root, { argv: [process.execPath, "-e", body], cwd: root }, async () => {});
  await until(() => fs.existsSync(path.join(root, "ready")));
  await terminate(root, record(path.join(root, "containment.json")));
  const outcome = await work;
  assert.ok(outcome.stopped);
  assert.equal(record(path.join(root, "empty.json")).pid, outcome.pid);
});

test("Windows job monitor survives wrapper exit and preserves literal arguments", {
  skip: process.platform !== "win32" && "Windows Job Object",
}, async t => {
  const root = scratch(t, async directory => {
    const proof = path.join(directory, "empty.json");
    if (fs.existsSync(proof)) return;
    const stop = path.join(directory, "stop.json");
    if (!fs.existsSync(stop)) save(stop, { requested: true });
    // Allow PowerShell to close stdin and work.log even if an assertion interrupted the test.
    for (let n = 0; n < 100 && !fs.existsSync(proof); n++) await wait(50);
  });
  const args = ["two words", 'embedded"quote', "trailing\\", "& echo unsafe", "$env:PATH", ""];
  const body = `
    const fs = require("node:fs");
    fs.writeFileSync("args.json", JSON.stringify(process.argv.slice(1)));
    setInterval(() => { if (fs.existsSync("finish")) process.exit(17); }, 50);
    setTimeout(() => process.exit(99), 30000);
  `;
  const wrapper = `
    import fs from "node:fs";
    import { nativeWorkload } from ${JSON.stringify(new URL("runner-wrapper.mjs", scripts).href)};
    const command = { cwd: process.cwd(), argv: [process.execPath, "-e", ${JSON.stringify(body)}, ...${JSON.stringify(args)}] };
    setInterval(() => { if (fs.existsSync("args.json")) process.exit(23); }, 50);
    await nativeWorkload(process.cwd(), command, async () => {});
    process.exit(1);
  `;
  const child = spawnSync(process.execPath, ["--input-type=module", "-e", wrapper],
    { cwd: root, windowsHide: true, stdio: "ignore", timeout: 45000 });
  assert.equal(child.status, 23);
  const proof = path.join(root, "empty.json");
  assert.equal(record(proof), null);
  save(path.join(root, "finish"), {});
  await until(() => fs.existsSync(proof));
  const evidence = record(proof);
  assert.equal(evidence.pid, record(path.join(root, "containment.json")).pid);
  assert.equal(evidence.code, 17);
  assert.equal(evidence.stopped, false);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root, "args.json"))), args);
});

isolated("parallel claimed wrappers waiting behind a portfolio lock do not expire at 15 seconds", async t => {
  const root = scratch(t);
  const guard = await acquireTick(root, "portfolio");
  try {
    const slots = ["one", "two"].map(key => {
      mkdir(path.join(root, key));
      const slot = intent(initial(key), "phase1-propose", 1, 200000, machine(), false, Date.now() - 85000, "core");
      slot.tick.elapsed = Math.max(0, mono() - 85000);
      mkdir(launchDir(root, slot));
      writeCheckpoint(root, slot);
      claimLaunch(launchDir(root, slot), { ...machine(), launch_id: slot.launch_id,
        pid: process.pid, start_token: processIdentity(process.pid).start });
      return slot;
    });
    const ok = await observeSlots(slots, (slot, signal) => reap(root, slot, machine(), "demo", undefined, signal));
    assert.ok(ok);
    for (const { change_id } of slots) {
      const queued = readCheckpoint(root, "slot", change_id);
      assert.equal(queued.state, "running");
      assert.equal(queued.tick.hold, null);
    }
  } finally { await guard.release(); }
});

isolated("adapter containment handles parallel setsid survivors, a wrapper crash and delayed pause teardown", async t => {
  const root = scratch(t);
  const here = machine();
  const host = { hc: process.execPath, tickContainment: "core", prepareTick() {}, captureTick() {},
    runContained() {}, verifyContainment: async (handle, owner) => validCore(handle, owner.launch_id),
    treeEmpty: async () => false };
  assert.equal(await containment(host, root, "darwin"), "core");
  assert.equal(await containment({ ...host, treeEmpty: undefined }, root, "darwin"), null);
  const slots = ["first", "second"].map((key, index) => {
    mkdir(path.join(root, key));
    const slot = intent(initial(key), "phase1-propose", 1, 100, here, false, Date.now() - 20000, "core");
    const directory = launchDir(root, slot);
    mkdir(directory);
    writeCheckpoint(root, slot);
    const pid = index ? spawnSync(process.execPath, ["-e", ""]).pid : process.pid;
    claimLaunch(directory, { ...here, pid, launch_id: slot.launch_id,
      start_token: index ? "a".repeat(64) : processIdentity(pid).start });
    const handle = { kind: "core", terminal: "t5" + index, attempt: slot.launch_id, space: "s1", server: "demo" };
    assert.ok(!validCore({ ...handle, terminal: "waves" }, handle.attempt));
    save(path.join(directory, "containment.json"), handle);
    // Stand-in for hc kill. The detached survivor remains until a later observation.
    fs.writeFileSync(path.join(directory, "kill"), 'require("fs").writeFileSync("requested",process.argv[2])');
    return slot;
  });
  save(path.join(root, "wave-train.pause"), {});
  assert.equal(await observeSlots(slots, (slot, signal) => reap(root, slot, here, "demo", async () => host, signal)), true);
  const observedSlots = [];
  for (const [index, slot] of slots.entries()) {
    assert.equal(fs.readFileSync(path.join(launchDir(root, slot), "requested"), "utf8"), "t5" + index);
    const observed = readCheckpoint(root, "slot", slot.change_id);
    assert.equal(observed.tick.hold, null);
    assert.equal(observed.tick.consumed, false);
    const directory = launchDir(root, slot);
    assert.equal(record(path.join(directory, "teardown.json")).launch_id, slot.launch_id);
    fs.unlinkSync(path.join(directory, "kill"));
    observedSlots.push(observed);
  }
  assert.equal(await observeSlots(observedSlots, (slot, signal) => reap(root, slot, here, "demo", async () => host, signal)), true);
  for (const slot of slots) {
    assert.equal(readCheckpoint(root, "slot", slot.change_id).tick.hold, null);
  }
});

isolated("qualified adapters dispatch in parallel and require every escaped descendant to exit", async t => {
  const root = scratch(t);
  const started = [];
  let release;
  const barrier = new Promise(resolve => { release = resolve; });
  const host = {
    verifyContainment: async (handle, request) => validCore(handle, request.launch_id),
    async runContained(handle) {
      started.push(handle.terminal);
      await barrier;
      return { code: 0 };
    },
    treeEmpty: async handle => handle.terminal !== "t1",
  };
  const jobs = ["t1", "t2"].map(terminal => {
    const directory = path.join(root, terminal);
    mkdir(directory);
    const handle = { kind: "core", server: "local", space: "s1", terminal, attempt: "launch-" + terminal };
    return adapterWorkload(host, handle, "core", { directory, launch_id: handle.attempt }, async () => {});
  });
  await until(() => started.length === 2);
  release();
  const outcomes = await Promise.allSettled(jobs);
  assert.deepEqual(outcomes.map(row => row.status), ["rejected", "fulfilled"]);
});

isolated("A lost BEHIND update consumes one reservation and invalidates both receipts", async t => {
  const { root, wave, ctx, slot, member, remote, git } = integrationFixture(t);
  await publish(ctx, wave, member, slot);
  const permit = ctx.authorize;
  ctx.authorize = (op, ...args) => {
    if (op === "refinery-check") throw Error("revoked after verification");
    return permit(op, ...args);
  };
  await assert.rejects(reconcileMember(ctx, wave, member, slot, "merge-ready"), /revoked after verification/);
  ctx.authorize = permit;
  const target = git("commit-tree", member.initial_head + "^{tree}", "-p", member.initial_head, "-m", "target");
  Object.assign(remote.pr, { baseRefOid: target, mergeStateStatus: "BEHIND" });
  let calls = 0;
  let result;
  ctx.host.effect = ({ operation, payload, mode, id }) => {
    assert.equal(operation, "rebase");
    if (mode === "lookup") return result;
    calls++;
    assert.equal(payload.head, slot.head);
    assert.equal(payload.target_sha, target);
    const plan = git("commit-tree", slot.planCommit + "^{tree}", "-p", target, "-m", "plan");
    const head = git("commit-tree", slot.head + "^{tree}", "-p", plan, "-m", "candidate");
    git("update-ref", "HEAD", head, slot.head);
    remote.pr.headRefOid = head;
    remote.pr.mergeStateStatus = "CLEAN";
    const file = path.join(root, member.change_id, "supervisor-decision.json");
    save(file, { ...record(file), candidate: head, rebasedPlanCommit: plan, rebaseBase: target }, true);
    result = { id, status: "verified", artifact: { head, previous: slot.head } };
    throw Error("lost acknowledgement");
  };
  await assert.rejects(reconcileMember(ctx, wave, member, slot, "update-branch"), /lost acknowledgement/);
  const read = () => readCheckpoint(root, "wave", wave.wave_id);
  assert.equal(await finishRebase(ctx, read(), member, slot), "rebased");
  const next = readCheckpoint(root, "slot", member.change_id);
  assert.equal(next.gates, "awaiting");
  assert.equal(next.review, null);
  assert.equal(await finishRebase(ctx, read(), member, next), null);
  remote.pr.mergeStateStatus = "BEHIND";
  await assert.rejects(reconcileMember(ctx, read(), member, next, "update-branch"));
  assert.equal(calls, 1);
});

isolated("Tick reconciles lost effect acknowledgements", async t => {
  const { ctx, root, wave, slot, member, actions, remote } = integrationFixture(t);
  const read = () => readCheckpoint(root, "wave", wave.wave_id);
  const lock = (action, options) => refinery({ action, repo: member.worktree, recordsRoot: root, ...options }).record;
  await publish(ctx, wave, member, slot);
  const competitor = lock("acquire", { candidate: "another", gates: ["unit"] });
  const merge = () => reconcileMember(ctx, read(), member, slot, "merge-ready");
  await assert.rejects(merge());
  assert.equal(lock("inspect").claim, competitor.claim);
  assert.throws(() => lock("abandon", { claim: "stale", reason: "wrong owner" }));
  lock("abandon", { claim: competitor.claim, reason: "verified competing checkout stopped" });
  const permit = ctx.authorize;
  ctx.authorize = (operation, ...args) => {
    if (operation === "merge") throw Error("approval revoked");
    return permit(operation, ...args);
  };
  await assert.rejects(merge(), /approval revoked/);
  const claim = lock("inspect");
  assert.equal(claim.candidate, member.change_id);
  assert.equal(claim.checklist.length, 2);
  assert.equal(remote.pr.merged, false);
  ctx.authorize = permit;
  assert.equal(await merge(), "merged");
  assert.equal(lock("inspect").claim, claim.claim);
  assert.equal(await reconcileMember(ctx, read(), member, slot, "closeout"), "shipped");
  assert.ok(lock("inspect").released_at);
  assert.equal(actions.filter(op => op === "merge").length, 1);
});

isolated("Tick holds uncertain effects before settlement", async t => {
  const { ctx, root, member, grant, wave } = integrationFixture(t);
  const current = () => readCheckpoint(root, "wave", wave.wave_id);
  let writes = 0;
  for (const corrupt of [null, {}, { status: "absent" }, { status: "verified", id: "wrong" },
    { status: "verified", artifact: { head: "wrong" } }, { status: "uncertain", retry_safe: true }]) {
    ctx.host.effect = ({ mode, id }) => {
      if (mode === "apply") writes++;
      return corrupt && { id, ...corrupt };
    };
    await assert.rejects(reconcileEffect(ctx, current(), "archive", member, {}, value => assert.equal(value.head, head)));
    assert.equal(writes, 0);
    assert.deepEqual(current().closeout, {});
    assert.equal(await closeWave(ctx, current()), false);
    assert.equal(tickPosition(root, grant, 3).wave, 1);
  }
});

isolated("Tick drains long histories without replay", async t => {
  const { ctx, root, wave, member, actions } = integrationFixture(t);
  const current = () => readCheckpoint(root, "wave", wave.wave_id);
  const entries = Array.from({ length: 64 }, (_, i) => "receipt-" + i);
  for (let restart = 0; restart < 3; restart++) {
    const active = current();
    for (const operation of entries) {
      await reconcileEffect(ctx, active, operation, member, { operation }, proof => assert.equal(proof.operation, operation));
    }
    assert.deepEqual(actions, entries);
    assert.equal(Object.keys(current().closeout).length, entries.length * 2);
  }
});

isolated("Damaged closed-wave evidence blocks work but permits overdue Core teardown", async t => {
  const { root, ctx, grant, member, wave, slot } = integrationFixture(t, true);
  const state = scratch(t);
  const registry = path.join(state, "registry.json");
  const source = "export default globalThis[" + JSON.stringify(root) + "];";
  const pin = hash(source);
  tickPipeline(root, grant);
  grant.host_sha256 = pin;
  save(path.join(root, "grant.json"), grant);
  fs.writeFileSync(path.join(root, "runner-host.mjs"), source, { mode: 0o600 });
  const digest = grantDigest(grant);
  let empty = false;
  let observations = 0;
  const host = { vault: root, project: grant.project, adapter: "herdr", grant: digest, hc: process.execPath,
    policy_required: false, pipelines: [grant.pipeline_sha256], tickContainment: "core",
    verifyContainment: (handle, owner) => validCore(handle, owner.launch_id), treeEmpty: () => empty,
    observe() { observations++; throw Error("history must block admission"); } };
  globalThis[root] = host;
  t.after(() => { delete globalThis[root]; });
  wave.closeout.policy = wavePolicy(root, wave, { ...host, host_sha256: pin }, true).handover;
  writeCheckpoint(root, wave);
  await publish(ctx, wave, member, slot);
  await reconcileMember(ctx, wave, member, slot, "merge-ready");
  assert.equal(await closeWave(ctx, wave), true);
  assert.equal(tickPosition(root, grant, 2).wave, 2);
  save(registry, [{ root, project: grant.project, vault: root, host_sha256: pin, grant_sha256: digest,
    status: "idle", restarts: [] }]);
  save(path.join(state, "portfolio.json"), { schema_version: 1, registry, max_drivers: 2 });
  const next = { ...repository(root, "second"), scope_paths: ["second"] };
  const active = { ...wave, wave_id: "demo-wave-2", wave_ordinal: 2, members: [next], closeout: {} };
  active.closeout.policy = wavePolicy(root, active, { ...host, host_sha256: pin }, true).handover;
  writeCheckpoint(root, active);
  const here = machine();
  const running = intent(newSlot(active, next), "phase1-propose", 1, 100, here, false, Date.now() - 20000, "core");
  mkdir(path.join(root, next.change_id));
  const directory = launchDir(root, running);
  mkdir(directory);
  writeCheckpoint(root, running);
  const ledger = path.join(state, "driver-reservations.json");
  save(ledger, { schema_version: 1, reservations: [{ change_id: next.change_id, repository: next.repository,
    scope_paths: next.scope_paths, launch_id: running.launch_id, previous_launch_id: null,
    project: grant.project, wave_id: active.wave_id, grant_id: grant.grant_id }] });
  const owner = { ...here, pid: spawnSync(process.execPath, ["-e", ""]).pid,
    launch_id: running.launch_id, start_token: hash("exited") };
  claimLaunch(directory, owner);
  save(path.join(directory, "containment.json"), { kind: "core", terminal: "t81", server: "demo",
    space: "s1", attempt: running.launch_id });
  fs.writeFileSync(path.join(directory, "kill"), 'require("fs").writeFileSync("requested",process.argv[2])');
  fs.appendFileSync(path.join(root, wave.wave_id + ".relay.json"), "corrupt");
  await assert.rejects(verifiedHost(root, pin));
  const tick = () => runTick(root, pin, state);
  assert.equal((await tick()).status, "held");
  assert.equal(fs.readFileSync(path.join(directory, "requested"), "utf8"), "t81");
  assert.equal(record(path.join(directory, "teardown.json")).launch_id, running.launch_id);
  assert.equal(record(ledger).reservations.length, 1);
  empty = true;
  save(path.join(directory, "result.json"), { ...owner, code: 125, stopped: true, result: null,
    head: running.head, wave_id: running.wave_id, change_id: next.change_id, planCommit: null, planDigest: null,
    operation: running.tick.operation });
  assert.equal((await tick()).status, "held");
  const exited = readCheckpoint(root, "slot", next.change_id);
  assert.equal(exited.state, "exited");
  assert.equal(exited.tick.hold, null);
  assert.equal(exited.attempts, 1);
  assert.deepEqual(record(ledger).reservations, []);
  assert.equal(observations, 0);
  assert.throws(() => tickPosition(root, grant, 2));
});

runIsolated();
