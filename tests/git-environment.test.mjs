import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import { fixtureTest as test, nestedEnvironment } from "./test-shards.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, realpath, rename, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const scripts = fileURLToPath(new URL("../skills/software-development/openspec-delivery/scripts/", import.meta.url));
const refused = ["GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE", "GIT_OBJECT_DIRECTORY", "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_NAMESPACE", "GIT_GRAFT_FILE", "GIT_SHALLOW_FILE", "GIT_REPLACE_REF_BASE", "GIT_CONFIG_COUNT", "GIT_CONFIG_PARAMETERS"];
const runtime = ["PATH", "HOME", "XDG_CONFIG_HOME", "TMPDIR", "TMP", "TEMP"];
const windows = ["SystemRoot", "WINDIR", "ComSpec", "PATHEXT", "USERPROFILE", "APPDATA", "LOCALAPPDATA"];
const selectors = ["GIT_CONFIG_GLOBAL", "GIT_CONFIG_SYSTEM", "GIT_CONFIG_NOSYSTEM"];
const fixed = { GIT_NO_REPLACE_OBJECTS: "1", GIT_OPTIONAL_LOCKS: "0", LC_ALL: "C" };
const darwinObserverSelfInjection = "__CF_USER_TEXT_ENCODING";
const windowsProcessBaseline = { HOMEDRIVE: "", HOMEPATH: "", LOGONSERVER: "", SYSTEMDRIVE: "", USERDOMAIN: "", USERNAME: "" };
// Node on Darwin records this after CoreFoundation startup. It is not in the helper env object.
function inheritedChildEnv(recorded, expected) {
  const env = { ...recorded };
  if (Object.hasOwn(env, darwinObserverSelfInjection) && !Object.hasOwn(expected, darwinObserverSelfInjection)) delete env[darwinObserverSelfInjection];
  return env;
}

test("Darwin Node observer self-injection is not a helper forward", () => {
  const expected = { PATH: "/bin", LC_ALL: "C" };
  const recorded = { ...expected, [darwinObserverSelfInjection]: "0x1F5:0x0:0x0", SYNTHETIC_CREDENTIAL: "leak" };
  const compared = inheritedChildEnv(recorded, expected);
  assert.equal(Object.hasOwn(compared, darwinObserverSelfInjection), false);
  assert.equal(compared.SYNTHETIC_CREDENTIAL, "leak");
  const forwarded = { ...expected, [darwinObserverSelfInjection]: "forwarded" };
  assert.equal(inheritedChildEnv(forwarded, forwarded)[darwinObserverSelfInjection], "forwarded");
});
// Git for Windows accepts the Win32 device name, not Node's \\.\nul path.
const gitNullDevice = process.platform === "win32" ? "NUL" : os.devNull;
const environmentModule = () => import(pathToFileURL(path.join(scripts, "git-environment.mjs")));

test("immutable Git cache refuses relative and empty PATH entries", async () => {
  const { inspectImmutableStore } = await environmentModule();
  const env = { GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "", PATH: "relative:/usr/bin" };
  assert.equal(inspectImmutableStore(process.cwd(), env), null);
  assert.equal(inspectImmutableStore(process.cwd(), { ...env, PATH: ":/usr/bin" }), null);
});

