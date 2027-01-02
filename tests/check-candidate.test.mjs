import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import limits from "../scripts/limits.json" with { type: "json" };
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs, { readdirSync } from "node:fs";
import fsPromises, { cp, mkdir, mkdtemp, readdir, readFile, realpath, rename, rm, symlink, writeFile } from "node:fs/promises";
import * as nodeModule from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { checkArchiveProjection, checkBlacksmithWall, checkByteCaps, checkCandidate, checkDocTestPaths, checkHostPaths, checkMatrixParity, checkShardInventory,
  checkModifiedSpecSemantics, checkRecursiveCleanupRetries, checkStaticContracts, lintScriptSinks,
  checkVersions, inspectPackages }
  from "../scripts/check-candidate.mjs";
import { discoverSkillPackages } from "../scripts/build-well-known-skills.mjs";
import { canonicalSkillVersion } from "../scripts/build-distribution.mjs";
import { lintScriptSinks as directSinkLint } from "../scripts/check-candidate-sinks.mjs";
import { filesBelow, inside, packageFileMaximum, safePath } from "../scripts/check-candidate-contracts.mjs";
import { checkFixtureDurationParity } from "../scripts/fixture-duration-parity.mjs";
import { scriptTokens } from "../scripts/matrix-parity.mjs";
import { checkRecursiveCleanupRetries as scanRecursiveCleanup, scriptCallbackRanges } from "../scripts/recursive-cleanup-check.mjs";
import { firstUndeclaredIdentifier } from "../scripts/script-static-scope.mjs";
import { checkModifiedSpecSemantics as directLint } from "../scripts/spec-semantic-lint.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const cli = path.join(root, "scripts/check-candidate.mjs");

