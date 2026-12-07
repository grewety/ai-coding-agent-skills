import { test } from "node:test";
import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { runBoundedWorker } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs";

const linuxOnly = { skip: process.platform !== "linux" && "bounded-worker requires Linux" };
const run = (script, limits = {}) => runBoundedWorker(process.execPath, ["-e", script], {
  cwd: process.cwd(), env: {}, timeoutMs: 3000, stdoutLimit: 1024, stderrLimit: 1024, ...limits,
});

test("bounded worker refuses darwin and win32 before launching a supervisor", async (t) => {
  const platform = Object.getOwnPropertyDescriptor(process, "platform");
  const launch = t.mock.method(childProcess, "execFile", () => assert.fail("Unsupported host attempted a launch"));
  syncBuiltinESMExports();
  try {
    for (const value of ["darwin", "win32"]) {
      Object.defineProperty(process, "platform", { ...platform, value });
      await assert.rejects(run(""), /Unavailable or invalid bounded worker supervision/);
    }
    assert.equal(launch.mock.callCount(), 0);
  } finally {
    Object.defineProperty(process, "platform", platform);
    launch.mock.restore();
    syncBuiltinESMExports();
  }
});

test("native exit and independent supervisor outcomes remain distinct", linuxOnly, async () => {
  const good = await run('console.log("ok")');
  assert.equal(good.outcome, "exit");
  assert.equal(good.code, 0);
  assert.equal(good.quiescent, true);
  for (const stream of ["stdout", "stderr"]) {
    const capped = await run(`process.${stream}.write("x".repeat(8192))`);
    assert.equal(capped.outcome, stream + "-quota");
    assert.equal(capped[stream].length, 1024);
    assert.equal(capped.quiescent, true);
  }
  const slow = await run("setInterval(() => {}, 1000)", { timeoutMs: 100 });
  assert.equal(slow.outcome, "timeout");
  assert.equal(slow.quiescent, true);
});

test("detached descendants after a successful leader exit prevent completion", linuxOnly, async () => {
  const result = await run(`
    const child = require("node:child_process").spawn(process.execPath,
      ["-e", "setInterval(() => {}, 1000)"], {detached:true, stdio:"ignore"});
    child.unref();
  `);
  assert.equal(result.code, 0);
  assert.equal(result.outcome, "surviving-descendants");
  assert.equal(result.quiescent, true);
});

const detached = (script) => `
  const child = require("node:child_process").spawn(process.execPath,
    ["-e", ${JSON.stringify(`process.once("disconnect", () => { ${script} }); process.send("ready");`)}],
    {detached:true, stdio:["ignore", 1, 2, "ipc"]});
  child.once("message", () => process.exit(0));
`;

test("opt-in teardown grace requires natural quiescence within the worker limits", linuxOnly, async () => {
  const grace = { postLeaderGraceMs: 250 };
  const orderly = detached('setTimeout(() => console.log("teardown"), 50)');
  const result = await run(orderly, grace);
  assert.deepEqual({
    outcome: result.outcome, code: result.code, signal: result.signal,
    quiescent: result.quiescent, stdout: result.stdout.toString(),
  }, { outcome: "exit", code: 0, signal: null, quiescent: true, stdout: "teardown\n" });
  assert.equal((await run(detached('setTimeout(() => console.log("teardown"), 1000)'))).outcome, "surviving-descendants");
  for (const [script, outcome] of [
    ["setInterval(() => {}, 1000)", "surviving-descendants"],
    ['setTimeout(() => process.kill(process.pid, "SIGKILL"), 50)', "surviving-descendants"],
    ['setTimeout(() => process.stdout.write("x".repeat(8192)), 50)', "stdout-quota"],
  ]) {
    const refused = await run(detached(script), grace);
    assert.equal(refused.outcome, outcome);
    assert.equal(refused.quiescent, true);
  }
});

test("the worker deadline caps grace after successful leader exit with a live descendant", linuxOnly, async () => {
  const helper = fileURLToPath(new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/bounded-worker.py", import.meta.url));
  const spec = { argv: [process.execPath, "-e", detached("setInterval(() => {}, 1000)")],
    cwd: process.cwd(), env: {}, input: "", timeoutMs: 150, postLeaderGraceMs: 250,
    stdoutLimit: 1024, stderrLimit: 1024 };
  const { stdout } = await promisify(childProcess.execFile)("/usr/bin/python3", ["-I", "-B", "-c", `
import importlib.util
import json
import sys

module = importlib.util.spec_from_file_location("worker", sys.argv[1])
worker = importlib.util.module_from_spec(module)
module.loader.exec_module(worker)
spec = json.loads(sys.argv[2])
real_clock = worker.time.monotonic
real_reap = worker.reap
start = real_clock()
expired_at = None
live_observations = 0

def reap(process):
    global live_observations
    quiescent, signaled = real_reap(process)
    if expired_at is None and process.returncode == 0 and not quiescent and not signaled:
        live_observations += 1
    return quiescent, signaled

def clock():
    global expired_at
    now = real_clock()
    # The first live observation arms grace. Advance only after the next reap,
    # or expire as a watchdog if the fixture never reaches that state.
    if expired_at is None and (live_observations == 2 or now - start > 10):
        expired_at = now
    if expired_at is None:
        return start
    return start + (spec["timeoutMs"] + 1) / 1000 + (now - expired_at)

worker.reap = reap
worker.time.monotonic = clock
print(json.dumps(dict(worker.run(spec), live_observations=live_observations)))
`, helper, JSON.stringify(spec)]);
  const result = JSON.parse(stdout);
  assert.equal(result.live_observations, 2);
  assert.equal(result.code, 0);
  assert.equal(result.signal, null);
  assert.equal(result.outcome, "timeout");
  assert.equal(result.quiescent, true);
});
