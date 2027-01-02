// Opt-in real upstream probe. The credential-minimized child environment is not an OS sandbox.
import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import { nestedEnvironment } from "./test-shards.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lifecycle } from "./openspec-cli-lifecycle.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const packageName = "@fission-ai/openspec";
const version = "2.4.2";
const tagRef = `refs/tags/v${version}`;
const commit = "4f28a56a994ddbcdd647c1639036ab8c8b6d62a6";
const url = `https://registry.npmjs.org/@fission-ai/openspec/-/openspec-${version}.tgz`;
const sri = "sha512-Ys5uQAjCtEnMUw7PD3EfFNTd666hKZB3Rowby/a1/O4aZe3ACiO2rlYXH88XFn5QBRDbBebT3p5wfkejXYGRTQ==";
// SHA-256 of each workflow file at the pinned upstream tag commit.
const workflowSkills = {
  explore: ["openspec-explore", {
    "SKILL.md": "2d80f94adb8c84721520170317a498e189109854d6ca473aed5fb680528dcd46",
    "references/create-change.md": "2b94bb3cc25cb5e348fa99f0a1d59a21048deae4d14023d9b1f5f9eb678b2644",
    "references/project-recovery.md": "72dbd6da8398e7bea1166e148b983c2ca851ab8acebb025bf0f998a92f9f8552",
  }],
  propose: ["openspec-propose", { "SKILL.md": "b293df391b46cc3f8e2de010d87ba6798e6a63bef90436daf6d4469f7b7e9992" }],
  update: ["openspec-update-change", { "SKILL.md": "1351cbf78f8662eeab888848a0f210ebddcb0bb3bbf7a94a978b4f93bff9fa6a" }],
  apply: ["openspec-apply-change", { "SKILL.md": "db257a5123c9552bbc37da1c16bbfd388111d3e11c967d7b734aa05216e08e64" }],
  sync: ["openspec-sync-specs", { "SKILL.md": "282d66a928e6548bb70436e3dee129410a4b4a676a614934da84bda1a054a7e4" }],
  archive: ["openspec-archive-change", { "SKILL.md": "f640747037f784e5efea61d85e6110339035480944513b50ff92301eb97e08c0" }],
  verify: ["openspec-verify-change", { "SKILL.md": "dcb3bf9c19835f269e3df8009dc7c57baa9a5652cea5edef4a65c4b2814f086c" }],
};
const workflows = Object.keys(workflowSkills);
const names = Object.values(workflowSkills).map(([name]) => name).sort();
const coreSkills = Object.fromEntries(Object.entries(workflowSkills).filter(([id]) => id !== "verify"));
const routerFiles = {
  "SKILL.md": "3efb997a866ba916c340a5e2f24ed7b9d0576460e13658849c8cb05d51ca6885",
  "references/answers.md": "859b359660cfad7f8fe3a365ee382428f4ee11e64ad4f65aa3ea891f91962de2",
  "references/project-config.md": "e34469441c3b325a5d62378502a15970ff702e09c013427032a152fa8a76e3e9",
  "references/where-things-stand.md": "7abd5d2b62a3818a7a8e920d2207e609150564b7fd9c26043e922463380f8371",
};
const hash = (bytes, algorithm = "sha256", encoding = "hex") =>
  createHash(algorithm).update(bytes).digest(encoding);
const assertSri = (bytes) => assert.equal(
  `sha512-${hash(bytes, "sha512", "base64")}`, sri, "OpenSpec tarball SRI",
);

function checkNode(value) {
  const match = /^v(\d+)\.(\d+)\.(\d+)$/.exec(value);
  assert.ok(match, `Expected stable Node version, observed ${value}`);
  const [, major, minor] = match.map(Number);
  assert.ok(major > 22 || (major === 22 && minor >= 20), `Node >=22.20.0 required, observed ${value}`);
}

function inside(root, target) {
  const relative = path.relative(root, target);
  assert.ok(relative && relative !== ".." && !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative), `Path escapes ${root}: ${target}`);
  return relative;
}

