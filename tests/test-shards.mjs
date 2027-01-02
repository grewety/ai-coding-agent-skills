import { execFileSync, spawn, spawnSync } from "node:child_process";
import { accessSync, chmodSync, closeSync, constants, lstatSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, realpathSync, rmdirSync, rmSync, statfsSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { privateTemporaryDirectory } from "../skills/software-development/openspec-delivery/scripts/agent-configuration.mjs";

const directory = path.dirname(fileURLToPath(import.meta.url));

// Native fixture scheduling keeps the platform process limit bounded by the CPU
// count. Measured on the hosted runners, oversubscribing this bound timed out
// deadline-sensitive Direct-CLI fixtures on macOS and failed a fixture on
// Windows without reliable wall-time reduction across observed hosted variance,
// so the higher concurrency stays an explicit per-run override.
export function nativeFixtureConcurrency({ sharded = false, serial = false, parallelism = availableParallelism(),
  platform = process.platform, override } = {}) {
  if (serial) return 1;
  const trimmed = typeof override === "string" ? override.trim() : "";
  const requested = typeof override === "number" ? override : /^[0-9]+$/.test(trimmed) ? Number.parseInt(trimmed, 10) : Number.NaN;
  if (sharded && Number.isInteger(requested) && requested > 0) return Math.min(requested, 32);
  const platformLimit = sharded ? ({ darwin: 6, win32: 8 }[platform] ?? 4) : 4;
  return Math.max(1, Math.min(platformLimit, parallelism));
}

export function nativeFixtureConcurrencyFromEnv(options = {}, env = process.env) {
  return nativeFixtureConcurrency({ ...options, override: env?.AI_SKILLS_TEST_CONCURRENCY });
}

const deliveryOperationsSuites = [
  "delivery-operations-briefs-intake.test.mjs",
  "delivery-operations-briefs.test.mjs",
  "delivery-operations-env-probe.test.mjs",
  "delivery-operations-portfolio.test.mjs",
  "delivery-operations-supervisor-evaluation.test.mjs",
  "delivery-operations-supervisor-lifecycle.test.mjs",
  "delivery-operations-supervisor-runner-boundary.test.mjs",
  "delivery-operations-supervisor-runner-preclaim.test.mjs",
  "delivery-operations-supervisor-runner-recovery.test.mjs",
  "delivery-operations-supervisor-runner.test.mjs",
  "delivery-operations-supervisor.test.mjs",
  "delivery-operations.test.mjs",
];
const PORTABLE_TEST_FILES = [
  "change-guard.test.mjs",
  "ci-supply-chain.test.mjs",
  "claude-packaging.test.mjs",
  ...deliveryOperationsSuites,
  "delivery-status.test.mjs",
  "evidence-retention.test.mjs",
  "executable-specs-and-tdd.test.mjs",
  "herdr-lifecycle-watch.test.mjs",
  "herdr-pane-state.test.mjs",
  "local-profile-installation.test.mjs",
  "native-installation.test.mjs",
  "openspec-metadata.test.mjs",
  "openspec-naming.test.mjs",
  "openspec-references.test.mjs",
  "openspec-routing.test.mjs",
  "pages-parity.test.mjs",
  "pr-watch.test.mjs",
  "release-notes.test.mjs",
  "skills.test.mjs",
  "well-known-skills.test.mjs",
  "wiki-bootstrap-installers.test.mjs",
  "workflow-hardening.test.mjs",
];
const shardKey = Symbol.for("ai-coding-agent-skills fixture shard");
const shardCounts = new Map([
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
  ["review-incremental.test.mjs", 3],
  ["delivery-runtime.test.mjs", 5],
  ["operator-workflow.test.mjs", 4],
  ["low-touch-delivery.test.mjs", 4],
  ["protected-finish.test.mjs", 4],
  ["openspec-integration.test.mjs", 4],
  ["implementer-runtime.test.mjs", 5],
  ["review-direct-receipts.test.mjs", 4],
  ["review-direct-runtime.test.mjs", 4],
  ["item55-pr-fix-lineage-goal-first.test.mjs", 4],
  ["item55-pr-fix-lineage-task-guided.test.mjs", 4],
  ["run-readonly-review.test.mjs", 4],
]);

const lowCpuLinuxSuites = new Set([
  "delivery-operations-briefs-intake.test.mjs",
  "delivery-operations-briefs.test.mjs",
  "delivery-operations-env-probe.test.mjs",
  "delivery-operations-portfolio.test.mjs",
  "delivery-operations-supervisor-evaluation.test.mjs",
  "delivery-operations-supervisor-lifecycle.test.mjs",
  "delivery-operations-supervisor-runner-boundary.test.mjs",
  "delivery-operations-supervisor-runner-preclaim.test.mjs",
  "delivery-operations-supervisor-runner-recovery.test.mjs",
  "delivery-operations-supervisor-runner.test.mjs",
  "delivery-operations-supervisor.test.mjs",
  "delivery-operations.test.mjs",
  "item55-pr-fix-lineage-goal-first.test.mjs",
  "item55-pr-fix-lineage-task-guided.test.mjs",
  "operator-workflow.test.mjs",
  "low-touch-delivery.test.mjs",
  "protected-finish.test.mjs",
  "openspec-integration.test.mjs",
  "run-readonly-review.test.mjs",
]);

export function fixtureWorkerCount(name, platform, capacity) {
  const base = platform === "win32" && name === "agent-setup.test.mjs" ? 3 : shardCounts.get(name) ?? 1;
  if (platform !== "linux") return Math.min(base, capacity);
  if (capacity > 4) return base;
  return Math.min(base, capacity, lowCpuLinuxSuites.has(name) ? 2 : base);
}

// Recorded per-test durations guide fixture placement, including incremental
// review. The worker load estimates guide start order and native CI job
// weights are tracked separately.
const durations = JSON.parse(readFileSync(new URL("./fixture-durations.json", import.meta.url), "utf8"));
const estimates = JSON.parse(readFileSync(new URL("./fixture-shards.json", import.meta.url), "utf8"));
const pendingFixtures = [];
const windowsSetupDurations = new Map([
  ["Windows discovery validates script shims but native resolution still requires an executable", 90000],
  ["agy implementer setup pins exact settings and requires separately held, host-bound live controls", 240000],
  ["setup previews exact bytes, refuses drift and reads back independent role and host pins", 100000],
  ["configured opener requires approved root identities before forwarding attachments", 60000],
]);
// Schedule the native review suites early so their Windows process startup
// costs can overlap the shorter fixtures.
const windowsFileDurations = new Map([
  ["agent-setup.test.mjs", 18000],
  ["low-touch-review.test.mjs", 90000],
]);

const windowsReviewSuites = new Set([
  "low-touch-delivery.test.mjs",
  "review-candidate.test.mjs",
  "review-direct-receipts.test.mjs",
  "review-direct-runtime.test.mjs",
  "review-git-safety.test.mjs",
  "review-incremental.test.mjs",
]);

export function discoverTestFiles() {
  return readdirSync(directory).filter(name => name.endsWith(".test.mjs")).sort();
}

function sourceDuration(source) {
  const titles = source.matchAll(/\b(?:test|fixtureTest)\(\s*(["'`])((?:\\.|(?!\1)[\s\S])*?)\1/g);
  return Math.max(200, Array.from(titles, match => durations[match[2]] ?? 120)
    .reduce((sum, duration) => sum + duration, 0));
}

function recordedFileDuration(name, platform) {
  return (platform === "win32" ? windowsFileDurations.get(name) : undefined) ??
    estimates[name]?.reduce((sum, duration) => sum + duration, 0);
}

export function estimateTestFileDuration(name, platform = process.platform) {
  return recordedFileDuration(name, platform) ?? sourceDuration(readFileSync(path.join(directory, name), "utf8"));
}
export const fixtureNames = () => pendingFixtures.map(([name]) => name);

const fixtureMarker = "FIXTURE_NAMES_JSON ";

export function parseFixtureNames(stdout) {
  const frames = stdout.split(/\r?\n/).filter(line => line.startsWith(fixtureMarker));
  if (frames.length !== 1) throw new Error(`Expected one fixture inventory frame, received ${frames.length}`);
  const names = JSON.parse(frames[0].slice(fixtureMarker.length));
  if (!Array.isArray(names) || !names.length || names.some(name => typeof name !== "string" || !name.trim()) ||
      new Set(names).size !== names.length) {
    throw new Error("Expected unique, nonempty fixture names");
  }
  return names;
}

// Node copies ambient coverage into even an explicit env unless it has an
// own key. An undefined value blocks that copy and is omitted at exec.
export function nestedEnvironment(source = process.env) {
  const env = { ...source };
  for (const key of Object.keys(env)) {
    if (key.toUpperCase() === "NODE_V8_COVERAGE") delete env[key];
  }
  env.NODE_V8_COVERAGE = undefined;
  return env;
}

export function discoverFixtureNames(files, count = 4) {
  const urls = files.map(file => new URL(file, import.meta.url).href);
  const source = `
    const { fixtureNames } = await import(${JSON.stringify(import.meta.url)});
    globalThis[Symbol.for(${JSON.stringify(Symbol.keyFor(shardKey))})] = ${JSON.stringify({ index: 0, count })};
    for (const url of ${JSON.stringify(urls)}) await import(url);
    console.log(${JSON.stringify(fixtureMarker)} + JSON.stringify(fixtureNames()));`;
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return parseFixtureNames(execFileSync(process.execPath, ["--input-type=module", "--eval", source],
    { encoding: "utf8", env }));
}

export function fixtureTest(...args) {
  const shard = globalThis[shardKey];
  if (!shard) return test(...args);
  pendingFixtures.push(args);
}

export function estimateFixtureDuration(name, fallback = 100) {
  return (process.platform === "win32" ? windowsSetupDurations.get(name) : undefined) ??
    durations[name] ?? (name.startsWith("explicit receipt-only proof ") ? 3000 :
    name.startsWith("approach replay ") || name.startsWith("strict proof ") ? 2000 : fallback);
}

export function registerFixtureShard() {
  const shard = globalThis[shardKey];
  if (!shard) return;
  const bins = Array.from({ length: shard.count }, () => ({ duration: 0, fixtures: [] }));
  const jobs = pendingFixtures.map((args, order) => ({
    args, order, duration: args[1]?.skip ? 0 : estimateFixtureDuration(args[0]),
  }));
  jobs.sort((a, b) => b.duration - a.duration || a.order - b.order);
  for (const job of jobs) {
    const bin = bins.reduce((best, candidate) => candidate.duration < best.duration ? candidate : best);
    bin.fixtures.push(job);
    bin.duration += job.duration;
  }
  for (const job of bins[shard.index].fixtures) test(...job.args);
  pendingFixtures.length = 0;
}

export function regularFile(file) {
  try {
    return lstatSync(file, { throwIfNoEntry: false })?.isFile();
  } catch {
    return false;
  }
}

export function testChildEnvironment(env, platform = process.platform, exists = regularFile) {
  if (platform !== "win32") return env;
  const key = Object.keys(env).find(name => name.toUpperCase() === "PATH");
  if (!key || !env[key]) return env;
  const win = path.win32;
  const dirs = env[key].split(";").map(dir => dir.trim().replace(/^"(.*)"$/, "$1")).filter(win.isAbsolute);
  if (dirs.some(dir => exists(win.join(dir, "sh.exe")))) return env;
  const git = dirs.find(dir => exists(win.join(dir, "git.exe")));
  if (!git) return env;
  const root = win.normalize(git).replace(/\\(?:(?:mingw(?:32|64)\\)?bin|cmd)\\?$/i, "");
  const additions = [win.join(root, "usr", "bin"), win.join(root, "bin")]
    .filter(dir => exists(win.join(dir, "sh.exe")));
  return additions.length ? { ...env, [key]: [env[key], ...additions].join(";") } : env;
}

export function spawnFixtureSync(executable, args, options = {}) {
  // Explicit environment probes must see exactly the requested child keys.
  return captureFixture(executable, args, options.env == null ? options :
    { ...options, env: nestedEnvironment(options.env) });
}

function captureFixture(executable, args, { input, encoding, ...options } = {}) {
  if (process.platform === "win32" && options.env == null) options.env = testChildEnvironment(process.env);
  const nativePython = process.platform === "win32" && executable === "python3";
  const command = nativePython ? "python" : executable;
  if (nativePython) options.env = { ...(options.env ?? process.env), PYTHONUTF8: "1" };
  const directory = mkdtempSync(path.join(tmpdir(), "fixture-stdio-"));
  const file = (name) => path.join(directory, name);
  const descriptors = [];
  const open = (name, flags) => {
    const descriptor = openSync(file(name), flags, 0o600);
    descriptors.push(descriptor);
    return descriptor;
  };
  try {
    if (input !== undefined) writeFileSync(file("stdin"), input, { mode: 0o600, flag: "wx" });
    const stdin = input === undefined ? "ignore" : open("stdin", "r");
    const stdout = open("stdout", "wx");
    const stderr = open("stderr", "wx");
    const result = spawnSync(command, args, { ...options, stdio: [stdin, stdout, stderr] });
    return { ...result, stdout: readFileSync(file("stdout"), encoding), stderr: readFileSync(file("stderr"), encoding) };
  } finally {
    for (const descriptor of descriptors) closeSync(descriptor);
    rmSync(directory, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
  }
}

export function execFixtureSync(executable, args, options) {
  // Ordinary CLI executions contribute their own V8 records.
  const result = captureFixture(executable, args, options);
  if (result.error || result.status !== 0) {
    throw Object.assign(result.error ?? new Error(`Fixture ${executable} exited with ${result.status}: ${result.stderr}`), result);
  }
  return result.stdout;
}

function cleanScratchBase(dir) {
  accessSync(dir, constants.W_OK | constants.X_OK);
  const markers = [".git", ".grok", ".opencode", "opencode.json", "opencode.jsonc", ".agents", "AGENTS.md", ".codex", ".mcp.json"];
  for (let ancestor = dir; ; ancestor = path.dirname(ancestor)) {
    if (markers.some(name => lstatSync(path.join(ancestor, name), { throwIfNoEntry: false }))) return false;
    if (path.dirname(ancestor) === ancestor) return true;
  }
}

export function preferredScratchRoots(runtime = process.env.XDG_RUNTIME_DIR) {
  const roots = [];
  if (process.platform !== "linux") return roots;
  for (const dir of [runtime, "/dev/shm"]) {
    try {
      if (!dir || !path.isAbsolute(dir) || realpathSync(dir) !== dir) continue;
      const stats = statfsSync(dir);
      if (stats.type !== 0x01021994 || stats.bavail * stats.bsize < 1024 ** 3) continue;
      if (cleanScratchBase(dir) && !roots.includes(dir)) roots.push(dir);
    } catch { /* unavailable or unsafe tmpfs */ }
  }
  return roots;
}

// Native coverage runs need the same clean ancestors as parallel jobs.
// A sandbox can create a transient .git in the system temp directory.
function fixtureRoot(attempted) {
  if (process.platform !== "linux") return privateTemporaryDirectory("st-");
  const bases = preferredScratchRoots();
  try { bases.push(realpathSync(tmpdir())); } catch { /* preferred storage can still work */ }
  for (const base of bases) {
    if (attempted.has(base)) continue;
    attempted.add(base);
    let root;
    try {
      if (!cleanScratchBase(base)) continue;
      root = mkdtempSync(path.join(base, "st-"));
      const info = lstatSync(root);
      // Linux can inherit setgid from the parent without granting group access.
      const mode = info.mode & 0o7777;
      if (info.isDirectory() && info.uid === process.getuid() &&
          (mode === 0o700 || mode === 0o2700) && realpathSync(root) === root) return root;
    } catch { /* try the next base after discarding this attempt */ }
    // Nothing has been written yet. Never recurse into an unverified root.
    if (root) {
      const rejected = lstatSync(root, { throwIfNoEntry: false });
      if (rejected?.isDirectory()) rmdirSync(root);
      else if (rejected?.isSymbolicLink()) rmSync(root);
      else if (rejected) throw new Error("Unexpected scratch entry");
    }
  }
  throw new Error("No writable private scratch directory");
}

const workerSetup = 'if (process.platform !== "win32") process.umask(process.umask() | 0o022);';

export function testFiles(filenames, root, timings, parallelism) {
  const weight = new Map([
    ["delivery-runtime.test.mjs", 111], ["operator-workflow.test.mjs", 64],
    ["protected-finish.test.mjs", 63], ["implementer-runtime.test.mjs", 105],
    ["low-touch-delivery.test.mjs", 68],
  ]);
  const inheritPath = new Set([...deliveryOperationsSuites, "git-environment.test.mjs"]);
  const standalone = new Set([
    ...inheritPath, "local-profile-installation.test.mjs", "native-installation.test.mjs", "agent-setup.test.mjs",
    "docs-site.test.mjs",
    "openspec-policy-context.test.mjs",
    "wave-train-watchdog.test.mjs",
    "wave-train-runner-derivation.test.mjs",
    "wave-train-runner-tick.test.mjs",
    "wave-train-runner-tick-custody.test.mjs",
    "wave-train-runner-tick-closeout.test.mjs",
    "wave-train-runner-tick-recovery.test.mjs",
    "wave-train-runner-tick-guards.test.mjs",
    "wave-train-runner-tick-settlement.test.mjs",
  ]);
  const sources = new Map(filenames.map(name => [name, readFileSync(path.join(directory, name), "utf8")]));
  const fileDuration = name => sourceDuration(sources.get(name));
  const small = timings ? [] : filenames.filter(name => !shardCounts.has(name) && !standalone.has(name) &&
    !/(?:delete\s+)?process\.env(?:\.[A-Za-z_][\w]*|\[[^\]]+\])?\s*=|delete\s+process\.env|process\.chdir\(|globalThis|process\.on\(|process\.once\(/.test(sources.get(name)));
  const batches = Array.from({ length: Math.min(3, parallelism) }, () => ({ names: [], duration: 0 }));
  for (const name of small.sort((a, b) => fileDuration(b) - fileDuration(a))) {
    const bin = batches.reduce((a, b) => b.duration < a.duration ? b : a);
    bin.names.push(name); bin.duration += fileDuration(name);
  }
  const jobs = filenames.filter(name => !small.includes(name)).flatMap((name) => {
    const count = fixtureWorkerCount(name, "linux", parallelism);
    const measured = estimates[name];
    const duration = measured && count !== measured.length ? measured.reduce((sum, value) => sum + value, 0) / count : null;
    return Array.from({ length: count }, (_, index) => ({ name, count, index, sharded: shardCounts.has(name),
      duration: duration ?? measured?.[index] ?? (weight.has(name) ? weight.get(name) * 1000 / count : fileDuration(name)) }));
  });
  batches.forEach((batch, index) => { if (batch.names.length) jobs.push({ name: `batch-${index}.test.mjs`, names: batch.names, duration: Math.min(batch.duration, 11000), index: 0 }); });
  jobs.sort((a, b) => b.duration - a.duration || a.name.localeCompare(b.name) || a.index - b.index);
  return jobs.map(({ name, names, count, index, sharded }, order) => {
    const sources = (names ?? [name]).map(file => path.join(directory, file));
    const scratch = path.join(root, String(order).padStart(5, "0"));
    mkdirSync(scratch, { mode: 0o700 });
    const home = path.join(scratch, "home");
    const temporary = path.join(scratch, "tmp");
    mkdirSync(home, { mode: 0o700 });
    mkdirSync(temporary, { mode: 0o700 });
    const env = {
      PATH: inheritPath.has(name) ? process.env.PATH : "/usr/bin:/bin",
      LC_ALL: "C",
      HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: path.join(home, "config"), XDG_DATA_HOME: path.join(home, "data"),
      XDG_CACHE_HOME: path.join(home, "cache"), XDG_STATE_HOME: path.join(home, "state"),
      TMPDIR: temporary, TMP: temporary, TEMP: temporary,
      GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null", AI_SKILLS_GIT_TEMPLATES: path.join(root, "git-templates"),
    };
    const wrapper = path.join(scratch, name);
    writeFileSync(wrapper, [
      workerSetup,
      // Keep the reporter protocol and V8 collection for nested CLIs.
      'for (const key of Object.keys(process.env)) if (!["NODE_TEST_CONTEXT", "NODE_V8_COVERAGE"].includes(key)) delete process.env[key];',
      `Object.assign(process.env, ${JSON.stringify(env)});`,
      ...recordTiming(timings, name, wrapper),
      ...(sharded ? [`globalThis[Symbol.for(${JSON.stringify(Symbol.keyFor(shardKey))})] = ${JSON.stringify({ index, count })};`] : []),
      ...sources.map(source => `await import(${JSON.stringify(pathToFileURL(source).href)});`),
      ...(sharded ? [`(await import(${JSON.stringify(import.meta.url)})).registerFixtureShard();`] : []),
      "",
    ].join("\n"), { mode: 0o600, flag: "wx" });
    return wrapper;
  });
}

function recordTiming(timings, name, wrapper) {
  if (!timings) return [];
  const timingFile = wrapper + ".timing.json";
  timings.get(name).push(timingFile);
  return [
    'import { writeFileSync as writeTiming } from "node:fs";',
    'import { performance as fixtureClock } from "node:perf_hooks";',
    `process.once("exit", () => writeTiming(${JSON.stringify(timingFile)}, JSON.stringify([
      fixtureClock.timeOrigin, fixtureClock.timeOrigin + fixtureClock.now()
    ]), { flag: "wx", mode: 0o600 }));`,
  ];
}

export function printTimings(timings, root) {
  const durations = [...timings].map(([name, files]) => {
    let start = Infinity;
    let end = -Infinity;
    for (const file of files) {
      try {
        const resolved = path.resolve(file);
        const relative = path.relative(root, resolved);
        if (!relative || relative === ".." || relative.startsWith(".." + path.sep) || path.isAbsolute(relative) ||
            !lstatSync(resolved, { throwIfNoEntry: false })?.isFile() ||
            path.relative(root, realpathSync(resolved)) !== relative) return [name, null];
        const span = JSON.parse(readFileSync(resolved, "utf8"));
        if (!Array.isArray(span) || span.length !== 2 || !span.every(Number.isFinite) ||
            span[0] < 0 || span[1] < span[0]) return [name, null];
        start = Math.min(start, span[0]);
        end = Math.max(end, span[1]);
      } catch {
        return [name, null];
      }
    }
    return [name, files.length ? Math.round(end - start) : null];
  });
  console.log("TEST_SHARD_TIMINGS_MS " + JSON.stringify(Object.fromEntries(durations)));
}

function runTests(args, options = {}) {
  return new Promise((resolve, reject) => {
    const runner = spawn(process.execPath, ["--test", ...args], { stdio: "inherit", ...options });
    runner.once("error", reject);
    runner.once("exit", (code) => resolve(code ?? 1));
  });
}

function isolatedRunnerEnvironment(parent) {
  return Object.fromEntries(Object.entries(parent)
    .filter(([name]) => !/^(?:GIT_|NODE_OPTIONS$|LOCALAPPDATA$|APPDATA$|WIKI_OPERATOR$|AI_SKILLS_WINDOWS_FIXTURE_LOCAL$)/i.test(name)));
}

export function runFixtureWorkers(files, childEnvironment, {
  args = [], concurrency, linuxParallelism, run = runTests, parent = process.env,
}) {
  const workers = linuxParallelism === undefined ? concurrency
    : linuxParallelism <= 4 ? linuxParallelism * 4 : Math.min(20, linuxParallelism);
  const env = childEnvironment(isolatedRunnerEnvironment(parent));
  return run([...args, `--test-concurrency=${workers}`, ...files], { env });
}

export async function prepareWindowsFixtureCache(prewarm, warn = console.warn, {
  retryDelayMs = 250, wait = delay,
} = {}) {
  for (const attempt of [1, 2]) {
    try {
      await prewarm();
      return true;
    } catch (error) {
      if (attempt === 1) {
        await wait(retryDelayMs);
      } else {
        warn(`Windows fixture pre-warm failed after two attempts; affected workers will compile locally: ${error.message}`);
      }
    }
  }
  return false;
}

function unlockDirectory(dir) {
  if (!lstatSync(dir, { throwIfNoEntry: false })) return;
  chmodSync(dir, 0o700);
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) unlockDirectory(file);
    else if (entry.isFile()) chmodSync(file, 0o600);
  }
}

export function shardedFixtureJobs(filenames, platform, concurrency) {
  const jobs = filenames.flatMap(name => {
    const count = fixtureWorkerCount(name, platform, concurrency);
    const workers = estimates[name];
    const estimate = recordedFileDuration(name, platform) ?? 0;
    return Array.from({ length: count }, (_, shard) => ({
      name, count, shard,
      duration: count === workers?.length ? workers[shard] : estimate / count,
    }));
  });
  return jobs.sort((a, b) => b.duration - a.duration || a.name.localeCompare(b.name) || a.shard - b.shard);
}

async function runNativeFixtures(filenames, args, { serial = false, sharded = false, timings, childEnvironment, attempted } = {}) {
  const root = fixtureRoot(attempted);
  try {
    const config = path.join(root, "gitconfig");
    const templates = path.join(root, "templates");
    writeFileSync(config, "[core]\n\tautocrlf = false\n\tlongpaths = true\n", { mode: 0o600, flag: "wx" });
    mkdirSync(templates, { mode: 0o700 });
    let fixtureCacheReady = true;
    if (sharded && process.platform === "win32" && filenames.some(name => windowsReviewSuites.has(name))) {
      const { prewarmWindowsReviewFixture } = await import("./review-direct-fixture.mjs");
      fixtureCacheReady = await prepareWindowsFixtureCache(() => prewarmWindowsReviewFixture(templates));
    }
    const concurrency = nativeFixtureConcurrencyFromEnv({ sharded, serial });
    const jobs = sharded
      ? shardedFixtureJobs(filenames, process.platform, concurrency)
      : filenames.map(name => ({ name, count: 1, shard: 0 }));
    const wrappers = jobs.map(({ name, count, shard }, index) => {
      const ordinal = String(index).padStart(3, "0");
      const fixture = path.join(root, ordinal);
      const home = path.join(fixture, "home");
      const temp = path.join(fixture, "tmp");
      const localAppData = path.join(home, "appdata-local");
      const appData = path.join(home, "appdata-roaming");
      for (const dir of [fixture, home, temp, localAppData, appData]) mkdirSync(dir, { mode: 0o700 });
      const env = {
        HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: path.join(home, "config"),
        LOCALAPPDATA: localAppData, APPDATA: appData,
        XDG_DATA_HOME: path.join(home, "data"), XDG_CACHE_HOME: path.join(home, "cache"),
        XDG_STATE_HOME: path.join(home, "state"), TMPDIR: temp, TMP: temp, TEMP: temp,
        GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: config, AI_SKILLS_GIT_TEMPLATES: templates,
        ...(!fixtureCacheReady && windowsReviewSuites.has(name) ? { AI_SKILLS_WINDOWS_FIXTURE_LOCAL: "1" } : {}),
      };
      const file = path.join(root, ordinal + "-" + name);
      writeFileSync(file, [
        workerSetup,
        `Object.assign(process.env, ${JSON.stringify(env)});`,
        ...recordTiming(timings, name, file),
        ...(count > 1 ? [`globalThis[Symbol.for(${JSON.stringify(Symbol.keyFor(shardKey))})] = ${JSON.stringify({ index: shard, count })};`] : []),
        `await import(${JSON.stringify(pathToFileURL(path.join(directory, name)).href)});`,
        ...(count > 1 ? [`(await import(${JSON.stringify(import.meta.url)})).registerFixtureShard();`] : []),
        "",
      ].join("\n"), { mode: 0o600, flag: "wx" });
      return file;
    });
    const status = await runFixtureWorkers(wrappers, childEnvironment, { args, concurrency });
    if (timings) printTimings(timings, root);
    return status;
  } finally {
    if (process.platform !== "win32") unlockDirectory(path.join(root, "templates"));
    rmSync(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
  }
}

export function checkLinuxTools() {
  accessSync("/usr/bin/git", constants.X_OK);
  accessSync("/usr/bin/python3", constants.X_OK);
}

function prepareLinuxFixtures(filenames, timings, parallelism, attempted) {
  let root;
  try {
    checkLinuxTools();
    root = fixtureRoot(attempted);
    mkdirSync(path.join(root, "git-templates"), { mode: 0o700 });
    // Node sorts file paths, so ordinal wrapper paths preserve the job order.
    return {
      root, files: testFiles(filenames, root, timings, parallelism),
      dispose() {
        unlockDirectory(path.join(root, "git-templates"));
        rmSync(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
      },
    };
  } catch (error) {
    if (root) rmSync(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
    throw error;
  }
}

// The mask belongs to the process. Concurrent launches share one saved value.
let activeLaunches = 0;
let originalMask;

export async function runTestFiles(filenames, args = [], options = {}) {
  if (process.platform === "win32") return dispatchTests(filenames, args, options);
  if (activeLaunches === 0) {
    originalMask = process.umask();
    process.umask(originalMask | 0o022);
  }
  activeLaunches++;
  try {
    return await dispatchTests(filenames, args, options);
  } finally {
    if (--activeLaunches === 0) process.umask(originalMask);
  }
}

async function dispatchTests(filenames, args, {
  childEnvironment = env => env,
  serial = false, portable = false, timings: reportTimings = process.env.TEST_SHARD_TIMINGS === "1",
  platform = process.platform, parallelism = availableParallelism(),
  prepareLinux = prepareLinuxFixtures, runWorkers = runFixtureWorkers, runNative = runNativeFixtures,
} = {}) {
  const timings = reportTimings ? new Map([...filenames].sort().map(name => [name, []])) : undefined;
  const attempted = new Set();
  const native = (sharded = false) => runNative(filenames, args, { serial, sharded, timings, childEnvironment, attempted });
  if (portable || serial || args.length || parallelism < 2) return native();
  if (platform !== "linux") return native(true);

  let fixtures;
  try {
    fixtures = prepareLinux(filenames, timings, parallelism, attempted);
  } catch (error) {
    process.stderr.write(`Using unsharded fixtures. ${error.message}\n`);
    for (const files of timings?.values() ?? []) files.length = 0;
    return native();
  }

  try {
    const status = await runWorkers(fixtures.files, childEnvironment, { linuxParallelism: parallelism });
    if (timings) printTimings(timings, fixtures.root);
    return status;
  } finally {
    fixtures.dispose();
  }
}

async function main() {
  const args = process.argv.slice(2);
  const modes = new Set();
  while (args[0] === "--serial" || args[0] === "--portable") modes.add(args.shift());
  const serial = modes.has("--serial");
  const portable = modes.has("--portable");
  const filenames = discoverTestFiles();
  if (portable) {
    const missing = PORTABLE_TEST_FILES.filter((name) => !filenames.includes(name));
    if (missing.length) throw new Error(`Missing portable test files: ${missing.join(", ")}`);
  }
  return runTestFiles(portable ? PORTABLE_TEST_FILES : filenames, args, { serial, portable });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main();
}