test("environment constructor reads only present allowlisted values after checking all names", async () => {
  const { gitEnvironment } = await environmentModule();
  for (const platform of ["linux", "darwin", "win32"]) {
    const allowed = [...runtime, ...(platform === "win32" ? windows : []), ...selectors];
    const reads = [];
    const source = {};
    for (const name of allowed) Object.defineProperty(source, name, { enumerable: true, get() { reads.push(name); return name; } });
    for (const name of ["SYNTHETIC_CREDENTIAL", "NODE_OPTIONS", "LD_PRELOAD", "DYLD_INSERT_LIBRARIES", "GIT_SSH_COMMAND", "GIT_TRACE", ...Object.keys(fixed), ...(platform === "win32" ? [] : windows)]) {
      Object.defineProperty(source, name, { enumerable: true, get() { throw new Error(`Unexpected value read: ${name}`); } });
    }
    assert.deepEqual(gitEnvironment(source, platform), { ...Object.fromEntries(allowed.map((name) => [name, name])), ...fixed, ...(platform === "win32" ? windowsProcessBaseline : {}) });
    assert.deepEqual(reads.sort(), allowed.sort());
    assert.deepEqual(gitEnvironment({}, platform), { ...fixed, ...(platform === "win32" ? windowsProcessBaseline : {}) });
    assert.deepEqual(gitEnvironment(Object.fromEntries(selectors.map((name) => [name, ""])), platform), { ...Object.fromEntries(selectors.map((name) => [name, ""])), ...fixed, ...(platform === "win32" ? windowsProcessBaseline : {}) });
    for (const name of refused) {
      for (const value of ["", "synthetic"]) assert.throws(() => gitEnvironment({ [name]: value }, platform), /override/i);
      const unread = Object.defineProperties({}, {
        PATH: { enumerable: true, get() { throw new Error("Read before refusal"); } },
        [name]: { enumerable: true, get() { throw new Error("Read forbidden value"); } },
      });
      assert.throws(() => gitEnvironment(unread, platform), /override/i);
      if (platform === "win32") assert.throws(() => gitEnvironment({ [name.toLowerCase()]: "" }, platform), /override/i);
      else    assert.deepEqual(gitEnvironment({ [name.toLowerCase()]: "" }, platform), { ...fixed, ...(platform === "win32" ? windowsProcessBaseline : {}) });
    }
  }
});

test("Windows name simulation canonicalizes allowlist names and refuses ambiguous aliases before reads", async () => {
  const { gitEnvironment } = await environmentModule();
  for (const name of [...runtime, ...windows, ...selectors]) {
    const alias = name === name.toLowerCase() ? name.toUpperCase() : name.toLowerCase();
    assert.deepEqual(gitEnvironment({ [alias]: "synthetic" }, "win32"), { [name]: "synthetic", ...fixed, ...windowsProcessBaseline });
    const source = {};
    for (const key of [name, alias]) Object.defineProperty(source, key, { enumerable: true, get() { throw new Error("Read ambiguous value"); } });
    assert.throws(() => gitEnvironment(source, "win32"), /ambiguous|duplicate/i);
  }
  for (const platform of ["linux", "darwin"]) assert.deepEqual(gitEnvironment({ PATH: "one", Path: "two", home: "ignored" }, platform), { PATH: "one", ...fixed });
});

