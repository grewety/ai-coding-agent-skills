import { test } from "node:test";
import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { runBoundedWorker } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs";
import { supervisorCommand } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.mjs";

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
  const failed = await run(orderly.replace("process.exit(0)", "process.exit(1)"), grace);
  assert.equal(failed.code, 1);
  assert.equal(failed.outcome, "surviving-descendants");
  assert.equal(failed.quiescent, true);
  const result = await run(orderly, grace);
  assert.deepEqual({
    outcome: result.outcome, code: result.code, signal: result.signal,
    quiescent: result.quiescent, stdout: result.stdout.toString(),
  }, { outcome: "exit", code: 0, signal: null, quiescent: true, stdout: "teardown\n" });
  assert.equal((await run(detached('setTimeout(() => console.log("teardown"), 1000)'))).outcome, "surviving-descendants");
  const python = supervisorCommand();
  const detachedSigpipe = `const c = require("node:child_process").spawn(${JSON.stringify(python)}, ["-c", "import os,signal,time;signal.signal(signal.SIGPIPE,signal.SIG_DFL);time.sleep(0.05);os.kill(os.getpid(),signal.SIGPIPE)"], {detached:true,stdio:"ignore"}); c.unref(); process.exit(0);`;
  for (const [script, outcome, raw] of [
    ["setInterval(() => {}, 1000)", "surviving-descendants", false],
    ['setTimeout(() => process.kill(process.pid, "SIGKILL"), 50)', "surviving-descendants", false],
    [detachedSigpipe, "surviving-descendants", true],
    ['setTimeout(() => process.stdout.write("x".repeat(8192)), 50)', "stdout-quota", false],
  ]) {
    const refused = await run(raw ? script : detached(script), grace);
    assert.equal(refused.outcome, outcome);
    assert.equal(refused.quiescent, true);
  }
});

test("the worker deadline caps grace after successful leader exit with a live descendant", linuxOnly, async () => {
  const python = supervisorCommand();
  const helper = fileURLToPath(new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/bounded-worker.py", import.meta.url));
  const spec = { argv: [process.execPath, "-e", detached("setInterval(() => {}, 1000)")],
    cwd: process.cwd(), env: {}, input: "", timeoutMs: 150, postLeaderGraceMs: 250,
    stdoutLimit: 1024, stderrLimit: 1024 };
  const { stdout } = await promisify(childProcess.execFile)(python, ["-I", "-B", "-c", `
import importlib.util
import json
import sys

module = importlib.util.spec_from_file_location("worker", sys.argv[1])
worker = importlib.util.module_from_spec(module)
module.loader.exec_module(worker)
spec = json.loads(sys.argv[2])
for invalid in (-1, 251, 0.5, True):
    try:
        worker.run(dict(spec, postLeaderGraceMs=invalid))
    except ValueError:
        continue
    raise AssertionError("invalid grace accepted")
for bad_pipe in (1, "yes"):
    try:
        worker.run(dict(spec, allowBrokenPipeGrace=bad_pipe))
    except ValueError:
        continue
    raise AssertionError("invalid broken-pipe grace accepted")
try:
    worker.run(dict(spec, postLeaderGraceMs=0, allowBrokenPipeGrace=True))
except ValueError:
    pass
else:
    raise AssertionError("broken-pipe grace accepted without grace")
pipe_child = "import os,signal,time\\nsignal.signal(signal.SIGPIPE,signal.SIG_DFL)\\nr,w=os.pipe()\\nif os.fork():\\n os._exit(0)\\nos.setsid()\\nos.close(w)\\nos.read(r,1)\\ntime.sleep(0.05)\\nos.kill(os.getpid(),signal.SIGPIPE)\\n"
pipe_spec = dict(spec, argv=[sys.executable, "-I", "-B", "-c", pipe_child], timeoutMs=2000, postLeaderGraceMs=250)
assert worker.run(pipe_spec)["outcome"] == "surviving-descendants"
pipe_ok = worker.run(dict(pipe_spec, allowBrokenPipeGrace=True))
assert pipe_ok["outcome"] == "exit" and pipe_ok["code"] == 0 and pipe_ok["quiescent"] is True
pre_exit_pipe = "import os,signal,time\\nsignal.signal(signal.SIGPIPE,signal.SIG_DFL)\\np=os.fork()\\nif p == 0:\\n if os.fork():\\n  os._exit(0)\\n os.setsid()\\n os.kill(os.getpid(),signal.SIGPIPE)\\nos.waitpid(p,0)\\ntime.sleep(0.08)\\n"
pre_spec = dict(spec, argv=[sys.executable, "-I", "-B", "-c", pre_exit_pipe], timeoutMs=2000, postLeaderGraceMs=250, allowBrokenPipeGrace=True)
assert worker.run(pre_spec)["outcome"] == "surviving-descendants"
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
