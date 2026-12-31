import { test as nodeTest } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { acquireTick, intent, reap, supervisorExited }
  from "../skills/delivery-operations/release-train-supervisor/scripts/runner-tick.mjs";
import { machine, record, save }
  from "../skills/delivery-operations/release-train-supervisor/scripts/runner-wrapper.mjs";
import { processIdentity } from "../skills/delivery-operations/release-train-supervisor/scripts/agent-adapters.mjs";
import { ownerObservation, writeCheckpoint }
  from "../skills/delivery-operations/release-train-supervisor/scripts/runner-custody.mjs";
import { hash } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-recap-proof.mjs";
import { tickCases, scripts, mkdir, initial, scratch, until }
  from "./wave-train-runner-tick-helpers.mjs";

const { test, isolated, runIsolated } = tickCases(nodeTest, import.meta.url);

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

runIsolated();