async function fixture(t, { simpleConfig = false } = {}) {
  const scratch = await realpath(await mkdtemp(path.join(os.tmpdir(), "git-environment-")));
  t.after(() => rm(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const repo = path.join(scratch, "repo");
  const home = path.join(scratch, "home");
  await mkdir(home);
  await mkdir(path.join(repo, "openspec/changes/example/specs/example"), { recursive: true });
  const env = {};
  for (const name of [...runtime, ...windows]) {
    const key = Object.keys(process.env).find((key) => process.platform === "win32" ? key.toUpperCase() === name.toUpperCase() : key === name);
    if (key !== undefined) env[name] = process.env[key];
  }
  Object.assign(env, { HOME: home, XDG_CONFIG_HOME: home, USERPROFILE: home, APPDATA: home, LOCALAPPDATA: home, GIT_CONFIG_GLOBAL: gitNullDevice, GIT_CONFIG_NOSYSTEM: "1" });
  const git = (...args) => {
    const result = spawnSync("git", ["-C", repo, ...args], { env, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  git("init", "-b", "main");
  // Extra config sections would force fallback before topology probes run.
  if (!simpleConfig) configureFixtureGit(repo);
  git("config", "user.name", "Fixture");
  git("config", "user.email", "fixture@example.invalid");
  git("config", "commit.gpgsign", "false");
  git("config", "core.hooksPath", path.join(scratch, "no-hooks"));
  if (process.platform === "win32") git("config", "core.longpaths", "true");
  for (const [file, bytes] of Object.entries({
    "openspec/config.yaml": "schema: spec-driven\n",
    "openspec/changes/example/.openspec.yaml": "schema: spec-driven\n",
    "openspec/changes/example/proposal.md": "# Scope\nSynthetic fixture.\n",
    "openspec/changes/example/tasks.md": "- [ ] 1.1 Implement\n",
    "openspec/changes/example/specs/example/spec.md": "## ADDED Requirements\nSynthetic fixture.\n",
  })) await writeFile(path.join(repo, file), bytes);
  git("add", ".");
  git("commit", "-m", "fixture");
  const base = git("rev-parse", "HEAD");
  const observed = path.join(scratch, "children.jsonl");
  const preload = path.join(scratch, "observe.mjs");
  // Record the actual options supplied by each helper while still executing Git.
  await writeFile(preload, `import { appendFileSync } from "node:fs";
import cp from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
const original = cp.execFileSync;
cp.execFileSync = (command, args, options) => {
  if (command === "git") appendFileSync(${JSON.stringify(observed)}, JSON.stringify({ env: options.env, args }) + "\\n");
  return original(command, args, options);
};
syncBuiltinESMExports();
`);
  function invoke(helper, selected = env, instrument = true) {
    const args = helper === "change-guard.mjs"
      ? ["candidate", "--head", base, "--plan", base]
      : ["prepare"];
    const result = spawnSync(process.execPath, [...(instrument ? ["--import", pathToFileURL(preload).href] : []), path.join(scripts, helper), ...args, "--repo", repo, "--change", "example", "--base", base], { env: selected, encoding: "utf8" });
    return { status: result.status, ...JSON.parse(result.stdout || "{}"), stderr: result.stderr };
  }
  return { scratch, repo, home, env, git, base, observed, invoke };
}

for (const helper of ["change-guard.mjs", "change-workspace.mjs"]) {
  test(`${helper}: real fixtures retain replacement-ref and graft refusal`, async (t) => {
    const f = await fixture(t);
    f.git("update-ref", `refs/replace/${f.base}`, f.base);
    let result = f.invoke(helper, f.env, false);
    assert.equal(result.status, 1);
    assert.match(result.error, /replace refs/i);
    f.git("update-ref", "-d", `refs/replace/${f.base}`);
    await writeFile(path.join(f.repo, ".git/info/grafts"), `${f.base}\n`);
    result = f.invoke(helper, f.env, false);
    assert.equal(result.status, 1);
    assert.match(result.error, /graft/i);
    assert.equal(await readFile(path.join(f.repo, ".git/info/grafts"), "utf8"), `${f.base}\n`);
  });

  test(`${helper}: selected global fsmonitor command stays neutralized`, async (t) => {
    const f = await fixture(t);
    const marker = path.join(f.scratch, "fsmonitor-ran");
    const hook = path.join(f.scratch, process.platform === "win32" ? "fsmonitor.cmd" : "fsmonitor.sh");
    if (process.platform === "win32") await writeFile(hook, `@echo off\r\necho ran > "${marker}"\r\n`);
    else {
      await writeFile(hook, `#!/bin/sh\nprintf ran > '${marker}'\n`);
      await chmod(hook, 0o755);
    }
    const config = path.join(f.scratch, "global.config");
    const configuredHook = process.platform === "win32" ? hook.replaceAll("\\", "/") : hook;
    await writeFile(config, `[core]\n\tfsmonitor = ${JSON.stringify(configuredHook)}\n`);
    const result = f.invoke(helper, { ...f.env, GIT_CONFIG_GLOBAL: config }, false);
    assert.equal(result.status, 0, result.error);
    await assert.rejects(readFile(marker), { code: "ENOENT" });
  });

  test(`${helper}: every forbidden override refuses before launching a child, including empty values`, async (t) => {
    const f = await fixture(t);
    for (const name of ["GIT_DIR", "GIT_CONFIG_COUNT"]) {
      for (const key of process.platform === "win32" ? [name, name.toLowerCase()] : [name]) {
        for (const value of ["", "synthetic"]) {
          const result = f.invoke(helper, { ...f.env, [key]: value });
          assert.equal(result.status, 1, `${key}=${value}`);
          assert.match(result.error, /override/i);
          await assert.rejects(readFile(f.observed), { code: "ENOENT" });
        }
      }
    }
  });

  test(`${helper}: real Git honors isolated global/system and absent/empty configuration selectors`, async (t) => {
    const f = await fixture(t);
    const ignored = path.join(f.scratch, "ignore");
    const global = path.join(f.scratch, "global.config");
    const system = path.join(f.scratch, "system.config");
    const artifact = path.join(f.repo, "synthetic-untracked.txt");
    const artifactBytes = Buffer.from("preserve this work\n");
    await writeFile(ignored, "synthetic-untracked.txt\n");
    const config = `[core]\n\texcludesFile = ${JSON.stringify(ignored)}\n`;
    await writeFile(global, config);
    await writeFile(system, config);
    await writeFile(path.join(f.home, ".gitconfig"), config);
    await writeFile(artifact, artifactBytes);
    const cases = [
      { selectors: { GIT_CONFIG_GLOBAL: global, GIT_CONFIG_NOSYSTEM: "1" }, ignored: true },
      { selectors: { GIT_CONFIG_NOSYSTEM: "1" }, ignored: true },
      { selectors: { GIT_CONFIG_GLOBAL: "", GIT_CONFIG_NOSYSTEM: "1" }, ignored: false },
      { selectors: { GIT_CONFIG_GLOBAL: gitNullDevice, GIT_CONFIG_NOSYSTEM: "1" }, ignored: false },
      ...[undefined, "", "0", "1"].map((value) => ({ selectors: { GIT_CONFIG_GLOBAL: gitNullDevice, GIT_CONFIG_SYSTEM: system, ...(value === undefined ? {} : { GIT_CONFIG_NOSYSTEM: value }) }, ignored: value !== "1" })),
      { selectors: { GIT_CONFIG_GLOBAL: "", GIT_CONFIG_SYSTEM: "", GIT_CONFIG_NOSYSTEM: "" }, ignored: false },
    ];
    for (const entry of cases) {
      const env = { ...f.env };
      for (const name of selectors) delete env[name];
      Object.assign(env, entry.selectors);
      const result = f.invoke(helper, env);
      const diagnostic = JSON.stringify({ ...entry, result });
      if (helper === "change-guard.mjs") {
        assert.equal(result.status, 1, diagnostic);
        assert.equal(result.error, entry.ignored
          ? "Dirty checkout; unclassified ignored input: synthetic-untracked.txt"
          : "Dirty checkout; preserve uncommitted work", diagnostic);
      } else {
        assert.equal(result.status, entry.ignored ? 0 : 1, diagnostic);
        if (!entry.ignored) assert.match(result.error, /dirty|clean/i);
      }
      const children = (await readFile(f.observed, "utf8")).trim().split("\n").map(JSON.parse);
      for (const { env: child } of children) {
        for (const name of selectors) {
          assert.equal(Object.hasOwn(child, name), Object.hasOwn(entry.selectors, name), name);
          assert.equal(child[name], entry.selectors[name], name);
        }
      }
      await rm(f.observed);
      assert.deepEqual(await readFile(artifact), artifactBytes);
    }
    for (const name of ["GIT_CONFIG_GLOBAL", "GIT_CONFIG_SYSTEM"]) {
      const invalid = path.join(f.scratch, "invalid.config");
      await writeFile(invalid, "[invalid syntax\n");
      const result = f.invoke(helper, { ...f.env, GIT_CONFIG_NOSYSTEM: "0", [name]: invalid }, false);
      assert.equal(result.status, 1, name);
      assert.match(result.error, /bad config|invalid config/i);
    }
  });

  test(`${helper}: actual Git child inherits only allowed values and fixed controls`, async (t) => {
    const f = await fixture(t);
    const env = { ...f.env, SYNTHETIC_CREDENTIAL: "must-not-reach-child", GIT_TRACE: "1", GIT_SSH_COMMAND: "synthetic-do-not-run", GIT_NO_REPLACE_OBJECTS: "0", GIT_OPTIONAL_LOCKS: "1", LC_ALL: "synthetic-locale" };
    const selected = { ...env };
    if (process.platform === "win32") {
      delete selected.PATH;
      selected.Path = env.PATH;
    }
    const result = f.invoke(helper, nestedEnvironment(selected));
    assert.equal(result.status, 0, result.error ?? result.stderr);
    const children = (await readFile(f.observed, "utf8")).trim().split("\n").map(JSON.parse);
    assert.ok(children.length > 1);
    const expected = Object.fromEntries([...runtime, ...(process.platform === "win32" ? windows : []), ...selectors].filter((key) => Object.hasOwn(env, key)).map((key) => [key, env[key]]));
    Object.assign(expected, fixed);
    if (process.platform === "win32") Object.assign(expected, windowsProcessBaseline);
    for (const child of children) {
      assert.deepEqual(inheritedChildEnv(child.env, expected), expected);
      assert.deepEqual(child.args.slice(0, 5), ["--no-optional-locks", "-c", "core.fsmonitor=false", "-C", f.repo]);
    }
    const actual = spawnSync(process.execPath, ["-e", "process.stdout.write(JSON.stringify(process.env))"], { env: nestedEnvironment(expected), encoding: "utf8" });
    assert.equal(actual.status, 0, actual.stderr);
    assert.deepEqual(inheritedChildEnv(JSON.parse(actual.stdout), expected), expected);
  });
}

test("planning rejects corrupted batch blobs and topology changes on native Git", async (t) => {
  const f = await fixture(t, { simpleConfig: true });
  const module = pathToFileURL(path.join(scripts, "change-guard.mjs")).href;
  const probe = `
    import cp from "node:child_process";
    import { syncBuiltinESMExports } from "node:module";
    import { writeFileSync } from "node:fs";
    const original = cp.execFileSync;
    cp.execFileSync = (cmd, args, options) => {
      const result = original(cmd, args, options);
      if (args.includes("--batch")) {
        if (process.argv[3] === "corrupt") result[result.indexOf(10) + 1] ^= 1;
        else writeFileSync(process.argv[1] + "/.git/info/grafts", "");
      }
      return result;
    };
    syncBuiltinESMExports();
    const { planning } = await import(${JSON.stringify(module)});
    try { planning(process.argv[1], process.argv[2], "example"); }
    catch (error) { console.error(error.message); process.exit(1); }
  `;
  const env = f.env;
  const corrupt = spawnSync(process.execPath, ["--input-type=module", "-e", probe, f.repo, f.base, "corrupt"], { env, encoding: "utf8" });
  assert.equal(corrupt.status, 1, corrupt.stderr);
  assert.match(corrupt.stderr, /batch object content differs/);
  const changed = spawnSync(process.execPath, ["--input-type=module", "-e", probe, f.repo, f.base, "topology"], { env, encoding: "utf8" });
  assert.equal(changed.status, 1, changed.stderr);
  assert.match(changed.stderr, /topology|graft|object store/i);
  const { inspectImmutableStore } = await environmentModule();
  assert.equal(inspectImmutableStore(f.repo, env), null);
});

test("nested synchronous snapshots close before detached work can read or repopulate them", async () => {
  const { immutableReads, rememberImmutable, withGitSnapshot } = await environmentModule();
  let detached;
  const result = withGitSnapshot(() => {
    rememberImmutable("proof", Buffer.from("sealed"));
    detached = new Promise((resolve, reject) => {
      setImmediate(() => {
        try {
          withGitSnapshot(() => {
            assert.equal(immutableReads.has("proof"), false);
            rememberImmutable("proof", Buffer.from("late"));
            assert.equal(immutableReads.get("proof"), undefined);
          });
          resolve();
        } catch (error) { reject(error); }
      });
    });
    return withGitSnapshot(() => {
      const bytes = immutableReads.get("proof");
      bytes.fill(0);
      return immutableReads.get("proof").toString();
    });
  });
  assert.equal(result, "sealed");
  await detached;
  await withGitSnapshot(async () => {
    assert.equal(immutableReads.get("proof"), undefined);
    rememberImmutable("proof", Buffer.from("new"));
    await Promise.resolve();
    assert.equal(immutableReads.get("proof").toString(), "new");
  });
  assert.equal(immutableReads.get("proof"), undefined);
});

function runSnapshotProbe(f, source, ...args) {
  const file = pathToFileURL(path.join(scripts, "git-environment.mjs")).href;
  const code = `
    import assert from "node:assert/strict";
    import fs from "node:fs";
    import path from "node:path";
    import cp from "node:child_process";
    import { syncBuiltinESMExports } from "node:module";
    const [repo, head, ...extra] = process.argv.slice(1);
    const calls = [];
    const original = cp.execFileSync;
    cp.execFileSync = (exe, args, options) => {
      calls.push(args.slice(5));
      return original(exe, args, options);
    };
    syncBuiltinESMExports();
    const { childEnv, inspectImmutableStore, repositoryTopology, runGit, verifyCommit, withGitSnapshot } =
      await import(${JSON.stringify(file)});
    ${source}
  `;
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", code, f.repo, f.base, ...args],
    { env: f.env, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
}

test("verified snapshots preserve NUL tree bytes and bounds across regular and linked checkouts", async (t) => {
  const f = await fixture(t, { simpleConfig: true });
  const linked = path.join(f.scratch, "linked");
  f.git("worktree", "add", "--detach", linked, f.base);
  f.git("config", "core.precomposeunicode", "true");
  f.git("config", "core.ignorecase", "true");
  f.git("config", "core.symlinks", "false");
  runSnapshotProbe(f, `
    const args = ["ls-tree", "-r", "-t", "-z", "--full-tree", head, "--", "openspec"];
    const baseline = runGit(repo, 65536, args);
    assert.ok(baseline.includes(0));
    for (const root of [repo, extra[0]]) {
      withGitSnapshot(() => {
        repositoryTopology(root);
        const before = calls.length;
        assert.deepEqual(runGit(root, 65536, args), baseline);
        assert.deepEqual(runGit(root, 65536, args), baseline);
        assert.equal(calls.length - before, inspectImmutableStore(root, childEnv()) ? 1 : 2);
        assert.throws(() => runGit(root, 2, args), {code: "ENOBUFS"});
      });
    }
  `, linked);
});

test("the native Darwin Git installation qualifies with Unicode and case settings", {
  skip: process.platform !== "darwin" && "Requires the native macOS Git PATH",
}, async t => {
  const f = await fixture(t, { simpleConfig: true });
  f.git("config", "core.precomposeunicode", "true");
  f.git("config", "core.ignorecase", "true");
  const { inspectImmutableStore } = await environmentModule();
  assert.ok(inspectImmutableStore(f.repo, f.env), "Expected Apple or non-writable Homebrew Git on the runner PATH");
});

test("a Windows git.com shadow prevents native Git qualification", {
  skip: process.platform !== "win32" && "Requires Windows executable discovery",
}, async t => {
  const f = await fixture(t, { simpleConfig: true });
  const shadow = path.join(f.scratch, "shadow");
  await mkdir(shadow);
  await writeFile(path.join(shadow, "git.com"), "inert fixture");
  const { inspectImmutableStore } = await environmentModule();
  assert.equal(inspectImmutableStore(f.repo, { ...f.env, PATH: shadow + path.delimiter + f.env.PATH }), null);
});

test("fresh checkpoints reject config edits with both ordinary and linked object stores", async t => {
  const f = await fixture(t, { simpleConfig: true });
  const config = path.join(f.repo, ".git", "config");
  const before = await readFile(config);
  const mutation = `
    assert.throws(() => withGitSnapshot(() => {
      repositoryTopology(repo);
      assert.equal(verifyCommit(repo, head), head);
      fs.appendFileSync(path.join(repo, ".git", "config"), "\\n# config mutation\\n");
      assert.throws(() => repositoryTopology(repo), /topology or configuration changed/);
    }), /topology or configuration changed/);
  `;
  runSnapshotProbe(f, mutation);
  await writeFile(config, before);
  const objects = path.join(f.repo, ".git", "objects");
  const target = path.join(f.scratch, "objects");
  await rename(objects, target);
  await symlink(target, objects, process.platform === "win32" ? "junction" : "dir");
  runSnapshotProbe(f, `
    assert.equal(inspectImmutableStore(repo, childEnv()), null);
    assert.equal(verifyCommit(repo, head), head);
    const args = ["ls-tree", "-r", "-z", "--full-tree", head];
    withGitSnapshot(() => {
      repositoryTopology(repo);
      const before = calls.length;
      assert.deepEqual(runGit(repo, 65536, args), runGit(repo, 65536, args));
      assert.equal(calls.length - before, 2);
    });
    ${mutation}
  `);
});

test("packed replacement refs are refused and alternate or shallow stores stay uncached", async t => {
  const f = await fixture(t, { simpleConfig: true });
  const objects = path.join(f.repo, ".git", "objects");
  const alternate = path.join(f.scratch, "alternate");
  await mkdir(alternate);
  const alternates = path.join(objects, "info", "alternates");
  await writeFile(alternates, alternate.replaceAll("\\", "/") + "\n");
  runSnapshotProbe(f, `
    assert.equal(inspectImmutableStore(repo, childEnv()), null);
    withGitSnapshot(() => {
      repositoryTopology(repo);
      assert.equal(verifyCommit(repo, head), head);
    });
  `);
  await rm(alternates);
  const shallow = path.join(f.repo, ".git", "shallow");
  await writeFile(shallow, f.base + "\n");
  runSnapshotProbe(f, `
    assert.equal(inspectImmutableStore(repo, childEnv()), null);
    assert.equal(verifyCommit(repo, head), head);
  `);
  await rm(shallow);
  const replacement = f.git("commit-tree", `${f.base}^{tree}`, "-m", "Orphan replacement");
  f.git("update-ref", `refs/replace/${f.base}`, replacement);
  f.git("pack-refs", "--all");
  assert.match(await readFile(path.join(f.repo, ".git", "packed-refs"), "utf8"), /refs\/replace\//);
  runSnapshotProbe(f, `assert.throws(() => repositoryTopology(repo), /replace refs/);`);
});

test("object store replacement invalidates an open snapshot even when its objects are identical", async t => {
  const f = await fixture(t, { simpleConfig: true });
  runSnapshotProbe(f, `
    assert.throws(() => withGitSnapshot(() => {
      repositoryTopology(repo);
      assert.equal(verifyCommit(repo, head), head);
      const store = path.join(repo, ".git", "objects");
      fs.renameSync(store, store + "-old");
      fs.cpSync(store + "-old", store, {recursive: true});
      repositoryTopology(repo);
    }), /topology or configuration changed/);
  `);
});

test("separate Git topology selectors retain contributor contract bytes on the fallback path", async t => {
  const f = await fixture(t, { simpleConfig: true });
  f.git("config", "core.fsync", "none");
  await mkdir(path.join(f.repo, "nested"));
  await writeFile(path.join(f.repo, "AGENTS.md"), "# Root contract\n");
  await writeFile(path.join(f.repo, "nested", "CLAUDE.md"), "# Nested contract\n");
  f.git("add", ".");
  f.git("commit", "-m", "Nested contributor contracts");
  f.base = f.git("rev-parse", "HEAD");
  const guard = pathToFileURL(path.join(scripts, "change-guard.mjs")).href;
  runSnapshotProbe(f, `
    const observed = cp.execFileSync;
    cp.execFileSync = (exe, args, options) => {
      const output = observed(exe, args, options);
      return args.includes("--show-toplevel") && args.includes("--git-common-dir")
        ? Buffer.concat([output, Buffer.from("ambiguous combined framing\\n")]) : output;
    };
    syncBuiltinESMExports();
    const { createHash } = await import("node:crypto");
    const { integratedPolicyContext } = await import(${JSON.stringify(guard)});
    const context = integratedPolicyContext(repo, head, head);
    const digest = source => createHash("sha256").update(source).digest("hex");
    assert.deepEqual(context.contractInputs, {
      "AGENTS.md": digest("# Root contract\\n"),
      "nested/CLAUDE.md": digest("# Nested contract\\n"),
    });
    assert.ok(calls.some(args => args.join(" ") === "rev-parse --path-format=absolute --git-common-dir"));
    assert.ok(calls.some(args => args.includes("--batch")));
  `);
});

test("SHA-256 repositories retain Git commit and exact tree semantics", async t => {
  const f = await fixture(t);
  const repo = path.join(f.scratch, "sha256");
  const git = (...args) => {
    const result = spawnSync("git", ["-C", repo, ...args], { env: f.env, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  await mkdir(repo);
  git("init", "--object-format=sha256");
  configureFixtureGit(repo);
  git("-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "--allow-empty", "-m", "SHA-256");
  const head = git("rev-parse", "HEAD");
  runSnapshotProbe({ ...f, repo, base: head }, `
    assert.equal(head.length, 64);
    withGitSnapshot(() => {
      repositoryTopology(repo);
      assert.equal(verifyCommit(repo, head), head);
      assert.equal(runGit(repo, 65536, ["ls-tree", "-r", "-z", "--full-tree", head]).length, 0);
    });
  `);
});
