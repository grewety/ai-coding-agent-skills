import { test } from "node:test";
import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { runBoundedWorker } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/bounded-worker.mjs";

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
  assert.equal((await run(orderly)).outcome, "surviving-descendants");
  for (const [script, outcome] of [
    ["setInterval(() => {}, 1000)", "surviving-descendants"],
    ['setTimeout(() => process.kill(process.pid, "SIGKILL"), 50)', "surviving-descendants"],
    ['setTimeout(() => process.stdout.write("x".repeat(8192)), 50)', "stdout-quota"],
  ]) {
    const refused = await run(detached(script), grace);
    assert.equal(refused.outcome, outcome);
    assert.equal(refused.quiescent, true);
  }
  const timedOut = await run(detached("setInterval(() => {}, 1000)"), { ...grace, timeoutMs: 150 });
  assert.equal(timedOut.outcome, "timeout");
  assert.equal(timedOut.quiescent, true);
});