test("candidate help exits zero without inspecting a repository", () => {
  const output = execFileSync(process.execPath, [
    cli, "--help", "--repo", "missing-checkout",
  ], { encoding: "utf8" });
  assert.match(output, /^Usage: node scripts\/check-candidate\.mjs/);
  assert.match(output, /--base REF/);
  assert.match(output, /--repo PATH.*defaults to the script's checkout/);
});

async function fixture(t) {
  const repo = await realpath(await mkdtemp(path.join(os.tmpdir(), "candidate-test-")));
  t.after(() => rm(repo, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const put = async (name, value) => {
    const file = path.join(repo, name);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, value);
  };
  return { repo, put };
}

test("inside includes the root and its descendants and excludes similarly named siblings", () => {
  assert.equal(inside(root, root), true);
  assert.equal(inside(root, path.join(root, "tests", "example.mjs")), true);
  const sibling = path.resolve(root, "..", `${path.basename(root)}-sibling`);
  assert.equal(inside(root, sibling), false);
});

test("safePath accepts repository-relative paths and rejects unsafe components", () => {
  assert.equal(safePath(root, "tests/example.mjs"), path.join(root, "tests", "example.mjs"));
  for (const name of [
    "../example.mjs", "tests/../example.mjs", "tests\\example.mjs", "tests/exam\nple.mjs",
    "C:foo", "/etc/passwd", "a//b", ".", "a/./b", "a\x00b",
  ]) {
    assert.throws(() => safePath(root, name), /Invalid repository-relative path/, JSON.stringify(name));
  }
});

test("filesBelow lists nested files in sorted order with slash separators", async t => {
  const { repo, put } = await fixture(t);
  await put("z.txt", "");
  await put("nested/b.txt", "");
  await put("nested/a.txt", "");
  assert.deepEqual(filesBelow(repo), ["nested/a.txt", "nested/b.txt", "z.txt"]);
});

test("recursive cleanup guard accepts retries and ignores fixture text", async t => {
  const { repo, put } = await fixture(t);
  await put("scripts/installers/cleanup.mjs", [
    'await rm(path.join(root, "a,b"), { recursive: true, force: true, maxRetries: 6 });',
    'fs.rmSync(root, { "maxRetries": 6, "recursive": true });',
    'await rm(root, { recursive: false });',
    'await rm(root, removeOptions);',
    '/* rm(root, { recursive: true }); */',
    '// rmSync(root, { recursive: true });',
    'const fixture = "rm(root, { recursive: true });";',
    'const template = `rmSync(root, { recursive: true });`;',
    'const pattern = /rm(root, { recursive: true });/;',
  ].join("\r\n"));
  await put("tests/agent-setup.test.mjs", [
    "for (let attempt = 0; ; attempt++) {",
    "  try {",
    "    await rm(root, { recursive: true, force: true });",
    "  } finally {}",
    "}",
  ].join("\n"));
  await put("tests/helpers/example.txt", "rm(root, { recursive: true });\n");
  const fail = t.mock.fn();
  assert.equal((await checkRecursiveCleanupRetries(repo, { fail })).files, 2);
  assert.equal(fail.mock.callCount(), 0);
});

test("recursive cleanup guard reports precise locations and only exempts one call", async t => {
  const { repo, put } = await fixture(t);
  await put("scripts/installers/cleanup.mjs", [
    "/* multiline",
    "   comment */",
    "await rm(",
    '  path.join(root, "a,b"),',
    "  { nested: { maxRetries: 6 }, recursive /* cleanup */ : true },",
    ");",
    'fs["rmSync"](root, { ["recursive"]: true, ...options });',
  ].join("\r\n"));
  await put("tests/agent-setup.test.mjs", [
    "for (let attempt = 0; ; attempt++) {",
    "  try {",
    "    await rm(root, { recursive: true, force: true });",
    "  } finally {}",
    "}",
    "      await rm(root, { recursive: true, force: true });",
  ].join("\n"));
  await put("tests/helpers/nested/cleanup.mjs",
    'const result = `prefix ${rmSync(root, {recursive: true})}`;\n');
  // This call has the simple syntax accepted by the fast filter, but lacks retries.
  await put("tests/helpers/simple-cleanup.mjs",
    'await rm(path.join(root, id("scratch")), { "recursive": true, force: true });\n');
  const messages = [];
  assert.equal((await checkRecursiveCleanupRetries(repo, { fail: message => messages.push(message) })).files, 4);
  assert.deepEqual(messages, [
    "scripts/installers/cleanup.mjs:3: rm",
    "scripts/installers/cleanup.mjs:7: rmSync",
    "tests/agent-setup.test.mjs:6: rm",
    "tests/helpers/nested/cleanup.mjs:1: rmSync",
    "tests/helpers/simple-cleanup.mjs:1: rm",
  ].map(location => `${location} with recursive: true requires maxRetries as a positive integer or non-literal expression`));
});

test("recursive cleanup guard requires positive integer retry literals", async t => {
  const { repo, put } = await fixture(t);
  await put("scripts/cleanup.mjs", [
    "await rm(root, { recursive: true, maxRetries: 0 });",
    "fs.rmSync(root, { recursive: true, maxRetries: -1 });",
    'fs["rmSync"](root, { ["recursive"]: true, ["maxRetries"]: (-0x2) });',
    "await rm(root, { recursive: true, maxRetries: 1e-1 });",
    "await rm(root, { recursive: true, maxRetries: 2, maxRetries: 0 });",
    'await rm(root, { recursive: true, maxRetries: "1" });',
    "await rm(root, { recursive: true, maxRetries: (-Infinity) });",
    "await rm(root, { recursive: true, maxRetries: 1 });",
    "await rm(root, { recursive: true, maxRetries: 0x2 });",
    "await rm(root, { recursive: true, maxRetries: retryCount });",
    "await rm(root, { recursive: true, maxRetries });",
    "await rm(root, { recursive: true, maxRetries: retryCount + 1 });",
    "await rm(root, { recursive: true, maxRetries: (2 + 3) * 2 });",
    "await rm(root, { recursive: false, maxRetries: 0 });",
    "await rm(root, { recursive: true, maxRetries: (-2) ** 2 });",
    "await rm(root, { recursive: true, maxRetries: 2 ** -0 });",
    "await rm(root, { recursive: true, maxRetries: 5 + -(2 ** 2) });",
  ].join("\n"));
  for (const value of ["Infinity", "NaN", "undefined"]) {
    await put(`tests/${value}.mjs`, `await rm(root, { recursive: true, maxRetries: ${value} });`);
  }
  const invalidExpressions = [
    "void 0", "void retryCount", "[]", "({})", "-0", "-(1)", "-retryCount",
    "+[]", "+void 0", "+-1", "+1", "~0", "!0", "(x, 0)", "((x, 1))",
    "typeof retries", "await retries", "new Number(1)", "delete obj.retries",
    "1 - 1", "0 + 0", "0 * 2", "1 + -1", "0 ** 2", "(1 + 1) - 3", "6 / 4", "1 / 0",
    "-2 ** 2", "+2 ** 2", "-(2 ** 2)", "1 + (-2 ** 2)", "1 + (+2 ** 2)",
    "1n + 1n", "1n ** 0", "(1n + 1n) ** 0",
  ];
  await put("scripts/expressions.mjs", invalidExpressions.map(value =>
    `rmSync(root, { recursive: true, maxRetries: ${value} });`).join("\n"));
  const messages = [];
  await checkRecursiveCleanupRetries(repo, { fail: message => messages.push(message) });
  assert.deepEqual(messages.map(message => message.split(":").slice(0, 2).join(":")),
    [...[1, 2, 3, 4, 5, 6, 7].map(line => `scripts/cleanup.mjs:${line}`),
      ...invalidExpressions.map((_, index) => `scripts/expressions.mjs:${index + 1}`),
      "tests/Infinity.mjs:1", "tests/NaN.mjs:1", "tests/undefined.mjs:1"]);
});

test("extracted recursive cleanup scanner reads regular sources and reports timing headroom", async t => {
  const { repo, put } = await fixture(t);
  await put("scripts/nested/cleanup.mjs", "await rm(root, { recursive: true, maxRetries: 1 });");
  await put("outside/ignored.mjs", "await rm(root, { recursive: true });");
  const outside = path.join(repo, "outside");
  await symlink(outside, path.join(repo, "scripts", "linked"), "junction");
  await symlink(outside, path.join(repo, "tests"), "junction");
  if (process.platform !== "win32") {
    await symlink(path.join(outside, "ignored.mjs"), path.join(repo, "scripts", "linked.mjs"));
    execFileSync("mkfifo", [path.join(repo, "scripts", "pipe.mjs")]);
  }
  const read = t.mock.fn(name => readFile(path.join(repo, name), "utf8"));
  const fail = t.mock.fn();
  const warn = t.mock.fn();
  const times = [0, 100, 100, 201];
  const now = () => {
    assert.equal(read.mock.callCount(), times.length > 2 ? 1 : 2);
    return times.shift();
  };
  const report = { fail, warn };
  assert.deepEqual(await scanRecursiveCleanup(repo, report, read, now), { files: 1, durationMs: 100 });
  assert.equal(warn.mock.callCount(), 0);
  assert.deepEqual(await scanRecursiveCleanup(repo, report, read, now), { files: 1, durationMs: 101 });
  assert.deepEqual(warn.mock.calls.map(call => call.arguments), [
    ["Recursive cleanup scan took 101 ms (100 ms headroom threshold)"],
  ]);
  assert.deepEqual(fail.mock.calls.map(call => call.arguments), [
    ["Expected a repository directory: tests"],
    ["Expected a repository directory: tests"],
  ]);
  const regular = "scripts/nested/cleanup.mjs";
  assert.deepEqual(read.mock.calls.map(call => call.arguments), [[regular], [regular]]);
});

test("recursive cleanup read failures omit absolute paths and raw messages", async t => {
  const { repo, put } = await fixture(t);
  await put("scripts/nested/denied.mjs", "");
  const unknown = new Map([
    ["tests/quoted.mjs", new Error("open 'hidden-account'")],
    ["tests/hostname.mjs", Object.assign(new Error("internal-build-host"), { code: "EHOSTNAME" })],
    ["tests/string.mjs", "rmSync(root, { recursive: true })"],
    ["tests/unknown.mjs", new Error(`open '${path.join(repo, "secret.mjs")}'`)],
  ]);
  await Promise.all([...unknown.keys()].map(name => put(name, "")));
  const safeMessages = [
    "Expected a regular repository file", "Invalid repository-relative path", "Artifact changed during read",
  ];
  await Promise.all(safeMessages.map((_, index) => put(`tests/safe-${index}.mjs`, "")));
  const messages = [];
  await scanRecursiveCleanup(repo, { fail: message => messages.push(message) }, async name => {
    if (name.startsWith("tests/safe-")) {
      const index = Number(name.at(-5));
      const suffix = [": scripts/nested/denied.mjs", `: ${path.join(repo, "hidden-account")}`, ""];
      throw new Error(safeMessages[index] + suffix[index]);
    }
    if (unknown.has(name)) throw unknown.get(name);
    throw Object.assign(new Error(`open '${path.join(repo, name)}'`), { code: "EACCES" });
  });
  assert.deepEqual(messages, [
    "scripts/nested/denied.mjs: EACCES",
    "tests/hostname.mjs: Unable to read regular repository file",
    "tests/quoted.mjs: Unable to read regular repository file",
    ...safeMessages.map((message, index) => `tests/safe-${index}.mjs: ${message}`),
    "tests/string.mjs: Unable to read regular repository file",
    "tests/unknown.mjs: Unable to read regular repository file",
  ]);
});

test("candidate CLI audits its checkout when run from outside it", async t => {
  const { repo: cwd, put } = await fixture(t);
  const report = "candidate report.json";
  await put(report, "old report");
  const base = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
  const output = execFileSync(process.execPath, [
    cli, "--base", "HEAD", "--json", "--skip-build", "--skip-openspec", "--skip-hermes", "--out", report,
  ], { cwd, encoding: "utf8" });
  const { checks, failures } = JSON.parse(output);
  assert.deepEqual(checks[0], { name: "repository", status: "passed", base });
  const scope = checks.find(({ name }) => name === "script_static_scope");
  assert.equal(scope?.status, "passed", JSON.stringify(failures));
  assert.equal(checks.find(({ name }) => name === "recursive_cleanup_retries")?.status, "passed", JSON.stringify(failures));
  const packages = await discoverSkillPackages({ root });
  const expectedFiles = packages.flatMap(pkg => pkg.files.filter(file => /^scripts\/.*\.mjs$/.test(file)));
  const expectedRootFiles = filesBelow(path.join(root, "scripts")).filter(file => /\.(?:mjs|cjs|js)$/i.test(file));
  assert.ok(expectedFiles.length > 0);
  assert.equal(scope.files, expectedFiles.length + expectedRootFiles.length);
  assert.ok(Number.isInteger(scope.durationMs) && scope.durationMs >= 0 && scope.durationMs < 5_000,
    `Static scope check took ${scope.durationMs} ms`);
  const bytes = await readFile(path.join(cwd, report));
  assert.equal(bytes[0], 0x7b);
  assert.equal(new TextDecoder("utf-8", { fatal: true }).decode(bytes), output);
  assert.deepEqual(await readdir(cwd), [report]);
});

test("candidate static scope reports the first undeclared identifier in packaged scripts", async t => {
  const { repo, put } = await fixture(t);
  const git = (...args) => execFileSync("git", [
    "-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgsign=false", ...args,
  ], { cwd: repo, windowsHide: true });
  git("init", "--quiet");
  configureFixtureGit(repo);
  const pkg = "skills/workflows/example";
  await put(`${pkg}/SKILL.md`, "---\nname: example\ndescription: Scope fixture.\nversion: 1.0.0\n---\n\n# Example\n");
  const script = `${pkg}/scripts/nested/wiki.mjs`;
  await put(script, 'export function main(options) {\n  return typeof SomeRuntimeGlobal !== "undefined" && options.evidenceOption;\n}\n');
  git("add", ".");
  git("commit", "--quiet", "-m", "Base");
  const run = recursiveCleanupNow => checkCandidate({
    repo, base: "HEAD", skipBuild: true, skipOpenspec: true, skipHermes: true, recursiveCleanupNow,
  });
  const times = [0, 101];
  const baseline = await run(() => times.shift());
  assert.deepEqual(baseline.headroomAlerts, [{
    check: "recursive_cleanup_retries",
    message: "Recursive cleanup scan took 101 ms (100 ms headroom threshold)",
  }]);
  const passing = baseline.checks.find(({ name }) => name === "script_static_scope");
  assert.equal(passing?.status, "passed", JSON.stringify(baseline.failures));
  assert.equal(passing.files, 1);
  assert.deepEqual(baseline.checks.find(({ name }) => name === "fixture_duration_parity"), {
    name: "fixture_duration_parity", status: "skipped", reason: "tests/fixture-shards.json is absent",
  });

  await put(script, [
    "export function main(options) {",
    "  const { evidenceOption: selected } = options;",
    "  return evidenceOption(selected);",
    "}",
    "anotherMissing();",
  ].join("\r\n"));
  const result = await run();
  assert.equal(result.ok, false);
  assert.equal(result.checks.at(-1)?.name, "script_static_scope");
  assert.equal(result.checks.at(-1)?.status, "failed");
  assert.deepEqual(result.failures.filter(({ check }) => check === "script_static_scope"), [{
    check: "script_static_scope",
    message: `${script}:3: Undeclared identifier 'evidenceOption'`,
  }]);

  for (const [expression, name] of [
    ["typeof fn(missingVar)", "missingVar"],
    ["typeof missingObj.prop", "missingObj"],
  ]) {
    await put(script, `const fn = value => value;\r\n${expression};\r\n`);
    const invalid = await run();
    assert.equal(invalid.ok, false);
    assert.equal(invalid.checks.find(check => check.name === "script_static_scope")?.status, "failed");
    assert.deepEqual(invalid.failures.filter(({ check }) => check === "script_static_scope"), [{
      check: "script_static_scope",
      message: `${script}:2: Undeclared identifier '${name}'`,
    }]);
  }
});

test("candidate script checks reuse content reads across cleanup, static scope, sinks, and export", async t => {
  const { repo, put } = await fixture(t);
  const git = (...args) => execFileSync("git", [
    "-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgsign=false", ...args,
  ], { cwd: repo, windowsHide: true });
  git("init", "--quiet");
  configureFixtureGit(repo);
  git("commit", "--quiet", "--allow-empty", "-m", "Base");
  const pkg = "skills/workflows/example";
  const names = ["scripts/example.mjs", "tests/example.mjs", `${pkg}/scripts/example.mjs`];
  const catalog = ".claude-plugin/marketplace.json";
  await put(catalog, '{"plugins":[]}\n');
  await put(`${pkg}/SKILL.md`, "---\nname: example\ndescription: Scope fixture.\nversion: 1.0.0\n---\n\n# Example\n");
  await Promise.all(names.map(name => put(name, "export const value = 2;\n")));

  const scriptPaths = new Set(names.map(name => path.join(repo, name)));
  const filePath = target => {
    if (target instanceof URL) return fileURLToPath(target);
    if (typeof target === "string" || Buffer.isBuffer(target)) return path.resolve(String(target));
  };
  const openedPath = ({ arguments: [target] }) => filePath(target);
  const { openSync, readSync, closeSync } = fs;
  const scriptDescriptors = new Map();
  const descriptorReads = [];
  try {
    const open = t.mock.method(fsPromises, "open");
    const readFile = t.mock.method(fsPromises, "readFile");
    const readFileSync = t.mock.method(fs, "readFileSync");
    const syncOpen = t.mock.method(fs, "openSync", (target, ...args) => {
      const fd = openSync(target, ...args);
      const file = filePath(target);
      if (scriptPaths.has(file)) scriptDescriptors.set(fd, file);
      return fd;
    });
    t.mock.method(fs, "readSync", (fd, ...args) => {
      if (scriptDescriptors.has(fd)) descriptorReads.push(scriptDescriptors.get(fd));
      return readSync(fd, ...args);
    });
    t.mock.method(fs, "closeSync", fd => {
      closeSync(fd);
      scriptDescriptors.delete(fd);
    });
    nodeModule.syncBuiltinESMExports();

    const result = await checkCandidate({ repo, base: "HEAD", skipBuild: true, skipOpenspec: true, skipHermes: true });
    for (const name of ["recursive_cleanup_retries", "script_static_scope", "script_sast_sinks", "export_host_paths"]) {
      assert.equal(result.checks.find(check => check.name === name)?.status, "passed", JSON.stringify(result.failures));
    }
    const opened = [...open.mock.calls, ...readFile.mock.calls].map(openedPath);
    const syncReads = readFileSync.mock.calls.map(openedPath);
    const syncOpened = syncOpen.mock.calls.map(openedPath);
    assert.ok(syncReads.includes(path.join(repo, catalog)), "checker must read the fixture marketplace with the mock");
    for (const file of scriptPaths) {
      assert.equal(opened.filter(openedFile => openedFile === file).length, 1, file);
      assert.ok(!syncReads.includes(file), `Unexpected readFileSync: ${file}`);
      assert.ok(!syncOpened.includes(file), `Unexpected openSync: ${file}`);
      assert.ok(!descriptorReads.includes(file), `Unexpected readSync: ${file}`);
    }
  } finally {
    t.mock.restoreAll();
    nodeModule.syncBuiltinESMExports();
  }
});

test("candidate version reads name a rejected repository file", async t => {
  const { repo } = await fixture(t);
  const catalog = ".claude-plugin/marketplace.json";
  await mkdir(path.join(repo, catalog), { recursive: true });
  await assert.rejects(checkVersions(repo, [], () => {}), { message: `Expected a regular repository file: ${catalog}` });
});

test("fixture duration parity gives a version diagnostic when module hooks are unavailable", async t => {
  const { repo, put } = await fixture(t);
  await put("tests/fixture-shards.json", "{}");
  await put("tests/fixture-durations.json", "{}");
  await put("tests/test-shards.mjs", "");
  const options = { moduleApi: {}, read: t.mock.fn(), run: t.mock.fn() };
  const result = checkFixtureDurationParity(repo, options);
  assert.equal(result.status, "skipped");
  assert.match(result.reason, /Node\.js 22\.15\.0.*registerHooks.*Upgrade Node\.js.*npm run check:candidate/);
  assert.equal(options.read.mock.callCount(), 0);
  assert.equal(options.run.mock.callCount(), 0);
});

test("candidate checks calibrated fixture registrations without executing test bodies", {
  skip: typeof nodeModule.registerHooks !== "function" && "Requires Node.js 22.15.0 or newer",
}, async t => {
  const { repo, put } = await fixture(t);
  const git = (...args) => execFileSync("git", [
    "-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgsign=false", ...args,
  ], { cwd: repo, windowsHide: true });
  git("init", "--quiet");
  configureFixtureGit(repo);
  git("commit", "--quiet", "--allow-empty", "-m", "Base");
  const reviewSuite = "review-incremental.test.mjs";
  const fourWorkerSuites = [
    "operator-workflow.test.mjs",
    "delivery-operations-briefs-intake.test.mjs",
    "delivery-operations-briefs.test.mjs",
    "delivery-operations-env-probe.test.mjs",
    "delivery-operations-portfolio.test.mjs",
    "delivery-operations.test.mjs",
    "delivery-operations-supervisor-evaluation.test.mjs",
    "delivery-operations-supervisor-lifecycle.test.mjs",
    "delivery-operations-supervisor-runner-boundary.test.mjs",
    "delivery-operations-supervisor-runner-preclaim.test.mjs",
    "delivery-operations-supervisor-runner-recovery.test.mjs",
    "delivery-operations-supervisor-runner.test.mjs",
    "delivery-operations-supervisor.test.mjs",
    "protected-finish.test.mjs",
    "item55-pr-fix-lineage-goal-first.test.mjs",
    "item55-pr-fix-lineage-task-guided.test.mjs",
    "run-readonly-review.test.mjs",
    "low-touch-delivery.test.mjs",
  ];
  const shards = {
    "delivery-runtime.test.mjs": [100],
    "first.test.mjs": [2, 3],
    "second.test.mjs": [5],
    [reviewSuite]: [2, 1, 2],
    ...Object.fromEntries(fourWorkerSuites.map(suite => [suite, [1, 1, 1, 2]])),
  };
  const putShards = (manifest = shards) =>
    put("tests/fixture-shards.json", JSON.stringify(manifest));
  const calibratedSource = `
    import { fixtureTest } from "./test-shards.mjs";
    for (let index = 1; index <= 5; index++) {
      fixtureTest("calibrated " + index, () => { throw new Error("fixture body ran"); });
    }
  `;
  // The checked-in suite names are materialized only in this test's scratch repository.
  for (const suite of [reviewSuite, ...fourWorkerSuites]) {
    await put("tests/" + suite, calibratedSource);
  }
  await putShards();
  await put("tests/test-shards.mjs", `
    import test from "node:test";
    const names = [];
    export const fixtureNames = () => [...names];
    export function fixtureTest(name, body) {
      if (globalThis[Symbol.for("ai-coding-agent-skills fixture shard")]) names.push(name);
      else test(name, body);
    }
  `);
  await put("tests/shared.mjs", `
    import { fixtureTest } from "./test-shards.mjs";
    fixtureTest("shared", () => { throw new Error("fixture body ran"); });
    fixtureTest("another shared fixture", () => { throw new Error("fixture body ran"); });
    fixtureTest("third shared fixture", () => { throw new Error("fixture body ran"); });
  `);
  await put("tests/first.test.mjs", `
    import test from "node:test";
    import "./shared.mjs";
    test("ordinary test", () => { throw new Error("ordinary test body ran"); });
  `);
  await put("tests/second.test.mjs", 'import "./shared.mjs";\n');
  await put("tests/delivery-runtime.test.mjs", [
    'import { fixtureTest } from "./test-shards.mjs";',
    'fixtureTest("uncalibrated", () => { throw new Error("fixture body ran"); });',
  ].join("\n"));

  const run = async () => {
    const { checks, failures } = await checkCandidate({
      repo, base: "HEAD", skipBuild: true, skipOpenspec: true, skipHermes: true,
    });
    const check = checks.find(({ name }) => name === "fixture_duration_parity");
    const errors = failures.filter(({ check }) => check === "fixture_duration_parity").map(({ message }) => message);
    return { check, errors };
  };
  for (const [label, durations] of [
    ["missing", {}], ["zero", { shared: 0 }], ["fractional", { shared: 1.5 }], ["string", { shared: "1" }],
  ]) await t.test(label, async () => {
    await put("tests/fixture-durations.json", JSON.stringify(durations));
    const { check, errors } = await run();
    assert.equal(check?.status, "failed");
    assert.equal(errors.length, 1);
    assert.match(errors[0], /first\.test\.mjs: missing or invalid duration for fixture "shared"/);
    assert.match(errors[0], /Add the duration to tests\/fixture-durations\.json .* or nest under an existing fixtureTest via await t\.test\(\.\.\.\)/);
  });

  await put("tests/fixture-durations.json", '{"shared":2,"another shared fixture":4,"third shared fixture":1}');
  const mismatch = await run();
  assert.equal(mismatch.check?.status, "failed");
  assert.equal(mismatch.errors.length, 1);
  assert.match(mismatch.errors[0],
    /first\.test\.mjs: expected 7 ms from tests\/fixture-durations\.json, actual worker sum 5 ms in tests\/fixture-shards\.json\. Update the worker estimates\./);

  const durations = {
    shared: 2, "another shared fixture": 2, "third shared fixture": 1,
    "calibrated 1": 1, "calibrated 2": 1, "calibrated 3": 1, "calibrated 4": 1, "calibrated 5": 1,
  };
  const putDurations = (manifest = durations) =>
    put("tests/fixture-durations.json", JSON.stringify(manifest));
  await putDurations();
  await t.test("accepts enforced suites with the exact worker counts", async () => {
    const passing = await run();
    assert.equal(passing.check?.status, "passed", passing.errors.join("\n"));
    assert.deepEqual(passing.errors, []);
    assert.ok(Number.isInteger(passing.check.durationMs));
  });

  await t.test("reports a missing enforced suite and how to restore it", async subtest => {
    const incomplete = { ...shards };
    delete incomplete[reviewSuite];
    subtest.after(() => putShards());
    await putShards(incomplete);
    const { check, errors } = await run();
    assert.equal(check?.status, "failed");
    assert.deepEqual(errors, [
      reviewSuite + ": missing from tests/fixture-shards.json. Add worker estimates for all 3 workers.",
    ]);
  });

  for (const [file, putManifest] of [
    ["tests/fixture-shards.json", putShards],
    ["tests/fixture-durations.json", putDurations],
  ]) {
    for (const [label, manifest] of [
      ["null", null], ["an array", []], ["42", 42], ['"text"', "text"], ["true", true],
    ]) {
      await t.test(`rejects ${file} containing ${label}`, async subtest => {
        subtest.after(() => putManifest());
        await putManifest(manifest);
        const { check, errors } = await run();
        assert.equal(check?.status, "failed");
        assert.deepEqual(errors, [file + ": expected a JSON object"]);
      });
    }
  }

  await t.test("enforced worker count rejects a same-sum array of the wrong length", async subtest => {
    subtest.after(() => putShards());
    await putShards({ ...shards, [reviewSuite]: [2, 3] });
    const { check, errors } = await run();
    assert.equal(check?.status, "failed");
    assert.deepEqual(errors, [
      reviewSuite + ": expected 3 workers, found 2 in tests/fixture-shards.json. Update the worker estimates.",
    ]);
  });

  for (const workers of [[2, 2, 1], [1, 1, 1, 2]]) {
    await t.test(`rejects 3 registered fixtures with ${workers.length} workers`, async subtest => {
      subtest.after(() => putShards());
      await putShards({ ...shards, "first.test.mjs": workers });
      const { check, errors } = await run();
      assert.equal(check?.status, "failed");
      assert.equal(errors.length, 1);
      assert.ok(errors[0].endsWith(
        "first.test.mjs: expected at least " + (workers.length + 1) + " registered fixtures for " +
          workers.length + " workers, found 3. Check fixture registrations in tests/first.test.mjs " +
          "and worker estimates in tests/fixture-shards.json.",
      ), errors[0]);
    });
  }

  const legacySuite = "tests/delivery-runtime.test.mjs";
  const legacySource = await readFile(path.join(repo, legacySuite), "utf8");
  await put(legacySuite, legacySource + '\nfixtureTest("uncalibrated", () => {});\n');
  const legacyDuplicate = await run();
  assert.equal(legacyDuplicate.check?.status, "failed");
  assert.match(legacyDuplicate.errors.join("\n"), /delivery-runtime\.test\.mjs: duplicate registered fixture "uncalibrated"/);
  await put(legacySuite, legacySource);

  await put("tests/second.test.mjs", `
    import "./shared.mjs";
    import { fixtureTest } from "./test-shards.mjs";
    fixtureTest("shared", () => { throw new Error("fixture body ran"); });
  `);
  const duplicate = await run();
  assert.equal(duplicate.check?.status, "failed");
  assert.match(duplicate.errors.join("\n"), /second\.test\.mjs: duplicate registered fixture "shared"/);
});

test("static scope resolves bindings, forward references, and property syntax", () => {
  const source = [
    'import primary, { original as renamed, same } from "module";',
    'import * as ns from "other";',
    'export { later as publicName };',
    'export { external as reexported } from "other";',
    'export async function* start({ pair: [value = later, ...tail], ...remaining } = primary) {',
    '  const make = async ({ entry = value }, ...args) => ({ entry, label: args, [same]: remaining });',
    '  const byName = name => name;',
    '  outer: for (const [key, element] of tail) {',
    '    try { yield await make({ entry: element?.property }); }',
    '    catch ({ message: reason }) { console.log(key, reason); continue outer; }',
    '  }',
    '  for (const key in ns) console.log(ns[key]);',
    '  for (let index = 0; index < later; index++) { var hoisted = renamed; }',
    '  if (hoisted) /[}/]notAnIdentifier/.test(String(hoisted));',
    '  yield `outside ${`nested ${finish(byName(value))}`} missingTemplateText`;',
    '}',
    'const later = 1;',
    'function finish(value) { return value / later; }',
    'const fn = function* recur() { yield recur; };',
    'const cls = class Self { static { this.nameRef = Self; } [later]() { return fn(); } };',
    'class Named extends cls { get display() { return Named?.name; } }',
  ].join("\n");
  assert.equal(firstUndeclaredIdentifier(source), undefined);
});

test("static scope distinguishes lexical bindings from non-reference syntax", () => {
  for (const [source, name] of [
    ["const record = { missing };", "missing"],
    ["const record = { key: missing };", "missing"],
    ["const record = { [missing]: 1 };", "missing"],
    ["const record = {}; record?.[missing];", "missing"],
    ['const message = `text ${/}/.test("}") ? `x ${missing}` : ""}`;', "missing"],
    ["const { key: value = missing } = {};", "missing"],
    ["const f = ({ value = missing }) => value;", "missing"],
    ["function f(value = body) { var body; }", "body"],
    ["const f = function inner() { return inner; }; inner();", "inner"],
    ["const C = class Inner {}; Inner;", "Inner"],
    ["const arrow = (value) => value; value;", "value"],
    ["{ let local; } local;", "local"],
    ["for (const item of []) {} item;", "item"],
    ["try {} catch (caught) {} caught;", "caught"],
    ["function f() { return arguments; } const f2 = () => arguments;", "arguments"],
    ["label: for (;;) break label; label;", "label"],
    ['import { imported as alias } from "module"; imported;', "imported"],
  ]) {
    assert.deepEqual(firstUndeclaredIdentifier(source), { name, line: 1 }, source);
  }
});

test("static scope permits typeof guards on bare identifiers", () => {
  for (const source of [
    "typeof SomeRuntimeGlobal;",
    'typeof SomeRuntimeGlobal === "undefined";',
    "typeof (SomeRuntimeGlobal);",
    "typeof ((SomeRuntimeGlobal));",
    "typeof typeof SomeRuntimeGlobal;",
    "typeof async;",
    "typeof (/* probe */ SomeRuntimeGlobal);",
    "let count = 0; typeof SomeRuntimeGlobal\n++count;",
  ]) {
    assert.equal(firstUndeclaredIdentifier(source), undefined, source);
  }
});

test("static scope reports unresolved references outside bare typeof operands", () => {
  for (const [source, name, line = 1] of [
    ["const fn = value => value; typeof fn(missingVar);", "missingVar"],
    ["typeof missingObj.prop;", "missingObj"],
    ["typeof missingObj?.prop;", "missingObj"],
    ["typeof (missingObj.prop);", "missingObj"],
    ["typeof (missingObj).prop;", "missingObj"],
    ["const idx = 0; typeof missingArr[idx];", "missingArr"],
    ["const arr = []; typeof arr[missingIdx];", "missingIdx"],
    ["typeof missingFn();", "missingFn"],
    ["typeof missingTag`x`;", "missingTag"],
    ["typeof missingVar++;", "missingVar"],
    ["typeof !missingVar;", "missingVar"],
    ["typeof (missingVar + 1);", "missingVar"],
    ["typeof (missingVar = 1);", "missingVar"],
    ["typeof (missingVar = 1, missingVar);", "missingVar"],
    ["const ok = 0; typeof (ok, missingVar);", "missingVar"],
    ["typeof (x => missingVar);", "missingVar"],
    ["typeof async();", "async"],
    ["typeof [missingVar];", "missingVar"],
    ["typeof SomeRuntimeGlobal;\nSomeRuntimeGlobal;", "SomeRuntimeGlobal", 2],
  ]) {
    assert.deepEqual(firstUndeclaredIdentifier(source), { name, line }, source);
  }
});

test("candidate CLI rejects malformed output destinations before auditing", async t => {
  const { repo: cwd, put } = await fixture(t);
  await put("directory/kept.txt", "keep");
  for (const args of [
    ["--out"], ["--out", "--json"], ["--out="], ["--out= "], ["--out=directory"],
    ["--out=missing/report.json"], ["--out=report.json", "--out=other.json"],
  ]) {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8" });
    assert.ifError(result.error);
    assert.equal(result.status, 1, JSON.stringify(args));
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /--out|ENOENT/);
  }
  assert.deepEqual(await readdir(cwd), ["directory"]);
  assert.equal(await readFile(path.join(cwd, "directory/kept.txt"), "utf8"), "keep");
});

test("candidate CLI honors an explicit checkout over its script checkout", async t => {
  const { repo, put } = await fixture(t);
  const git = (...args) => execFileSync("git", [
    "-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgsign=false", ...args,
  ], { cwd: repo, encoding: "utf8", windowsHide: true });
  git("init", "--quiet");
  configureFixtureGit(repo);
  git("commit", "--quiet", "--allow-empty", "-m", "Candidate CLI override fixture");
  const base = git("rev-parse", "HEAD").trim();
  const output = spawnSync(process.execPath, [
    cli, "--repo", repo, "--base", "HEAD", "--json", "--skip-build", "--skip-openspec", "--skip-hermes",
  ], { cwd: root, encoding: "utf8" });
  assert.ifError(output.error);
  assert.deepEqual(JSON.parse(output.stdout).checks[0], { name: "repository", status: "passed", base });

  // Observe the actual CLI subprocess options without depending on installed tools or slow sleeps.
  await put("observe.cjs", `
    const child = require("node:child_process");
    const spawn = child.spawnSync;
    child.spawnSync = (command, args, options) => {
      if (command === "git" && args.includes("--show-toplevel")) console.error("git", options.timeout);
      if (args.includes("validate") && args.includes("--strict")) return { status: 0 };
      if (args[0] !== "scripts/validate-openspec-metadata.mjs") return spawn(command, args, options);
      console.error("metadata", options.timeout, args.slice(1).join(" "));
      if (process.env.METADATA_RESULT === "timeout") return { error: { code: "ETIMEDOUT" } };
      if (process.env.METADATA_RESULT === "invalid") {
        return { status: 1, stderr: Buffer.from("github_issue is required before approval") };
      }
      return { status: 0 };
    };
    require("node:module").syncBuiltinESMExports();
  `);
  for (const [args, outcome, deadline] of [
    [[], "passed", 60000], [["--timeout-ms", "12000"], "timeout", 12000],
    [["--timeout-ms", "90000"], "invalid", 90000], [["--skip-openspec"], "skipped"],
  ]) {
    const result = spawnSync(process.execPath, ["--require", path.join(repo, "observe.cjs"), cli,
      "--repo", repo, "--base", "HEAD", "--json", "--skip-build", "--skip-hermes", ...args],
    { cwd: root, encoding: "utf8", env: { ...process.env, METADATA_RESULT: outcome } });
    assert.ifError(result.error);
    const { checks, failures } = JSON.parse(result.stdout);
    const status = checks.find(row => row.name === "openspec_metadata").status;
    assert.equal(status, ["timeout", "invalid"].includes(outcome) ? "failed" : outcome);
    assert.ok(result.stderr.includes("git " + (args.includes("--timeout-ms") ? deadline : 20000)));
    if (outcome === "skipped") assert.doesNotMatch(result.stderr, /metadata /);
    else assert.ok(result.stderr.includes("metadata " + deadline + " --require-issue"), result.stderr);
    const failure = failures.find(row => row.check === "openspec_metadata");
    if (outcome === "timeout") assert.match(failure.message, /timed out after 12000 ms/);
    if (outcome === "invalid") assert.match(failure.message, /github_issue is required/);
  }

  await put("nested/file.txt", "fixture");
  const nested = spawnSync(process.execPath, [cli, "--json", "--repo", path.join(repo, "nested")],
    { cwd: root, encoding: "utf8" });
  assert.equal(nested.status, 1, nested.stderr);
  assert.match(JSON.parse(nested.stdout).failures[0].message, /Git worktree root/);
});

test("candidate CLI rejects invalid repository overrides before auditing", async t => {
  const { repo, put } = await fixture(t);
  await put("file.txt", "fixture");
  // Stop Git discovery even when the fixture lives inside another checkout.
  await put(".git", "gitdir: ./missing-git-dir\n");
  for (const [invalid, message] of [
    ["", /existing directory/],
    ["missing", /existing directory/],
    ["file.txt", /existing directory/],
    [".", /not a git repository|does not point to a valid repository/i],
  ]) {
    const result = spawnSync(process.execPath, [cli, "--json", `--repo=${invalid}`],
      { cwd: repo, encoding: "utf8" });
    assert.equal(result.status, 1, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.ok, false);
    assert.deepEqual(report.checks, [{ name: "repository", status: "failed" }]);
    assert.match(report.failures[0].message, message);
  }
  const missing = spawnSync(process.execPath, [cli, "--repo"], { cwd: repo, encoding: "utf8" });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /--repo/);
});

