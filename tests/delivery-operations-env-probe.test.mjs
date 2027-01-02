import { fixtureTest } from "./test-shards.mjs";
import childProcess from "node:child_process";
import assert from "node:assert/strict";
import { chmod, lstat, mkdir, rename, rm, symlink, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  boot, gitIn, loadWiki, privateNote, privateFixtureDirectory, repoPair, scratch, snapshotFiles, wiki, write,
} from "./delivery-operations-fixture.mjs";

fixtureTest("env-probe uses bounded direct commands and platform-specific defaults", async (t) => {
  const { validateMetadata } = await import("../scripts/validate-openspec-metadata.mjs");
  const { inspectPlanning } = await loadWiki("wiki-briefs");
  const custody = await wiki("references/brief-custody.md");
  assert.match(custody, /\]\(local-environment-onboarding\.md\)/);
  assert.match(custody, /doctor --readiness-lint.*wave-plan --readiness-lint/);
  const root = await scratch(t);
  await mkdir(path.join(root, "openspec/specs/demo"), { recursive: true });
  await write(root, "openspec/specs/demo/spec.md",
    "---\nmetadata_version: 1\nartifact: spec\ncapability: demo\n---\n# Demo\n");
  const configure = source => write(root, "openspec/config.yaml", "schema: spec-driven\n" + source);
  for (const scope of ["unset", "project", "global"]) {
    await configure((scope === "unset" ? "" : "skillsScope: " + scope + "\n") +
      "githubCopilot: { cloudAgent: true }\noperations:\n  apply:\n    guidance: [Test]\n  archive: {}\n");
    await validateMetadata({ root });
    const { lifecycle, findings } = inspectPlanning(root);
    assert.deepEqual(findings, []);
    assert.equal(lifecycle.skillsScope, scope);
    assert.deepEqual(lifecycle.operations, ["apply", "archive"]);
  }
  for (const bad of ["skillsScope: false", "skillsScope: local", "githubCopilot: { cloudAgent: 1 }",
    "operations: { apply: { guidance: [false] } }", "operations: { unknown: {} }", "operations: []"]) {
    await configure(bad);
    await assert.rejects(validateMetadata({ root }), /Invalid/);
    assert.equal(inspectPlanning(root).lifecycle.status, "invalid");
  }
  await t.test("environment hints flag conflicting lockfiles and duplicate ownership", async () => {
    const probe = await loadWiki("wiki-env-probe");
    const runtime = await loadWiki("wiki-runtime");
    assert.strictEqual(probe.setupHints, runtime.setupHints);
    assert.strictEqual(probe.noteOwnership, runtime.noteOwnership);
    assert.deepEqual(runtime.setupHints(["package-lock.json"]), ["npm ci --offline --ignore-scripts"]);
    assert.match(runtime.setupHints(["package-lock.json", "pnpm-lock.yaml"])[0], /^Confirm which/);
    const note = "## Workspace & Worktree Policy\n- alpha: external-adr005";
    assert.equal(runtime.noteOwnership(note).get("alpha"), "external-adr005");
    assert.equal(runtime.noteOwnership(note + "\n- alpha: orca-managed").get("alpha"), null);
  });
  const { envProbe, renderOverview, supervisorReadiness } = await loadWiki("wiki-env-probe");
  const state = "/private-state";
  const cache = "/private-cache";
  const visited = [];
  const inspect = (env, platform = "linux") => supervisorReadiness(root, {
    platform, env, filesystem: {
      lstatSync(file) {
        visited.push(file);
        if (file === "/denied") throw new Error("sensitive exception");
        if (file === "/fresh") throw Object.assign(new Error(file), { code: "ENOENT" });
        return {
          mode: file === state ? 0o775 : file === cache ? 0o755 : 0o700,
          isDirectory: () => !["/link", "/file"].includes(file),
          isSymbolicLink: () => file === "/link",
        };
      },
    },
  });
  const active = { XDG_STATE_HOME: state, XDG_CACHE_HOME: cache };
  const both = inspect(active);
  assert.equal(both.status, "fail");
  assert.match(both.message, /XDG_STATE_HOME \(mode 0775\).*XDG_CACHE_HOME \(mode 0755\).*0700/);
  assert.doesNotMatch(both.message, /private-/);
  for (const [key, other] of [["XDG_STATE_HOME", "XDG_CACHE_HOME"], ["XDG_CACHE_HOME", "XDG_STATE_HOME"]]) {
    for (const base of ["/denied", "/link/", "/link/child", "/file"]) {
      const failure = inspect({ [key]: base });
      assert.equal(failure.status, "fail");
      assert.ok(failure.message.includes(key + " cannot be verified"), failure.message);
      assert.match(failure.message, /0700/);
      assert.doesNotMatch(failure.message, /\(mode 0|\/denied|\/link|\/file|sensitive exception/);
    }
    visited.length = 0;
    const relative = inspect({ [key]: "relative/dir", [other]: state });
    assert.ok(relative.message.includes(other) && !relative.message.includes(key));
    assert.deepEqual(visited, ["/", state]);
  }
  const baseline = inspect({});
  assert.match(baseline.message, /missing/);
  assert.deepEqual(inspect({ XDG_STATE_HOME: "/secure", XDG_CACHE_HOME: "/fresh" }), baseline);
  visited.length = 0;
  assert.deepEqual(inspect({ XDG_STATE_HOME: "", XDG_CACHE_HOME: "" }), baseline);
  assert.deepEqual(inspect({ ...active, OPENSPEC_DELIVERY_RECORDS_ROOT: "/records",
    OPENSPEC_DELIVERY_CACHE_ROOT: "/cache" }), baseline);
  const windowsRoot = path.win32.join("C:", path.win32.sep, "fixture");
  inspect({ XDG_STATE_HOME: windowsRoot, XDG_CACHE_HOME: windowsRoot }, "win32");
  assert.deepEqual(visited, []);
  for (const [platform, binary, version, ready] of [["linux", "openspec", "2.3.9", false],
    ["linux", "openspec", "2.4.0", false], ["linux", "openspec", "2.5.0", true],
    ["linux", "openspec", "2.4.1", false], ["linux", "openspec", "2.4.2", true],
    ["win32", "openspec.exe", "2.4.2", true], ["win32", "openspec.cmd", "3.0.0", true],
    ["darwin", "openspec", "2.4.2-beta", false]]) {
    const paths = platform === "win32" ? path.win32 : path.posix;
    const bin = paths.resolve(platform === "win32" ? path.win32.join("C:", path.win32.sep, "fixture") : "/fixture");
    const file = paths.join(bin, binary);
    const js = paths.join(bin, "node_modules/@fission-ai/openspec/bin/openspec.js");
    const npm = binary.endsWith(".cmd") || platform === "darwin";
    const calls = [];
    const observe = online => envProbe(bin, { platform, env: { PATH: bin, OPENSPEC_NO_UPDATE_CHECK: "1" }, home: bin, online,
      filesystem: { statSync: name => ({ isFile: () => [file, js].includes(name) }),
        realpathSync: () => npm ? js : file, accessSync() {} },
      vaultRoot: () => bin, baseline: () => ({}), wikiCheck: () => [], verifyPrivate() {},
      command(program, args, options) {
        calls.push([program, args, options.shell]);
        assert.equal(options.env.OPENSPEC_NO_UPDATE_CHECK, online ? undefined : "1");
        if (version === "2.3.9" && args.includes("version")) return { status: 1, stderr: "unknown command 'version'" };
        return { status: 0, stdout: args.includes("--version") ? version : JSON.stringify({
          schemaVersion: 1, version, update: { status: "available", command: "private" },
          install: npm ? { scope: online ? "global" : "project", packageManager: "npm" } :
            { scope: "standalone", packageManager: null },
        }) };
      },
    }).tools.openspec;
    const result = observe(false);
    assert.equal(result.origin, npm ? "npm" : "standalone");
    assert.deepEqual(result.capabilities, { store: ready, doctor: ready, context: ready });
    const expected = binary.endsWith(".cmd") ? [process.execPath, [js, "version", "--json"], false] :
      [file, ["version", "--json"], false];
    assert.deepEqual(calls, version === "2.3.9" ? [expected, [file, ["--version"], false]] : [expected]);
    if (binary.endsWith(".cmd")) {
      const online = observe(true);
      assert.equal(online.update, "available");
      assert.equal(online.ready, true);
      assert.deepEqual(calls.at(-1), [process.execPath, [js, "version", "--json", "--check"], false]);
      assert.equal(JSON.stringify(online).includes("private"), false);
    }
  }
  for (const platform of ["linux", "darwin", "win32"]) {
    const windows = platform === "win32";
    const paths = windows ? path.win32 : path.posix;
    const home = windows ? path.posix.join("C:", "Fixture") : "/fixture";
    const root = paths.join(home, "vault");
    const bin = paths.join(home, "bin");
    const socket = paths.join(home, "agent.sock");
    const calls = [];
    const files = new Set((windows ? ["codex.exe", "openspec.cmd", "git.exe", "py.exe"] :
      ["codex", "openspec", "git", "tmux"]).map((file) => paths.join(bin, file)));
    const observation = envProbe(root, {
      platform, arch: "arm64", home,
      env: { PATH: bin, SHELL: windows ? "pwsh.exe" : "/bin/zsh", SSH_AUTH_SOCK: socket, TMUX: `${socket},1,0`,
        ...(platform === "darwin" ? { XDG_STATE_HOME: "/fixture/custom-state" } : {}), API_TOKEN: "sentinel-secret" },
      filesystem: {
        statSync: (file) => ({ isFile: () => files.has(file) }),
        lstatSync: (file) => file === socket && !windows ? { isSocket: () => true } : undefined,
        accessSync() {},
        readdirSync: () => ["openssh-ssh-agent"],
      },
      command(file, args, options) {
        calls.push({ file, args, options });
        if (args.includes("check-ignore")) return { status: 0 };
        if (args.includes("ls-files")) return { status: 0, stdout: "" };
        if (args.includes("core.hooksPath")) return { status: 0, stdout: ".githooks\n" };
        if (args.includes("list-sessions")) return { status: 0, stdout: "sentinel-secret" };
        if (file.includes("openspec")) return { status: null, error: { code: "ETIMEDOUT" } };
        return { status: 0, stdout: "codex 1.2.3 sentinel-secret", stderr: "sentinel-secret" };
      },
      vaultRoot: () => root, baseline: () => ({ status: "recorded", runtimeVerified: true }),
      wikiCheck: () => [], verifyPrivate() {},
    });
    assert.deepEqual(observation.platform, { os: platform, arch: "arm64", shell: windows ? "pwsh" : "zsh" });
    assert.equal(observation.tools.codex.version, "1.2.3");
    assert.equal(observation.tools.openspec.version, null);
    assert.equal(observation.tools.claude.status, "missing");
    assert.equal(observation.tools.python.command, windows ? "py" : "python");
    assert.equal(observation.multiplexers.tmux.reachable, windows ? null : true);
    assert.equal(observation.multiplexers.workspaces, null);
    assert.equal(observation.projects[0].worktreePolicy.mode, "primary-checkout");
    assert.equal(observation.ssh.transport, windows ? "windows-openssh-pipe" : "ssh-auth-sock");
    assert.equal(observation.projects[0].recordsRoot, null);
    assert.match(observation.projects[0].recordsDiagnostic, /Cannot verify/);
    assert.deepEqual(observation.multiplexers.worktrunk, { installed: false, binary: null, version: null,
      herdrPlugin: { detected: false, source: null } });
    assert.ok(calls.every(({ options }) => options.shell === false && options.timeout === 3000 && !options.env.API_TOKEN));
    assert.ok(calls.every(({ file }) => !file.endsWith(".cmd")));
    assert.doesNotMatch(JSON.stringify(observation), /sentinel-secret/);
    const output = renderOverview(observation);
    for (const title of ["Vault & Git", "Registered Projects", "Local Environment & _meta/local.md",
      "Workspace & Multiplexer Setup", "Verification & Next Steps"]) assert.ok(output.includes(`## ${title}`));
    assert.match(output, /Optional — not configured/);
  }
});

