import { lstatSync } from "node:fs";
import * as nodeModule from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const shardsFile = "tests/fixture-shards.json";
const durationsFile = "tests/fixture-durations.json";
const runnerFile = "tests/test-shards.mjs";
// Match the worker counts enforced by tests/test-shard.test.mjs.
const expectedWorkerCounts = new Map([
  ["operator-workflow.test.mjs", 4],
  ["review-incremental.test.mjs", 3],
  ["delivery-operations-briefs-intake.test.mjs", 4],
  ["delivery-operations-briefs.test.mjs", 4],
  ["delivery-operations-env-probe.test.mjs", 4],
  ["delivery-operations-portfolio.test.mjs", 4],
  ["delivery-operations-supervisor-evaluation.test.mjs", 4],
  ["delivery-operations-supervisor-lifecycle.test.mjs", 4],
  ["delivery-operations-supervisor-runner-boundary.test.mjs", 4],
  ["delivery-operations-supervisor-runner-preclaim.test.mjs", 4],
  ["delivery-operations-supervisor-runner-recovery.test.mjs", 4],
  ["delivery-operations-supervisor-runner.test.mjs", 4],
  ["delivery-operations-supervisor.test.mjs", 4],
  ["delivery-operations.test.mjs", 4],
  ["protected-finish.test.mjs", 4],
  ["item55-pr-fix-lineage-goal-first.test.mjs", 4],
  ["item55-pr-fix-lineage-task-guided.test.mjs", 4],
  ["run-readonly-review.test.mjs", 4],
  ["low-touch-delivery.test.mjs", 4],
]);
const legacySuites = new Set([
  "delivery-runtime.test.mjs",
  "implementer-runtime.test.mjs",
  "review-direct-receipts.test.mjs",
  "review-direct-runtime.test.mjs",
]);

function readManifest(repo, file, read) {
  const value = JSON.parse(read(repo, file));
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(file + ": expected a JSON object");
  }
  return value;
}

export function checkFixtureDurationParity(repo, { read, run, timeoutMs, moduleApi = nodeModule }) {
  const start = performance.now();
  const missing = [shardsFile, durationsFile, runnerFile]
    .find(file => !lstatSync(path.join(repo, file), { throwIfNoEntry: false }));
  if (missing) return { status: "skipped", reason: missing + " is absent" };
  if (typeof moduleApi.registerHooks !== "function") {
    return {
      status: "skipped",
      reason: "Fixture duration parity requires Node.js 22.15.0 or newer (node:module registerHooks). Upgrade Node.js and rerun npm run check:candidate.",
    };
  }

  const shards = readManifest(repo, shardsFile, read);
  const durations = readManifest(repo, durationsFile, read);
  for (const [suite, count] of expectedWorkerCounts) {
    if (!Object.hasOwn(shards, suite)) {
      throw new Error(suite + ": missing from " + shardsFile + ". Add worker estimates for all " + count + " workers.");
    }
  }
  read(repo, runnerFile);
  for (const [suite, workers] of Object.entries(shards)) {
    if (!/^[\w.-]+\.test\.mjs$/u.test(suite) || !Array.isArray(workers)) {
      throw new Error("Invalid calibrated suite: " + suite);
    }
    const expectedCount = expectedWorkerCounts.get(suite);
    if (expectedCount !== undefined && workers.length !== expectedCount) {
      throw new Error(suite + ": expected " + expectedCount + " workers, found " + workers.length +
        " in " + shardsFile + ". Update the worker estimates.");
    }
    if (!workers.length) throw new Error("Invalid calibrated suite: " + suite);
    read(repo, "tests/" + suite);
  }

  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const code = [
    'import { readFileSync } from "node:fs";',
    'const { verifyFixtureRegistrations } = await import(process.argv[1]);',
    'try { await verifyFixtureRegistrations(JSON.parse(readFileSync(0, "utf8"))); }',
    'catch (error) { console.error(error.message); process.exitCode = 1; }',
  ].join("\n");
  const directory = pathToFileURL(path.join(repo, "tests") + path.sep).href;
  run(process.execPath, ["--test-name-pattern=(?!)", "--input-type=module", "--eval", code, "--", import.meta.url],
    { cwd: repo, env, input: JSON.stringify({ directory, shards, durations }), timeout: timeoutMs });
  return { durationMs: Math.round(performance.now() - start) };
}

function registrationError(suite, name, problem) {
  return new Error(suite + ": " + problem + " " + JSON.stringify(name) +
    ". Add the duration to tests/fixture-durations.json (and update tests/fixture-shards.json)" +
    " or nest under an existing fixtureTest via await t.test(...).");
}

export async function verifyFixtureRegistrations({ directory, shards, durations }) {
  const runner = directory + "test-shards.mjs";
  const { fixtureNames } = await import(runner);
  process.setMaxListeners(0);
  let suite;
  // Each suite gets its own test-local module cache, with one shared registry.
  nodeModule.registerHooks({
    resolve(specifier, context, next) {
      const result = next(specifier, context);
      if (!result.url.startsWith(directory) || result.url === runner) return result;
      return { ...result, url: result.url + "#" + suite };
    },
  });
  for (const [file, workers] of Object.entries(shards)) {
    suite = file;
    globalThis[Symbol.for("ai-coding-agent-skills fixture shard")] = { index: 0, count: workers.length };
    const previousCount = fixtureNames().length;
    await import(directory + suite);

    const seen = new Set();
    const legacy = legacySuites.has(suite);
    let expected = 0;
    for (const name of fixtureNames().slice(previousCount)) {
      if (seen.has(name)) throw registrationError(suite, name, "duplicate registered fixture");
      seen.add(name);
      if (legacy) continue;
      const duration = Object.hasOwn(durations, name) ? durations[name] : undefined;
      if (!Number.isSafeInteger(duration) || duration <= 0) {
        throw registrationError(suite, name, "missing or invalid duration for fixture");
      }
      expected += duration;
    }

    // The integration suite retains registration checks. Worker parity covers
    // the other calibrated suites and synthetic suites.
    if (legacy || suite === "openspec-integration.test.mjs") continue;
    if (seen.size <= workers.length) {
      throw new Error(suite + ": expected at least " + (workers.length + 1) + " registered fixtures for " +
        workers.length + " workers, found " + seen.size + ". Check fixture registrations in tests/" +
        suite + " and worker estimates in " + shardsFile + ".");
    }
    const actual = workers.reduce((sum, duration) => sum + duration, 0);
    if (actual !== expected) {
      throw new Error(suite + ": expected " + expected + " ms from tests/fixture-durations.json, " +
        "actual worker sum " + actual + " ms in tests/fixture-shards.json. Update the worker estimates.");
    }
  }
}