function report() {
  const failures = [];
  const warnings = [];
  return { failures, warnings, fail: value => failures.push(value), warn: value => warnings.push(value), record() {} };
}

const semanticDeltaPath = "openspec/changes/active/specs/example/spec.md";
const requirement = text => "### Requirement: Maintain protection\n" + text;
const currentSpec = text => "## Requirements\n\n" + requirement(text);
const modifiedSpec = text => "## MODIFIED Requirements\n\n" + requirement(text);

function semanticFailures(before, after, newline = "\n") {
  const result = report();
  checkModifiedSpecSemantics(currentSpec(before).replaceAll("\n", newline),
    modifiedSpec(after).replaceAll("\n", newline), semanticDeltaPath, result);
  return result.failures.map(message => {
    const prefix = semanticDeltaPath + ": Maintain protection: ";
    assert.ok(message.startsWith(prefix), message);
    return message.slice(prefix.length);
  });
}

test("candidate gate re-exports the standalone semantic lint function", () => {
  assert.strictEqual(checkModifiedSpecSemantics, directLint);
});

test("modified specs require exact scenario names or explicit removal annotations", () => {
  const keep = "#### Scenario: Keep stability\n- THEN the state stays intact.\n";
  const remove = "#### Scenario: Retire obsolete case\n- THEN return.\n";
  const annotation = "<!-- drop-scenario: Retire obsolete case -->";
  assert.deepEqual(semanticFailures(keep + remove, keep), ["Dropped scenario: Retire obsolete case"]);
  assert.deepEqual(semanticFailures(keep + remove, keep + annotation), []);
  assert.deepEqual(semanticFailures(keep + remove, keep + "~~~~md\n" + annotation + "\n~~~\n" + remove + "~~~~\n"),
    ["Dropped scenario: Retire obsolete case"]);
  assert.deepEqual(semanticFailures(keep + "~~~md\n" + remove + "~~~\n", keep), []);
  for (const newline of ["\r\n", "\r"]) {
    assert.deepEqual(semanticFailures(keep + remove, keep, newline), ["Dropped scenario: Retire obsolete case"]);
  }
});

test("modified specs detect a matching lower bound within the original cadence scope", () => {
  for (const [upper, lower, value] of [
    ["30 minutes", ">= 30 minutes", "30m"],
    ["30min", ">=30min", "30m"],
    ["30m", "≥30m", "30m"],
    ["30 m", "≥ 30m", "30m"],
    ["30 minutes", ">=30m", "30m"],
    ["30", "≥ 30", "30"],
  ]) {
    const scenario = "#### Scenario: Observe\n";
    assert.deepEqual(semanticFailures(scenario + "- THEN check at least every " + upper + ".",
      scenario + "- THEN check " + lower + "."), ["Cadence inversion: " + value]);
    assert.deepEqual(semanticFailures("Check at least every " + upper + ".", "Check " + lower + "."),
      ["Cadence inversion: " + value]);
  }
  const before = "Check at least every 30 minutes.\n#### Scenario: Wait\n- THEN wait.";
  assert.deepEqual(semanticFailures(before, "#### Scenario: Wait\n- THEN wait ≥30m."), ["Cadence inversion: 30m"]);
  assert.deepEqual(semanticFailures("#### Scenario: Observe\n- THEN check at least\n  every 30 minutes.",
    "#### Scenario: Observe\n- THEN check ≥30m."), ["Cadence inversion: 30m"]);
  for (const after of [
    "Check at least every 30 minutes.\n#### Scenario: Wait\n- THEN wait >=30 minutes.",
    "Check at least every 30 minutes and require an independent sample >=30 minutes.\n#### Scenario: Wait\n- THEN wait.",
    "Check >=30 hours.\n#### Scenario: Wait\n- THEN wait.",
    "Check ≥45 minutes.\n#### Scenario: Wait\n- THEN wait.",
  ]) assert.deepEqual(semanticFailures(before, after), []);
});

test("modified specs detect newly merged literals and allow unchanged or unsupported spans", () => {
  const before = 'Use `--foo` or `--bar`, `cmd1` or `cmd2`. Use `a` via `b`. Keep `x or y`.';
  assert.deepEqual(semanticFailures(before, 'Use `--foo or --bar`, `cmd1 or cmd2`, `a via b`, and `x or y`.'), [
    'Merged literal span: `--foo or --bar`', 'Merged literal span: `cmd1 or cmd2`', 'Merged literal span: `a via b`',
  ]);
  assert.deepEqual(semanticFailures(before, 'Keep `x or y`. Add `foo or invented` and ``a via b``.'), []);
  assert.deepEqual(semanticFailures(before, 'Use `--foo` or `--bar`, `cmd1` or `cmd2`, and `a` via `b`.'), []);
  assert.deepEqual(semanticFailures(before, 'Use `a or a`.'), []);
  assert.deepEqual(semanticFailures('Use cmd1 or cmd2.', 'Use `cmd1 or cmd2`.'), []);
});

test("modified specs reject conflation that loses the distinct uncertain outcome", () => {
  const before = "Absent entries may be created. An uncertain read SHALL keep the prior record intact.";
  for (const states of [
    "absent/uncertain", "missing/uncertain", "absent or uncertain", "missing or uncertain",
    "uncertain/absent", "uncertain/missing", "uncertain or absent", "uncertain or missing",
  ]) {
    const after = "For " + states + " entries, create a record.";
    assert.deepEqual(semanticFailures(before, after), ["Fail-closed conflation: distinct uncertain outcome lost"], states);
    assert.deepEqual(semanticFailures(before, after + " On an uncertain read, refuse the write."), [], states);
  }
  assert.deepEqual(semanticFailures("For absent or uncertain entries, keep the record intact.",
    "For absent/uncertain entries, keep the record intact."), []);
  assert.deepEqual(semanticFailures(before, "On an uncertain read, preserve the current record. Absent entries may be created."), []);
});