fixtureTest("env-probe discovers Worktrunk and observes the Herdr plugin without dispatching it", async () => {
  const { envProbe, renderOverview } = await loadWiki("wiki-env-probe");
  for (const platform of ["linux", "win32"]) {
    const windows = platform === "win32";
    const paths = windows ? path.win32 : path.posix;
    const home = windows ? path.win32.join("C:", path.win32.sep, "Fixture") : "/fixture";
    const vault = paths.join(home, "vault");
    const store = paths.join(home, "AppData", "Local", "Microsoft", "wInDoWsApPs");
    const aliasDir = paths.join(home, "alias");
    const unrelatedDir = paths.join(home, "other");
    const toolsDir = paths.join(home, "verified tools");
    const executable = (dir, name) => paths.join(dir, name + (windows ? ".exe" : ""));
    const storeWt = executable(store, "wt");
    const alias = executable(aliasDir, "wt");
    const other = executable(unrelatedDir, "wt");
    const wt = executable(toolsDir, "wt");
    const gitWt = executable(toolsDir, "git-wt");
    const explicit = executable(toolsDir, "worktrunk");
    const herdr = executable(toolsDir, "herdr");
    const calls = [];
    function probe(files, plugins = [], unavailable = []) {
      calls.length = 0;
      return envProbe(vault, {
        platform, home, vaultRoot: () => vault, baseline: () => ({}), wikiCheck: () => [],
        env: { PATH: [store, aliasDir, unrelatedDir, toolsDir].join(paths.delimiter) },
        filesystem: {
          statSync: file => ({ isFile: () => files.includes(file) }),
          lstatSync: () => undefined,
          realpathSync: file => file === alias ? storeWt : file,
          accessSync() {},
        },
        command(file, args, options) {
          calls.push({ file, args, options });
          if (file === other) return { status: 0, stdout: "Windows Terminal 1.24.0" };
          if (unavailable.includes(file)) return { status: 0, stdout: "Unrelated tool 1.0.0" };
          if (file === explicit) return { status: 0, stdout: "worktrunk 0.80.1\n" };
          if (file === gitWt) return { status: 0, [windows ? "stderr" : "stdout"]: "git-wt v0.80.1\n" };
          if (file === wt) return { status: 0, stdout: "wt v0.80.1\n" };
          if (args.join(" ") === "plugin list --json") {
            return { status: 0, stdout: JSON.stringify({ result: { plugins } }) };
          }
          return { status: 0, stdout: "" };
        },
      });
    }
    if (windows) {
      assert.equal(probe([storeWt, alias]).multiplexers.worktrunk.installed, false);
      assert.deepEqual(calls, []);
      assert.equal(probe([storeWt, alias, other]).multiplexers.worktrunk.installed, false);
      assert.deepEqual(calls.map(({ file }) => file), [other]);
    }
    const binaries = [...(windows ? [storeWt, alias] : []), explicit, gitWt, other, wt];
    assert.equal(probe(binaries).multiplexers.worktrunk.binary, explicit);
    assert.deepEqual(calls.map(({ file }) => file), [explicit]);
    assert.equal(probe(binaries, [], [explicit]).multiplexers.worktrunk.binary, gitWt);
    assert.deepEqual(calls.map(({ file }) => file), [explicit, gitWt]);
    assert.equal(probe(binaries, [], [explicit, gitWt]).multiplexers.worktrunk.binary, wt);
    assert.deepEqual(calls.map(({ file }) => file), [explicit, gitWt, other, wt]);
    const observation = probe([...binaries, herdr],
      [{ plugin_id: "worktrunk", plugin_root: "private-plugin-path" }]);
    assert.deepEqual(observation.multiplexers.worktrunk, { installed: true, binary: explicit, version: "0.80.1",
      herdrPlugin: { detected: true, source: "herdr-plugin-list" } });
    assert.ok(calls.every(({ options, file }) => options.shell === false && options.timeout === 3000 &&
      file !== storeWt && file !== alias));
    assert.deepEqual(calls.filter(({ args }) => args[0] === "plugin").map(({ args }) => args), [["plugin", "list", "--json"]]);
    assert.doesNotMatch(JSON.stringify(observation), /private-plugin-path/);
    assert.match(renderOverview(observation),
      /Workspace & Multiplexer Setup[\s\S]*Worktrunk \(wt\): 0\.80\.1[\s\S]*herdr-worktrunk: detected[\s\S]*preview wt \/ herdr-worktrunk bindings/);
    assert.deepEqual(probe([herdr], [{ plugin_id: "other.worktrunk" }]).multiplexers.worktrunk.herdrPlugin,
      { detected: false, source: "herdr-plugin-list" });
  }
});