// Check each component before accessing the next one. Only the explicit Claude
// leaf is allowed to be a symlink, and its resolved target must match exactly.
async function regularPath(root, target, kind) {
  const parts = inside(root, target).split(path.sep);
  let current = root;
  for (const [index, part] of parts.entries()) {
    current = path.join(current, part);
    const stat = await fs.lstat(current);
    const expected = index === parts.length - 1 ? kind : "directory";
    assert.ok(expected === "directory" ? stat.isDirectory() : stat.isFile(),
      `Expected real ${expected}: ${current}`);
  }
  return target;
}

function environment(base, node) {
  const home = path.join(base, "home");
  const temp = path.join(base, "tmp");
  return {
    HOME: home, USERPROFILE: path.join(base, "profile"), XDG_CONFIG_HOME: path.join(base, "config"),
    XDG_CACHE_HOME: path.join(base, "cache"), XDG_STATE_HOME: path.join(base, "state"),
    XDG_DATA_HOME: path.join(base, "data"),
    TMPDIR: temp, TMP: temp, TEMP: temp,
    PATH: [path.dirname(node), "/usr/bin", "/bin"].join(path.delimiter),
    LANG: "C", TZ: "UTC", CI: "1", NO_COLOR: "1",
    OPENSPEC_TELEMETRY: "0", DISABLE_TELEMETRY: "1", DO_NOT_TRACK: "1",
    npm_config_userconfig: path.join(base, "user.npmrc"),
    npm_config_globalconfig: path.join(base, "global.npmrc"),
    npm_config_cache: path.join(base, "npm-cache"),
    npm_config_registry: "https://registry.npmjs.org/",
    npm_config_ignore_scripts: "true",
    GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_TERMINAL_PROMPT: "0",
  };
}

async function inventory(root) {
  const result = {};
  async function walk(dir) {
    for (const name of (await fs.readdir(dir)).sort()) {
      const target = path.join(dir, name);
      const relative = inside(root, target);
      const stat = await fs.lstat(target);
      if (stat.isSymbolicLink()) {
        const link = await fs.readlink(target);
        inside(root, path.resolve(dir, link));
        // Check the immediate target without following any intermediate links.
        await regularPath(root, path.resolve(dir, link), "directory");
        result[relative] = { link };
      } else if (stat.isDirectory()) {
        result[relative] = { directory: true };
        await walk(target);
      } else {
        assert.ok(stat.isFile(), `Unexpected file type: ${target}`);
        result[relative] = { sha256: hash(await fs.readFile(target)) };
      }
    }
  }
  await walk(root);
  return result;
}

function assertExact(actual, expected, label) {
  assert.deepEqual([...actual].sort(), [...expected].sort(), label);
}

function assertWorkflowSelection(actual) {
  assertExact(actual, workflows, "required workflow identities");
}

async function inspectSkills(runRoot, target, other, scope, expectedSkills = workflowSkills, router = true) {
  const shared = await regularPath(runRoot, path.join(target, ".agents/skills"), "directory");
  const claude = await regularPath(runRoot, path.join(target, ".claude/skills"), "directory");
  // The release writes a tool-list marker for project setup.
  const projectMarker = ".openspec-target";
  const expectedNames = Object.values(expectedSkills).map(([name]) => name);
  if (router) expectedNames.push("openspec");
  const sharedEntries = scope === "project" ? [...expectedNames, projectMarker] : expectedNames;
  assertExact(await fs.readdir(shared), sharedEntries, "shared skill selection");
  if (scope === "project") {
    const marker = await regularPath(runRoot, path.join(shared, projectMarker), "file");
    assert.equal(await fs.readFile(marker, "utf8"), "claude own-files\n", "project tool-list marker");
  }
  assertExact(await fs.readdir(claude), expectedNames, "Claude skill selection");
  if (other) {
    for (const dir of [".agents", ".claude"]) {
      await assert.rejects(fs.lstat(path.join(other, dir)), { code: "ENOENT" });
    }
  }
  await assert.rejects(fs.lstat(path.join(target, ".claude/commands")), { code: "ENOENT" });
  const observed = {};
  for (const [workflow, [name, files]] of Object.entries(expectedSkills)) {
    observed[workflow] = await inspectPackage(name, files);
  }
  if (router) observed.router = await inspectPackage("openspec", routerFiles);
  return observed;

  async function inspectPackage(name, files) {
    const skillDir = await regularPath(runRoot, path.join(shared, name), "directory");
    const link = path.join(claude, name);
    assert.ok((await fs.lstat(link)).isSymbolicLink(), `Expected Claude skill link: ${link}`);
    const rawLink = await fs.readlink(link);
    assert.equal(path.resolve(claude, rawLink), skillDir, `${name}: Claude link target`);
    assert.equal(await fs.realpath(link), skillDir, `${name}: resolved Claude target`);
    const expectedInventory = {};
    if (Object.keys(files).some(file => file.startsWith("references/"))) expectedInventory.references = { directory: true };
    for (const [file, sha256] of Object.entries(files)) expectedInventory[file] = { sha256 };
    assert.deepEqual(await inventory(skillDir), expectedInventory,
      `${name}: package inventory or generated SHA-256 differs from pinned source`);
    const skill = await fs.readFile(await regularPath(runRoot, path.join(skillDir, "SKILL.md"), "file"), "utf8");
    assert.match(skill, new RegExp(`^---\\nname: ${name}\\n`));
    return { name, files, rawLink, resolved: skillDir };
  }
}