test("archived modified specs replay cleanly against comparable current requirements", async t => {
  const archive = path.join(root, "openspec/changes/archive");
  const deltas = readdirSync(archive, { recursive: true })
    .filter(file => /^[^/\\]+[/\\]specs[/\\][^/\\]+[/\\]spec\.md$/.test(file)).sort();
  const requirements = text => {
    const parts = text.split(/^### Requirement:[ \t]*(.+)$/gm);
    const blocks = new Map();
    for (let i = 1; i < parts.length; i += 2) blocks.set(parts[i].trim(), parts[i + 1]);
    return blocks;
  };
  const scenarios = text => [...text.matchAll(/^#### Scenario:[ \t]*(.+)$/gm)].map(([, name]) => name.trim());
  const readSpec = async file => readFile(path.join(root, "openspec/specs", file, "spec.md"), "utf8")
    .catch(error => { if (error.code !== "ENOENT") throw error; });
  const capability = file => path.basename(path.dirname(file));
  const [sources, bases] = await Promise.all([
    Promise.all(deltas.map(async file => [file, await readFile(path.join(archive, file), "utf8")])),
    Promise.all([...new Set(deltas.map(capability))].map(async name => {
      const base = await readSpec(name);
      return [name, base && requirements(base)];
    })),
  ]);
  const current = new Map(bases);
  const result = report();
  let replays = 0;
  let lintMs = 0;
  for (const [file, delta] of sources) {
    const modified = delta.split(/^## MODIFIED Requirements[ \t]*$/m)[1]?.split(/^## /m)[0];
    if (!modified) continue;
    const spec = current.get(capability(file));
    const blocks = requirements(modified);
    // Current specs can contain scenarios added after the archive was written.
    // Replay deltas whose modified requirements still cover the current scenarios.
    if (!spec || !blocks.size || [...blocks].some(([name, body]) => {
      const base = spec.get(name);
      const names = new Set(scenarios(body));
      return base === undefined || scenarios(base).some(scenario => !names.has(scenario) &&
        !body.includes("<!-- drop-scenario: " + scenario + " -->"));
    })) continue;
    const base = "## Requirements\n\n" + [...blocks.keys()]
      .map(name => `### Requirement: ${name}${spec.get(name)}`).join("\n");
    const start = performance.now();
    // Historical deltas may predate formatting repairs in the current specs.
    checkModifiedSpecSemantics(base, delta, file, { fail: result.fail, formatting: false });
    lintMs += performance.now() - start;
    replays++;
  }
  assert.ok(replays > 0, "Expected comparable archived modified delta specs");
  assert.deepEqual(result.failures, []);
  assert.ok(lintMs < 500, `Archived delta lint took ${lintMs.toFixed(1)} ms (expected under 500 ms)`);
  t.diagnostic(`Replayed ${replays} archived modified delta specs in ${lintMs.toFixed(1)} ms of pure lint time`);
});

test("candidate gate rejects a semantic regression in an active modified delta", async t => {
  const { repo, put } = await fixture(t);
  const scenario = "#### Scenario: Observe\n- THEN check at least every 30m.";
  await put("openspec/specs/example/spec.md", currentSpec(scenario));
  execFileSync("git", ["init", "--quiet"], { cwd: repo });
  configureFixtureGit(repo);
  execFileSync("git", ["-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgsign=false", "commit", "--quiet", "--allow-empty", "-m", "Base"], { cwd: repo });
  const check = () => checkCandidate({ repo, base: "HEAD", skipBuild: true, skipOpenspec: true, skipHermes: true });

  await put(semanticDeltaPath, modifiedSpec(scenario.replace("at least every 30m", "≥30m")));
  const rejected = await check();
  assert.equal(rejected.checks.find(({ name }) => name === "archive_projection")?.status, "failed");
  assert.deepEqual(rejected.failures.filter(({ check }) => check === "archive_projection"), [{
    check: "archive_projection", message: semanticDeltaPath + ": Maintain protection: Cadence inversion: 30m",
  }]);

  await put(semanticDeltaPath, modifiedSpec(scenario.replace("check", "verify")));
  const accepted = await check();
  assert.equal(accepted.checks.find(({ name }) => name === "archive_projection")?.status, "passed");
});

test("archive projection replaces and removes whole blocks and measures UTF-8 bytes", async t => {
  const { repo, put } = await fixture(t);
  const prefix = "# Example\n\n## Purpose\n\nA current spec.\n\n## Requirements\n\n";
  const keep = "### Requirement: Keep\nThe system SHALL keep it.";
  const replace = "### Requirement: Replace\nThe system SHALL replace café.\n\n~~~md\n## REMOVED Requirements\n### Requirement: Keep\n~~~";
  const add = "### Requirement: Add\nThe system SHALL add it.";
  const spec = "openspec/specs/example/spec.md";
  const active = "openspec/changes/active/specs/example/spec.md";
  const delta = "## ADDED Requirements\n\n" + add + "\n\n## MODIFIED Requirements\n\n" + replace +
    "\n\n## REMOVED Requirements\n\n* ### Requirement: Remove\n";
  const current = prefix + keep + "\n\n### Requirement: Replace\nOld.\n\n### Requirement: Remove\n" + "x".repeat(45000) + "\n";
  await put(spec, current);
  await put(active, delta);
  await put("openspec/changes/archive/previous/specs/example/spec.md", "## ADDED Requirements\n" + "ignored".repeat(7000));
  const result = report();
  const records = [];
  result.record = value => records.push(value);
  checkArchiveProjection(repo, result);
  assert.deepEqual(result.failures, []);
  assert.deepEqual(result.warnings, []);
  const expected = prefix + [keep, replace, add].join("\n\n") + "\n";
  assert.deepEqual(records, [{ change: "active", spec, currentBytes: Buffer.byteLength(current),
    projectedBytes: Buffer.byteLength(expected) }]);
  // An early-synced change must retain the exact current bytes, including CRLF.
  const synced = expected.replaceAll("\n", "\r\n");
  await put(spec, synced);
  checkArchiveProjection(repo, result);
  assert.equal(records[1].projectedBytes, Buffer.byteLength(synced));
});

test("archive projection reports a warning at 45,000 bytes and fails above 100,000 bytes", async t => {
  const { repo, put } = await fixture(t);
  const delta = "openspec/changes/active/specs/new-cap/spec.md";
  const heading = "# new-cap Specification\n\n## Purpose\n\nA new capability.\n\n## Requirements\n\n";
  const requirement = "### Requirement: New\nThe system SHALL ";
  for (const [size, warnings, failures] of [[44999, 0, 0], [45000, 1, 0], [100000, 1, 0], [100001, 0, 1]]) {
    const body = requirement + "x".repeat(size - Buffer.byteLength(heading + requirement + "\n"));
    await put(delta, "## Purpose\n\nA new capability.\n\n## ADDED Requirements\n\n" + body + "\n");
    const result = report();
    result.record = ({ projectedBytes }) => assert.equal(projectedBytes, size);
    checkArchiveProjection(repo, result);
    assert.equal(result.warnings.length, warnings);
    assert.equal(result.failures.length, failures);
    for (const message of [...result.warnings, ...result.failures]) assert.match(message, /new-cap\/spec\.md.*after archive/);
  }
});

test("archive projection catches an overflow shared by individually admissible deltas", async t => {
  const { repo, put } = await fixture(t);
  const spec = "openspec/specs/example/spec.md";
  await put(spec, "# Example\n\n## Purpose\n\nExample spec.\n\n## Requirements\n\n" +
    "### Requirement: Base\nThe system SHALL keep " + "x".repeat(40000) + ".\n");
  for (const change of ["first", "second"]) {
    await put(`openspec/changes/${change}/specs/example/spec.md`,
      `## ADDED Requirements\n\n### Requirement: ${change}\nThe system SHALL add ` + "é".repeat(15500) + ".\n");
  }
  const result = report();
  const records = [];
  result.record = value => records.push(value);
  checkArchiveProjection(repo, result);
  assert.equal(result.warnings.length, 2);
  assert.equal(result.failures.length, 1);
  assert.match(result.failures[0], /^Combined \(first, second\): openspec\/specs\/example\/spec\.md.*100,000-byte cap/);
  assert.equal(records[2].projectedBytes, records[0].projectedBytes + records[1].projectedBytes - records[0].currentBytes);
});

test("archive projection combines only deltas that passed their individual checks", async t => {
  const { repo, put } = await fixture(t);
  const spec = "openspec/specs/example/spec.md";
  await put(spec, "# Example\n\n## Purpose\n\nExample.\n\n## Requirements\n\n" +
    "### Requirement: Base\nThe system SHALL keep the baseline.\n");
  const putDelta = (change, source) => put(`openspec/changes/${change}/specs/example/spec.md`, source);
  const added = (title, body) => `## ADDED Requirements\n\n### Requirement: ${title}\nThe system SHALL ${body}.\n`;
  await putDelta("broken", "## MODIFIED Requirements\n\n### Requirement: Missing\nThe system SHALL fail.\n");
  await putDelta("oversized", added("Too large", "x".repeat(100000)));
  await putDelta("valid-a", added("First", "add one"));
  await putDelta("valid-b", added("Second", "add two"));
  const result = report();
  const records = [];
  result.record = value => records.push(value);
  checkArchiveProjection(repo, result);
  assert.equal(result.failures.length, 2);
  assert.match(result.failures[0], /broken.*Missing/);
  assert.match(result.failures[1], /^oversized:.*100,000-byte cap/);
  assert.ok(records.some(({ change }) => change === "Combined (valid-a, valid-b)"));
});

test("documentation gate reports stale test paths only in active guides", async t => {
  const { repo, put } = await fixture(t);
  const guide = "docs/example.md";
  const missing = "tests/retired.test.mjs";
  await put("README.md", "Run `node --test tests/example.test.mjs`.");
  await put("AGENTS.md", "Run `node --test ./tests/example.test.mjs`.");
  await put(guide, `Run \`node --test ${missing} ${missing}\`.\nSee archive/tests/old.test.mjs.`);
  await put("docs/archive/history.md", "Run `node --test tests/old.test.mjs`.");
  await put("openspec/changes/archive/previous/proposal.md", "Run `node --test tests/old.test.mjs`.");
  await put("tests/example.test.mjs", "");
  const result = report();
  checkDocTestPaths(repo, result);
  assert.deepEqual(result.failures, [`${guide} references missing repository test ${missing}`]);
  await put(missing, "");
  const repaired = report();
  checkDocTestPaths(repo, repaired);
  assert.deepEqual(repaired.failures, []);
});

test("relative documentation links use the referencing guide's directory", async t => {
  const { repo, put } = await fixture(t);
  const guide = "docs/example.md";
  await put(guide, "[local](./tests/local.test.mjs) [root](../tests/root.test.mjs) [missing](./tests/root.test.mjs)");
  await put("docs/tests/local.test.mjs", "");
  await put("tests/root.test.mjs", "");
  const result = report();
  checkDocTestPaths(repo, result);
  assert.deepEqual(result.failures, [`${guide} references missing repository test docs/tests/root.test.mjs`]);
});

test("native matrix checks publishing pins and hardening coverage independently", async t => {
  const { repo, put } = await fixture(t);
  const files = [".github/workflows/ci.yml", "tests/publishing.test.mjs", "tests/workflow-hardening.test.mjs"];
  const [ci, publishing, hardening] = await Promise.all(files.map(file => readFile(path.join(root, file), "utf8")));
  await Promise.all(files.map((file, index) => put(file, [ci, publishing, hardening][index])));
  const matching = report();
  checkMatrixParity(repo, matching);
  assert.deepEqual(matching.failures, []);
  const multiline = report();
  await put(files[1], publishing
    .replace("assert.deepEqual([...new Set(native", "assert.deepEqual(\n    [...new Set(\n      native")
    .replace('"ubuntu-latest", "macos-latest", "windows-latest"]);', '"ubuntu-latest",\n "macos-latest",\n "windows-latest",\n ],\n);')
    .replaceAll("Shards.map(({ shard, total_shards })", "Shards.map(\n  ({ shard,\n total_shards, })")
    .replaceAll("], [", "],\n ["));
  await put(files[2], hardening.replace('of [["ubuntu-latest", "linux"],',
    'of [\n  ["ubuntu-latest",\n "linux",],\n').replace('"win32"]])', '"win32"],\n])'));
  checkMatrixParity(repo, multiline);
  assert.deepEqual(multiline.failures, []);
  const quoted = report();
  const fakePin = 'assert.deepEqual(macosShards.map(({ shard, total_shards }) => [shard, total_shards]), [[99, 99]]);';
  const noise = [
    '// a stray " followed by a plausible assertion: ' + fakePin,
    '/* another " followed by: ' + fakePin + ' */',
    "const singleQuoted = 'a stray \"';",
    'const template = `a stray " followed by ' + fakePin + ' ${`nested "`}`;',
  ].join("\n") + "\n";
  await put(files[1], noise + publishing.replaceAll(/"(ubuntu-latest|macos-latest|windows-latest)"/g, "'$1'"));
  await put(files[2], noise + hardening);
  checkMatrixParity(repo, quoted);
  assert.deepEqual(quoted.failures, []);
  await put(files[2], hardening);
  // A stale publishing expectation can disagree even when matrix coverage is complete.
  await put(files[1], publishing.replace(/(\[\[1, )\d+/g, "$199"));
  const stale = report();
  checkMatrixParity(repo, stale);
  assert.ok(stale.failures.some(message => /publishing\.test/.test(message)));
  assert.ok(stale.failures.every(message => !/workflow-hardening/.test(message)));
  await put(files[1], publishing);
  await put(files[0], ci.replace(/(os: windows-latest, shard:) 2,/, "$1 1,"));
  const duplicate = report();
  checkMatrixParity(repo, duplicate);
  assert.ok(duplicate.failures.includes(".github/workflows/ci.yml windows-latest shards do not provide full, unique coverage"));
  for (const count of [2, 4]) {
    const pairs = Array.from({ length: count }, (_, index) => [index + 1, count]);
    const legacyMacMatrix = ci.replace(/^([ \t]*)- \{ os: macos-latest, .* \}$/m,
      (_, indent) => pairs.map(([shard, total]) =>
        `${indent}- { os: macos-latest, shard: ${shard}, total_shards: ${total}, label: "macos-latest (${shard}/${total})" }`).join("\n"));
    await put(files[0], legacyMacMatrix);
    await put(files[1], publishing.replace("[[1, 1]]", JSON.stringify(pairs)));
    const legacyMac = report();
    checkMatrixParity(repo, legacyMac);
    assert.deepEqual(legacyMac.failures, [".github/workflows/ci.yml must schedule one macos-latest job"]);
  }
});

test("native matrix requires eight Windows shards even when publishing agrees", async t => {
  const { repo, put } = await fixture(t);
  const [ciFile, publishingFile, hardeningFile] = [
    ".github/workflows/ci.yml", "tests/publishing.test.mjs", "tests/workflow-hardening.test.mjs",
  ];
  const [ci, publishing, hardening] = await Promise.all(
    [ciFile, publishingFile, hardeningFile].map(file => readFile(path.join(root, file), "utf8")),
  );
  await put(hardeningFile, hardening);
  for (const count of [4, 6]) {
    const windowsRow = /^.*os: windows-latest, shard: (\d+),.*\r?\n/gm;
    await put(ciFile, ci.replace(windowsRow, (row, shard) =>
      Number(shard) > count ? "" : row.replace("total_shards: 8", `total_shards: ${count}`)
        .replace("/8)", `/${count})`)));
    const pairs = Array.from({ length: count }, (_, index) => [index + 1, count]);
    await put(publishingFile, publishing.replace(/\[\[1, 8\].*?\]\]/, JSON.stringify(pairs)));
    const result = report();
    checkMatrixParity(repo, result);
    assert.deepEqual(result.failures, [`${ciFile} must schedule eight windows-latest shards`]);
  }
});

test("candidate preflight reports dynamic filesystem sinks across Git change states", async t => {
  const { repo, put } = await fixture(t);
  const git = (...args) => execFileSync("git", [
    "-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgsign=false", ...args,
  ], { cwd: repo, windowsHide: true });
  const baseline = 'import fs from "node:fs";\nfs.readFileSync(dynamicPath);\n';
  const distribution = "scripts/build-distribution.mjs";
  const legacy = baseline + "fs.openSync(path.join(\n  root, oldName));\n" +
    "fs.appendFile(oldPath, data, done);\nfs.appendFileSync(oldPath, data);\nfs.createWriteStream(oldPath);\n";
  await put(distribution, legacy);
  await put("scripts/legacy.mjs", baseline);
  const metadata = "scripts/validate-openspec-metadata.mjs";
  const original = 'import { readFile, writeFile } from "node:fs/promises";\nawait readFile(oldPath);\n';
  await put(metadata, original);
  await put("scripts/removed.mjs", baseline);
  git("init", "--quiet");
  configureFixtureGit(repo);
  git("add", ".");
  git("commit", "--quiet", "-m", "Base");
  const base = git("rev-parse", "HEAD").toString().trim();
  await put("scripts/legacy.mjs", baseline + "const unrelated = true;\n");
  await put(metadata, original.replace("oldPath", "dynamicPath") + "await writeFile(dynamicPath, data);\n");
  await put("scripts/committed.mjs", 'import { readFileSync as read } from "node:fs";\nread(dynamicPath);\n');
  git("add", "scripts/committed.mjs");
  git("commit", "--quiet", "-m", "Candidate");
  await put("scripts/staged.mjs", 'import { writeFile } from "node:fs/promises";\nawait writeFile(dynamicPath, data);\n');
  git("add", "scripts/staged.mjs");
  await put("scripts/unstaged.mjs", 'import * as fs from "fs";\nfs.promises.appendFile(dynamicPath, data);\n');
  git("add", "--intent-to-add", "scripts/unstaged.mjs");
  await put("scripts/untracked.mjs", 'import fs from "node:fs";\nfs["openSync"](dynamicPath);\n');
  await put("scripts/template.mjs", [
    'import fs from "node:fs";',
    'const note = `outer ${`inner` +',
    '  fs.readFileSync(dynamicPath)',
    '} and ${({ braces: true }).braces}`;',
  ].join("\n"));
  await rm(path.join(repo, "scripts/removed.mjs"));
  await put(distribution, legacy.replace("oldName", "newName") + [
    "fs.appendFile(dynamicPath, data, done);",
    "fs.appendFileSync(dynamicPath, data);",
    "fs.createWriteStream(dynamicPath);",
    'fs.createWriteStream("literal.log");',
    "fs.appendFileSync(2, data);",
  ].join("\n"));
  await put("scripts/check-candidate.mjs", [
    'import fs from "node:fs";',
    'import { readFile as load } from "node:fs/promises";',
    'const pending = files.map(async file => await load(file, "utf8"));',
    'files.forEach(function readEntry(file, options) { fs["readFileSync"]((file), options); });',
    'files.map((descriptor, options = {}) => fs.readFileSync(descriptor, options));',
    'files.map(async (name) => {',
    '  const target = safePath(repo, name);',
    '  if (!inside(repo, target)) throw new Error("outside repository");',
    '  return load(target, "utf8");',
    '});',
    'const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));',
    'readJson(path.join(repo, "config.json"));',
  ].join("\n"));
  await put("scripts/nested/fixture.mjs", baseline);
  await put("scripts/safe.mjs", [
    'import fs, { writeFile as write, readFileSync } from "node:fs";',
    'import { readClosed, writeClosed } from "./guarded.mjs";',
    '// fs.readFileSync(dynamicPath);',
    '/* write(dynamicPath); */',
    'const note = "fs.readFileSync(dynamicPath)";',
    'const expression = /readFileSync(dynamicPath)/;',
    'const noteWithTemplate = `outer ${`fs.readFileSync(dynamicPath)`} fs.readFileSync(dynamicPath)`;',
    'const nested = `outer ${`inner ${({ matches: /}/ }).matches}`} fs.readFileSync(dynamicPath)`;',
    'const andRegex = ready && /readFileSync(dynamicPath)/;',
    'const orRegex = ready || /fs.readFileSync(dynamicPath)/;',
    'switch (value) { case /readFileSync(dynamicPath)/: break; }',
    'fs.createReadStream("relative.txt");',
    'write("output.txt", data);',
    'readFileSync(0); fs.writeFileSync(1, data); fs.appendFileSync(2, data);',
    'fs.writeFileSync(descriptor, data);',
    'await readClosed(dynamicPath); await writeClosed(dynamicPath, data);',
    'service.writeFile(dynamicPath);',
  ].join("\n"));

  const run = () => checkCandidate({ repo, base, skipBuild: true, skipOpenspec: true, skipHermes: true });
  const before = git("status", "--porcelain=v1", "--untracked-files=all");
  const result = await run();
  assert.equal(result.checks.find(check => check.name === "script_sast_sinks")?.status, "failed");
  assert.deepEqual(result.failures.filter(failure => failure.check === "script_sast_sinks")
    .map(({ message }) => message.split(": ")[0]), [
    `${distribution}:3`, `${distribution}:8`, `${distribution}:9`, `${distribution}:10`,
    "scripts/check-candidate.mjs:3", "scripts/check-candidate.mjs:4", "scripts/check-candidate.mjs:5",
    "scripts/check-candidate.mjs:9", "scripts/check-candidate.mjs:11",
    "scripts/committed.mjs:2", "scripts/legacy.mjs:2", "scripts/staged.mjs:2", "scripts/template.mjs:3",
    "scripts/unstaged.mjs:2", "scripts/untracked.mjs:2",
    `${metadata}:2`, `${metadata}:3`,
  ]);
  assert.ok(result.failures.some(({ message }) => message.startsWith(`${metadata}:2:`) && message.includes("readClosed/writeClosed")));
  assert.deepEqual(git("status", "--porcelain=v1", "--untracked-files=all"), before);

  await put(metadata, original + "await readClosed(dynamicPath);\n");
  await put(distribution, legacy + "const unrelated = true;\n");
  await put("scripts/legacy.mjs", baseline);
  for (const name of ["check-candidate", "committed", "staged", "template", "unstaged", "untracked"]) {
    await put(`scripts/${name}.mjs`, 'import { readClosed } from "./guarded.mjs";\nawait readClosed(dynamicPath);\n');
  }
  assert.equal((await run()).checks.find(check => check.name === "script_sast_sinks")?.status, "passed");

  await put("scripts/oversized.mjs", " ".repeat(120_001));
  // Git reports the tracked script as removed, but a directory now occupies its path.
  await rm(path.join(repo, "scripts/committed.mjs"));
  await mkdir(path.join(repo, "scripts/committed.mjs"));
  const messages = (await run()).failures.filter(({ check }) => check === "script_sast_sinks")
    .map(({ message }) => message);
  assert.equal(messages.length, 2);
  assert.match(messages[0], /^scripts\/committed\.mjs: .*regular file/);
  assert.doesNotMatch(messages[0], /\(limit \d+ bytes\)/);
  assert.match(messages[1], /^scripts\/oversized\.mjs: .*\(limit 120000 bytes\)$/);
});

test("sink inspection includes prohibited calls after byte 55,000", () => {
  const failures = [];
  const source = 'import { readFileSync } from "node:fs";\n' + " ".repeat(56_000) +
    "\nreadFileSync(dynamicPath);\n";
  directSinkLint(source, "scripts/long.mjs", message => failures.push(message));
  assert.equal(Buffer.byteLength(source) > 55_000, true);
  assert.equal(limits.scriptInspectionMaxBytes, limits.scriptMaxBytes);
  assert.equal(failures.length, 1);
  assert.match(failures[0], /dynamic path/);
});

test("callback reads pass the sink check across the current root script inventory", async () => {
  const scripts = path.join(root, "scripts");
  const messages = [];
  for (const name of (await readdir(scripts)).filter(name => name.endsWith(".mjs"))) {
    lintScriptSinks(await readFile(path.join(scripts, name), "utf8"), `scripts/${name}`,
      message => messages.push(message), true);
  }
  assert.deepEqual(messages, []);
});

test("release manifest read exemption covers only its original call", async t => {
  const { repo, put } = await fixture(t);
  const git = (...args) => execFileSync("git", [
    "-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgsign=false", ...args,
  ], { cwd: repo, windowsHide: true });
  git("init", "--quiet");
  configureFixtureGit(repo);
  const script = "scripts/build-release-notes.mjs";
  const helper = '  const readJson = async (file) => JSON.parse(await readFile(file, "utf8"));';
  const releaseSource = await readFile(path.join(root, script), "utf8");
  for (const decoy of [`/*\n${helper}\n*/`, `const note = \`\n${helper}\n\`;`]) {
    const messages = [];
    lintScriptSinks(`${decoy}\n${releaseSource}`, script, message => messages.push(message), true);
    assert.deepEqual(messages, []);
  }
  const sameLine = releaseSource.replace(helper, `${helper} { ${helper} }`);
  const messages = [];
  lintScriptSinks(sameLine, script, message => messages.push(message), true);
  assert.equal(messages.length, 1);
  assert.match(messages[0], /^scripts\/build-release-notes\.mjs:\d+: readFile uses a dynamic path\./);

  await put(script, releaseSource);
  git("add", script);
  git("commit", "--quiet", "-m", "Base");
  await put(script, releaseSource + "\n// Unrelated edit\n");
  const run = () => checkCandidate({ repo, base: "HEAD", skipBuild: true, skipOpenspec: true, skipHermes: true });
  assert.equal((await run()).checks.find(check => check.name === "script_sast_sinks")?.status, "passed");

  await put(script, releaseSource + '\nimport { readFileSync } from "node:fs";\nconst readJson = (x) => readFileSync(x);\n');
  const result = await run();
  assert.equal(result.checks.find(check => check.name === "script_sast_sinks")?.status, "failed");
  const failures = result.failures.filter(({ check }) => check === "script_sast_sinks");
  assert.equal(failures.length, 1);
  assert.match(failures[0].message, /^scripts\/build-release-notes\.mjs:\d+: readFileSync uses a dynamic path\./);
});

test("sink check follows assigned and returned arrows and their destructured bindings", () => {
  const source = [
    'import fs from "node:fs";',
    'import { readFile as load } from "node:fs/promises";',
    'const readJson = (file) => fs.readFileSync(file);',
    'function reader() { return ({ file }) => load(file); }',
    'const nested = ({ entry: [file = fallback] }) => load(file);',
    'const readFirst = (...paths) => load(paths[0]);',
    'const spread = (...paths) => load(...paths);',
    'const { reader: raw } = { reader: ({ path: file, ...rest }) => load(file ?? rest.file) };',
    'const safe = ({ file }) => {',
    '  const target = safePath(repo, file);',
    '  if (!inside(repo, target)) throw new Error("outside repository");',
    '  return load(target);',
    '};',
    'const renamed = ({ file: other }) => load("literal.json");',
    'const descriptors = (file) => fs.readFileSync(0);',
  ].join("\n");
  const messages = [];
  lintScriptSinks(source, "scripts/check-candidate.mjs", message => messages.push(message), true);
  assert.deepEqual(messages.map(message => Number(message.split(":")[1])), [3, 4, 5, 6, 7, 8]);
});

test("base diff rejects same-capability active and current spec edits and admits archive moves", async t => {
  const { repo, put } = await fixture(t);
  const git = (...args) => execFileSync("git", [
    "-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgsign=false", ...args,
  ], { cwd: repo, encoding: "utf8", windowsHide: true });
  const current = "openspec/specs/shared/spec.md";
  const delta = "openspec/changes/active/specs/shared/spec.md";
  const previous = "openspec/changes/previous/specs/archived/spec.md";
  const archived = path.join(repo, "openspec/changes/archive/previous");
  await put(current, "Current spec");
  await put(previous, "Archived delta");
  await put("openspec/specs/archived/spec.md", "Current archive capability");
  git("init", "--quiet");
  configureFixtureGit(repo);
  git("add", ".");
  git("commit", "--quiet", "-m", "Base");
  const base = git("rev-parse", "HEAD").trim();
  const run = async () => (await checkCandidate({ repo, base, skipBuild: true, skipOpenspec: true, skipHermes: true }))
    .failures.filter(({ check }) => check === "main_spec_edits").map(({ message }) => message);
  const rejection = [`${current} was edited alongside active delta ${delta}. Apply active deltas through OpenSpec archive.`];

  await put(current, "Edited current spec");
  await put("openspec/changes/other/specs/different/spec.md", "Unrelated active delta");
  assert.deepEqual(await run(), []);
  await put(delta, "New active delta");
  assert.deepEqual(await run(), rejection);
  git("add", current, delta);
  assert.deepEqual(await run(), rejection);
  git("commit", "--quiet", "-m", "Direct edit and delta");
  assert.deepEqual(await run(), rejection);

  await put(current, "Current spec");
  await mkdir(path.dirname(archived), { recursive: true });
  await rename(path.join(repo, "openspec/changes/previous"), archived);
  await put("openspec/specs/archived/spec.md", "Promoted archive capability");
  assert.deepEqual(await run(), []);
  git("add", "-A");
  git("commit", "--quiet", "-m", "Archive and restore shared current spec");
  assert.deepEqual(await run(), []);
});

test("Pages parity source passes the sink check and a direct dynamic read fails", async t => {
  const { repo, put } = await fixture(t);
  const git = (...args) => execFileSync("git", [
    "-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgsign=false", ...args,
  ], { cwd: repo, encoding: "utf8", windowsHide: true });
  git("init", "--quiet");
  configureFixtureGit(repo);
  git("commit", "--quiet", "--allow-empty", "-m", "Base");
  const run = () => checkCandidate({ repo, base: "HEAD", skipBuild: true, skipOpenspec: true, skipHermes: true });
  const script = "scripts/verify-pages-parity.mjs";
  const source = await readFile(path.join(root, script), "utf8");
  await put(script, source);
  assert.equal((await run()).checks.find(check => check.name === "script_sast_sinks")?.status, "passed");

  await put(script, source + '\nimport fs from "node:fs/promises";\nawait fs.readFile(directory);\n');
  const result = await run();
  assert.equal(result.checks.find(check => check.name === "script_sast_sinks")?.status, "failed");
  const failures = result.failures.filter(({ check }) => check === "script_sast_sinks");
  assert.equal(failures.length, 1);
  assert.match(failures[0].message, /^scripts\/verify-pages-parity\.mjs:\d+: readFile uses a dynamic path\./);
});

test("SKILL.md caps count UTF-8 bytes uniformly across packages", async t => {
  const { repo, put } = await fixture(t);
  const putSkill = async (name, size) => {
    const file = `skills/workflows/${name}/SKILL.md`;
    const start = `---\nname: ${name}\ndescription: Fixture.\nversion: 1.0.0\n---\nCafé\n`;
    await put(file, start + "x".repeat(size - Buffer.byteLength(start)));
    return file;
  };
  for (const [name, size, outcome] of [
    ["example", 24_000, "warn"],
    ["example", 20_399, "pass"],
    ["example", 20_400, "warn"],
    ["openspec-delivery", 20_399, "pass"],
    ["example", 24_001, "fail"],
    ["openspec-delivery", 24_000, "warn"],
    ["openspec-delivery", 24_001, "fail"],
  ]) {
    const file = await putSkill(name, size);
    const paired = name === "example" && size === limits.skillMdMaxBytes;
    if (paired) await putSkill("openspec-delivery", 16_000);
    const result = report();
    const packages = await discoverSkillPackages({ root: repo });
    if (paired) assert.ok(packages.some(pkg => pkg.name === "openspec-delivery"));
    await inspectPackages(repo, paired ? packages : packages.filter(pkg => pkg.name === name), result);
    const message = `${file}: ${size}/${limits.skillMdMaxBytes} bytes`;
    assert.deepEqual(result.warnings, outcome === "warn" ? [message] : []);
    assert.deepEqual(result.failures, outcome === "fail" ? [message] : []);
  }
});

test("skill lines include frontmatter and an unterminated last line", async t => {
  const { repo, put } = await fixture(t);
  const file = "skills/workflows/example/SKILL.md";
  for (const lines of [499, 500, 501]) {
    const header = "---\r\nname: example\r\ndescription: Fixture.\r\nversion: 1.0.0\r\n---\r\n";
    await put(file, header + "x\r\n".repeat(lines - 6) + (lines === 500 ? "x\r\n" : "x"));
    const result = report();
    const records = [];
    result.record = value => records.push(value);
    await inspectPackages(repo, await discoverSkillPackages({ root: repo }), result);
    assert.equal(records[0].skillMdLines, lines);
    const message = file + ": " + lines + "/" + limits.skillMdMaxLines + " lines";
    assert.deepEqual(result.warnings, lines === 500 ? [message] : []);
    assert.deepEqual(result.failures, lines > 500 ? [message] : []);
  }
});

test("package checks enforce file, character and byte boundaries and resolve transitive loads", async t => {
  const { repo, put } = await fixture(t);
  const reviewer = "skills/agents/autonomous-implementation-review";
  const companion = "skills/agents/another-skill";
  const wiki = "skills/operations/wiki-delivery-sync";
  const header = name => `---\nname: ${name}\ndescription: Candidate fixture.\nversion: 1.0.0\n---\n`;
  const skill = (name, size, body = "") => {
    const start = header(name) + body;
    return start + "x".repeat(size - start.length);
  };
  const adapters = size => '<a id="herdr"></a>' + "x".repeat(size) + '<a id="openspec"></a>';
  await put(reviewer + "/SKILL.md", skill("autonomous-implementation-review", 5800, "Use scripts/start.mjs.\n"));
  await put(reviewer + "/references/terminal-adapters.md", adapters(6499));
  await put(reviewer + "/scripts/start.mjs", 'import "./middle.mjs";\n');
  await put(reviewer + "/scripts/middle.mjs", 'await import("./leaf.mjs");\n');
  await put(reviewer + "/scripts/leaf.mjs", " ".repeat(50000));
  await put(reviewer + "/scripts/record-io.mjs", "export {};\n");
  await put(companion + "/SKILL.md", header("another-skill") + "Description.\n");
  await put(companion + "/scripts/record-io.mjs", "export {};\n");
  await put(wiki + "/SKILL.md", header("wiki-delivery-sync") + "Wiki fixture.\n");
  for (let index = 0; index < 45; index++) await put(wiki + `/assets/file-${index}.txt`, "fixture");
  for (let index = 0; index < 40; index++) await put(reviewer + `/assets/file-${index}.txt`, "fixture");

  const clean = report();
  await inspectPackages(repo, await discoverSkillPackages({ root: repo }), clean);
  assert.deepEqual(clean.failures, []);
  for (const expected of [/46\/150 files/, /50000\/120000 bytes/]) {
    assert.ok(clean.warnings.some(warning => expected.test(warning)), String(expected));
  }

  assert.ok(clean.warnings.some(message => message.startsWith(`${wiki}: 46/150 files `) &&
    message.includes("headroom warning at 46") && /split(?:ting)? by domain/.test(message)), clean.warnings.join("\n"));
  for (let index = 46; index < 151; index++) await put(wiki + `/assets/file-${index}.txt`, "fixture");
  await put(reviewer + "/SKILL.md", skill("autonomous-implementation-review", 6500));
  await put(reviewer + "/references/terminal-adapters.md", adapters(6500) + "\nSee [missing](../scripts/missing-guide.mjs).");
  await put(reviewer + "/scripts/leaf.mjs", " ".repeat(120001));
  await put(reviewer + "/scripts/middle.mjs", 'export{missing}from"./missing-dep.mjs";\n');
  await put(companion + "/scripts/record-io.mjs", "export {};\r\n");
  const broken = report();
  await inspectPackages(repo, await discoverSkillPackages({ root: repo }), broken);
  assert.ok(broken.failures.includes(`${wiki}: 151/150 files`));
  for (const expected of [/151\/150 files/, /120001\/120000 bytes/,
    /missing-guide\.mjs/, /missing-dep\.mjs/, /differs byte-for-byte/]) {
    assert.ok(broken.failures.some(failure => expected.test(failure)), String(expected));
  }
});

test("Delivery preflight limits include unpublished regular files and all script types", async t => {
  const { repo, put } = await fixture(t);
  const delivery = "skills/workflows/openspec-delivery";
  await put(delivery + "/SKILL.md", "---\nname: openspec-delivery\ndescription: Delivery fixture.\nversion: 1.0.0\n---\n\nDelivery fixture.\n");
  await put(delivery + "/scripts/change-guard.mjs", " ".repeat(50_000));
  await put(delivery + "/scripts/probe.py", " ".repeat(50_000));
  for (let index = 0; index < 43; index++) await put(delivery + `/assets/file-${index}.txt`, "fixture");

  const clean = report();
  await inspectPackages(repo, await discoverSkillPackages({ root: repo }), clean);
  assert.deepEqual(clean.failures, []);
  assert.ok(clean.warnings.some(warning => warning.startsWith(`${delivery}: 46/150 files `) &&
    warning.includes("headroom warning at 46") && /split(?:ting)? by domain/.test(warning)), clean.warnings.join("\n"));

  await put(delivery + "/AGENTS.md", "Repository instructions.");
  for (let index = 43; index < 147; index++) await put(delivery + `/assets/file-${index}.txt`, "fixture");
  await put(delivery + "/scripts/change-guard.mjs", " ".repeat(120_001));
  await put(delivery + "/scripts/probe.py", " ".repeat(120_001));
  const broken = report();
  await inspectPackages(repo, await discoverSkillPackages({ root: repo }), broken);
  assert.deepEqual(broken.failures, [
    `${delivery}: 151/150 files`,
    `${delivery}/scripts/change-guard.mjs: 120001/120000 bytes`,
    `${delivery}/scripts/probe.py: 120001/120000 bytes`,
  ]);
});

test("callback ranges preserve named function expressions in multiline class fields", () => {
  for (const prefix of ["function", "async function"]) {
    const tokens = scriptTokens(`class X { x = ${prefix}\n name(file) { return readFileSync(file); } }`);
    assert.deepEqual(scriptCallbackRanges(tokens, true), [{
      start: tokens.findIndex(token => token.value === prefix.split(" ")[0]),
      body: tokens.findIndex(token => token.value === "return") - 1,
      end: tokens.length - 2,
      parameters: new Set(["file"]),
    }]);
  }
});

test("callback ranges distinguish class field ASI from same-line async modifiers", () => {
  for (const [head, start] of [
    ["y = async\n function", "function"],
    ["y = async\n method", "method"],
    ["async method", "async"],
    ["y = async function", "async"],
  ]) {
    const tokens = scriptTokens(`class X { ${head}(file) { return readFileSync(file); } }`);
    assert.deepEqual(scriptCallbackRanges(tokens, true), [{
      start: tokens.findIndex(token => token.value === start),
      body: tokens.findIndex(token => token.value === "return") - 1,
      end: tokens.length - 2,
      parameters: new Set(["file"]),
    }], head);
  }
});

test("callback ranges exclude member access from the for-of brace heuristic", () => {
  // Recovery inputs put a brace immediately after a property inside the loop head.
  for (const access of [".", "?."]) {
    const tokens = scriptTokens(`for (holder${access}of\n{ if (file) { readFileSync(file); } }; ;) {}`);
    assert.deepEqual(scriptCallbackRanges(tokens, true), []);
  }
});

test("candidate preflight blocks added packaged opens and receiver writes across lines", async t => {
  const { repo, put } = await fixture(t);
  const git = (...args) => execFileSync("git", [
    "-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgsign=false", ...args,
  ], { cwd: repo, windowsHide: true });
  const script = "skills/workflows/example/scripts/io.mjs";
  const baseline = [
    'import fs, { promises, openSync as acquire } from "node:fs";',
    'import { open } from "node:fs/promises";',
    'await open(legacy);',
    'await handle.writeFile(previous);',
    'fs.openSync(path.join(',
    '  root, original));',
    '',
  ].join("\n");
  await put(script, baseline);
  git("init", "--quiet");
  configureFixtureGit(repo);
  git("add", ".");
  git("commit", "--quiet", "-m", "Base");
  const run = () => checkCandidate({ repo, base: "HEAD", skipBuild: true, skipOpenspec: true, skipHermes: true });
  const safe = baseline + [
    '// open(file); handle.writeFile(data);',
    'const text = "fs.openSync(file)";',
    'await open("literal"); fs.openSync(0); fs.writeFile(2, data);',
    'await promises.open(`fixed`);',
    '',
  ].join("\n");
  await put(script, safe);
  const sinks = result => result.failures.filter(({ check }) => check === "script_sast_sinks");
  assert.deepEqual(sinks(await run()), []);
  await put(script, safe.replace("original", "changed") + [
    'await open(file, "r");',
    'openSync(path.join(root, name), "r");',
    'await promises.open(',
    '  filePath, "w");',
    'await handle.writeFile(data);',
    'await state.handle',
    '  .writeFile(',
    '    bytes);',
    'acquire("prefix" + suffix);',
  ].join("\n"));
  const result = await run();
  assert.equal(result.checks.find(({ name }) => name === "script_sast_sinks")?.status, "failed");
  assert.deepEqual(sinks(result).map(({ message }) => message.split(" uses")[0]), [
    "5: openSync", "11: open", "12: openSync", "13: open", "15: writeFile", "16: writeFile", "19: openSync",
  ].map(location => script + ":" + location));
});

test("packaged openSync requires explicit read-only no-follow flags from node:fs", () => {
  const imports = 'import { constants, openSync } from "node:fs";';
  const flags = "constants.O_RDONLY | constants.O_NOFOLLOW";
  const call = `openSync(p, ${flags})`;
  function check(body, count, prefix = imports) {
    const failures = [];
    lintScriptSinks(prefix + "\n" + body, "skills/example/scripts/io.mjs",
      message => failures.push(message), false, () => true, assert.fail);
    assert.equal(failures.length, count, prefix + "\n" + body);
  }
  check("openSync(p, constants.O_RDONLY | (constants.O_DIRECTORY || 0) | (constants.O_NOFOLLOW || 0))", 0);
  check("openSync(p, constants.O_RDONLY | (constants.O_NOFOLLOW || 0) | (constants.O_NONBLOCK || 0))", 0);
  check(`openSync(join(dir, file), ${flags} | constants.O_DIRECTORY | constants.O_NONBLOCK)`, 0);
  for (const args of [
    'p', 'p, "r"', 'p, "w"', "p, dynamicFlags", "p, constants.O_RDONLY", "p, constants.O_NOFOLLOW",
    "p, constants.O_RDWR | constants.O_NOFOLLOW", `p, ${flags}, 0o600`, `...paths, ${flags}`,
    `p, ${flags} | 0`, `p, ${flags} | extra`, "p, constants.O_RDONLY || constants.O_NOFOLLOW",
    "p, constants.O_RDONLY | (constants.O_NOFOLLOW || 1)",
    ...["RDWR", "WRONLY", "CREAT", "TRUNC", "APPEND"].map(name => `p, ${flags} | constants.O_${name}`),
  ]) check(`openSync(${args})`, 1);
  check(`open(p, ${flags})`, 1);
  check(`writeFile(p, ${flags})`, 1);
  check(`{ const constants = fake; ${call}; }`, 1);
  check(`(constants) => ${call}`, 1);
  check(`function f() { ${call}; let constants; }`, 1);
  check(call, 1, "");
  check(call, 1, 'import { constants } from "node:fs/promises";');
  check(call, 1, 'import { constants as other } from "node:fs";');
});

test("packaged sink spans include multiline data and closing tokens but skip comments", () => {
  const script = "skills/workflows/example/scripts/io.mjs";
  const source = [
    'const { writeFile } = await import("node:fs/promises");',
    'writeFile(file,',
    '  // unchanged call',
    '  `first',
    'second',
    'last`',
    ');',
    'other();',
  ].join("\n");
  for (const line of [1, 3, 5, 7, 8]) {
    const messages = [];
    lintScriptSinks(source, script, message => messages.push(message), false, added => added === line);
    assert.equal(messages.length, [5, 7].includes(line) ? 1 : 0, `line ${line}`);
  }
});

test("packaged sink checks follow filesystem bindings and edits through the closing parenthesis", async t => {
  assert.equal(lintScriptSinks, directSinkLint);
  const { repo, put } = await fixture(t);
  const script = "skills/workflows/example/scripts/io.mjs";
  const baseline = [
    'import fs, { open as acquire, writeFile } from "node:fs";',
    'const { openSync: o, writeFile: save } = fs;',
    'acquire(resolve(dir, name),',
    '  "r");',
    'writeFile(file,',
    '  encode(data, options),',
    '  callback);',
    'fs.openSync(legacy);',
    '',
  ].join("\n");
  await put(script, baseline);
  const git = (...args) => execFileSync("git", args, { cwd: repo, windowsHide: true });
  git("init", "--quiet");
  configureFixtureGit(repo);
  git("add", ".");
  git("-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "Base");
  const run = () => checkCandidate({ repo, base: "HEAD", skipBuild: true, skipOpenspec: true, skipHermes: true });
  const sinks = result => result.failures.filter(({ check }) => check === "script_sast_sinks");
  assert.deepEqual(sinks(await run()), []);
  await put(script, baseline.replace('"r"', '"w"').replace("encode(data", "encode(bytes") + [
    'writeFile(dynamic, bytes);',
    'o(dynamic);',
    'save(dynamic, bytes);',
    'o(0); save("fixed", bytes); writeFile(2, bytes);',
    '// o(dynamic);',
    'const text = "writeFile(dynamic)";',
    'const { writeFile: unrelated } = service; unrelated(dynamic);',
    'const { promises: { writeFile: w, "open": op } } = fs;',
    'w(dynamic); op(dynamic);',
  ].join("\n"));
  const result = await run();
  assert.equal(result.checks.find(({ name }) => name === "script_sast_sinks")?.status, "failed");
  assert.deepEqual(sinks(result).map(({ message }) => message.split(" uses")[0]), [
    "3: open", "5: writeFile", "9: writeFile", "10: openSync", "11: writeFile",
    "17: writeFile", "17: open",
  ].map(location => script + ":" + location));
});

test("runtime filesystem namespaces expose only supported nested sinks on added lines", () => {
  const script = "skills/workflows/example/scripts/io.mjs";
  for (const [declaration, pattern, alias, expected] of [
    ['const fs = await import("node:fs");', "open: o", "o", 1],
    ['const fs = require("fs");', "writeFile: w", "w", 1],
    ["let fs = (await import('fs/promises'))", "open: o", "o", 1],
    ["var fs = (require('node:fs/promises'))", "writeFile: w", "w", 1],
    ['import fs from "fs";', "constants: { open: o }", "o", 0],
    ['import fs from "fs";', '"constants": { open: o }', "o", 0],
    ['import fs from "fs";', "promises: { writeFile: w }", "w", 1],
    ['import fs from "fs";', '"default": { open: o }', "o", 1],
    ['const fs = require("./service");', "open: o", "o", 0],
  ]) {
    const source = [declaration, "const { " + pattern + " } = fs;", alias + "(dynamic);"].join("\n");
    for (const added of [false, true]) {
      const failures = [];
      lintScriptSinks(source, script, message => failures.push(message), false, line => added && line === 3);
      assert.equal(failures.length, added ? expected : 0, source);
    }
  }
});

test("script_sast_sinks resolves runtime namespaces and aliases at the added call", () => {
  const script = "skills/workflows/example/scripts/io.mjs";
  const open = "const { open: o } = fs; o(dynamic);";
  const runtime = 'const fs = require("node:fs");';
  for (const [source, expected] of [
    ['const fs = await import("node:fs"); ' + open, 1],
    ['const fs = require("fs"); const { writeFile: w } = fs; w(dynamic);', 1],
    [`function a() { ${runtime} { ${open} } }`, 1],
    [`function a() { ${runtime} } function b() { const fs = customObj; ${open} }`, 0],
    [`function a() { ${runtime} } function b() { ${open} }`, 0],
    [`${open} ${runtime}`, 0],
    [`${runtime} { ${open} const fs = customObj; }`, 0],
    [`${runtime} function b(fs) { ${open} }`, 0],
    [`${runtime} { const { fs } = customObj; ${open} }`, 0],
    [`import fs from "node:fs"; { const fs = customObj; ${open} } ${open}`, 1],
    [`${runtime} { const fs = customObj; ${open} } ${open}`, 1],
    [`function a() { ${runtime} ${open} } function b() { const fs = customObj; ${open} }`, 1],
  ]) {
    const failures = [];
    lintScriptSinks(source, script, message => failures.push(message), false, line => line === 1);
    assert.equal(failures.length, expected, source);
  }
});

test("runtime sink lookup distinguishes captured bindings from straight-line TDZ uses", () => {
  const call = "const { writeFile: w } = fs; w(p);";
  const later = 'const fs = require("node:fs");';
  for (const [source, expected] of [
    [`function b(p) { ${call} }\n${later}`, 1],
    [`function a() { function b(p) { ${call} }\n${later} }`, 1],
    [`function b(p) { { ${call} }\n${later} }`, 0],
  ]) {
    const failures = [];
    lintScriptSinks(source, "skills/example/scripts/io.mjs", message => failures.push(message), false, line => line === 1);
    assert.equal(failures.length, expected, source);
  }
});

test("blocking member calls are independent of receiver bindings", () => {
  for (const source of [
    'run(fs => fs.writeFile(p)); const fs = require("fs");',
    'run(fs => { fs.writeFile(p); }); const fs = require("fs");',
    "run(service => service.writeFile(p));",
    'for (;;) { fs.open(p); var fs = require("fs"); }',
  ]) {
    const failures = [];
    lintScriptSinks(source, "skills/example/scripts/io.mjs", message => failures.push(message), false, () => true, assert.fail);
    assert.equal(failures.length, 1, source);
  }
});

test("expression arrows capture later filesystem bindings only within their body", () => {
  const later = 'const fs = require("fs");';
  for (const [body, expected] of [
    ["p => fs['writeFile'](p)", 1],
    ["(a, b) => fs['open'](b)", 1],
    ["async p => fs['open'](p)", 1],
    ["async (p) => await fs['open'](p)", 1],
    ["p => q => wrap(fs['open'](q))", 1],
    ["fs => fs.writeFile(p)", 1],
    ["fs => (({ open: o } = fs), o(p))", 0],
    ["x => (({ open: o } = fs), o(p))", 1],
    ["a => b => (({ writeFile: w } = fs), w(p))", 1],
    ["fs => { const { open: o } = fs; o(p); }", 0],
    ["x => { const { open: o } = fs; o(p); }", 1],
    ["fs => service.fs.writeFile(p)", 1],
    ["p => fs.writeFile(p)", 1],
    ["p => p; fs.writeFile(p)", 1],
    ["(p, fs) => fs['open'](p)", 0],
    ["fs => q => fs['open'](q)", 0],
    ["service => service.writeFile(p)", 1],
    ["p => p\nfs['open'](p)", 0],
    ["p => p; fs['open'](p)", 0],
    ["flag ? p => p : fs['open'](p)", 0],
  ]) {
    const failures = [];
    lintScriptSinks("const f = " + body + "\n" + later, "skills/example/scripts/io.mjs",
      message => failures.push(message), false, () => true, assert.fail);
    assert.equal(failures.length, expected, body);
  }
});

test("loop and catch bindings shadow filesystem namespaces only within their statement", () => {
  const call = "const { open: o } = fs; o(p);";
  for (const [head, inside] of [
    ["for (const fs of list)", false],
    ["for (let fs in obj)", false],
    ["for (let fs = first; fs; fs = next())", false],
    ["for (const { value: fs } of list)", false],
    ["for (const [fs] of list)", false],
    ["try {} catch (fs)", false],
    ["try {} catch ({ cause: fs })", false],
    ["try {} catch ([fs])", false],
    ["try {} catch (err)", true],
    ["for (const item of list)", true],
  ]) {
    const source = `const fs = require("fs"); ${head} {\n${call}\n}\n${call}`;
    const failures = [];
    lintScriptSinks(source, "skills/example/scripts/io.mjs", message => failures.push(message), false, () => true);
    assert.deepEqual(failures.map(message => Number(message.split(":")[1])), inside ? [2, 4] : [4], head);
  }
});

test("braceless loops release bindings after the entire nested statement", () => {
  const fs = 'const fs = require("node:fs");';
  const loop = "for (const a of x)";
  const write = "const { writeFile: w } = fs; w(p);";
  for (const [source, sink] of [
    [`${fs} ${loop} for (const b of y) { use(a, b); } ${write}`, "writeFile"],
    [`${loop} if (cond) { use(a); } else { use(a); } ${fs} ${write}`, "writeFile"],
    [`${fs} ${loop} try { use(a); } catch (e) { use(e); } const { open: o } = fs; o(p);`, "open"],
    [`${fs} ${loop} while (cond) switch (a) { default: break; } ${write}`, "writeFile"],
    [`${fs} ${loop} for await (const b of y) try {} catch {} finally { use(b); } ${write}`, "writeFile"],
    [`${fs} ${loop} do { use(a); } while (cond)\n${write}`, "writeFile"],
    ['const fs = require("fs")\nfor (const fs of l) use(fs)\nconst { open: o } = fs\no(p)', "open"],
    ['const fs = require("fs")\nfor (const fs of l) { const { open: o } = fs; o(p); }', null],
    ['const fs = require("fs")\nfor (const fs of l) use(fs)', null],
    [`${fs} for (const fs of l) use(fs)\n.then(() => { const { open: o } = fs; o(p); })`, null],
    [`${fs} for (const fs of l) await\nuse(() => { const { open: o } = fs; o(p); })`, null],
  ]) {
    const failures = [];
    lintScriptSinks(source, "skills/example/scripts/io.mjs", message => failures.push(message), false, () => true,
      assert.fail);
    assert.equal(failures.length, sink ? 1 : 0, source);
    if (sink) assert.match(failures[0], new RegExp(`: ${sink} uses a dynamic path`), source);
  }
});

test("labeled loop bodies and regex endings release only the completed statement", () => {
  const call = "const { open: o } = fs; o(p);";
  for (const body of [
    "label: for (;;) {}",
    "outer: inner: for (const x of xs) {}",
    "outer: inner: for (;;) use(fs)\n",
    "label: do {} while (cond);",
    "label: do use(fs)\nwhile (cond)\n",
    "label: if (c) a(); else b();",
    "label: if (c) a()\nelse { " + call + " }",
    "label: while (c) switch (x) { default: break; }",
    "label: try {} catch (err) {} finally { " + call + " }",
    "r = /foo/\n",
    "r = /foo/gi\n",
    "r = a /\nb(() => { " + call + " })\n",
    "r = c ? a : b(() => { " + call + " })\n",
  ]) {
    const prefix = 'const fs = require("fs"); for (const fs of l) ' + body;
    const failures = [];
    lintScriptSinks(prefix + " " + call, "skills/example/scripts/io.mjs",
      message => failures.push(message), false, () => true, assert.fail);
    assert.deepEqual(failures.map(message => Number(message.split(":")[1])), [prefix.split("\n").length], body);
  }
});

test("braceless loop aliases respect lexical and function scope", () => {
  for (const [kind, expected] of [["let", 1], ["const", 1], ["var", 0]]) {
    const source = `const { open: o } = require("fs");
      function f() { for (${kind} o of list) o(p);
        o(p);
      }`;
    const failures = [];
    lintScriptSinks(source, "skills/example/scripts/io.mjs", message => failures.push(message), false, () => true);
    assert.equal(failures.length, expected, kind);
    if (expected) assert.match(failures[0], /:3: open/);
  }
});

test("destructured sink aliases require a filesystem source and an added call", () => {
  const script = "skills/workflows/example/scripts/io.mjs";
  for (const [binding, expected] of [
    ['const fs = customObj; const { open: localOpen } = fs;', 0],
    ['import fs from "./service.mjs"; const { open: localOpen } = fs;', 0],
    ['import * as io from "fs"; const { default: { promises: { open: localOpen } } } = io;', 1],
    ['import io from "node:fs/promises"; const { open: localOpen } = io;', 1],
    ['const { open: localOpen } = require("node:fs").promises;', 1],
    ['const { open: localOpen } = (await import("node:fs")).promises;', 1],
  ]) {
    const messages = [];
    lintScriptSinks(binding + "\nlocalOpen(old);\nlocalOpen(dynamic);", script,
      message => messages.push(message), false, line => line === 3);
    assert.equal(messages.length, expected, binding);
  }
});

test("candidate preflight warns only for added packaged script path wrappers", async t => {
  const { repo, put } = await fixture(t);
  const git = (...args) => execFileSync("git", [
    "-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgsign=false", ...args,
  ], { cwd: repo, windowsHide: true });
  const skill = "skills/workflows/example";
  const script = skill + "/scripts/fixture.mjs";
  const baseline = [
    'import fs from "node:fs";',
    'import { readFileSync } from "node:fs";',
    'import { writeFile as write } from "node:fs/promises";',
    'function legacy(file) { return readFileSync(file); }',
    '',
  ].join("\n");
  await put(skill + "/SKILL.md", "---\nname: example\ndescription: Fixture skill.\nversion: 1.0.0\n---\n");
  await put(script, baseline);
  git("init", "--quiet");
  configureFixtureGit(repo);
  git("add", ".");
  git("commit", "--quiet", "-m", "Base");
  const base = git("rev-parse", "HEAD").toString().trim();
  const run = () => checkCandidate({ repo, base, skipBuild: true, skipOpenspec: true, skipHermes: true });
  const sinkWarnings = result => result.warnings.filter(({ check }) => check === "script_sast_sinks");
  assert.deepEqual(sinkWarnings(await run()), []);

  const safeChange = '// Added comment shifts the existing helper.\n' + baseline + [
    'function derived(file) { return readFileSync(file + ".txt"); }',
    'const fixed = file => fs.createReadStream("fixed.txt");',
    'let file = "fixed.txt";',
    'if (file) { readFileSync(file); }',
    'for (file of []) { readFileSync(file); }',
    'while (file) { readFileSync(file); break; }',
    'switch (file) { default: readFileSync(file); }',
    'try {} catch (file) { readFileSync(file); }',
    'for await (file of []) { readFileSync(file); }',
    'function quiet() { if (file) { readFileSync(file); } }',
    '{ void 0; if (file) { readFileSync(file); } }',
    '{ {} if (file) { readFileSync(file); } else if (file) { readFileSync(file); } }',
    'label: { if (file) { readFileSync(file); } }',
    'switch (file) { case "x": { if (file) { readFileSync(file); } } }',
    'class Quiet { static { if (file) { readFileSync(file); } } }',
    'const quietObject = { m() { if (file) { readFileSync(file); } } };',
    'class QuietMethod { x = 1\n  m() { if (file) { readFileSync(file); } } }',
    'const of = file; of\n{ if (file) { readFileSync(file); } }',
    'file.of\n{ if (file) { readFileSync(file); } }',
    'file?.of\n{ if (file) { readFileSync(file); } }',
    '',
  ].join("\n");
  await put(script, safeChange);
  assert.deepEqual(sinkWarnings(await run()), []);

  const firstWrapperLine = safeChange.split("\n").length;
  await put(script, safeChange + [
    'export function read(file) { return readFileSync(file); }',
    'const persist = async (file, value) => write(file, value);',
    'function save(file, value) { fs.writeFileSync(file, value); }',
    'function opened(file) { return fs.promises.open(file); }',
    'const openSync = file => fs.openSync(file);',
    'const stream = file => fs.createReadStream(file);',
    'const reader = { read(file) { return readFileSync(file); },',
    '  async readAsync(file) { return fs.promises.readFile(file); } };',
    'class Loader {',
    '  read(file) { return readFileSync(file); }',
    '  static async load(file) { return fs.promises.readFile(file); }',
    '  get contents() { return readFileSync(file); }',
    '  set contents(file) { fs.writeFileSync(file, ""); }',
    '}',
    'const sym = Symbol();',
    'const methods = { catch(file) { return readFileSync(file); },',
    '  ["read"](file) { return readFileSync(file); },',
    '  async [sym](file) { return readFileSync(file); },',
    '  "readQuoted"(file) { return readFileSync(file); },',
    "  'readSingle'(file) { return readFileSync(file); },",
    '  *readGenerator(file) { yield readFileSync(file); } };',
    'class Methods extends (class {}) {',
    '  if(file) { return readFileSync(file); }',
    '  static async *[sym](file) { yield readFileSync(file); }',
    '  #read(file) { return readFileSync(file); }',
    '  set "quoted"(file) { fs.writeFileSync(file, ""); }',
    '  static marker; while(file) { return readFileSync(file); }',
    '}',
    'const spread = { ...{ if(file) { return readFileSync(file); } } };',
    'for (const k of { [sym](file) { return readFileSync(file); } }) {}',
    // The brace follows < or > for strict comparisons and = for inclusive comparisons.
    '0 < { if(file) { return readFileSync(file); } };',
    '0 < { "k"(file) { return readFileSync(file); } };',
    '0 < { [sym](file) { return readFileSync(file); } };',
    '0 > { if(file) { return readFileSync(file); } };',
    '0 > { "k"(file) { return readFileSync(file); } };',
    '0 > { [sym](file) { return readFileSync(file); } };',
    '0 <= { if(file) { return readFileSync(file); } };',
    '0 >= { if(file) { return readFileSync(file); } };',
    '0 >= { "k"(file) { return readFileSync(file); } };',
    '0 >= { [sym](file) { return readFileSync(file); } };',
    'class FieldASI {',
    '  x = 1',
    '  if(file) { return readFileSync(file); }',
    '  y = 2',
    '  "q"(file) { return readFileSync(file); }',
    '  z',
    '  [sym](file) { return readFileSync(file); }',
    '  w = 3',
    '  async ["read"](file) { return readFileSync(file); }',
    '}',
    'for await (const k of { m(file) { return readFileSync(file); } }) {}',
    'for await (const k of { if(file) { return readFileSync(file); } }) {}',
    'class FieldFunction { x = function',
    '  name(file) { return readFileSync(file); } }',
    'class FieldProperty { x = file?.of',
    '  if(file) { return readFileSync(file); } }',
    'class FieldOfQuoted { y = of',
    '  "k"(file) { return readFileSync(file); } }',
    'class FieldOfComputed { y = of',
    '  [sym](file) { return readFileSync(file); } }',
    'class FieldAsyncQuoted { y = async',
    '  "k"(file) { return readFileSync(file); } }',
    'class FieldAsyncComputed { y = async',
    '  [sym](file) { return readFileSync(file); } }',
    'for await (const k of',
    '  { [sym](file) { return readFileSync(file); } }) {}',
    '',
  ].join("\n"));
  git("add", script);
  git("commit", "--quiet", "-m", "Add wrappers");
  await put(skill + "/scripts/untracked.mjs", 'import { readFile } from "node:fs/promises";\nexport const read = file => readFile(file);\n');

  const result = await run();
  const sinkCheck = result.checks.find(({ name }) => name === "script_sast_sinks");
  assert.equal(sinkCheck?.status, "failed");
  t.diagnostic(`Packaged wrapper sink check took ${sinkCheck.durationMs} ms`);
  const guidance = "Avoid adding dynamic-path filesystem wrappers or use the skill package's validated path or file helper.";
  const expected = [
    [0, "readFileSync"], [2, "writeFileSync"],
    [5, "createReadStream"], [6, "readFileSync"], [7, "readFile"],
    [9, "readFileSync"], [10, "readFile"], [12, "writeFileSync"],
    [15, "readFileSync"], [16, "readFileSync"], [17, "readFileSync"], [18, "readFileSync"],
    [19, "readFileSync"], [20, "readFileSync"], [22, "readFileSync"], [23, "readFileSync"],
    [24, "readFileSync"], [25, "writeFileSync"], [26, "readFileSync"],
    [28, "readFileSync"], [29, "readFileSync"], [30, "readFileSync"], [31, "readFileSync"],
    [32, "readFileSync"], [33, "readFileSync"], [34, "readFileSync"], [35, "readFileSync"],
    [36, "readFileSync"], [37, "readFileSync"], [38, "readFileSync"], [39, "readFileSync"],
    [42, "readFileSync"], [44, "readFileSync"], [46, "readFileSync"], [48, "readFileSync"],
    [50, "readFileSync"], [51, "readFileSync"], [53, "readFileSync"], [55, "readFileSync"],
    [57, "readFileSync"], [59, "readFileSync"], [61, "readFileSync"], [63, "readFileSync"],
    [65, "readFileSync"],
  ].map(([offset, sink]) => `${script}:${firstWrapperLine + offset}: ${sink}`);
  expected.push(`${skill}/scripts/untracked.mjs:2: readFile`);
  assert.deepEqual(result.failures.filter(({ check }) => check === "script_sast_sinks").map(({ message }) => message),
    [[1, "writeFile"], [3, "open"], [4, "openSync"]].map(([offset, sink]) =>
      `${script}:${firstWrapperLine + offset}: ${sink} uses a dynamic path. ${guidance}`));
  assert.deepEqual(sinkWarnings(result).map(({ message }) => message),
    expected.map(location => `${location} uses a dynamic path. ${guidance}`));
});

test("script sink inspection warns for unsafe packaged script postimages and fails for root scripts", async t => {
  const { repo, put } = await fixture(t);
  const git = (...args) => execFileSync("git", [
    "-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgsign=false", ...args,
  ], { cwd: repo, windowsHide: true });
  const skill = "skills/workflows/example";
  await put(skill + "/SKILL.md", "---\nname: example\ndescription: Fixture skill.\nversion: 1.0.0\n---\n");
  const directories = [`${skill}/scripts/directory.mjs`, "scripts/directory.mjs"];
  for (const name of directories) await put(name, "export {};\n");
  git("init", "--quiet");
  configureFixtureGit(repo);
  git("add", ".");
  git("commit", "--quiet", "-m", "Base");
  const base = git("rev-parse", "HEAD").toString().trim();

  for (const name of directories) {
    const file = path.join(repo, name);
    await rm(file);
    await mkdir(file);
  }
  await put(`${skill}/scripts/large.mjs`, " ".repeat(120_001));
  await put("scripts/large.mjs", " ".repeat(120_001));
  const result = await checkCandidate({ repo, base, skipBuild: true, skipOpenspec: true, skipHermes: true });
  const messages = diagnostics => diagnostics
    .filter(({ check }) => check === "script_sast_sinks").map(({ message }) => message);
  for (const [prefix, diagnostics] of [[`${skill}/scripts`, result.warnings], ["scripts", result.failures]]) {
    assert.deepEqual(messages(diagnostics), [
      `${prefix}/directory.mjs: Expected a regular file`,
      `${prefix}/large.mjs: Script exceeds the inspection size limit (limit 120000 bytes)`,
    ]);
  }
});

test("spec byte headroom includes its threshold and admits the exact cap", async t => {
  const { repo, put } = await fixture(t);
  await put("scripts/root.mjs", "é".repeat(24750));
  for (const size of [44999, 45000, 100000, 100001]) {
    await put(`openspec/specs/fixture-${size}/spec.md`, " ".repeat(size));
  }
  const result = report();
  await checkByteCaps(repo, result);
  assert.match(result.failures.join("\n"), /fixture-100001/);
  assert.equal(result.failures.length, 1);
  assert.equal(result.warnings.length, 2);
  assert.match(result.warnings.join("\n"), /fixture-45000/);
});

test("root instruction byte caps count UTF-8 bytes and tolerate missing instructions", async t => {
  const { repo, put } = await fixture(t);
  await put("scripts/root.mjs", "");
  await put("openspec/specs/example/spec.md", "x".repeat(100_001));
  const missing = report();
  await checkByteCaps(repo, missing);
  assert.deepEqual(missing.warnings, []);
  assert.deepEqual(missing.failures, ["openspec/specs/example/spec.md: 100001/100000 bytes"]);
  await put("openspec/specs/example/spec.md", "");
  for (const size of [30_719, 30_720, 32_768, 32_769]) {
    const source = "é".repeat(Math.floor(size / 2)) + "x".repeat(size % 2);
    assert.equal(Buffer.byteLength(source), size);
    assert.ok(source.length < 32_768);
    await put("AGENTS.md", source);
    const result = report();
    await checkByteCaps(repo, result);
    assert.deepEqual(result.warnings, size === 30_720 || size === 32_768
      ? [`AGENTS.md: ${size} bytes (headroom warning at 30720)`] : []);
    assert.deepEqual(result.failures, size === 32_769 ? ["AGENTS.md: 32769/32768 bytes"] : []);
  }
});

test("instruction chains stop at nested worktrees and repositories", async t => {
  const { repo, put } = await fixture(t);
  await put("scripts/root.mjs", "");
  await put("openspec/specs/example/spec.md", "");
  await put("AGENTS.md", "outer");
  await put("linked/.git", "gitdir: ../metadata");
  await put("nested/.git/HEAD", "ref: refs/heads/main");
  for (const dir of ["linked", "nested"]) {
    await put(dir + "/AGENTS.md", "x".repeat(limits.agentsChainMaxBytes));
    await put(dir + "/child/AGENTS.md", "inner");
  }
  const result = report();
  const records = [];
  result.record = value => records.push(value);
  await checkByteCaps(repo, result);
  assert.deepEqual(result.failures, []);
  assert.deepEqual(records.filter(row => row.chainBytes), [
    { path: "AGENTS.md", bytes: 5, chainBytes: 5, siblings: [] },
  ]);
});

test("instruction checks reject index symlinks checked out as regular files", async t => {
  const { repo, put } = await fixture(t);
  await put("scripts/root.mjs", "");
  await put("openspec/specs/example/spec.md", "");
  const git = (...args) => execFileSync("git", args, { cwd: repo, encoding: "utf8" }).trim();
  git("init", "-q");
  configureFixtureGit(repo);
  git("config", "core.symlinks", "false");
  await put("AGENTS.md", "root");
  await put("guide.md", "target.md");
  const oid = git("hash-object", "-w", "guide.md");
  for (const file of ["CLAUDE.md", "child/AGENTS.md"]) {
    git("update-index", "--add", "--cacheinfo", "120000", oid, file);
    git("checkout-index", file);
    assert.ok(fs.lstatSync(path.join(repo, file)).isFile());
  }
  const result = report();
  await checkByteCaps(repo, result);
  assert.deepEqual(result.failures, [
    "CLAUDE.md: expected a regular repository file",
    "child/AGENTS.md: expected a regular repository file",
  ]);
});

test("root instruction byte caps reject directories and links to regular files", async t => {
  const { repo, put } = await fixture(t);
  await put("scripts/root.mjs", "");
  await put("openspec/specs/example/spec.md", "");
  const file = path.join(repo, "AGENTS.md");
  const reject = async () => {
    const result = report();
    await checkByteCaps(repo, result);
    assert.deepEqual(result.failures, ["AGENTS.md: expected a regular repository file"]);
    assert.deepEqual(result.warnings, []);
  };
  await mkdir(file);
  await reject();
  await rename(file, path.join(repo, "directory"));
  await put("instructions.md", "short");
  try {
    await symlink("instructions.md", file, "file");
  } catch (error) {
    if (process.platform !== "win32" || error.code !== "EPERM") throw error;
    return t.diagnostic("Windows denied symlink creation. Directory rejection verified.");
  }
  await reject();
});

test("all packaged script types warn at 50,000 bytes and fail above 120,000", async t => {
  const { repo, put } = await fixture(t);
  await put("scripts/root.mjs", "");
  await put("openspec/specs/example/spec.md", "");
  const files = [
    "skills/software-development/openspec-delivery/scripts/delivery-cli.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-worktree.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.py",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/bounded-worker.py",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/demo/example/scripts/runner",
  ];
  for (const size of [49_999, 50_000, 120_000, 120_001]) {
    const content = "é".repeat(Math.floor(size / 2)) + " ".repeat(size % 2);
    for (const file of files) await put(file, content);
    const result = report();
    await checkByteCaps(repo, result);
    const warnings = size >= 50_000 && size <= 120_000
      ? files.map(file => `${file}: ${size} bytes (headroom warning at 50000); consider splitting by domain`) : [];
    const failures = size > 120_000 ? files.map(file => `${file}: ${size}/120000 bytes`) : [];
    assert.deepEqual(result.warnings.sort(), warnings.sort());
    assert.deepEqual(result.failures.sort(), failures.sort());
  }
});

test("standalone inventory caps opaque files and reports source line pressure", async t => {
  const { repo, put } = await fixture(t);
  const pkg = "skills/demo/example";
  await put(pkg + "/SKILL.md", "# Example");
  await put(pkg + "/scripts/runner", "x".repeat(limits.scriptMaxBytes + 1));
  await put(pkg + "/scripts/tool.py", "# line\n".repeat(901));
  await put("scripts/nested/tool.mjs", " ".repeat(limits.scriptWarnBytes));
  await put("openspec/specs/example/spec.md", " ".repeat(limits.specWarnBytes));
  const inventory = report();
  await inspectPackages(repo, [{ name: "example", directory: path.join(repo, pkg) }], inventory);
  assert.deepEqual(inventory.failures, [pkg + "/scripts/runner: 120001/120000 bytes"]);
  assert.ok(inventory.warnings.some(message => message.startsWith(pkg + "/scripts/tool.py: 901 lines")));
  const caps = report();
  await checkByteCaps(repo, caps);
  assert.deepEqual(caps.failures, inventory.failures);
  assert.ok(caps.warnings.includes("scripts/nested/tool.mjs: 50000 bytes (headroom warning at 50000); consider splitting by domain"));
  assert.ok(caps.warnings.includes("openspec/specs/example/spec.md: 45000 bytes (headroom warning at 45000); consider splitting the capability by domain"));
});

test("root and packaged scripts warn above 900 lines even below 50,000 bytes", async t => {
  const { repo, put } = await fixture(t);
  const packaged = "skills/demo/example/scripts/tool.py";
  const root = "scripts/long.mjs";
  const lines = count => Array.from({ length: count }, () => "x").join("\n");
  await put(packaged, lines(901));
  await put(root, lines(901));
  await put("openspec/specs/example/spec.md", "");
  const over = report();
  await checkByteCaps(repo, over);
  assert.equal(over.failures.length, 0);
  for (const file of [packaged, root]) assert.ok(over.warnings.some(message =>
    message.includes(`${file}: 901 lines`) && message.includes("split by domain")), file);
  await put(packaged, lines(900));
  await put(root, lines(900));
  const exact = report();
  await checkByteCaps(repo, exact);
  assert.equal(exact.warnings.some(message => message.includes("long.mjs:") || message.includes("tool.py:")), false);
});

test("full candidate and standalone byte checks cap nested package scripts", async t => {
  const { repo, put, git } = await candidateCopy(t);
  const nested = "skills/software-development/openspec-next/assets/starter/scripts/tool.mjs";
  git("init", "--quiet");
  configureFixtureGit(repo);
  git("add", ".");
  git("-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid", "commit", "-qm", "Base");
  const check = () => checkCandidate({ repo, base: "HEAD", skipBuild: true, skipOpenspec: true, skipHermes: true });
  await put(nested, "\n".repeat(901).padStart(50_000));
  const warning = await check();
  assert.equal(warning.ok, true, JSON.stringify(warning.failures));
  const alerts = warning.headroomAlerts.filter(row => row.message.startsWith(nested + ": "));
  assert.equal(alerts.length, 2);
  assert.ok(alerts.some(row => row.check === "packages" && row.message.includes("50000/120000 bytes")));
  assert.ok(alerts.some(row => row.check === "byte_caps" && row.message.includes("901 lines")));
  await put(nested, " ".repeat(120_001));
  const over = await check();
  assert.equal(over.ok, false);
  const message = nested + ": 120001/120000 bytes";
  assert.ok(over.failures.some(row => row.check === "packages" && row.message === message));
  const standalone = report();
  await checkByteCaps(repo, standalone);
  assert.ok(standalone.failures.includes(message));
});

test("script byte checks attribute both line advisories to byte_caps and fail cleanly on unreadable bytes", async t => {
  const { repo, put, git } = await candidateCopy(t);
  const packaged = "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-heartbeat.mjs";
  const root = "scripts/long.mjs";
  await put(packaged, "// fixture\n".repeat(901));
  await put(root, "// fixture\n".repeat(901));
  await put("openspec/specs/example/spec.md", "");
  git("init", "--quiet");
  configureFixtureGit(repo);
  git("add", ".");
  git("-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid", "commit", "-qm", "Base");
  const result = await checkCandidate({ repo, base: "HEAD", skipBuild: true, skipOpenspec: true, skipHermes: true });
  for (const file of [packaged, root]) {
    assert.equal(result.warnings.filter(row => row.message.includes(file + ": 901 lines")).length, 1);
    assert.ok(result.warnings.some(row => row.check === "byte_caps" && row.message.includes(file + ": 901 lines")), file);
    assert.ok(result.headroomAlerts.some(row => row.check === "byte_caps" && row.message.includes(`${file}: 901 lines`)),
      JSON.stringify({ checks: result.checks, failures: result.failures, warnings: result.warnings }, null, 2));
  }
  const readRepo = (checkout, name) => fs.readFileSync(path.join(checkout, name));
  const unreadable = report();
  await checkByteCaps(repo, unreadable, readRepo, true, async () => null);
  assert.ok(unreadable.failures.some(message => /unable to read script/.test(message)));
  const packageUnreadable = report();
  await inspectPackages(repo, await discoverSkillPackages({ root: repo }), packageUnreadable, async () => null);
  assert.ok(packageUnreadable.failures.some(message => /unable to read script/.test(message)));
});

test("README headroom warns at 15200 UTF-8 bytes and fails only above 16000", async t => {
  const { repo, put, git } = await candidateCopy(t);
  git("init", "--quiet");
  configureFixtureGit(repo);
  git("add", ".");
  git("-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgsign=false", "commit", "-qm", "Base");
  const skills = path.join(repo, "skills/delivery-operations");
  const [catalog, wiki, supervisor] = await Promise.all([
    readFile(path.join(repo, ".claude-plugin/marketplace.json"), "utf8"),
    canonicalSkillVersion(path.join(skills, "wiki-delivery-sync")),
    canonicalSkillVersion(path.join(skills, "release-train-supervisor")),
  ]);
  const { plugins } = JSON.parse(catalog);
  const pluginVersion = name => plugins.find(plugin => plugin.name === name).version;
  const source = `The bundle is ${pluginVersion("delivery-operations")}, wiki sync is ${wiki}, and Supervisor is ${supervisor}.\n`
    + `Add \`intent-driven-testing\` ${pluginVersion("intent-driven-testing")}.\n`;
  const runCandidate = () => checkCandidate({ repo, base: "HEAD", skipBuild: true, skipOpenspec: true, skipHermes: true });
  async function checkSize(bytes) {
    const padding = bytes - Buffer.byteLength(source);
    const content = source + "é".repeat(Math.floor(padding / 2)) + "x".repeat(padding % 2);
    await put("README.md", content);
    const result = await runCandidate();
    assert.equal(result.ok, bytes <= 16000, JSON.stringify(result.failures));
    assert.deepEqual(result.headroomAlerts.filter(({ message }) => message.startsWith("README.md:")),
      bytes < 15200 ? [] : [{ check: "byte_caps", message: `README.md: ${bytes} bytes (headroom warning at 15200)` }]);
    assert.deepEqual(result.failures, bytes <= 16000 ? [] :
      [{ check: "doc_test_paths", message: "README.md exceeds 16000 UTF-8 bytes" }]);
    return { content, result };
  }
  await t.test("README version pins pass when intent-driven-testing wraps onto a later line", async () => {
    const { content, result } = await checkSize(15199);
    assert.match(content, /bundle is .*\n.*`intent-driven-testing` /);
    assert.equal(result.checks.find(check => check.name === "versions")?.status, "passed");
  });
  for (const bytes of [15200, 15500, 16000, 16001]) await checkSize(bytes);
  const readme = path.join(repo, "README.md");
  await rm(readme);
  for (const kind of ["missing", "directory"]) {
    if (kind === "directory") await mkdir(readme);
    const result = await runCandidate();
    assert.equal(result.checks.find(check => check.name === "byte_caps")?.status, "passed", kind);
    assert.deepEqual(result.headroomAlerts.filter(({ message }) => message.startsWith("README.md:")), [], kind);
  }
});

test("README budget counts physical lines and UTF-8 bytes independently", async t => {
  const { repo, put } = await fixture(t);
  for (const [source, expected] of [
    ["line\r\n".repeat(300), []],
    ["line\n".repeat(300) + "last", ["README.md exceeds 300 lines"]],
    ["é".repeat(8000), []],
    ["é".repeat(8000) + "x", ["README.md exceeds 16000 UTF-8 bytes"]],
  ]) {
    await put("README.md", source);
    const result = report();
    checkDocTestPaths(repo, result);
    assert.deepEqual(result.failures, expected);
  }
});

test("version checks compare canonical skills, catalog, test assertions, and guides", async t => {
  const { repo, put } = await fixture(t);
  for (const file of [".claude-plugin/marketplace.json", "README.md", "docs", "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs", "tests/release-notes.test.mjs", "tests/documentation.test.mjs"]) {
    await cp(path.join(root, file), path.join(repo, file), { recursive: true });
  }
  const packages = await Promise.all((await discoverSkillPackages({ root })).map(async ({ name, relativePath, files }) => {
    const file = `skills/${relativePath.split(path.sep).join("/")}/SKILL.md`;
    await put(file, await readFile(path.join(root, file), "utf8"));
    return { name, directory: path.dirname(path.join(repo, file)), files };
  }));
  const wikiManifest = "packages/delivery-wiki-cli/package.json";
  const manifest = JSON.parse(await readFile(path.join(root, wikiManifest), "utf8"));
  await put(wikiManifest, JSON.stringify(manifest));
  const clean = report();
  await checkVersions(repo, packages, clean.fail);
  assert.deepEqual(clean.failures, []);
  const environment = "docs/environment-preparation.md";
  const cleanEnvironment = await readFile(path.join(repo, environment), "utf8");
  await put(environment, cleanEnvironment.replace(/delivery \d+\.\d+\.\d+/, "delivery 9.9.9"));
  const stale = report();
  await checkVersions(repo, packages, stale.fail);
  assert.match(stale.failures.join("\n"), /environment-preparation\.md pins openspec-delivery to 9\.9\.9/);
  await put(environment, cleanEnvironment);
  await put(wikiManifest, JSON.stringify({ ...manifest, version: "9.9.9" }));
  const wiki = report();
  await checkVersions(repo, packages, wiki.fail);
  assert.deepEqual(wiki.failures, [`${wikiManifest} pins wiki-delivery-sync to 9.9.9, expected ${manifest.version}`]);
  await put(wikiManifest, JSON.stringify(manifest));
  const workflow = "docs/openspec-workflow.md";
  const documentation = "tests/documentation.test.mjs";
  const cleanWorkflow = await readFile(path.join(repo, workflow), "utf8");
  const cleanDocumentation = await readFile(path.join(repo, documentation), "utf8");
  await put(workflow, cleanWorkflow
    .replace(/(bundle is |Supervisor is |wiki sync is )\d+\.\d+\.\d+/g, (_, label) => label + "9.9.9"));
  await put(documentation, cleanDocumentation
    .replace(/(assert.match\(source, \/(?:Supervisor is )?)\d+\\\.\d+\\\.\d+(?=\/\))/g,
      (_, assertion) => assertion + "9\\.9\\.9"));
  const operations = report();
  await checkVersions(repo, packages, operations.fail);
  for (const name of ["delivery-operations", "release-train-supervisor", "wiki-delivery-sync"]) {
    assert.ok(operations.failures.some(message => message.startsWith(`${workflow} pins ${name} `)), name);
  }
  for (const name of ["delivery-operations", "release-train-supervisor"]) {
    assert.ok(operations.failures.some(message => message.startsWith(`${documentation} pins ${name} to 9.9.9`)), name);
  }
  await put(workflow, cleanWorkflow);
  await put(documentation, cleanDocumentation);
  const file = "skills/software-development/openspec-delivery/SKILL.md";
  const original = await readFile(path.join(repo, file), "utf8");
  await put(file, original.replace(/^version: .+$/m, "version: 9.9.9"));
  const broken = report();
  await checkVersions(repo, packages, broken.fail);
  for (const file of ["tests/claude-packaging.test.mjs", "tests/well-known-skills.test.mjs", "tests/release-notes.test.mjs",
    "docs/openspec-workflow.md"]) {
    assert.ok(broken.failures.some(failure => failure.startsWith(file)), file);
  }

  await put(file, original);
  const notes = "tests/release-notes.test.mjs";
  const source = await readFile(path.join(repo, notes), "utf8");
  const count = packages.find(({ name }) => name === "openspec-delivery").files.length;
  await put(notes, source.replace(/(openspec-delivery [^\n]+? \\\| )(\d+)( \\\|)/,
    (_, prefix, pinned, suffix) => prefix + (Number(pinned) - 1) + suffix));
  const staleCount = report();
  await checkVersions(repo, packages, staleCount.fail);
  assert.deepEqual(staleCount.failures, [`${notes} pins openspec-delivery to ${count - 1} files, expected ${count}`]);
});

test("repository limits are uniform and retain full script inspection", () => {
  assert.equal(packageFileMaximum("autonomous-implementation-review"), 150);
  assert.equal(packageFileMaximum("another-skill"), 150);
  assert.equal(limits.scriptMaxBytes, 120000);
  assert.equal(limits.scriptInspectionMaxBytes, limits.scriptMaxBytes);
  assert.equal(limits.scriptWarnBytes, 50000);
  assert.equal(limits.specWarnBytes, 45000);
  assert.equal(limits.specMaxBytes, 100000);
  for (const field of ["expandedPackages", "defaultPackageFileMax", "defaultScriptWarnBytes", "defaultScriptMaxBytes",
    "reviewerSkillMaxChars", "reviewerSkillWarnChars", "reviewerDistributionMaxChars"]) assert.equal(Object.hasOwn(limits, field), false);
  for (const [field, value] of Object.entries(limits)) {
    if (field === "expandedPackages") continue;
    assert.ok(Number.isSafeInteger(value) && value > 0, field);
    if (/Warn|Target/.test(field)) assert.ok(value < limits[field.replace(/Warn|Target/, "Max")], field);
  }
  assert.ok(limits.packageFileWarn < limits.packageFileMax);
});

test("instruction chains include all ancestors, ignore cousins and bound compatibility siblings", async t => {
  const { repo, put } = await fixture(t);
  await put("scripts/root.mjs", "");
  await put("openspec/specs/example/spec.md", "");
  await put("AGENTS.md", "é".repeat(500));
  await put("nested/AGENTS.md", "x".repeat(2000));
  await put("other/AGENTS.md", "x".repeat(5000));
  await put("other/child/GEMINI.md", "x".repeat(900));
  const child = "nested/gap/child/";
  await put(child + "CLAUDE.md", "See AGENTS.md.");
  await put(child + "GEMINI.md", "é".repeat(256));
  for (const size of [24575, 24576, 32768, 32769]) {
    await put(child + "AGENTS.md", "x".repeat(size - 3000));
    const result = report();
    const records = [];
    result.record = value => records.push(value);
    await checkByteCaps(repo, result);
    assert.equal(records.find(row => row.path === child + "AGENTS.md").chainBytes, size);
    assert.equal(result.warnings.length, Number(size >= 24576 && size <= 32768));
    assert.equal(result.failures.length, Number(size > 32768));
    for (const message of [...result.warnings, ...result.failures]) assert.ok(message.includes(child + "AGENTS.md"));
  }
  await put(child + "AGENTS.md", "same instructions");
  await put(child + "CLAUDE.md", "same instructions");
  const duplicate = report();
  await checkByteCaps(repo, duplicate);
  assert.match(duplicate.failures[0], /CLAUDE.md duplicates .*AGENTS.md/);
  for (const name of ["CLAUDE.md", "GEMINI.md"]) await put(child + name, "é".repeat(256) + "x");
  const result = report();
  await checkByteCaps(repo, result);
  assert.equal(result.failures.length, 2);
  assert.match(result.failures[0], /CLAUDE.md: 513\/512 bytes/);
  assert.match(result.failures[1], /GEMINI.md: 513\/512 bytes/);
});

test("the static gate catches skill phrase and documentation contract regressions", async t => {
  const { repo, put } = await fixture(t);
  const reviewer = "skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md";
  const integration = "skills/software-development/openspec-delivery/references/integration.md";
  for (const file of ["skills", "docs", "README.md", "AGENTS.md"]) {
    await cp(path.join(root, file), path.join(repo, file), { recursive: true });
  }
  const good = report();
  checkStaticContracts(repo, good.fail);
  assert.deepEqual(good.failures, []);
  const read = file => readFile(path.join(repo, file), "utf8");
  const guide = "docs/environment-preparation.md";
  const environment = await read(guide);
  await put(guide, environment.replace("scripts/worker-handoff.mjs", ""));
  const incomplete = report();
  checkStaticContracts(repo, incomplete.fail);
  assert.equal(incomplete.failures.length, 1);
  assert.ok(incomplete.failures[0].startsWith(guide));
  await put(guide, environment);
  const original = await read(reviewer);
  for (const pattern of [
    /A planning-only request stops after proposal\/spec\/design\/tasks/,
    /without Hermes or Herdr/, /qualified terminal adapter/,
  ]) {
    await put(reviewer, original.replace(pattern, ""));
    const missing = report();
    checkStaticContracts(repo, missing.fail);
    assert.deepEqual(missing.failures, [reviewer + " is missing the contract " + pattern]);
  }
  await put(reviewer, original.replace("Iteration budget exhausted", "Continue indefinitely"));
  await put(integration, (await read(integration)).replace("### Review before push", "### Publish"));
  const broken = report();
  checkStaticContracts(repo, broken.fail);
  assert.equal(broken.failures.length, 2);
  assert.ok(broken.failures.some(message => message.startsWith(reviewer)));
  assert.ok(broken.failures.some(message => message.startsWith(integration)));
});

test("export smoke admits tracked test fixtures and rejects private paths on either temp root", () => {
  const fixture = Buffer.from(JSON.stringify(["C:" + "/workspace/demo", "/home" + "/example/demo"]));
  const privateRoot = ["/fixtures", "operator-private"].join("/");
  const files = new Map([["target/tests/fixture.txt", fixture]]);
  assert.deepEqual(checkHostPaths(files, privateRoot), []);
  files.set("target/guide.md", fixture);
  files.set("target/tests/private.txt", Buffer.from(privateRoot + "/credentials"));
  assert.deepEqual(checkHostPaths(files, privateRoot), [
    "target/guide.md: Review export contains an unclassified host path",
    "target/tests/private.txt: Review export contains an operator host path",
  ]);
});

test("promotion requires complete platform tables and valid bootstrap weights", async t => {
  const { repo, put } = await fixture(t);
  const weights = (win32, darwin) => put("scripts/shard-weights.json", JSON.stringify({ win32, darwin }));
  await put("tests", "");
  assert.throws(() => checkShardInventory(repo, report()), /Expected a tests directory/);
  await rm(path.join(repo, "tests"));
  const file = "docs-site.test.mjs";
  await put("tests/" + file, "");
  const valid = { [file]: 100 };
  for (const invalid of [null, [], 123]) {
    await weights(valid, invalid);
    assert.throws(() => checkShardInventory(repo, report()), /Invalid darwin table/);
  }
  await weights({ "docs-site.mjs": 100 }, valid);
  const stale = report();
  checkShardInventory(repo, stale);
  assert.match(stale.failures[0], /win32: uncalibrated tests\/docs-site\.test\.mjs, stale tests\/docs-site\.mjs/);
  for (const value of [0, 99, 100.5, "100", 100]) {
    await weights(valid, { [file]: value });
    const result = report();
    checkShardInventory(repo, result);
    assert.equal(result.failures.length, value === 100 ? 0 : 1);
    if (value !== 100) assert.match(result.failures[0], /darwin: invalid weight/);
  }
});

test("worker and provisional calibration errors cannot hide behind an advisory", () => {
  const predict = (jobs, provisionalMs) => checkBlacksmithWall(["suite"], {
    "win32/12": { spansMs: { suite: 600 }, provisionalMs },
  }, files => [files], () => jobs, report());
  for (const ms of [99, null, "100"]) {
    assert.throws(() => predict([{}], { suite: ms }), /Invalid provisional calibration/);
  }
  assert.throws(() => predict([{}], { suite: 190000 }), /Conflicting measured and provisional/);
  assert.throws(() => predict([]), /Invalid worker calibration/);
  for (const duration of [0, -1, null, Infinity]) {
    assert.throws(() => predict([{ duration }, { duration: 300000 }]), /Invalid worker calibration/);
  }
});

test("parallel predictions use the same-platform span as a bound only for measured files", () => {
  const result = report();
  const rows = checkBlacksmithWall(["suite"], {
    "win32/12": { spansMs: { suite: 185715 } },
    "darwin/2": { spansMs: { suite: 21000 } },
  }, files => [files], () => [{ duration: 406921 }, { duration: 20000 }], result);
  assert.deepEqual(rows.map(row => row.peakMs), [185715, 21000]);
  assert.deepEqual(result.warnings, []);
  const estimates = checkBlacksmithWall(["suite"], {
    "win32/12": { spansMs: {}, provisionalMs: { suite: 190000 } },
    "darwin/2": { spansMs: { suite: 300000 } },
  }, files => [files], () => [{ duration: 240001 }, { duration: 10000 }], result);
  assert.deepEqual(estimates.map(row => row.peakMs), [240001, 240001]);
  assert.equal(result.warnings.length, 2);
});

test("Blacksmith predictions warn without failing at either advisory boundary", () => {
  assert.equal(limits.ciBlacksmithWallWarnMs, 200000);
  assert.equal(limits.ciBlacksmithWallMaxMs, 240000);
  for (const [ms, expected] of [[200000, null], [200001, "headroom"], [240000, "headroom"], [240001, "over target"]]) {
    const result = report();
    const rows = checkBlacksmithWall(["one", "two"], {
      "win32/12": { spansMs: { one: ms, two: 900000 } },
      "darwin/2": { spansMs: { one: 100 }, provisionalMs: { two: ms } },
    }, files => [files], ([file], platform) => file === "two" && platform === "win32"
      ? [{ duration: 100000 }, { duration: 150000 }] : [{ duration: 0 }], result);
    assert.deepEqual(rows.map(row => row.peakMs), [ms, ms]);
    assert.deepEqual(result.failures, []);
    assert.equal(result.warnings.length, expected ? 2 : 0);
    for (const warning of result.warnings) assert.ok(warning.includes(expected) && warning.includes(String(ms)));
  }
  for (const spansMs of [{}, { one: 0 }, { one: 100, stale: 200 }]) {
    assert.throws(() => checkBlacksmithWall(["one"], { "win32/12": { spansMs } },
      files => [files], () => [{}], report()), /calibration/);
  }
});

test("candidate uses the selected repository for Blacksmith advisory boundaries", async t => {
  const { repo, put, git } = await candidateCopy(t);
  const files = (await readdir(path.join(repo, "tests"))).sort();
  const weights = Object.fromEntries(files.map(file => [file, 100]));
  await put("scripts/test-shard.mjs", [
    "export function partitionTestFiles(files) { return [files]; }",
    "export function activeCalibration(input) { return input.blacksmithActive; }",
  ].join("\n"));
  await put("tests/test-shards.mjs", "export function shardedFixtureJobs() { return [{}]; }\n");
  git("init", "--quiet");
  configureFixtureGit(repo);
  git("add", ".");
  git("-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid", "commit", "-qm", "Base");
  for (const [ms, level] of [[200000, null], [200001, "headroom"], [240000, "headroom"], [240001, "over target"]]) {
    const calibration = { blacksmithActive: {
      "win32/12": { spansMs: { ...weights, [files[0]]: ms } },
      "darwin/2": { spansMs: weights },
    } };
    await put("scripts/shard-weights.json", JSON.stringify({ win32: weights, darwin: weights, calibration }));
    const result = await checkCandidate({ repo, base: "HEAD", skipBuild: true, skipOpenspec: true, skipHermes: true });
    assert.equal(result.ok, true, JSON.stringify(result.failures));
    assert.deepEqual(result.headroomAlerts.filter(alert => alert.check === "blacksmith_wall"), level ? [{
      check: "blacksmith_wall", message: `win32 1/12 ${files[0]}: file span ${ms} ms (${level})`,
    }] : []);
  }
});

async function candidateCopy(t) {
  const { repo: temporaryRoot, put: putFixture } = await fixture(t);
  const repo = path.join(temporaryRoot, "worktree");
  const outputRoot = path.join(temporaryRoot, "scratch");
  const put = (name, value) => putFixture(`worktree/${name}`, value);
  const git = (...args) => execFileSync("git", args, { cwd: repo, env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" } });
  for (const file of ["skills", "docs", "scripts", "README.md", "AGENTS.md", ".claude-plugin", "openspec/specs",
    "tests/wiki-bootstrap-installers.test.mjs", "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-env-probe.test.mjs", "tests/delivery-operations-portfolio.test.mjs",
    "tests/claude-packaging.test.mjs", "tests/well-known-skills.test.mjs", "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs", "tests/review-direct-receipts.test.mjs", "tests/review-direct-runtime.test.mjs"]) {
    await cp(path.join(root, file), path.join(repo, file), { recursive: true });
  }
  const suites = await readdir(path.join(repo, "tests"));
  const weights = Object.fromEntries(suites.map(name => [name, 100]));
  await put("scripts/shard-weights.json", JSON.stringify({ win32: weights, darwin: weights }));
  const wikiManifest = "packages/delivery-wiki-cli/package.json";
  await put(wikiManifest, await readFile(path.join(root, wikiManifest)));
  return { repo, put, git, outputRoot };
}

test("static contracts reject the realpath strict keyword on macOS Python 3.9", async t => {
  const { repo, put } = await candidateCopy(t);
  const script = "scripts/nested/portable.py";
  const skill = "skills/workflows/example/scripts/nested/portable.py";
  await put(script, [
    "# realpath(p, strict=True)",
    "def realpath(path, *, strict=False):",
    "    return path",
    "from os.path import realpath as rp",
    "other.rp(p, strict=True)",
    'example = "realpath(p, strict=True)"',
    "os.path.realpath(resolve(p, strict=True))",
    "os.path.realpath(p, strict == True)",
  ].join("\n"));
  await put(skill, "os.path.realpath(p)\n");
  const valid = report();
  checkStaticContracts(repo, valid.fail);
  assert.deepEqual(valid.failures, []);

  await put(script, "os.path.realpath(join(a, b),\n  strict = False)\n");
  await put(skill, "from os.path import realpath\nrealpath(p, strict=True)\n");
  const invalid = report();
  checkStaticContracts(repo, invalid.fail);
  assert.deepEqual(invalid.failures.map(message => message.split(":")[0]).sort(), [script, skill]);
  for (const message of invalid.failures) assert.match(message, /realpath.*strict.*Python 3\.9/);

  await put(script, "from os.path import realpath as rp; rp(p, strict=True)\n");
  await put(skill, "rp(p, strict=True)\n");
  const alias = report();
  checkStaticContracts(repo, alias.fail);
  assert.deepEqual(alias.failures, [invalid.failures.find(message => message.startsWith(script))]);
});

test("candidate advises on long top-level scripts without failing the build", async t => {
  const { repo, put, git } = await candidateCopy(t);
  const skill = "skills/delivery-operations/wiki-delivery-sync/scripts/bootstrap.mjs";
  const long = "// line\r\n".repeat(900) + "// last";
  await put("scripts/long.mjs", long);
  await put(skill, long);
  await put("scripts/boundary.mjs", "// line\n".repeat(900));
  await put("scripts/nested/example.mjs", long);
  git("init", "--quiet");
  configureFixtureGit(repo);
  git("add", ".");
  git("-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid", "commit", "-qm", "Base");
  const result = await checkCandidate({ repo, base: "HEAD", skipBuild: true, skipOpenspec: true, skipHermes: true });
  assert.equal(result.ok, true, JSON.stringify(result.failures));
  const alerts = result.headroomAlerts.filter(({ message }) => /(?:long|boundary|example|bootstrap)\.mjs/.test(message));
  assert.deepEqual(alerts.map(({ message }) => message.split(":")[0]).sort(), ["scripts/long.mjs", "scripts/nested/example.mjs", skill]);
  for (const { message } of alerts) assert.match(message, /901 lines.*900.*split by domain/i);
  assert.ok(alerts.every(({ check }) => check === "byte_caps"));
});

test("cumulative instruction byte caps surface in candidate headroom and failures", async t => {
  const { repo, put, git } = await candidateCopy(t);
  await put(".gitattributes", "* text=auto eol=lf\n");
  git("init", "--quiet");
  configureFixtureGit(repo);
  git("add", "--", ".");
  git("-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "Base");
  const source = await readFile(path.join(repo, "AGENTS.md"), "utf8");
  const rootBytes = Buffer.byteLength(source);
  const run = async size => {
    await put("child/AGENTS.md", "x".repeat(size - rootBytes));
    return checkCandidate({ repo, base: "HEAD", skipBuild: true, skipOpenspec: true, skipHermes: true });
  };
  const warning = await run(limits.agentsChainWarnBytes);
  assert.equal(warning.ok, true, JSON.stringify(warning.failures));
  // The copied specs can independently reach their advisory threshold.
  const instructionAlerts = warning.headroomAlerts.filter(({ check, message }) =>
    check === "byte_caps" && message.includes("AGENTS.md"));
  assert.deepEqual(instructionAlerts, [
    { check: "byte_caps", message: "child/AGENTS.md (cumulative): 24576 bytes (headroom warning at 24576)" },
  ]);
  const overflow = await run(limits.agentsChainMaxBytes + 1);
  assert.equal(overflow.ok, false);
  assert.deepEqual(overflow.failures, [{ check: "byte_caps", message: "child/AGENTS.md (cumulative): 32769/32768 bytes" }]);

  // The root retains its own warning even when descendant chains already overflow.
  await put("AGENTS.md", source + " ".repeat(limits.agentsRootTargetBytes - rootBytes));
  const rootWarning = await run(limits.agentsChainWarnBytes);
  assert.ok(rootWarning.headroomAlerts.some(({ check, message }) =>
    check === "byte_caps" && message === "AGENTS.md: 30720 bytes (headroom warning at 30720)"));
  await put("AGENTS.md", source + " ".repeat(limits.agentsRootMaxBytes + 1 - rootBytes));
  const rootOverflow = await run(limits.agentsChainWarnBytes);
  assert.ok(rootOverflow.failures.some(({ check, message }) =>
    check === "byte_caps" && message === "AGENTS.md: 32769/32768 bytes"));
});

test("CLI puts build output in disposable scratch and leaves tracked files and index unchanged", async t => {
  const { repo, put, git, outputRoot } = await candidateCopy(t);
  await mkdir(outputRoot);
  await put("scripts/build-distribution.mjs", `
    import assert from "node:assert/strict";
    import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
    import os from "node:os";
    import path from "node:path";
    const [flag, out] = process.argv.slice(2);
    assert.equal(flag, "--out");
    assert.equal(path.dirname(path.dirname(out)), realpathSync(os.tmpdir()));
    mkdirSync(out);
    writeFileSync(path.join(out, "build-proof.txt"), "fixture");
  `);
  await put(".gitattributes", "* text=auto eol=lf\n");
  const entry = "skills/software-development/openspec-next/SKILL.md";
  const original = await readFile(path.join(repo, entry), "utf8");
  await put(entry, original + "x".repeat(20_400 - Buffer.byteLength(original)));
  git("init", "--quiet");
  configureFixtureGit(repo);
  git("add", "--", ".");
  git("-c", "user.name=Candidate fixture", "-c", "user.email=fixture@example.invalid", "commit", "--quiet", "-m", "Fixture");
  await put("README.md", (await readFile(path.join(repo, "README.md"), "utf8")) + "\nLocal candidate fixture.\n");
  const before = git("diff", "--binary", "HEAD");
  const index = await readFile(path.join(repo, ".git", "index"));
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(?:TEMP|TMP|TMPDIR)$/i.test(key)));
  const result = JSON.parse(execFileSync(process.execPath, [
    path.join(root, "scripts/check-candidate.mjs"), "--json", "--repo", repo, "--base", "HEAD",
    "--skip-openspec", "--skip-hermes",
  ], { cwd: root, env: { ...env, TEMP: outputRoot, TMP: outputRoot, TMPDIR: outputRoot }, encoding: "utf8" }));
  assert.equal(result.ok, true, JSON.stringify(result.failures));
  assert.deepEqual(result.checks.find(check => check.name === "shard_inventory"), {
    name: "shard_inventory", status: "passed",
    platforms: {
      win32: { uncalibrated: [], stale: [] },
      darwin: { uncalibrated: [], stale: [] },
    },
  });
  assert.deepEqual(result.headroomAlerts, result.warnings.filter(({ check }) => ["packages", "byte_caps"].includes(check)));
  assert.ok(result.headroomAlerts.some(({ check, message }) =>
    check === "packages" && message === `${entry}: 20400/24000 bytes`));
  assert.equal(result.checks.find(({ name }) => name === "build").status, "passed");
  assert.equal(result.checks.find(({ name }) => name === "static_contracts").status, "passed");
  assert.equal(result.checks.find(({ name }) => name === "doc_test_paths").status, "passed");
  assert.equal(result.checks.find(({ name }) => name === "hermes_parity").status, "skipped");
  assert.deepEqual(await readdir(outputRoot), []);
  assert.deepEqual(git("diff", "--binary", "HEAD"), before);
  assert.deepEqual(await readFile(path.join(repo, ".git", "index")), index);
  assert.equal(git("ls-files", "--others", "--exclude-standard").length, 0);
});