fixtureTest("env-probe excludes GNOME Orca and resolves only supported Linux launchers", async () => {
  const { envProbe, renderOverview } = await loadWiki("wiki-env-probe");
  const vault = "/fixture/vault";
  const bin = "/usr/bin";
  const screenReader = "/usr/bin/orca";
  const override = "/fixture/Orca Tools/orca";
  const calls = [];
  const run = (extraEnv = {}, extraFiles = [], resolved = {}) => {
    calls.length = 0;
    const installed = new Set([screenReader, ...extraFiles]);
    return envProbe(vault, {
      platform: "linux", home: "/fixture", env: { PATH: bin, ...extraEnv },
      vaultRoot: () => vault,
      baseline: () => ({ status: "recorded", runtimeVerified: true }),
      filesystem: {
        statSync: (file) => ({ isFile: () => installed.has(file) }),
        lstatSync: () => undefined,
        realpathSync: (file) => resolved[file] ?? file,
        accessSync() {},
      },
      command(file, args, options) {
        calls.push({ file, args, options });
        const responses = { repo: { repos: [] }, worktree: { worktrees: [] } };
        return { status: 0, stdout: JSON.stringify(responses[args[0]] ?? {}) };
      },
    });
  };
  for (const env of [{}, { ORCA_CLI_COMMAND: "orca" }, { ORCA_CLI_COMMAND: screenReader }]) {
    const observation = run(env);
    assert.equal(observation.multiplexers.orca.status, "missing");
    assert.equal(observation.multiplexers.workspaces, null);
    assert.deepEqual(calls, []);
    assert.doesNotMatch(renderOverview(observation), /Verify Orca registration|Check the running Orca app|runtime_unavailable/);
  }
  const alias = "/usr/bin/orca-ide";
  const aliased = run({}, [alias], { [alias]: screenReader });
  assert.equal(aliased.multiplexers.orca.status, "missing");
  assert.deepEqual(calls, []);
  const dev = "/usr/bin/orca-dev";
  assert.equal(run({}, [dev]).multiplexers.orca.status, "missing");
  for (const [env, expected] of [
    [{ ORCA_CLI_COMMAND: override, ORCA_DEV_REPO_ROOT: "/fixture/source" }, override],
    [{ ORCA_DEV_REPO_ROOT: "/fixture/source" }, dev],
    [{}, alias],
  ]) {
    const observation = run(env, [override, dev, alias]);
    assert.equal(observation.multiplexers.workspaces.orca.status, "reachable");
    assert.equal(observation.multiplexers.orca.path, expected);
    assert.deepEqual(calls.map(({ file, args }) => [file, args.join(" ")]), [
      [expected, "--version"], [expected, "repo list --json"], [expected, "worktree list --json"],
    ]);
    assert.ok(calls.every(({ options }) => options.shell === false && options.timeout === 3000));
  }
});