export function checkUpdatePreview(preview) {
  assert.equal(preview.asks, false, "update would prompt");
  assert.ok(Array.isArray(preview.changes) && Array.isArray(preview.notes));
  assert.deepEqual(preview.failures, []);
  if (Object.hasOwn(preview, "globalSkills")) {
    assert.ok(Array.isArray(preview.globalSkills?.changes));
    for (const change of preview.globalSkills.changes) {
      assert.equal(change.edit, "clean", "edited or unverifiable global skill");
    }
  }
}

async function main() {
  assert.equal(process.platform, "linux", "Qualification models the Linux Claude symlink layout");
  const args = process.argv.slice(2);
  assert.ok(!args.length || (args.length === 1 && args[0] === "--offline-controls"),
    "Usage: node openspec-cli-compatibility.mjs [--offline-controls]");
  const tmp = await fs.realpath("/tmp");
  assert.equal(tmp, "/tmp", "Linux compatibility probes require canonical /tmp");
  const runRoot = await fs.mkdtemp(path.join(tmp, "openspec-compatibility-"));
  const log = path.join(runRoot, "gate.jsonl");
  let gate = "preflight";
  const emit = (record) => fs.appendFile(log, JSON.stringify({ gate, ...record }) + "\n");
  const step = async (label, probe) => {
    gate = label;
    await emit({ state: "start" });
    const result = await probe();
    await emit({ state: "pass" });
    return result;
  };
  const putJson = (file, data) => fs.writeFile(file, JSON.stringify(data, null, 2) + "\n", { flag: "wx" });
  const fixture = async (label) => {
    const base = await fs.mkdtemp(path.join(runRoot, `${label}-`));
    const env = environment(base, process.execPath);
    const cwd = path.join(base, "project");
    for (const dir of [cwd, env.HOME, env.USERPROFILE, env.TMPDIR, env.XDG_CONFIG_HOME, env.XDG_CACHE_HOME,
      env.XDG_DATA_HOME, env.XDG_STATE_HOME, env.npm_config_cache]) await fs.mkdir(dir);
    for (const file of [env.npm_config_userconfig, env.npm_config_globalconfig]) await fs.writeFile(file, "");
    return { base, cwd, env };
  };
  let commandIndex = 0;
  const run = async ({ base, cwd, env }, executable, argv, expected = 0, timeout = 30_000) => {
    await regularPath(runRoot, cwd, "directory");
    const homes = [env.HOME, env.USERPROFILE, env.XDG_CONFIG_HOME];
    assert.equal(new Set(homes).size, homes.length, "profile roots must be distinct");
    for (const home of homes) {
      inside(base, home);
      await regularPath(runRoot, home, "directory");
    }
    const capture = await fs.mkdtemp(path.join(runRoot, `command-${++commandIndex}-`));
    const command = { executable, argv, cwd, env, timeout, capture };
    await emit({ command });
    const stdin = await fs.open("/dev/null", "r");
    const stdoutFile = await fs.open(path.join(capture, "stdout"), "wx+");
    const stderrFile = await fs.open(path.join(capture, "stderr"), "wx+");
    let result;
    try {
      result = spawnSync(executable, argv, {
        cwd, env: nestedEnvironment(env), stdio: [stdin.fd, stdoutFile.fd, stderrFile.fd],
        timeout, killSignal: "SIGKILL",
      });
      await emit({ command, status: result.status, signal: result.signal, error: result.error?.message });
      for (const [label, file] of [["stdout", stdoutFile], ["stderr", stderrFile]]) {
        const { size } = await file.stat();
        assert.ok(size <= 16 * 1024 * 1024, `Excessive ${label}, raw bytes at ${capture}`);
        const bytes = await fs.readFile(path.join(capture, label));
        result[label] = bytes.toString("utf8");
        await emit({ capture, stream: label, size, sha256: hash(bytes) });
      }
    } finally {
      await Promise.all([stdin.close(), stdoutFile.close(), stderrFile.close()]);
    }
    assert.ifError(result.error);
    assert.ok(result.status !== null &&
      (expected === null || (Array.isArray(expected) ? expected : [expected]).includes(result.status)),
      `${executable} ${argv.join(" ")} exited ${result.status}\n${result.stdout}\n${result.stderr}`);
    return { stdout: result.stdout, stderr: result.stderr, status: result.status };
  };

  console.log(`OpenSpec compatibility evidence: ${runRoot}`);
  try {
    await putJson(path.join(runRoot, "release.json"), { packageName, version, tagRef, commit, url, sri, workflowSkills, routerFiles });

    await step("offline negative controls", async () => {
      const control = await fixture("controls");
      for (const bad of ["v20.20.0", "v22.19.99", "v22.20.0-rc.1"]) assert.throws(() => checkNode(bad), /Node/);
      for (const good of ["v22.20.0", "v24.0.0"]) checkNode(good);
      assert.throws(() => assertSri(Buffer.from("synthetic tampered artifact")), /tarball SRI/);
      const contaminants = {
        HOME: "/synthetic/home", USERPROFILE: "/synthetic/profile", XDG_CONFIG_HOME: "/synthetic/config",
        NODE_OPTIONS: "--require /synthetic/module",
        PATH: "/synthetic/bin", CLAUDE_CONFIG_DIR: "/synthetic/claude", HERMES_HOME: "/synthetic/hermes",
        CODEX_HOME: "/synthetic/codex", GH_TOKEN: "synthetic-token", NPM_TOKEN: "synthetic-token",
        AWS_SECRET_ACCESS_KEY: "synthetic-key", OPENAI_API_KEY: "synthetic-key",
        npm_config_userconfig: "/synthetic/.npmrc", NPM_CONFIG_REGISTRY: "https://synthetic.invalid",
        OPENSPEC_TELEMETRY: "1", DISABLE_TELEMETRY: "0", DO_NOT_TRACK: "0",
      };
      // The launcher starts from a clean environment and builds another allowlist
      // while the synthetic host contaminants are present in its process.env.
      const source = `
        Object.assign(process.env, ${JSON.stringify(contaminants)});
        process.stdout.write(JSON.stringify((${environment.toString()})(${JSON.stringify(control.base)}, process.execPath)));
      `;
      const childScript = `import path from "node:path";\n${source}`;
      const observed = await run(control, process.execPath, ["--input-type=module", "-e", childScript]);
      assert.deepEqual(JSON.parse(observed.stdout), control.env);
      const childEnv = await run(control, process.execPath, ["-p", "JSON.stringify(process.env)"]);
      assert.deepEqual(JSON.parse(childEnv.stdout), control.env);
      for (const key of ["HOME", "USERPROFILE", "XDG_CONFIG_HOME"]) {
        const misconfigured = { ...control, env: { ...control.env, [key]: contaminants[key] } };
        await assert.rejects(run(misconfigured, process.execPath, ["--version"]), /escapes/);
      }

      assert.throws(() => inside(control.base, path.join(runRoot, "outside-control")), /escapes/);
      const wrong = path.join(runRoot, "wrong-target");
      await fs.mkdir(wrong);
      const link = path.join(control.cwd, "escape");
      await fs.symlink(wrong, link);
      await assert.rejects(regularPath(control.base, path.join(link, "SKILL.md"), "file"), /Expected real directory/);
      await assert.rejects(inventory(control.base), /escapes/);
      assert.throws(() => assertExact(names.slice(1), names, "missing selection"), /missing selection/);
      assert.throws(() => assertExact([...names, "openspec-unexpected"], names, "extra selection"), /extra selection/);

      const layout = await fixture("layout-control");
      const shared = path.join(layout.cwd, ".agents/skills");
      const claude = path.join(layout.cwd, ".claude/skills");
      await fs.mkdir(claude, { recursive: true });
      const syntheticSkills = {};
      for (const [workflow, [name, files]] of Object.entries(workflowSkills)) {
        const hashes = {};
        syntheticSkills[workflow] = [name, hashes];
        for (const file of Object.keys(files)) {
          const target = path.join(shared, name, file);
          const bytes = Buffer.from(`---\nname: ${name}\n---\nSynthetic ${file}.\n`);
          hashes[file] = hash(bytes);
          await fs.mkdir(path.dirname(target), { recursive: true });
          await fs.writeFile(target, bytes);
        }
        await fs.symlink(path.relative(claude, path.join(shared, name)), path.join(claude, name));
      }
      await inspectSkills(runRoot, layout.cwd, layout.env.HOME, "global", syntheticSkills, false);

      // Keep each failing control as a separate tree or retained input.
      for (const issue of ["missing", "extra", "modified", "linked"]) {
        const control = await fixture(`explore-${issue}-control`);
        await fs.cp(layout.cwd, control.cwd, { recursive: true, verbatimSymlinks: true });
        const refs = path.join(control.cwd, ".agents/skills/openspec-explore/references");
        const file = path.join(refs, "create-change.md");
        if (issue === "extra") await fs.writeFile(path.join(refs, "extra.md"), "unexpected");
        if (issue === "modified") await fs.appendFile(file, "changed");
        if (issue === "missing" || issue === "linked") await fs.rename(file, path.join(control.base, "saved.md"));
        if (issue === "linked") await fs.symlink("project-recovery.md", file);
        await assert.rejects(inspectSkills(runRoot, control.cwd, control.env.HOME, "global", syntheticSkills, false),
          /generated SHA-256 differs|Expected real directory/);
      }
      const wrongLayout = await fixture("bad-layout-control");
      await fs.cp(layout.cwd, wrongLayout.cwd, { recursive: true, verbatimSymlinks: true });
      const first = names[0];
      const wrongLink = path.join(wrongLayout.cwd, ".claude/skills", first);
      await fs.rename(wrongLink, path.join(wrongLayout.base, "original-link"));
      await fs.symlink(path.join(wrongLayout.cwd, ".agents/skills", names[1]), wrongLink);
      await assert.rejects(inspectSkills(runRoot, wrongLayout.cwd, wrongLayout.env.HOME, "global", syntheticSkills, false), /Claude link target/);
      const changedLayout = await fixture("bad-bytes-control");
      await fs.cp(layout.cwd, changedLayout.cwd, { recursive: true, verbatimSymlinks: true });
      await fs.appendFile(path.join(changedLayout.cwd, ".agents/skills", first, "SKILL.md"), "\nSynthetic mutation.\n");
      await assert.rejects(inspectSkills(runRoot, changedLayout.cwd, changedLayout.env.HOME, "global", syntheticSkills, false), /generated SHA-256 differs/);
      await emit({ controls: ["Node minimum", "tarball SRI", "ambient environment",
        "escaping path and link", "missing and extra identity", "wrong Claude target", "mutated generated bytes"] });
    });
    if (args.length) {
      console.log("PASS offline controls");
      return;
    }

    await step("actual Node preflight", async () => {
      const runtime = await fixture("node");
      checkNode((await run(runtime, process.execPath, ["--version"])).stdout.trim());
    });

    const install = await fixture("install");
    const prefix = install.cwd;
    const tarball = path.join(install.base, `openspec-${version}.tgz`);
    const npm = path.join(path.dirname(process.execPath), "npm");
    const cli = await step("tag, SRI and exact local installation", async () => {
      const tag = await run(install, "/usr/bin/git", ["ls-remote", "--exit-code",
        "https://github.com/Fission-AI/OpenSpec.git", tagRef, `${tagRef}^{}`], 0, 60_000);
      const refs = new Map(tag.stdout.trim().split("\n").map((line) => line.split("\t").reverse()));
      assert.equal(refs.get(`${tagRef}^{}`) ?? refs.get(tagRef), commit, "release tag commit");
      await run(install, "/usr/bin/curl", ["--disable", "--fail", "--silent", "--show-error",
        "--proto", "=https", "--max-time", "90", "--output", tarball, url], 0, 95_000);
      const artifact = await fs.readFile(await regularPath(runRoot, tarball, "file"));
      assertSri(artifact);
      const tampered = Buffer.from(artifact);
      tampered[0] ^= 1;
      await fs.writeFile(path.join(install.base, "tampered.tgz"), tampered);
      assert.throws(() => assertSri(tampered), /tarball SRI/);
      await emit({ sri, sha256: hash(artifact), tamperedSha256: hash(tampered), byteLength: artifact.length });
      assertExact(await fs.readdir(prefix), [], "npm prefix must start empty");
      await run(install, process.execPath, [npm, "install", "--prefix", prefix, "--ignore-scripts",
        "--no-audit", "--no-fund", "--fetch-retries=0", "--fetch-timeout=60000", "--save-exact", tarball], 0, 180_000);
      const packageDir = path.join(prefix, "node_modules", packageName);
      const pkg = JSON.parse(await fs.readFile(await regularPath(runRoot, path.join(packageDir, "package.json"), "file"), "utf8"));
      assert.deepEqual([pkg.name, pkg.version, pkg.engines.node, pkg.bin.openspec],
        [packageName, version, ">=22.20.0", "./bin/openspec.js"]);
      const lock = JSON.parse(await fs.readFile(await regularPath(runRoot, path.join(prefix, "package-lock.json"), "file"), "utf8"));
      assert.equal(lock.packages[`node_modules/${packageName}`].integrity, sri, "installed lock integrity");
      assert.match(lock.packages[`node_modules/${packageName}`].resolved, /^file:/, "installed from local tarball");
      assert.equal(path.resolve(prefix, lock.packages[`node_modules/${packageName}`].resolved.slice(5)),
        tarball, "lock must resolve the SRI-verified file");
      const binary = await regularPath(prefix, path.join(packageDir, pkg.bin.openspec), "file");
      const deps = await run(install, process.execPath, [npm, "ls", "--prefix", prefix, "--all", "--json"]);
      await putJson(path.join(runRoot, "dependencies.json"), JSON.parse(deps.stdout));
      await emit({ binary, sha256: hash(await fs.readFile(binary)) });
      return async (fixture, argv, expected) => {
        const help = ["preset", "store"].includes(argv[0]) && argv.length === 2 && argv[1] === "--help";
        const update = argv[0] === "update" && (argv.length === 1 ||
          (argv.length === 3 && argv[1] === "--dry-run" && argv[2] === "--json"));
        assert.ok(help || update ||
          ["--version", "config", "init", "validate", "new", "instructions", "status", "archive", "lifecycle"].includes(argv[0]),
          `CLI operation outside probe scope: ${argv[0]}`);
        await regularPath(prefix, binary, "file");
        return run(fixture, process.execPath, [binary, ...argv], expected);
      };
    });

    await step("CLI identity", async () => {
      assert.equal((await cli(await fixture("version"), ["--version"])).stdout.trim(), version);
    });
    await step("unknown workflow selection refusal", async () => {
      const context = await fixture("unknown-workflow");
      const unknownId = "unknown-fixture-workflow";
      const requested = [...workflows, unknownId];
      const config = (argv, expected) => cli(context, ["config", ...argv], expected);
      await config(["set", "profile", "custom"]);
      const set = await config(["set", "workflows", JSON.stringify(requested)], null);
      const readback = await config(["get", "workflows"], null);
      const configured = readback.status === 0 ? JSON.parse(readback.stdout) : null;
      assert.throws(() => assertWorkflowSelection(requested), /required workflow identities/);
      const includesUnknown = Array.isArray(configured) && configured.includes(unknownId);
      if (set.status === 0) assert.ok(includesUnknown, "Native accepted the write but did not retain the unknown identity");
      if (includesUnknown) {
        assert.throws(() => assertWorkflowSelection(configured), /required workflow identities/);
      }

      const init = await cli(context, ["init", "--tools", "claude", "--profile", "custom",
        "--scope", "project", "--no-animation"], null);
      const project = await inventory(context.cwd);
      const home = await inventory(context.env.HOME);
      await putJson(path.join(context.base, "unknown-selection.json"), {
        requested, configured, setStatus: set.status, readbackStatus: readback.status,
        initStatus: init.status, project, home,
      });
      const emitted = [...Object.keys(project), ...Object.keys(home)];
      assert.ok(emitted.every((entry) => !entry.includes(unknownId)), "Unknown workflow emitted an install path");
      if (init.status === 0) {
        // Native init may ignore the unknown identity and emit the seven
        // pinned workflows plus the router. The requested selection still fails.
        await inspectSkills(runRoot, context.cwd, context.env.HOME, "project");
      }
    });
    for (const scope of ["global", "project"]) {
      await step(`Claude ${scope} custom workflow installation`, async () => {
        const context = await fixture(scope);
        const config = (argv, expected) => cli(context, ["config", ...argv], expected);
        await config(["set", "profile", "custom"]);
        assert.equal((await config(["get", "profile"])).stdout.trim(), "custom");
        await config(["set", "workflows", JSON.stringify(workflows)]);
        const configured = JSON.parse((await config(["get", "workflows"])).stdout);
        assertWorkflowSelection(configured);
        assert.deepEqual(configured, workflows, "workflow configuration readback");
        const target = scope === "global" ? context.env.HOME : context.cwd;
        const other = scope === "global" ? context.cwd : context.env.HOME;
        const init = await cli(context, ["init", "--tools", "claude", "--profile", "custom",
          ...(scope === "project" ? ["--scope", "project"] : []), "--no-animation"]);
        assert.match(init.stdout, /8 skills in (?:~\/)?\.agents\/skills\//);
        const observed = await inspectSkills(runRoot, target, other, scope);
        if (scope === "project") {
          // Check the installed, hash-verified guidance. The CLI does not execute agent instructions.
          const router = await fs.readFile(path.join(observed.router.resolved, "SKILL.md"), "utf8");
          const updater = await fs.readFile(path.join(observed.update.resolved, "SKILL.md"), "utf8");
          const governedNext = await fs.readFile(path.join(root,
            "skills/software-development/openspec-next/SKILL.md"), "utf8");
          assert.match(router, /If the required skill is unavailable, stop at that step and tell the user which skill to add/);
          assert.match(router, /run them in order, one skill at a time\. Follow each skill's instructions and finish it before starting the next\./);
          assert.match(router, /finish a change and archive it \| `openspec-archive-change`/);
          assert.match(updater, /Point to the next step \(guidance only - NEVER act on it\)/);
          assert.match(updater, /Everything done and implemented -> Review the completed work, then ask to archive this change\./);
          assert.match(governedNext, /Route archive to\s+separately authorized `openspec-delivery finish`\. Keep the change active until\s+finish is authorized\./);
        }
        await putJson(path.join(context.base, "generated.json"), {
          observed, project: await inventory(context.cwd), home: await inventory(context.env.HOME),
        });
      });
    }
    await step("empty custom profile emits no skills", async () => {
      const context = await fixture("empty-custom");
      await cli(context, ["init", "--tools", "claude", "--profile", "custom",
        "--scope", "project", "--no-animation"]);
      const observed = { project: await inventory(context.cwd), home: await inventory(context.env.HOME) };
      await putJson(path.join(context.base, "empty-custom.json"), observed);
      for (const entries of Object.values(observed)) {
        assert.ok(Object.keys(entries).every((file) => !/(^|\/)SKILL\.md$/.test(file)),
          "empty custom profile installed a skill");
      }
    });
    async function probeRepair(profile, scopeToRepair, action) {
      const operation = `${scopeToRepair} ${action}`;
      const check = scopeToRepair === "project" ? "router reference repair"
        : action === "init" ? "overwrite refusal for edited router references"
        : "preview prompt for edited router references";
      await step(`${profile} ${operation} ${check} and sibling preservation`, async () => {
        const context = await fixture(`${profile}-${operation.replaceAll(" ", "-")}`);
        await run(context, "/usr/bin/git", ["init", "--quiet"]);
        configureFixtureGit(context.cwd);
        await cli(context, ["config", "set", "profile", profile]);
        if (profile === "custom") await cli(context, ["config", "set", "workflows", JSON.stringify(workflows)]);
        const expectedSkills = profile === "core" ? coreSkills : workflowSkills;
        const init = ["init", "--tools", "claude", "--profile", profile, "--no-animation"];
        // Global init from a project-scoped checkout also migrates that checkout
        // to global skills. Use a separate cwd to probe repair without migration.
        const globalContext = { ...context, cwd: path.join(context.base, "global-project") };
        await fs.mkdir(globalContext.cwd);
        const initialize = (scope, expected) => cli(scope === "global" ? globalContext : context, [...init, "--scope", scope], expected);
        const locations = [[context.env.HOME, "global"], [context.cwd, "project"]];
        for (const [, scope] of locations) await initialize(scope);
        const before = {};
        const damaged = {};
        const skillTree = async (target) => Object.fromEntries(Object.entries(await inventory(target))
          .filter(([file]) => /^\.(agents|claude)\/skills\//.test(file)));
        for (const [target, scope] of locations) {
          const shared = path.join(target, ".agents/skills");
          await inspectSkills(runRoot, target, globalContext.cwd, scope, expectedSkills);
          const sibling = path.join(shared, "fixture-sibling");
          await fs.mkdir(sibling);
          await fs.writeFile(path.join(sibling, "SKILL.md"), "---\nname: fixture-sibling\n---\nPreserve these bytes.\n");
          before[scope] = await skillTree(target);
          if (action === "init" && scope !== scopeToRepair) continue;
          const references = path.join(shared, "openspec/references");
          await fs.rename(path.join(references, "answers.md"), path.join(context.base, `${scope}-answers.md`));
          await fs.appendFile(path.join(references, "where-things-stand.md"), "\nDamaged reference.\n");
          if (action === "update") {
            await fs.writeFile(path.join(references, "without-skills.md"), "Retired 2.2.0 reference fixture.\n");
          }
        }
        for (const [target, scope] of locations) damaged[scope] = await skillTree(target);
        const separateProject = scopeToRepair === "global" ? await inventory(context.cwd) : null;
        if (scopeToRepair === "global") {
          if (action === "init") {
            const refused = await initialize("global", 1);
            assert.match(refused.stderr, /Global skills were left unchanged/);
          } else {
            const snapshot = await inventory(context.base);
            const preview = JSON.parse((await cli(globalContext, ["update", "--dry-run", "--json"])).stdout);
            assert.deepEqual(await inventory(context.base), snapshot, "update preview changed the fixture");
            assert.deepEqual(preview.failures, []);
            assert.equal(preview.asks, true);
            assert.ok(preview.globalSkills.changes.some(change =>
              change.path.endsWith("/where-things-stand.md") && change.edit === "edited"));
            assert.throws(() => checkUpdatePreview(preview), /would prompt/);
          }
        } else if (action === "init") await initialize(scopeToRepair);
        else {
          const target = context;
          const snapshot = await inventory(context.base);
          const preview = JSON.parse((await cli(target, ["update", "--dry-run", "--json"])).stdout);
          checkUpdatePreview(preview);
          assert.deepEqual(await inventory(context.base), snapshot, "update preview changed the fixture");
          await cli(target, ["update"]);
        }
        if (separateProject) {
          assert.deepEqual(await inventory(context.cwd), separateProject, "global repair changed the separate project");
        }
        const after = {};
        for (const [target, scope] of locations) {
          after[scope] = await skillTree(target);
          const repaired = scope === "project" && scopeToRepair === "project";
          const expected = repaired ? before[scope] : damaged[scope];
          assert.deepEqual(after[scope], expected, `${scope} skill tree differs from its expected snapshot`);
          await assert.rejects(fs.lstat(path.join(target, ".claude/commands")), { code: "ENOENT" });
          await fs.rename(path.join(target, ".agents/skills/fixture-sibling"), path.join(context.base, `${scope}-sibling`));
          if (repaired || (action === "init" && scope !== scopeToRepair)) {
            await inspectSkills(runRoot, target, globalContext.cwd, scope, expectedSkills);
          }
        }
        await putJson(path.join(context.base, "repair.json"), { before, damaged, after });
      });
    }
    for (const profile of ["core", "custom"]) {
      for (const scope of ["global", "project"]) {
        await probeRepair(profile, scope, "init");
        await probeRepair(profile, scope, "update");
      }
    }
    await lifecycle({
      step, fixture, cli, inventory, root, putJson,
    });
    console.log(`PASS OpenSpec ${version} compatibility`);
  } catch (error) {
    await emit({ state: "fail", error: error.stack });
    throw new Error(`Gate "${gate}" failed. Evidence: ${log}\n${error.message}`, { cause: error });
  }
}

if (process.argv[1] && await fs.realpath(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
