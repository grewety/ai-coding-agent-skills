import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { basename, join } from "node:path";
import { copyFileSync, mkdirSync, readdirSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { makePrivateTempDir } from "./helpers/private-temp.mjs";
import {
  checkLinuxTools, discoverTestFiles, testFiles, nativeFixtureConcurrency, nativeFixtureConcurrencyFromEnv,
  preferredScratchRoots,
} from "./test-shards.mjs";

const sharded = (options) => nativeFixtureConcurrency({ sharded: true, ...options });

function wikiDryRun(cli, marked) {
  const base = process.env.TMPDIR;
  const repo = join(base, "repo");
  mkdirSync(repo, { mode: 0o700 });
  const run = destination => {
    const result = spawnSync(process.execPath, [cli, "skill-doctor", "--repo", repo, "--project", "synthetic",
      "--report", destination, "--emit-observations", destination, "--dry-run", "--json"], { encoding: "utf8" });
    assert.ifError(result.error);
    assert.throws(() => statSync(destination), { code: "ENOENT" });
    return result;
  };
  const output = join(base, "report");
  const success = run(output);
  assert.equal(success.status, 0, success.stderr);
  assert.equal(JSON.parse(success.stdout).advisory, true);
  // Change only the ancestor marker, keeping all inputs and destinations fixed.
  mkdirSync(join(base, ".git"), { mode: 0o700 });
  for (const target of [output, join(marked, "report")]) {
    const failure = run(target);
    assert.equal(failure.status, 1);
    assert.equal(failure.stdout, "");
    assert.match(failure.stderr, /skill-doctor could not complete safely/);
  }
}

test("POSIX workers keep private modes and collect nested CLI coverage",
  { skip: process.platform === "win32" }, t => {
    const root = realpathSync(makePrivateTempDir("runner-", t));
    const marked = join(root, "system-temp");
    mkdirSync(join(marked, ".git"), { recursive: true, mode: 0o700 });
    const wiki = fileURLToPath(new URL("../skills/delivery-operations/wiki-delivery-sync/scripts/wiki.mjs", import.meta.url));
    const preferred = preferredScratchRoots()[0] ?? preferredScratchRoots(root)[0];
    if (!preferred) t.diagnostic("Checking native scratch, wiki dry-run and coverage without preferred tmpfs.");
    let parallel = process.platform === "linux";
    if (parallel) {
      try { checkLinuxTools(); } catch (error) {
        parallel = false;
        t.diagnostic("Checking native fallback because parallel tools are unavailable. " + error.message);
      }
    } else t.diagnostic("Parallel workers require Linux.");
    const fixtures = join(root, "tests");
    mkdirSync(fixtures, { mode: 0o700 });
    symlinkSync(new URL("../skills", import.meta.url), join(root, "skills"));
    for (const name of ["test-shards.mjs", "fixture-shards.json", "fixture-durations.json"]) {
      copyFileSync(new URL(name, import.meta.url), join(fixtures, name));
    }
    const probe = join(fixtures, "probe.test.mjs");
    const cli = join(fixtures, "cli.mjs");
    writeFileSync(cli, 'if (!process.env.NODE_V8_COVERAGE) process.exit(1);', { mode: 0o600 });
    for (const serial of process.platform === "linux" ? [true, false] : [true]) {
      const cases = [0o002, 0o022, 0o077, 0o027].map(mask => ({ mask, runtime: preferred }));
      if (preferred && serial) cases.push({ mask: 0o022 });
      for (const { mask, runtime } of cases) {
        const coverage = join(root, `coverage-${serial}-${mask}-${Boolean(runtime)}`);
        writeFileSync(probe, `
          import assert from "node:assert/strict";
          import { spawn, spawnSync } from "node:child_process";
          import { execFixtureSync } from "./test-shards.mjs";
          import { mkdirSync, statSync } from "node:fs";
          import { dirname, join } from "node:path";
          import { once } from "node:events";
          assert.equal(process.umask(), ${mask | 0o022});
          const env = process.env;
          if (${!runtime}) assert.ok(env.TMPDIR.startsWith(${JSON.stringify(root + "/")}));
          assert.equal(env.NODE_V8_COVERAGE, ${JSON.stringify(coverage)});
          assert.ok(!env.TMPDIR.startsWith(${JSON.stringify(marked)}));
          const mode = file => statSync(file).mode & 0o777;
          for (const dir of [env.HOME, dirname(env.HOME), env.TMPDIR, env.AI_SKILLS_GIT_TEMPLATES]) {
            assert.equal(mode(dir), 0o700, dir);
          }
          assert.equal(mode(process.argv[1]), 0o600);
          if (${serial || !parallel}) {
            assert.equal(mode(env.APPDATA), 0o700);
            assert.equal(mode(env.LOCALAPPDATA), 0o700);
            assert.equal(mode(env.GIT_CONFIG_GLOBAL), 0o600);
          } else assert.equal(env.GIT_CONFIG_GLOBAL, "/dev/null");
          const args = [${JSON.stringify(cli)}];
          execFixtureSync(process.execPath, args, { env: {} });
          assert.equal((await once(spawn(process.execPath, args), "exit"))[0], 0);
          ${mask === 0o022 ? `(${wikiDryRun.toString()})(${JSON.stringify(wiki)}, ${JSON.stringify(marked)});` : ""}
        `, { mode: 0o600 });
        const env = { ...process.env, NODE_V8_COVERAGE: coverage };
        if (runtime) Object.assign(env, { TMPDIR: marked, XDG_RUNTIME_DIR: runtime });
        else env.TMPDIR = root;
        delete env.NODE_TEST_CONTEXT;
        const result = spawnSync(process.execPath, ["--input-type=module", "-e", `
          import fs from "node:fs";
          import { syncBuiltinESMExports } from "node:module";
          import { runTestFiles } from "./test-shards.mjs";
          if (${!runtime && process.platform === "linux"}) {
            fs.statfsSync = () => ({ type: 0 });
            syncBuiltinESMExports();
          }
          process.umask(${mask});
          process.exitCode = await runTestFiles(["probe.test.mjs"], [], { serial: ${serial}, parallelism: 2 });
          if (process.umask() !== ${mask}) throw Error("caller mask changed");
        `], { cwd: fixtures, env, encoding: "utf8" });
        assert.ifError(result.error);
        assert.equal(result.status, 0, result.stdout + result.stderr);
        if (!serial && !parallel) assert.match(result.stderr, /Using unsharded fixtures/);
        const reports = readdirSync(coverage).map(name => JSON.parse(readFileSync(join(coverage, name))).result);
        const hits = file => reports.filter(scripts => scripts.some(script =>
          script.url === pathToFileURL(file).href && script.functions[0].ranges[0].count > 0)).length;
        assert.ok(hits(probe) >= 1);
        assert.ok(hits(cli) >= 2);
        if (mask === 0o022) assert.ok(hits(wiki) >= 1, "wiki dry-run must execute even without tmpfs");
      }
    }
  });

test("sharded native runs keep the platform process limit bounded by the CPU count", () => {
  assert.equal(sharded({ platform: "darwin", parallelism: 3 }), 3);
  assert.equal(sharded({ platform: "darwin", parallelism: 4 }), 4);
  assert.equal(sharded({ platform: "darwin", parallelism: 6 }), 6);
  assert.equal(sharded({ platform: "darwin", parallelism: 8 }), 6);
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

test("promoted suites are independent Linux jobs even with batching enabled", t => {
  const promoted = [
    "docs-site", "openspec-policy-context", "wave-train-watchdog", "wave-train-runner-derivation",
    "wave-train-runner-tick", "wave-train-runner-tick-custody", "wave-train-runner-tick-closeout",
    "wave-train-runner-tick-recovery", "wave-train-runner-tick-guards", "wave-train-runner-tick-settlement",
  ]
    .map(name => name + ".test.mjs");
  const inventory = discoverTestFiles();
  assert.ok(!inventory.includes("wave-train-runner-tick-helpers.mjs"));
  const documentation = readFileSync(new URL("./documentation.test.mjs", import.meta.url), "utf8");
  for (const file of promoted) {
    assert.ok(inventory.includes(file));
    assert.ok(!documentation.includes("./" + file.replace(".test.", ".")) && !documentation.includes("./" + file));
    assert.match(readFileSync(new URL(file, import.meta.url), "utf8"), /node:test/);
  }
  for (const parallelism of [2, 8]) {
    const files = testFiles(inventory, makePrivateTempDir("batch-", t), undefined, parallelism);
    assert.ok(files.some(path => basename(path).startsWith("batch-")));
    const wrappers = files.map(path => readFileSync(path, "utf8"));
    for (const file of promoted) {
      assert.equal(files.filter(path => basename(path) === file).length, 1, file);
      assert.equal(wrappers.filter(source => source.includes("/" + file)).length, 1, file);
    }
  }
});