fixtureTest("env-probe reconciles workspace observations and product policies across operating systems", async () => {
  const { envProbe, renderOverview } = await loadWiki("wiki-env-probe");
  for (const platform of ["linux", "darwin", "win32"]) {
    const windows = platform === "win32";
    const paths = windows ? path.win32 : path.posix;
    const home = windows ? path.posix.join("C:", "Fixture") : "/fixture";
    const bin = paths.join(home, "bin");
    const vault = paths.join(home, "vault");
    const repo = paths.join(home, "app");
    const managed = paths.join(home, "managed");
    const other = paths.join(home, "other");
    const orca = platform === "linux" ? "orca-ide" : windows ? "orca.exe" : "orca";
    const herdr = windows ? "hc.exe" : "herdr";
    const installed = new Set([orca, herdr, ...(windows ? ["git.exe", "codex.cmd", "claude.exe", "herdr.exe"] :
      ["git", "codex", "claude", "omp", "mastracode"])]);
    const project = (key, root) => ({ project_key: key, project_path: "projects/" + key,
      repository: "fixture/" + key, ["repository_root_" + platform]: root });
    const localPath = paths.join(vault, privateNote);
    const bindings = JSON.stringify([project("app", repo), project("managed", managed), project("other", other)]);
    const configRoot = paths.join(home, "config-override");
    const cacheRoot = paths.join(home, "cache-override");
    const files = new Map([
      [paths.join(vault, "projects/wiki/PROJECT.md"), "---\ntype: project\nnext_promotion_policy: after-wave\n---\n"],
      [paths.join(vault, "projects/app/PROJECT.md"), "---\nnext_promotion_policy: invalid\n---\n"],
      [paths.join(vault, "projects/managed/PROJECT.md"), "---\ntype: project\n---\n"],
      [paths.join(vault, "projects/other/PROJECT.md"), "---\nnext_promotion_policy: concurrent\n---\n"],
      [localPath, `---\nprojects: ${bindings}\n---\n\n## Workspace & Worktree Policy\n- app: external-adr005\n- Host label: workspace-secret\n`],
      [paths.join(repo, "orca.yaml"), "scripts:\n  setup: |\n    never-emit-hook-secret\n"],
      [paths.join(configRoot, "host.json"), '{"schemaVersion":1,"private":"never-emit-host-secret"}'],
      ...["package.json", "pnpm-lock.yaml", "pyproject.toml", "Cargo.toml", "go.mod"]
        .map((file) => [paths.join(repo, file), "never-emit-manifest-secret"]),
      [paths.join(managed, "package-lock.json"), "{}"],
    ]);
    const calls = [];
    let offline = false;
    let invalidOrca = false;
    let linkedWiki = false;
    let plainWorkspaces = null;
    const json = (value) => ({ status: 0, stdout: JSON.stringify(value) });
    const config = {
      platform, home,
      env: { PATH: bin, OPENSPEC_DELIVERY_CONFIG_ROOT: configRoot, OPENSPEC_DELIVERY_CACHE_ROOT: cacheRoot,
        OPENSPEC_DELIVERY_RECORDS_ROOT: "", API_TOKEN: "sentinel-secret" },
      filesystem: {
        statSync: (file) => ({ isFile: () => installed.has(paths.basename(file)) }),
        lstatSync: (file) => files.has(file) ? { isFile: () => true } : undefined,
        accessSync() {},
        readdirSync: () => [],
      },
      containedPath: (base, leaf) => paths.join(base, leaf),
      readFileBytes: (file) => files.has(file) ? Buffer.from(files.get(file)) : null,
      command(file, args, options) {
        const name = paths.basename(file);
        calls.push({ name, args, options });
        if (args[0] === "--version") return { status: 0, stdout: "1.2.3" };
        if (args.includes("check-ignore") || args.includes("ls-files")) return { status: 0, stdout: "" };
        if (name === orca) {
          if (offline) return { status: null, error: { code: "ETIMEDOUT" } };
          if (invalidOrca) return { status: 0, stdout: "invalid-orca-secret" };
          if (args[0] === "repo") return json({ ok: true, result: { repos: [
            { id: "wiki-id", path: vault, externalWorktreeVisibilityLegacy: false },
            { id: "app-id", path: repo, externalWorktreeVisibility: "show" },
            { id: "managed-id", path: managed, externalWorktreeVisibility: "hide", hookSettings: { scripts: { setup: "local-hook-secret" } } },
          ] } });
          return json({ result: { worktrees: [
            { repoId: "wiki-id", path: linkedWiki ? paths.join(home, "linked-wiki") : vault, isMain: !linkedWiki },
            { id: "app-id::cache", path: paths.join(cacheRoot, "worktrees", "one") },
            { repoId: "managed-id", path: paths.join(home, "orca", "two"), ownership: "orca-managed" },
          ] } });
        }
        if (name === herdr) {
          if (offline) return windows ? json({ running: false }) : { status: 1, stderr: "offline-secret" };
          if (windows) return args[0] === "server" ? json({ core: { id: "active-core" }, pid: 123 }) :
            json({ terminals: [{ address: "t5", cwd: vault }, { address: "remote/t5", cwd: repo }] });
          if (args[0] === "integration") return { status: 0, stdout: [
            "codex: current (v2)", "claude: not installed", "omp: outdated (v1)",
            "mastracode: not installed", "hermes: not installed", "unknown: integration-secret",
          ].join("\n") };
          if (plainWorkspaces !== null) return { status: 0, stdout: plainWorkspaces };
          return json({ result: { workspaces: [{ cwd: vault }, { cwd: repo, label: "workspace-label-secret" }] } });
        }
        return { status: 1 };
      },
      vaultRoot: () => vault, baseline: () => ({ status: "recorded", runtimeVerified: true }),
      wikiCheck: () => [], verifyPrivate() {}, repositoryState: () => "verified",
    };
    const observation = envProbe(vault, config);
    const [wikiProject, appProject, managedProject, otherProject] = observation.projects;
    assert.equal(observation.schemaVersion, 1);
    assert.equal(observation.multiplexers.workspaces.orca.command, orca.replace(/\.exe$/, ""));
    assert.equal(observation.multiplexers.workspaces.orca.status, "reachable");
    assert.equal(observation.multiplexers.workspaces.herdr.mode, windows ? "windows-core" : "posix-standalone");
    assert.equal(observation.multiplexers.workspaces.herdr.status, "reachable");
    assert.deepEqual(observation.multiplexers.workspaces.herdr.integrations, windows ?
      { codex: "unverified", claude: "unverified" } : { codex: "installed", claude: "missing", omp: "installed", mastracode: "missing" });
    assert.equal(wikiProject.nextPromotionPolicy, "after-wave");
    assert.equal(wikiProject.source, "PROJECT.md");
    assert.equal(wikiProject.recordsRoot, null);
    assert.match(wikiProject.recordsDiagnostic, /Cannot verify/);
    assert.match(appProject.error, /next_promotion_policy/);
    assert.equal(managedProject.nextPromotionPolicy, "concurrent");
    assert.equal(managedProject.source, "default");
    assert.equal(otherProject.nextPromotionPolicy, "concurrent");
    assert.equal(otherProject.source, "PROJECT.md");
    assert.equal(wikiProject.worktreePolicy.orca.externalWorktreeVisibility, "inherit");
    assert.equal(wikiProject.worktreePolicy.linkedWorktreeWarning, false);
    assert.equal(wikiProject.worktreePolicy.herdr.registered, windows ? null : true);
    assert.equal(wikiProject.worktreePolicy.herdr.coreTerminalObserved, windows ? true : null);
    assert.equal(appProject.worktreePolicy.herdr.coreTerminalObserved, windows ? false : null);
    assert.equal(appProject.worktreePolicy.mode, "external-adr005");
    assert.equal(appProject.worktreePolicy.modeSource, "private-note");
    assert.equal(appProject.worktreePolicy.orca.externalWorktreeVisibility, "show");
    assert.equal(appProject.worktreePolicy.setupHook.repoTracked, true);
    assert.equal(appProject.configRoot, configRoot);
    assert.equal(appProject.hostConfig.schemaVersion, 1);
    assert.deepEqual(appProject.worktreePolicy.toolchainManifests, ["package.json", "pnpm-lock.yaml", "pyproject.toml", "Cargo.toml", "go.mod"]);
    assert.equal(managedProject.worktreePolicy.mode, "orca-managed");
    assert.equal(managedProject.worktreePolicy.orca.externalWorktreeVisibility, "hide");
    assert.equal(managedProject.worktreePolicy.setupHook.localHookDetected, true);
    assert.equal(otherProject.worktreePolicy.mode, "unconfigured");
    assert.equal(otherProject.worktreePolicy.recommendedMode, "external-adr005");
    assert.equal(otherProject.worktreePolicy.orca.registered, false);
    assert.ok(calls.every(({ options }) => options.shell === false && options.timeout === 3000 && !options.env.API_TOKEN));
    if (windows) assert.ok(calls.filter(({ name, args }) => name === herdr && args[0] !== "--version")
      .every(({ options }) => options.env.XDG_STATE_HOME === paths.join(bin, herdr)));
    const runtimeCalls = () => calls.filter(({ name, args }) => [orca, herdr].includes(name) && args[0] !== "--version")
      .map(({ args }) => args.join(" "));
    assert.deepEqual(runtimeCalls(), ["repo list --json", "worktree list --json", ...(windows ?
      ["server status --json", "ls --json"] : ["integration status", "workspace list", "plugin list --json"])]);
    const report = renderOverview(observation);
    assert.match(report, /Workspace & Multiplexer Setup[\s\S]*primary-checkout[\s\S]*external-adr005[\s\S]*tracked orca\.yaml/);
    assert.match(report, /Manual UI or host steps/);
    assert.match(report, /Confirm the worktree owner, visibility and setup hook for other separately\./);
    assert.doesNotMatch(report, /Confirm the worktree owner, visibility and setup hook for (?:app|managed) separately\./);
    if (!windows) assert.match(report, /herdr integration install claude/);
    assert.doesNotMatch(JSON.stringify(observation) + report, /-secret/);
    const clean = { ...config, env: { ...config.env } };
    delete clean.env.OPENSPEC_DELIVERY_RECORDS_ROOT;
    assert.match(envProbe(vault, clean).projects[0].recordsRoot, /wiki-[0-9a-f]{12}/);
    const originalLocal = files.get(localPath);
    const boundRows = [{ project_key: "wiki", records_root: paths.join(home, "pinned") }, ...JSON.parse(bindings)];
    files.set(localPath, originalLocal.replace(bindings, JSON.stringify(boundRows)));
    const bound = envProbe(vault, clean).projects.filter(row => row.project_key === "wiki");
    assert.equal(bound.length, 1);
    assert.equal(bound[0].recordsRoot, boundRows[0].records_root);
    assert.equal(bound[0].nextPromotionPolicy, "after-wave");
    assert.equal(bound[0].source, "PROJECT.md");
    files.set(localPath, originalLocal);
    linkedWiki = true;
    const linked = envProbe(vault, config);
    assert.equal(linked.projects[0].worktreePolicy.mode, "primary-checkout");
    assert.equal(linked.projects[0].worktreePolicy.orca.worktreeCount, 1);
    assert.equal(linked.projects[0].worktreePolicy.linkedWorktreeWarning, true);
    assert.ok(linked.verification.pendingActions.some((action) => /Linked wiki worktrees omit gitignored _meta\/local\.md/.test(action)));
    assert.match(renderOverview(linked), /Linked wiki worktrees omit gitignored _meta\/local\.md/);
    if (!windows) {
      plainWorkspaces = "Workspaces:\r\n* w1 Wiki (cwd: " + vault + ")\r\n[w2] app-label-secret\t" + repo + "\r\nw3 label only\r\n";
      const plain = envProbe(vault, config);
      assert.equal(plain.multiplexers.workspaces.herdr.status, "reachable");
      assert.equal(plain.projects[0].worktreePolicy.herdr.registered, true);
      assert.equal(plain.projects[1].worktreePolicy.herdr.registered, true);
      assert.equal(plain.projects[2].worktreePolicy.herdr.registered, null);
      assert.doesNotMatch(JSON.stringify(plain) + renderOverview(plain), /app-label-secret/);
      plainWorkspaces = "No workspaces.\n";
      const empty = envProbe(vault, config);
      assert.equal(empty.multiplexers.workspaces.herdr.status, "reachable");
      assert.equal(empty.projects[0].worktreePolicy.herdr.registered, false);
      plainWorkspaces = "unexpected output\n";
      assert.equal(envProbe(vault, config).multiplexers.workspaces.herdr.status, "runtime_unavailable");
    }
    invalidOrca = true;
    const invalid = envProbe(vault, config);
    assert.equal(invalid.multiplexers.workspaces.orca.status, "runtime_unavailable");
    assert.equal(invalid.projects[0].worktreePolicy.orca.registered, null);
    offline = true;
    calls.length = 0;
    const unavailable = envProbe(vault, config);
    assert.deepEqual(runtimeCalls(), ["repo list --json", ...(windows ? ["server status --json"] :
      ["integration status", "workspace list", "plugin list --json"])]);
    assert.equal(unavailable.multiplexers.workspaces.herdr.status, "runtime_unavailable");
    assert.equal(unavailable.projects[1].worktreePolicy.mode, "external-adr005");
    assert.match(renderOverview(unavailable), /runtime_unavailable/);
  }
});

fixtureTest("env-probe preserves private YAML and projects only allowed host configuration fields", async (t) => {
  await t.test("AgY uses injected Windows paths and descriptors for the entire read", async () => {
    const { agyReadiness } = await loadWiki("wiki-env-probe");
    const paths = path.win32;
    const home = paths.join("C:", "\\", "Fixture");
    const vault = paths.join(home, "wiki");
    const config = paths.join(home, ".gemini/config/config.json");
    let bytes;
    let closed = 0;
    let changed = false;
    const file = () => ({ isFile: () => true, dev: 1n, ino: 9007199254740992n,
      size: BigInt(bytes.length), nlink: 1n, mtimeNs: 1n, ctimeNs: 2n });
    const directory = { isDirectory: () => true, isSymbolicLink: () => false };
    const filesystem = {
      realpathSync: value => value,
      statSync: () => directory,
      lstatSync(value, options) {
        if (value === config) {
          assert.equal(options?.bigint, true);
          return file();
        }
        if (!value.endsWith(".json")) return directory;
        if (options?.throwIfNoEntry !== false) throw Object.assign(new Error("Absent"), { code: "ENOENT" });
      },
      openSync(value) {
        assert.equal(value, config);
        return 42;
      },
      fstatSync(fd, options) {
        assert.equal(fd, 42);
        assert.equal(options.bigint, true);
        return changed ? { ...file(), ino: 9007199254740993n } : file();
      },
      readSync(fd, buffer, offset, length, position) {
        assert.equal(fd, 42);
        assert.equal(position, offset);
        return bytes.copy(buffer, offset, position, position + Math.min(length, 3));
      },
      closeSync(fd) {
        assert.equal(fd, 42);
        closed++;
      },
    };
    const observe = trusted => {
      bytes = Buffer.from(JSON.stringify({ trustedWorkspaces: [trusted] }));
      const options = { platform: "win32", env: { USERPROFILE: home }, filesystem };
      return agyReadiness(vault, [], options, "found");
    };
    assert.equal(observe(vault).status, "ready");
    for (const invalid of ["/wiki", "\\wiki", paths.join("\\\\server", "share", "wiki")]) {
      const result = observe(invalid);
      assert.equal(result.zeroTouchStatus, "indeterminate");
      assert.deepEqual(result.reasons, ["invalid_trusted_workspaces"]);
    }
    changed = true;
    assert.equal(observe(vault).status, "indeterminate");
    assert.equal(closed, 5);
  });
  await t.test("AgY modes use bounded static inspection and sanitized reasons", async t => {
    const { checkAgyHooks } = await import("./delivery-operations-fixture.mjs");
    const { agyReadiness, envProbe, renderOverview } = await import(
      "../skills/delivery-operations/wiki-delivery-sync/scripts/wiki-env-probe.mjs");
    const { doctor } = await import("../skills/delivery-operations/wiki-delivery-sync/scripts/wiki-check.mjs");
    const { buildAgentLaunchCommand } = await import(
      "../skills/delivery-operations/wiki-delivery-sync/scripts/session-rotation.mjs");
    const { vault, repo } = await repoPair(t);
    boot((await loadWiki("scaffold")).initVault, vault);
    await checkAgyHooks(t, env => agyReadiness(vault, [], { platform: "win32", paths: path, env }, "found"));
    const home = await scratch(t);
    const env = { HOME: home, USERPROFILE: home, PATH: home };
    const programs = [];
    const options = { env, home, command: program => {
      programs.push(program);
      return { status: 1 };
    } };
    const launch = zeroTouch => buildAgentLaunchCommand({ wikiRoot: vault, env, zeroTouch,
      pointer: "Continue --dangerously-skip-permissions", agent: "agy" });
    const check = () => doctor(vault, options).checks.find(row => row.name === "agyReadiness");
    assert.equal(check().status, "skip");
    assert.equal(envProbe(vault, options).agyReadiness.status, "skipped");
    const settings = path.join(home, ".gemini/antigravity-cli/settings.json");
    const config = path.join(home, ".gemini/config/config.json");
    const hooks = path.join(home, ".gemini/config/hooks.json");
    for (const file of [settings, config]) await mkdir(path.dirname(file), { recursive: true });
    const set = (file, value) => writeFile(file, JSON.stringify(value));
    const observe = () => agyReadiness(vault, [{ repository_root: repo }], options, "found");
    await set(settings, { toolPermission: "strict" });
    for (const mode of [true, false]) assert.throws(() => launch(mode), /tool_permission_strict/);
    await set(settings, { toolPermission: "request-review" });
    await writeFile(path.join(home, process.platform === "win32" ? "agy.exe" : "agy"), "", { mode: 0o755 });
    const report = envProbe(vault, options);
    assert.equal(report.tools.agy.status, "found");
    assert.equal(report.tools.agy.version, null);
    assert.ok(!programs.includes(report.tools.agy.path));
    const result = report.agyReadiness;
    assert.equal(result.status, "blocked");
    assert.equal(result.zeroTouchReady, true);
    assert.equal(result.interactiveReady, false);
    assert.deepEqual(result.interactive, ["tool_permission_not_always_proceed"]);
    assert.deepEqual(doctor(vault, options).agyReadiness, result);
    assert.equal(check().status, "warn");
    assert.match(renderOverview(report), /tool_permission_not_always_proceed/);
    assert.throws(() => launch(false), /tool_permission_not_always_proceed/);
    assert.ok(launch(true).args.includes("--dangerously-skip-permissions"));
    await writeFile(hooks, "{");
    assert.equal(observe().interactiveStatus, "blocked");
    assert.equal(observe().zeroTouchStatus, "indeterminate");
    const gate = { PreToolUse: [{ hooks: [{ command: 'echo {"decision":"force_ask"}' }] }] };
    await set(hooks, { gate });
    assert.throws(() => launch(true), /blocking_pretooluse_hook/);
    await set(hooks, { gate: { enabled: false, ...gate } });
    assert.ok(launch(true).zeroTouch);
    await set(hooks, {});
    for (const file of [settings, config]) {
      for (const invalid of ["{", "[]", '{"toolPermission":null}', '{"permissions":{"ask":1}}',
        '{"permissions":{"deny":[null]}}', '{"permissions":{"allow":["private-token"]}}']) {
        await writeFile(file, invalid);
        assert.equal(observe().zeroTouchStatus, "indeterminate");
        assert.throws(() => launch(true), /indeterminate/);
        assert.doesNotMatch(JSON.stringify(observe()), /private-token/);
      }
      await set(file, {});
    }
    await set(settings, { toolPermission: "always-proceed", permissions: { allow: ["*"] } });
    await set(config, { permissions: { ask: ["command(*)", "mcp(private-token)"], deny: ["command(private-token)"] } });
    assert.deepEqual(observe().shared, ["permissions_ask_supervisor_tool", "permissions_deny_supervisor_tool"]);
    await set(config, { permissions: { ask: ["*"], deny: ["*"] } });
    assert.deepEqual(observe().shared, ["permissions_deny_supervisor_tool"]);
    await set(config, { permissions: { deny: ["read_url(*)"] }, trustedWorkspaces: [], allowNonWorkspaceAccess: false });
    assert.equal(observe().interactive.length, 2);
    assert.equal(observe().zeroTouchReady, true);
    await set(config, { trustedWorkspaces: [] });
    assert.throws(() => launch(false), /wiki_not_trusted/);
    assert.ok(launch(true).zeroTouch);
    await set(config, { trustedWorkspaces: [vault] });
    assert.equal(check().status, "ok");
    assert.equal(observe().status, "ready");
    await set(config, { trustedWorkspaces: [process.cwd()], allowNonWorkspaceAccess: false });
    assert.equal(agyReadiness(".", [{ repository_root: process.cwd() }], options, "found").status, "ready");
    assert.equal(agyReadiness(".", [{ repository_root: path.dirname(process.cwd()) }], options, "found")
      .interactiveStatus, "blocked");
    await set(config, { trustedWorkspaces: [vault] });
    const relative = path.relative(process.cwd(), vault);
    assert.equal(buildAgentLaunchCommand({ wikiRoot: relative, env, zeroTouch: false,
      pointer: "Continue", agent: "agy" }).agent, "agy");
    const alias = path.join(home, "alias");
    assert.equal(envProbe(alias, { ...options, vaultRoot: () => vault }).agyReadiness.status, "ready");
  });
  await t.test("Wave-Train preflight needs no config root or intake pin", async t => {
    const { vault, repo } = await repoPair(t, "https://github.com/example/app.git");
    const cli = fileURLToPath(new URL("../skills/delivery-operations/release-train-supervisor/scripts/wave-train.mjs", import.meta.url));
    const env = { ...process.env, RECORDS_ROOT: undefined, OPENSPEC_DELIVERY_CONFIG_ROOT: undefined,
      XDG_CONFIG_HOME: path.join(await scratch(t), "absent") };
    const runAt = (root, ...args) => childProcess.spawnSync(process.execPath,
      [cli, "--preflight", ...(root === undefined ? [] : ["--root", root]), "--project", "app", ...args],
      { env, encoding: "utf8" });
    const run = (...args) => runAt(vault, ...args);
    await mkdir(path.join(vault, "projects/app"), { recursive: true });
    await write(vault, "projects/app/PROJECT.md", "---\nproject_key: app\nrepository: example/app\n---\n");
    const first = run("--json");
    assert.equal(first.status, 1);
    const { checks } = JSON.parse(first.stdout);
    assert.deepEqual(checks.map(check => check.id), ["merge_authority", "records_root", "grant", "binding"]);
    assert.deepEqual(checks.map(check => check.status), ["pass", "fail", "blocked", "fail"]);
    const text = run();
    assert.equal(text.status, 1);
    for (const check of checks.slice(1)) assert.ok(check.remedy && text.stdout.includes(check.remedy));
    assert.match(checks[1].remedy, /mkdir|New-Item/);
    assert.equal(run("--json", "--json").status, 1);
    assert.equal(run("--project", "app").status, 1);
    assert.equal(run("wave-train").status, 1);
    const records = privateFixtureDirectory(await scratch(t));
    const preflight = directory => JSON.parse(run("--records-root", directory, "--json").stdout).checks;
    const missing = preflight(path.join(records, "missing"));
    assert.match(missing[1].reason, /missing/i);
    assert.match(missing[1].remedy, /--records-root <dir>/);
    assert.doesNotMatch(missing[1].remedy, /\$(env:)?RECORDS_ROOT/);
    assert.equal(missing[2].status, "blocked");
    if (process.platform !== "win32") {
      assert.match(checks[1].remedy, /mkdir -p "\$RECORDS_ROOT" && chmod 700 "\$RECORDS_ROOT"/);
      assert.match(missing[1].remedy, /mkdir -p "<dir>" && chmod 700 "<dir>"/);
    }
    assert.match(preflight(records)[2].reason, /missing grant.json/i);
    for (const invalid of ["{", "{}"]) {
      await write(records, "grant.json", invalid);
      assert.match(preflight(records)[2].reason, /invalid grant.json/i);
    }
    const link = path.join(records, "linked");
    await symlink(vault, link, process.platform === "win32" ? "junction" : "dir");
    for (const unsafe of [link, vault, path.join(records, "grant.json")]) {
      const failures = preflight(unsafe);
      assert.match(failures[1].reason, /unsafe/i);
      assert.match(failures[1].remedy, /--records-root <dir>/);
      assert.doesNotMatch(failures[1].remedy, /chmod|mkdir/);
      assert.equal(failures[2].status, "blocked");
    }
    const grant = { schema_version: 1, grant_id: "demo", project: "app", issued_at_ms: Date.now(),
      expires_at_ms: Date.now() + 60000, max_waves: 1, max_wall_hours: 1, pause_file: "wave-train.pause",
      auto_promote_loop_improvements: false };
    await write(records, "grant.json", JSON.stringify({ ...grant, requirePinnedDecisionRoot: true }));
    const pin = preflight(records)[2];
    assert.match(pin.reason, /decision-records-root-required/);
    assert.match(pin.remedy, /grant.decisionRecordsRoot/);
    await write(records, "grant.json", JSON.stringify(grant));
    await mkdir(path.join(vault, "_meta"));
    await write(vault, ".gitignore", "/_meta/local.md\n");
    await write(vault, privateNote, `---\nprojects:\n  - project_key: app\n    repository: example/app\n    project_path: projects/app\n    repository_root: ${JSON.stringify(repo)}\n---\nprivate-secret\n`);
    const ready = () => run("--records-root", records, "--json");
    const before = await snapshotFiles(vault);
    const success = ready();
    assert.equal(success.status, 0, success.stdout);
    if (process.platform !== "win32") {
      assert.equal(JSON.parse(success.stdout).global_config_root, path.join(env.XDG_CONFIG_HOME, "openspec-delivery"));
    }
    const nonVault = await scratch(t);
    for (const root of [path.join(vault, "absent"), path.join(records, "grant.json"), undefined, nonVault]) {
      const result = runAt(root, "--records-root", records, "--json");
      assert.equal(result.status, 1);
      const report = JSON.parse(result.stdout);
      assert.deepEqual(report.checks.map(check => check.status), ["blocked", "pass", "pass", "blocked"]);
      for (const check of [report.checks[0], report.checks[3]]) {
        assert.equal(check.reason, "Missing or invalid delivery-wiki root");
        assert.equal(check.remedy, "Supply an existing delivery-wiki root via --root <vault>");
      }
      assert.doesNotMatch(result.stdout, /wiki-delivery-sync|Unverified wiki helpers|PROJECT\.md/);
      assert.ok(!result.stdout.includes(vault) && !result.stdout.includes(records));
    }
    assert.ok(!success.stdout.includes(vault) && !success.stdout.includes("private-secret"));
    assert.deepEqual(await snapshotFiles(vault), before);
    await write(vault, "projects/app/PROJECT.md", "---\nrepository: example/app\nmerge_authority: external\n---\n");
    assert.equal(JSON.parse(ready().stdout).checks[0].status, "fail");
    if (process.platform !== "win32") {
      await chmod(records, 0o755);
      for (const ambient of [undefined, vault]) {
        env.RECORDS_ROOT = ambient;
        const denied = preflight(records);
        assert.match(denied[1].reason, /permission/i);
        assert.match(denied[1].remedy, /--records-root <dir>.*chmod 700 "<dir>"/);
        assert.doesNotMatch(denied[1].remedy, /\$RECORDS_ROOT/);
        assert.ok(!denied[1].remedy.includes(records) && !denied[1].remedy.includes(vault));
        assert.equal(denied[2].status, "blocked");
      }
      env.RECORDS_ROOT = records;
      assert.equal(JSON.parse(run("--json").stdout).checks[1].remedy, 'chmod 700 "$RECORDS_ROOT"');
    }
  });
  await t.test("Hermes bindings preserve projects-only grammar and reject ambiguous profile names", async t => {
    const { readBindings, wikiHermesProfile } = await loadWiki("scaffold-paths");
    const { repo } = await repoPair(t);
    const entry = { project_key: "web", project_path: "projects/web", repository: "team/alpha", repository_root: repo };
    const note = value => `---\nprojects: ${JSON.stringify([{ ...entry, hermes_profile: value }])}\n---\n`;
    assert.deepEqual(readBindings(note("web-lead")), [{ ...entry, hermes_profile: "web-lead" }]);
    assert.equal(readBindings(`---\nprojects:\n  - project_key: web\n    project_path: projects/web\n    repository: team/alpha\n    repository_root: ${JSON.stringify(repo)}\n    hermes_profile: web_lead\n---`)[0].hermes_profile, "web_lead");
    for (const value of ["default", "Default", "--all", "a/b", "a\\b", "a b", "a\n", "", null, 2, "a".repeat(65)]) {
      assert.throws(() => readBindings(note(value)));
    }
    assert.throws(() => readBindings("---\nprojects: []\nextra: bad\n---"));
    const heading = "## Async Decision Gate & Orchestrator\n";
    assert.equal(wikiHermesProfile(heading + "- wiki: lead\n## Other\n- wiki: ignored"), "lead");
    assert.equal(wikiHermesProfile("## Other\n- wiki: ignored"), undefined);
    assert.equal(wikiHermesProfile(heading + "```md\n- wiki: example\n```"), undefined);
    for (const bad of ["- wiki:", "- wiki: default", "- wiki: a\n- wiki: b", "- wiki: a b"]) {
      assert.throws(() => wikiHermesProfile(heading + bad));
    }
  });

  await t.test("Hermes discovery handles quoted directories and skips store aliases and non-executables", async t => {
    const { hermesExecutable } = await loadWiki("scaffold-paths");
    const root = await scratch(t);
    const alias = path.join(root, "WindowsApps");
    const tools = path.join(root, "verified tools");
    const name = process.platform === "win32" ? "hermes.exe" : "hermes";
    for (const dir of [alias, tools]) {
      await mkdir(dir);
      await writeFile(path.join(dir, name), "", { mode: 0o755 });
    }
    if (process.platform !== "win32") await writeFile(path.join(root, name), "", { mode: 0o644 });
    const first = process.platform === "win32" ? alias : root;
    assert.throws(() => hermesExecutable(first), /Hermes unavailable/);
    assert.equal(hermesExecutable([first, '"' + tools + '"'].join(path.delimiter)), path.join(tools, name));
  });

  await t.test("Hermes director checks exact vault, project and repository before returning a profile", async t => {
    const { verifyHermes } = await loadWiki("scaffold-paths");
    const { vault, repo } = await repoPair(t);
    const local = path.join(vault, privateNote);
    await mkdir(path.dirname(local));
    await writeFile(path.join(vault, ".gitignore"), privateNote + "\n");
    const row = { project_key: "web", project_path: "projects/web", repository: "team/alpha", repository_root: repo };
    const configure = (entry, body = "") => writeFile(local, `---\nprojects: ${JSON.stringify([entry])}\n---\n${body}`);
    await configure(row);
    const calls = [];
    const expected = `vault=${vault} project=web repo=team/alpha`;
    const check = (project, stdout, extra = {}) => verifyHermes(vault, project, (args, options) => {
      assert.equal(options.shell, false);
      assert.ok(options.timeout > 0 && options.maxBuffer <= 65536);
      calls.push(args);
      return { status: 0, stdout, ...extra };
    });
    assert.deepEqual(check("web", expected + "\r\n"), { status: "pass", profile: "alpha-supervisor" });
    assert.deepEqual(calls.pop(), ["profile", "describe", "alpha-supervisor"]);
    assert.equal(check("web", "Profile: alpha-supervisor\r\nDescription:  " + expected + "\r\nOther: text\r\n").status, "pass");
    for (const output of ["Description: " + expected + "\nDescription: " + expected,
      "Other: " + expected + "\nDescription: unrelated", "Profile: alpha-supervisor\nOther: " + expected,
      "Profile: default\nDescription: " + expected]) {
      assert.equal(check("web", output).status, "fail");
    }
    for (const bad of ["", expected + "x", expected.replace("team/", "other/"), expected.replace("web", "web2"),
      expected.replace(vault, vault + "-other"), expected.split(" repo")[0], expected + "\n" + expected,
      "warning: " + expected, "[auto] " + expected]) {
      assert.equal(check("web", bad).status, "fail");
    }
    for (const result of [{ status: 1 }, { signal: "SIGTERM" }, { error: new Error("timeout") }]) {
      assert.equal(check("web", expected, result).status, "fail");
    }
    const wikiText = `vault=${vault} project=wiki`;
    assert.equal(check("wiki", wikiText).profile, "wiki-supervisor");
    assert.equal(check("wiki", expected).status, "fail");
    await configure({ ...row, hermes_profile: "web-lead" }, "## Async Decision Gate & Orchestrator\n- wiki: vault-lead");
    assert.equal(check("web", expected).profile, "web-lead");
    assert.equal(check("wiki", wikiText).profile, "vault-lead");
    calls.length = 0;
    assert.equal(check("missing", expected).status, "fail");
    await configure({ ...row, project_key: "wiki", project_path: "projects/wiki" });
    assert.equal(check("wiki", wikiText).status, "fail");
    await configure({ ...row, repository: "other/alpha" });
    assert.equal(check("web", expected).status, "fail");
    await configure({ ...row, hermes_profile: "default" });
    assert.equal(check("web", expected).status, "fail");
    assert.deepEqual(calls, []);
  });

  await t.test("Hermes env-probe keeps version inventory separate from configured supervision", async t => {
    const { envProbe } = await loadWiki("wiki-env-probe");
    const { root, vault, repo } = await repoPair(t);
    const local = path.join(vault, privateNote);
    await mkdir(path.dirname(local));
    await writeFile(path.join(vault, ".gitignore"), privateNote + "\n");
    const binary = name => path.join(root, process.platform === "win32" ? name + ".exe" : name);
    for (const name of ["git", "hermes"]) await writeFile(binary(name), "", { mode: 0o755 });
    const calls = [];
    const row = { project_key: "web", project_path: "projects/web", repository: "team/alpha", repository_root: repo };
    const configure = (entry, body = "") => writeFile(local, `---\nprojects: ${JSON.stringify([entry])}\n---\n${body}`);
    const observe = (hermesProject, preview = {}) => envProbe(vault, {
      ...preview,
      env: { PATH: root }, home: root, hermesProject, baseline: () => ({}), wikiCheck: () => [],
      command(file, args) {
        if (file === binary("git")) return { status: 0, stdout: "" };
        calls.push(args);
        if (args[0] === "--version") return { status: 0, stdout: "Hermes 1.0.3" };
        return { status: 0, stdout: args[2] === "vault-lead" ? `vault=${vault} project=wiki` :
          args[2] === "wrong" ? "private-error-data" : `vault=${vault} project=web repo=team/alpha` };
      },
    });
    await configure(row);
    const idle = observe();
    assert.equal(idle.tools.hermes.version, "1.0.3");
    assert.deepEqual(idle.projects.map(p => p.hermesSupervisor.status), ["skip", "skip"]);
    assert.deepEqual(calls, [["--version"]]);
    const collision = { ...row, project_key: "wiki", project_path: "projects/wiki" };
    await configure(collision);
    const unconfigured = observe();
    assert.deepEqual(unconfigured.projects.map(p => p.hermesSupervisor.status), ["skip"]);
    assert.ok(!unconfigured.verification.pendingActions.some(action => /Hermes/.test(action)));
    assert.deepEqual(observe("wiki").projects.map(p => p.hermesSupervisor.status), ["fail"]);
    await configure({ ...collision, hermes_profile: "product-lead" });
    assert.deepEqual(observe().projects.map(p => p.hermesSupervisor.status), ["fail"]);
    await configure(collision, "## Async Decision Gate & Orchestrator\n- wiki: vault-lead");
    assert.deepEqual(observe().projects.map(p => p.hermesSupervisor.status), ["fail"]);
    assert.ok(calls.every(args => args[0] === "--version"));
    const store = path.join(root, "store");
    await mkdir(path.join(store, ".openspec-store"), { recursive: true });
    await writeFile(path.join(store, ".openspec-store/store.yaml"), "id: wiki-plan\n");
    await mkdir(path.join(vault, "projects/wiki"), { recursive: true });
    await writeFile(path.join(vault, "projects/wiki/PROJECT.md"),
      "---\ntype: project\nrepo: team/alpha\nnext_promotion_policy: after-wave\n---\n");
    for (const preview of [true, false]) {
      await configure({ ...collision, hermes_profile: "vault-lead", records_root: root,
        ...(!preview && { openspec_store: "wiki-plan", openspec_store_root: store }) });
      const report = observe(undefined, { project: "wiki",
        ...(preview && { openspecStore: "wiki-plan", openspecStoreRoot: store }) });
      const rows = JSON.parse(JSON.stringify(report)).projects;
      assert.equal(rows.length, 1);
      const [self] = rows;
      assert.equal(self.repository_root, vault);
      assert.equal(self.repository, row.repository);
      assert.equal(self.nextPromotionPolicy, "after-wave");
      assert.equal(self.hermes_profile, "vault-lead");
      assert.equal(self.recordsRoot, root);
      assert.equal(self.recordsProvenance, "explicit");
      assert.equal(self.openspec_store, "wiki-plan");
      assert.equal(self.openspec_store_root, store);
      assert.equal(self.openspecStoreId, "wiki-plan");
      assert.equal(self.openspecStoreRoot, store);
    }
    await configure(row);
    assert.equal(observe("web").projects[1].hermesSupervisor.profile, "alpha-supervisor");
    await configure({ ...row, hermes_profile: "wrong" }, "## Async Decision Gate & Orchestrator\n- wiki: vault-lead");
    const failed = observe();
    assert.deepEqual(failed.projects.map(p => p.hermesSupervisor.status), ["pass", "fail"]);
    assert.ok(failed.verification.pendingActions.some(action => /web.*Hermes/.test(action)));
    assert.doesNotMatch(JSON.stringify(failed), /private-error-data/);
    await rename(binary("hermes"), binary("unavailable"));
    assert.deepEqual(observe().projects.map(p => p.hermesSupervisor.status), ["fail", "fail"]);
    await configure({ ...row, hermes_profile: "default" });
    const unverified = observe();
    assert.equal(unverified.localConfig.bodyState, "unverified");
    assert.equal(unverified.verification.wikiCheckOk, false);
    assert.equal(unverified.projects[0].hermesSupervisor.status, "skip");
    assert.ok(!unverified.verification.pendingActions.some(action => /Hermes/.test(action)));
    assert.equal(observe("wiki").projects[0].hermesSupervisor.status, "fail");
  });

  const { root, vault, repo } = await repoPair(t, "https://github.com/example/app.git");
  const { envProbe } = await loadWiki("wiki-env-probe");
  boot((await loadWiki("scaffold")).initVault, vault);
  const yaml = `---\r\nprojects:\r\n  - project_key: app\r\n    repository: example/app\r\n    project_path: projects/app\r\n    repository_root: ${JSON.stringify(repo)}\r\n---\r\n\r\n# Operator notes\r\nnever-print-note-secret\r\n`;
  await write(vault, privateNote, yaml);
  await write(repo, ".gitignore", "/_meta/local.md\n");
  await mkdir(path.join(repo, "_meta"));
  await write(repo, privateNote, `---\nproject_key: app\nproject_path: projects/app\nrepository: example/app\nvault_root: ${JSON.stringify(vault)}\n---\n`);
  const config = path.join(root, "probe-config");
  const hostDir = path.join(config, "openspec-delivery", "app");
  const host = path.join(hostDir, "host.json");
  await mkdir(hostDir, { recursive: true });
  const configuration = { schemaVersion: 4, reviewer: { client: "claude", model: "claude-opus-5-5", token: "secret-one" },
    env: { ANTHROPIC_API_KEY: "secret-two" }, apiKey: "secret-three" };
  await writeFile(host, JSON.stringify(configuration));
  const env = { ...process.env, XDG_CONFIG_HOME: config, OPENSPEC_DELIVERY_CONFIG_ROOT: "",
    OPENSPEC_DELIVERY_RECORDS_ROOT: path.join(root, "records"), OPENSPEC_DELIVERY_CACHE_ROOT: path.join(root, "cache") };
  const command = (file, args, options) =>
    args.includes("-C") ? childProcess.spawnSync(file, args, options) : {};
  const probe = () => envProbe(vault, { env, command });
  await mkdir(path.join(vault, "projects/app"), { recursive: true });
  await write(vault, "projects/app/PROJECT.md", "---\nproject_key: app\nrepository: example/app\n---\n");
  const before = await snapshotFiles(vault);
  const report = probe();
  assert.equal(report.vault.baselineVersion, "1.52.0");
  if (process.platform !== "win32") {
    const { doctor } = await loadWiki("wiki-check");
    const base = path.join(root, "insecure-base");
    await mkdir(base);
    await chmod(base, 0o775);
    await mkdir(path.join(repo, "openspec"), { recursive: true });
    await write(repo, "openspec/config.yaml", "schema: spec-driven\n");
    const options = { command, env: { ...env, OPENSPEC_DELIVERY_RECORDS_ROOT: "", XDG_STATE_HOME: base } };
    const check = doctor(vault, options).checks.find(row => row.name === "local:app:openspec");
    assert.equal(check.status, "fail");
    assert.match(check.message, /XDG_STATE_HOME.*0775.*0700/);
    assert.ok(!check.message.includes(base));
    assert.ok(envProbe(vault, options).verification.pendingActions.some(action => action.includes(check.message)));
    assert.equal((await lstat(base)).mode & 0o7777, 0o775);
  }
  assert.deepEqual(report.localConfig, { present: true, safe: true, gitignored: true, untracked: true,
    frontmatterFormat: "block-yaml", bodyState: "populated", projectCount: 1 });
  const hostConfig = report.projects[1].hostConfig;
  assert.equal(report.projects[1].reciprocalPointerStatus, "verified");
  assert.equal(report.projects[1].configRoot, hostDir);
  assert.equal(report.projects[1].recordsRoot, env.OPENSPEC_DELIVERY_RECORDS_ROOT);
  assert.equal(report.projects[1].worktreesRoot, path.join(env.OPENSPEC_DELIVERY_CACHE_ROOT, "worktrees"));
  assert.equal(hostConfig.reviewerModel, "claude-opus-5-5");
  assert.match(hostConfig.configurationSha256, /^[a-f0-9]{64}$/);
  assert.doesNotMatch(JSON.stringify(report), /secret-(?:one|two|three)|never-print-note-secret/);
  assert.deepEqual(await snapshotFiles(vault), before);
  configuration.reviewer.token = "different-secret";
  await writeFile(host, JSON.stringify(configuration));
  assert.equal(probe().projects[1].hostConfig.configurationSha256, hostConfig.configurationSha256);
  gitIn(vault, "add", "-f", "--", privateNote);
  const tracked = probe();
  assert.equal(tracked.localConfig.safe, false);
  assert.equal(tracked.localConfig.untracked, false);
  assert.equal(tracked.localConfig.bodyState, "unverified");
  assert.equal(tracked.projects.length, 1);
  gitIn(vault, "rm", "--cached", "-f", "--", privateNote);
  const { doctor } = await loadWiki("wiki-check");
  const localChecks = () => doctor(vault, { command, env }).checks.filter(check => check.name.startsWith("local"));
  if (process.platform !== "win32") {
    await chmod(path.join(vault, privateNote), 0o644);
    assert.equal(probe().localConfig.safe, true);
    assert.ok(!localChecks().some(check => check.message.includes("chmod 600")));
    for (const section of ["roles:\n  supervisor:\n    agent: agy", "downstream_wikis:\n  - example", "hub_wiki: example"]) {
      await write(vault, privateNote, "---\nprojects: []\n" + section + "\n---\n");
      const result = probe();
      assert.equal(result.localConfig.safe, false);
      assert.equal(result.verification.wikiCheckOk, false);
      const remedy = result.verification.pendingActions.find(action => action.includes("chmod 600"));
      assert.match(remedy, /private Windows ACL/);
      assert.ok(!remedy.includes(vault));
      assert.ok(localChecks().some(check => check.status === "fail" && check.message === remedy));
    }
    await chmod(path.join(vault, privateNote), 0o600);
    assert.equal(probe().localConfig.safe, true);
  }
  for (const [agent, effort] of [["claude-code", "minimal"], ["codex", "max"], ["agy", "minimal"]]) {
    await write(vault, privateNote, "---\nprojects: []\nroles:\n  supervisor:\n    agent: " + agent +
      "\n    effort: " + effort + "\n---\n");
    assert.ok(localChecks().some(check => check.name === "local:effort" && check.status === "fail"));
  }
  for (const section of ["roles:\n  supervisor:\n    model: ../private-sentinel", "hub_wiki: ../private-sentinel",
    "downstream_wikis:\n  - private-sentinel/invalid"]) {
    await write(vault, privateNote, "---\n" + section + "\nprojects: []\n---\n");
    const result = probe();
    assert.equal(result.localConfig.frontmatterFormat, "invalid");
    assert.equal(result.verification.wikiCheckOk, false);
    const health = doctor(vault, { command, env });
    assert.ok(health.checks.some(check => check.name === "local" && check.status === "fail"));
    assert.doesNotMatch(JSON.stringify([result, health]), /private-sentinel/);
  }
  await write(vault, privateNote, "invalid private binding\n");
  assert.equal(probe().localConfig.bodyState, "unverified");
  await write(vault, privateNote, yaml);
  await rename(path.join(vault, privateNote), path.join(root, "private-target.md"));
  await rename(host, path.join(root, "host-target.json"));
  try {
    await symlink(path.join(root, "private-target.md"), path.join(vault, privateNote), "file");
    await symlink(path.join(root, "host-target.json"), host, "file");
  } catch (error) {
    if (process.platform !== "win32" || error.code !== "EPERM") throw error;
    t.diagnostic("File symlinks unavailable on this Windows host");
    return;
  }
  const linked = probe();
  assert.equal(linked.localConfig.safe, false);
  assert.equal(linked.localConfig.bodyState, "unverified");
  assert.equal(linked.projects.length, 1);
  await write(vault, "replacement.md", yaml);
  await rm(path.join(vault, privateNote));
  await rename(path.join(vault, "replacement.md"), path.join(vault, privateNote));
  assert.equal(probe().projects[1].hostConfig.present, true);
  assert.equal(probe().projects[1].hostConfig.configurationSha256, null);
});
