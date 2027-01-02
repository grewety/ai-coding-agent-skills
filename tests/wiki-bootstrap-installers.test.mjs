import { privateFixtureDirectory } from "./delivery-operations-fixture.mjs";
import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import assert from "node:assert/strict";
import { execFile, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { copyFile, cp, lstat, mkdtemp, mkdir, readFile, readdir, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { test } from "node:test";
import { zipSync } from "fflate";
import { buildDistribution } from "../scripts/build-distribution.mjs";
import { discoverSkillPackages } from "../scripts/build-well-known-skills.mjs";
import { preparePackage } from "../packages/delivery-wiki-cli/pack.mjs";
import { canonicalBaseline, starterFiles } from "../skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const run = promisify(execFile);
const zip = "delivery-wiki-starter.zip";
const skillPath = "skills/delivery-operations/wiki-delivery-sync";
const canonical = path.join(root, skillPath, "scripts/wiki.mjs");

test("starter ships the read-only Hermes director check with supervision disabled", async t => {
  const { initVault } = await import(pathToFileURL(path.join(root, skillPath, "scripts/scaffold.mjs")));
  const vault = await mkdtemp(path.join(await realpath(tmpdir()), "wiki director "));
  t.after(() => rm(vault, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  await run("git", ["init", "-q", vault]);
  configureFixtureGit(vault);
  initVault(vault, { confirm: true, previewId: initVault(vault, { dryRun: true }).previewId });
  const script = path.join(vault, "scripts/scaffold-paths.mjs");
  const local = path.join(vault, "_meta/local.md");
  const contents = await readFile(local, "utf8");
  assert.match(contents, /hermes_profile/);
  const helpers = await import(pathToFileURL(script));
  assert.equal(helpers.wikiHermesProfile(contents), undefined);
  const args = ["verify-hermes", "--root", vault, "--project", "wiki", "--json"];
  const calls = [];
  const result = helpers.hermesRequest(args, argv => {
    calls.push(argv);
    return { status: 0, stdout: `vault=${vault} project=wiki\n` };
  });
  assert.deepEqual(result, { status: "pass", profile: "wiki-supervisor" });
  assert.deepEqual(calls, [["profile", "describe", "wiki-supervisor"]]);
  const alias = path.join(vault, "linked scripts");
  await symlink(path.dirname(script), alias, process.platform === "win32" ? "junction" : "dir");
  const linked = spawnSync(process.execPath, [path.join(alias, path.basename(script)), ...args, "--auto"],
    { encoding: "utf8", env: { PATH: "" } });
  assert.equal(linked.status, 1);
  assert.deepEqual(JSON.parse(linked.stdout), { status: "fail" });
  for (const extra of [["--project", "other"], ["--auto"], ["extra"]]) {
    const refused = spawnSync(process.execPath, [script, ...args, ...extra], { encoding: "utf8", env: { PATH: "" } });
    assert.equal(refused.status, 1);
    assert.deepEqual(JSON.parse(refused.stdout), { status: "fail" });
  }
  assert.equal(await readFile(local, "utf8"), contents);
});

test("Hindsight starter and upgrade keep tools opt-in and private notes local", async t => {
  const { initVault, upgradeVault, hindsightSnippet } = await import(pathToFileURL(path.join(root, skillPath, "scripts/scaffold.mjs")));
  const vault = await mkdtemp(path.join(await realpath(tmpdir()), "wiki-memory-"));
  t.after(() => rm(vault, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  await run("git", ["init", "-q", vault]);
  configureFixtureGit(vault);
  const { previewId } = initVault(vault, { dryRun: true });
  initVault(vault, { confirm: true, previewId });
  const local = path.join(vault, "_meta/local.md");
  const original = await readFile(local, "utf8");
  assert.match(original, /Hindsight/);
  assert.match(await readFile(path.join(vault, "AGENTS.md"), "utf8"), /Hindsight/);
  await run("git", ["-C", vault, "check-ignore", ".agents/plugins/local-memory/.mcp.json"]);
  const custom = original + "\nLocal preferences\n";
  await writeFile(local, custom);
  const preview = upgradeVault(vault, { dryRun: true });
  assert.equal(preview.hindsightNotice, undefined);
  upgradeVault(vault, { confirm: true, previewId: preview.previewId });
  const before = await inventory(vault);
  const snippet = hindsightSnippet(vault, "supervisor");
  assert.equal(snippet.memory_mode, "tools");
  assert.equal(snippet.auto_recall, false);
  assert.equal(snippet.auto_retain, false);
  assert.equal(snippet.mcpServers.hindsight.url, "<hindsight-origin>/mcp/");
  assert.equal(snippet.mcpServers.hindsight.headers["X-Bank-Id"], "wiki-shared");
  const { claudeCode, antigravity, codex, hermes } = snippet.hosts;
  assert.equal(claudeCode.mcpServers.hindsight.headers.Authorization, "Bearer ${HINDSIGHT_API_KEY}");
  assert.deepEqual(claudeCode.mcpServers.hindsight, { type: "http", ...snippet.mcpServers.hindsight });
  assert.deepEqual(antigravity.mcpServers.hindsight, snippet.mcpServers.hindsight);
  assert.deepEqual(hermes.mcp_servers.hindsight, snippet.mcpServers.hindsight);
  assert.match(codex, /^\[mcp_servers\.hindsight\]\nurl = "<hindsight-origin>\/mcp\/"/);
  assert.match(codex, /http_headers = .*"X-Bank-Id" = "wiki-shared"/);
  assert.throws(() => hindsightSnippet(vault, "supervisor", "alpha"));
  for (const role of [undefined, "driver", "reviewer", "honcho", "agy", "unknown", "toString"]) {
    assert.throws(() => hindsightSnippet(vault, role), /role/);
  }
  assert.equal(await readFile(local, "utf8"), custom);
  assert.deepEqual(await inventory(vault), before);
  const ignore = path.join(vault, ".gitignore");
  const legacy = (await readFile(ignore, "utf8")).replace("/.agents/plugins/local-memory/", "");
  await writeFile(ignore, legacy);
  const upgrade = upgradeVault(vault, { dryRun: true });
  assert.match(upgrade.hindsightNotice, /\/\.agents\/plugins\/local-memory\//);
  assert.equal(await readFile(ignore, "utf8"), legacy);
  await rm(ignore);
  if (isWindows) {
    await symlink(path.join(vault, "docs"), ignore, "junction");
  } else {
    await symlink(local, ignore, "file");
  }
  for (const replaceRuntime of [false, true]) {
    const linked = upgradeVault(vault, { dryRun: true, replaceRuntime, reportConflicts: true });
    assert.match(linked.hindsightNotice, /\/\.agents\/plugins\/local-memory\//);
    assert.ok(linked.conflicts.some(message => message.includes(".gitignore")));
    assert.equal(linked.previewId, null);
  }
  for (const name of ["repository-local", "vault-local", "vault-agents", "repository-agents"]) {
    assert.match(await readFile(path.join(root, skillPath, "templates", name + ".md"), "utf8"), /Hindsight/);
  }
  for (const host of ["agy", "Hermes", "Claude Code", "Codex"]) {
    assert.ok((await readFile(path.join(root, skillPath, "references/local-environment-onboarding.md"), "utf8")).includes(host));
  }
});
const bootstrap = path.join(root, skillPath, "scripts/bootstrap.mjs");
const isWindows = process.platform === "win32";
const shell = !isWindows && spawnSync("sh", ["-c", ":"], { stdio: "ignore" }).status === 0;
const ps = ["pwsh", ...(isWindows ? ["powershell.exe"] : [])].find((command) =>
  spawnSync(command, ["-NoProfile", "-NonInteractive", "-Command", "exit 0"], { stdio: "ignore" }).status === 0);

// Ignoring stdin alone still lets the installer reopen the parent's /dev/tty.
function runWithoutTerminal(args, options) {
  return new Promise((resolve, reject) => {
    const child = spawn("sh", args, { ...options, detached: true, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let failure;
    let settled = false;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) return reject(error);
      resolve({ stdout, stderr });
    };
    child.stdout.setEncoding("utf8").on("data", chunk => { stdout += chunk; });
    child.stderr.setEncoding("utf8").on("data", chunk => { stderr += chunk; });
    child.once("error", error => { failure ??= error; });

    const timer = setTimeout(() => {
      failure ??= new Error("Non-TTY installer timed out after 30 seconds");
      if (!isWindows && Number.isInteger(child.pid) && child.pid > 0) {
        try {
          process.kill(-child.pid, "SIGKILL");
        } catch (error) {
          if (error.code !== "ESRCH") {
            failure.cause = error;
            finish(failure);
          }
        }
      }
    }, 30_000);

    child.once("close", (code, signal) => {
      if (failure) return finish(failure);
      if (code !== 0) return finish(new Error(`Installer failed (${signal ?? code}): ${stderr}`));
      finish();
    });
  });
}

test("wiki child PATH preserves the synthetic home when Path and PATH coexist", async t => {
  const { scratch, wikiChildEnv } = await import("./delivery-operations-fixture.mjs");
  const env = wikiChildEnv(await scratch(t), {
    Path: "ambient",
    PATH: ["explicit", ".gemini/bin", "tools"].join(path.delimiter),
  });
  assert.deepEqual(Object.keys(env).filter(key => key.toUpperCase() === "PATH"), ["PATH"]);
  assert.deepEqual(env.PATH.split(path.delimiter), [env.HOME, "explicit", "tools"]);
  const fallback = wikiChildEnv(await scratch(t), { Path: "ambient" });
  assert.equal(fallback.PATH, fallback.HOME + path.delimiter + "ambient");
});

async function fixture(t) {
  const scratch = await mkdtemp(path.join(await realpath(tmpdir()), "wiki-installer-fixture-"));
  t.after(() => rm(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const dist = path.join(scratch, "dist");
  await buildDistribution({ root, output: dist });
  const mirror = path.join(scratch, "mirror");
  await mkdir(mirror);
  for (const [source, target] of [[path.join(dist, "downloads", zip), zip], [path.join(dist, "SHA256SUMS.txt"), "SHA256SUMS.txt"]]) {
    await copyFile(source, path.join(mirror, target));
  }
  const fixedClock = path.join(scratch, "clock.mjs");
  await writeFile(fixedClock, 'const RealDate = Date; globalThis.Date = class extends RealDate { constructor(...args) { super(...(args.length ? args : ["2026-01-02T03:04:05.000Z"])); } };\n');
  const inherited = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
    !/^(?:GIT_|DELIVERY_WIKI_|NODE_OPTIONS$|NODE_TEST_CONTEXT$)/i.test(name)));
  Object.assign(inherited, { NODE_OPTIONS: `--import=${pathToFileURL(fixedClock).href}`, GIT_CONFIG_NOSYSTEM: "1",
    PATH: [path.dirname(process.execPath), process.env.PATH].filter(Boolean).join(path.delimiter),
    GIT_CONFIG_GLOBAL: path.join(scratch, "no-global-git-config"), npm_config_cache: path.join(scratch, "cache"),
    npm_config_userconfig: path.join(scratch, "no-user-npm-config"), npm_config_update_notifier: "false" });
  const { wikiChildEnv } = await import("./delivery-operations-fixture.mjs");
  const env = wikiChildEnv(scratch, inherited);
  const base = pathToFileURL(mirror).href;
  const shellArgs = target => [path.join(dist, "install.sh"), "--base-url", base, "--dir", target];
  const install = (target, ...args) => run("sh", [...shellArgs(target), ...args], { env, cwd: scratch });
  const installWithoutTerminal = target => runWithoutTerminal(shellArgs(target), { env, cwd: scratch });
  const installPS = (target, ...args) => run(ps,
    ["-NoProfile", "-NonInteractive", "-File", path.join(dist, "install.ps1"), "-BaseUrl", base, "-Dir", target, ...args], { env, cwd: scratch });
  return { scratch, dist, mirror, install, installWithoutTerminal, installPS, env };
}

async function inventory(root, dir = root) {
  const result = {};
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name === ".git") continue;
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) Object.assign(result, await inventory(root, file));
    else result[path.relative(root, file)] = await readFile(file);
  }
  return result;
}

const absent = (target) => assert.rejects(() => lstat(target), { code: "ENOENT" });
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const git = (env, ...args) => run("git", args, { env });
const npm = (args, options) => isWindows ? run("cmd.exe", ["/d", "/c", "npm", ...args], options) : run("npm", args, options);

async function referenceVault(target, env) {
  await git(env, "init", "--quiet", "--template=", target);
  configureFixtureGit(target);
  const { stdout } = await run(process.execPath, [canonical, "init", "--root", target, "--dry-run"], { env });
  const { previewId } = JSON.parse(stdout);
  await run(process.execPath, [canonical, "init", "--root", target, "--confirm", "--preview-id", previewId], { env });
  await git(env, "-C", target, "config", "--local", "core.hooksPath", ".githooks");
  return inventory(target);
}

const privatePin = /(?<![\w\\])[a-z]:[\\/][\w.-]+[\\/]|\/(?:home|Users)\/[\w.-]+\/|\b(?:username|user_name|model|parallel_companions)["']?\s*(?::\s*(?!null\b|\s)["']?|=\s*["'])\s*\[?["']?[\w.-]+|\b(?:gpt-\d|claude-(?:opus|sonnet|haiku)-\d)/i;

function verifyAgentFiles(files) {
  for (const [file, limit] of [["AGENTS.md", 2048], ["runbooks/agent-dispatch-contract.md", 2048],
    ["runbooks/supervisor-dispatch.md", 1024]]) {
    const bytes = files[path.normalize(file)];
    assert.ok(bytes?.length > 0 && bytes.length <= limit, file);
  }
  assert.match(files["AGENTS.md"].toString(), /\| Task \| Read first \|[\s\S]*runbooks\/agent-dispatch-contract\.md/);
  assert.match(files[path.normalize("runbooks/supervisor-dispatch.md")].toString(), /release-train-supervisor[\s\S]*## Local Overrides/);
  assert.ok(files[path.normalize("runbooks/pitfalls.md")]);
  assert.match(files["README.md"].toString(), /concepts\/delivery\.md/);
  assert.ok(files[path.normalize("concepts/delivery.md")]);
  for (const [name, bytes] of Object.entries(files)) assert.doesNotMatch(bytes.toString(), privatePin, name);
}

test("portable agent instructions keep human guides separate and reject private pins", async () => {
  for (const example of [path.posix.join("/", "home", "localuser", "vault"),
    path.win32.join("C:", "Users", "localuser", "vault"), "username: example",
    "model: custom", "gpt-9", "parallel_companions: README.md"]) assert.match(example, privatePin);
  const files = starterFiles();
  verifyAgentFiles(Object.fromEntries(Object.entries(files).map(([name, bytes]) => [path.normalize(name), bytes])));
  const templates = await inventory(path.join(root, skillPath, "templates"));
  for (const [name, bytes] of Object.entries(templates)) assert.doesNotMatch(bytes.toString(), privatePin, name);
  const table = files["AGENTS.md"].toString().split("\n\n")[1];
  assert.ok(templates["vault-agents.md"].toString().replaceAll("\r", "").includes(table));
  for (const [, target] of table.matchAll(/\]\(([^)]+)\)/g)) assert.ok(files[target], target);
  const dispatch = await readFile(path.join(root, skillPath, "../release-train-supervisor/references/dispatch.md"), "utf8");
  assert.doesNotMatch(dispatch, privatePin);
  assert.match(dispatch, /### Parallel[\s\S]*### Sequential[\s\S]*one-shot monitor[\s\S]*Decision Card/);
});

async function assertVault(target, env, reference) {
  const actual = await inventory(target);
  verifyAgentFiles(actual);
  verifyAgentFiles(reference);
  assert.deepEqual(actual, reference);
  assert.ok(actual[path.join("_meta", "baseline", "1.json")]);
  assert.equal((await git(env, "-C", target, "config", "--local", "--get", "core.hooksPath")).stdout.trim(), ".githooks");
}

test("the installed npm shim matches the canonical wiki scaffold and its baseline", async (t) => {
  const { scratch, env, install } = await fixture(t);
  const cliPkg = JSON.parse(await readFile(path.join(root, "packages/delivery-wiki-cli/package.json"), "utf8"));
  assert.equal(cliPkg.bin["delivery-wiki"], "bin/delivery-wiki.mjs");
  if (!isWindows) assert.ok((await lstat(path.join(root, "packages/delivery-wiki-cli/bin/delivery-wiki.mjs"))).mode & 0o111);
  const pack = await npm(["pack", "./packages/delivery-wiki-cli", "--offline", "--pack-destination", scratch], { env, cwd: root });
  const tarball = pack.stdout.trim().split("\n").at(-1);
  privateFixtureDirectory(scratch);
  const consumer = path.join(scratch, "consumer");
  await mkdir(consumer);
  await npm(["install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", path.join(scratch, tarball)], { env, cwd: consumer });
  const bin = path.join(consumer, "node_modules", ".bin");
  const shim = isWindows ? "delivery-wiki.cmd" : path.join(bin, "delivery-wiki");
  const cli = (...args) => isWindows ?
    run("cmd.exe", ["/d", "/c", shim, ...args], { env: { ...env, PATH: bin + path.delimiter + env.PATH }, cwd: consumer }) :
    run(shim, args, { env, cwd: consumer });
  assert.match(await readFile(path.join(consumer, "node_modules/@grewety/delivery-wiki/README.md"), "utf8"), /# `@grewety\/delivery-wiki`/);
  assert.match((await cli("--version")).stdout, /^1\.52\.1\s*$/);
  assert.match((await cli("fleet-status", "--help")).stdout, /--max-depth/);
  const snapshot = JSON.parse((await cli("fleet-status", "--vault", consumer, "--json")).stdout);
  assert.deepEqual(snapshot.wikis, []);
  assert.equal(snapshot.diagnostics[0].field, "vault");
  assert.match((await cli("project-add", "--help")).stdout, /--merge-authority.*--upstream-repository.*--upstream-branch/);
  for (const command of ["brief-review-hash", "brief-audit", "brief-drop", "brief-reprioritize"]) {
    assert.ok((await cli(command, "--help")).stdout.includes(command + " --project <name>"));
  }
  assert.match((await cli("brief-new", "--help")).stdout, /contributed.*--upstream-pr.*--contributed-commit/);
  assert.match((await cli("--help")).stdout, /project-add.*upgrade.*env-probe.*doctor.*reconcile.*view.*brief-claim/);
  for (const command of ["project-add", "env-probe"]) {
    assert.match((await cli(command, "--help")).stdout, /--openspec-store <id>.*--openspec-store-root <dir>/);
  }
  await t.test("npm exposes recap and previews adoption without installing scripts", async () => {
    assert.match((await cli("wave-recap", "--help")).stdout, /--retrospective/);
    await run("git", ["init", "-q", "fork"], { cwd: consumer, env });
    configureFixtureGit(path.join(consumer, "fork"));
    const preview = JSON.parse((await cli("adopt", "--root", "fork", "--dry-run")).stdout);
    assert.equal(preview.baselineAction, "established");
    assert.match(preview.previewId, /^[a-f0-9]{64}$/);
    await assert.rejects(lstat(path.join(consumer, "fork/scripts")), { code: "ENOENT" });
  });
  assert.match((await cli("brief-claim", "--help")).stdout, /already-published.*lifecycle refusal/);
  assert.match((await cli("budget-status", "--help")).stdout, /--record-dispatch/);
  assert.match((await cli("circuit-record", "--help")).stdout, /--main-ci/);
  assert.match((await cli("circuit-reset", "--help")).stdout, /Reset the project streak/);
  assert.match((await cli("heartbeat", "--help")).stdout, /--propose-later/);
  assert.match((await cli("portfolio-digest", "--help")).stdout, /--period daily\|weekly/);
  const reference = await referenceVault(path.join(scratch, "canonical"), env);
  assert.match((await cli("init", "npm-vault", "--yes")).stdout, /Configuration Overview Report[\s\S]*env-probe --report/);
  const records = path.join(scratch, "private-records");
  await mkdir(records, { mode: 0o700 });
  privateFixtureDirectory(records);
  const controlArgs = ["--vault", path.join(consumer, "npm-vault"), "--project", "wiki", "--records-root", records];
  for (const [command, action] of [["train-pause", "paused"], ["train-resume", "resumed"]]) {
    assert.match((await cli(command, "--help")).stdout, /fleet-status does not observe/);
    const response = await cli(command, ...controlArgs, "--json");
    assert.equal(response.stderr, "");
    assert.equal(response.stdout, JSON.stringify({ schema_version: 1, project: "wiki", paused: action === "paused", action }) + "\n");
    assert.equal((await cli(command, ...controlArgs)).stdout, "wiki: already-" + action + "\n");
    await assert.rejects(cli(command, ...controlArgs, "--private-sentinel"), error =>
      error.code !== 0 && error.stdout === "" && error.stderr === "Train control failed.\n");
  }
  const recordHelp = await run(process.execPath, ["scripts/wiki.mjs", "brief-review-record", "--help"],
    { cwd: path.join(consumer, "npm-vault"), env });
  assert.match(recordHelp.stdout, /brief-review-record --project .*--review-sha .*--expected-sha/);
  const report = JSON.parse((await cli("env-probe", "--root", "npm-vault", "--json")).stdout);
  assert.equal(report.agyReadiness.status, "ready");
  assert.equal(report.schemaVersion, 1);
  assert.ok(["unknown", "standalone", "npm"].includes(report.tools.openspec.origin));
  assert.equal(report.tools.openspec.capabilities.doctor, report.tools.openspec.ready);
  assert.equal(report.vault.scaffolded, true);
  assert.equal(report.verification.baselineRecorded, true);
  assert.equal(report.localConfig.frontmatterFormat, "canonical-json");
  assert.equal(report.projects[0].worktreePolicy.mode, "primary-checkout");
  assert.match((await cli("env-probe", "--root", "npm-vault", "--report")).stdout, /Workspace & Multiplexer Setup/);
  await assertVault(path.join(consumer, "npm-vault"), env, reference);
  const upgradeArgs = ["upgrade", "--root", "npm-vault", "--replace-runtime"];
  const preview = JSON.parse((await cli(...upgradeArgs, "--dry-run")).stdout);
  assert.deepEqual(preview.changes, []);
  assert.equal(JSON.parse((await cli(...upgradeArgs, "--confirm", "--preview-id", preview.previewId)).stdout).dryRun, false);
  assert.ok(preview.baseline.installed.manifest.some((entry) => entry.path === "scripts/session-rotation.mjs"));
  assert.ok(preview.baseline.installed.manifest.some(entry => entry.path === adapterModule));
  const installed = await import(pathToFileURL(path.join(consumer, "npm-vault", "scripts/session-rotation.mjs")));
  assert.equal(typeof installed.closeStaleSupervisorPanes, "function");
  const rotation = await readFile(path.join(consumer, "npm-vault", "scripts/session-rotation.mjs"), "utf8");
  assert.match(rotation, /--adapter orca\|herdr\|herdr-core/);
  assert.ok(rotation.includes("--outlive-parent"));
  if (shell) {
    const shellTarget = path.join(scratch, "shell vault");
    await install(shellTarget, "--yes");
    await assertVault(shellTarget, env, reference);
  }
  assert.match((await cli("doctor", "--root", "npm-vault")).stdout, /\[SKIP\] gh:.*--online/);
  for (const command of ["doctor", "reconcile"]) {
    assert.match((await cli(command, "--help")).stdout,
      new RegExp(`^  node scripts/wiki\\.mjs ${command} .+\\[--online\\]`, "m"));
  }
  for (const command of ["reconcile", "view"]) await cli(command, "--root", "npm-vault");
  const source = (await discoverSkillPackages({ root })).find(({ name }) => name === "wiki-delivery-sync");
  const packed = await inventory(path.join(consumer, "node_modules/@grewety/delivery-wiki/dist/wiki-delivery-sync"));
  assert.deepEqual(Object.keys(packed).sort(), source.files.map((file) => file.split("/").join(path.sep)).sort());
  for (const file of source.files) assert.deepEqual(packed[file.split("/").join(path.sep)], await readFile(path.join(source.directory, file)));
});

test("shell installer refuses missing, duplicated, mismatched and unsafe ZIP inputs with no target writes", { skip: !shell }, async (t) => {
  const { scratch, mirror, install } = await fixture(t);
  const target = path.join(scratch, "vault");
  const checksum = path.join(mirror, "SHA256SUMS.txt");
  const manifest = await readFile(checksum, "utf8");
  const entry = manifest.split("\n").find((line) => line.endsWith(`  ${zip}`));
  for (const bad of ["", manifest + entry + "\n", `${"0".repeat(64)}  ${zip}\n`]) {
    await writeFile(checksum, bad);
    await assert.rejects(() => install(target, "--yes"), /SHA-256/);
    await absent(target);
  }
  const unsafe = zipSync({ "../escaped": Buffer.from("unexpected") });
  await writeFile(path.join(mirror, zip), unsafe);
  await writeFile(checksum, `${createHash("sha256").update(unsafe).digest("hex")}  ${zip}\n`);
  await assert.rejects(() => install(target, "--yes"), /Unsafe or duplicate starter ZIP path/);
  await absent(target);
  await absent(path.join(scratch, "escaped"));
});

test("shell installer previews without target writes and preserves unsafe roots, collisions and opted-out hooks", { skip: !shell }, async (t) => {
  const { scratch, env, install, installWithoutTerminal } = await fixture(t);
  const target = path.join(scratch, "vault");
  const preview = await install(target, "--dry-run", "--no-hooks");
  assert.match(preview.stdout, /"dryRun": true/);
  await absent(target);
  await assert.rejects(() => installWithoutTerminal(target), /Confirmation requires a terminal/);
  await absent(target);
  await assert.rejects(() => install(target, "--project", "app", "--yes"), /checkout root together/);
  await absent(target);
  await mkdir(target);
  await run("git", ["init", "--quiet", target], { env });
  configureFixtureGit(target);
  const readme = path.join(target, "README.md");
  await writeFile(readme, "user-owned\n");
  await assert.rejects(() => install(target, "--yes"), /Existing files require reconciliation/);
  assert.equal(await readFile(readme, "utf8"), "user-owned\n");
  const alias = path.join(scratch, "alias");
  await symlink(target, alias, "dir");
  await assert.rejects(() => install(alias, "--yes"), /canonical vault directory/);
  const existing = path.join(scratch, "hooks");
  await run("git", ["init", "--quiet", existing], { env });
  configureFixtureGit(existing);
  await run("git", ["-C", existing, "config", "--local", "core.hooksPath", "custom"], { env });
  await install(existing, "--yes", "--no-hooks");
  assert.equal((await run("git", ["-C", existing, "config", "--local", "--get", "core.hooksPath"], { env })).stdout.trim(), "custom");
});

test("PowerShell installer selects a single Node.js executable", async () => {
  const source = await readFile(path.join(root, "scripts/installers/install.ps1"), "utf8");
  assert.match(source, /Get-Command node -CommandType Application -TotalCount 1\b/);
});

test("vault bootstrap accepts an unlinked Windows short-name path", { skip: !isWindows }, async (t) => {
  const { scratch, env } = await fixture(t);
  const { stdout } = await run("cmd.exe", ["/d", "/c", "for %I in (.) do @echo %~sI"], { cwd: scratch, env });
  const shortRoot = stdout.trim();
  const longRoot = realpathSync.native(scratch);
  assert.equal(realpathSync.native(shortRoot), longRoot);
  if (!/~\d+(?:\\|$)/.test(shortRoot)) return t.skip("The fixture volume does not expose a short-name alias");
  const target = path.join(shortRoot, "vault");
  const tempEnv = { ...env, TMP: shortRoot, TEMP: shortRoot };
  const preview = await run(process.execPath, [bootstrap, "--dir", target, "--dry-run"], { env: tempEnv });
  assert.equal(JSON.parse(preview.stdout).root, path.join(longRoot, "vault"));
  await absent(target);
  await run(process.execPath, [bootstrap, "--dir", target, "--yes"], { env: tempEnv });
  assert.ok((await lstat(path.join(target, "_meta/baseline/1.json"))).isFile());
  const existing = await run(process.execPath, [canonical, "init", "--root", target, "--dry-run"], { env });
  assert.deepEqual(JSON.parse(existing.stdout).changes, []);
});

test("PowerShell installer parses, previews and verifies the same starter", { skip: !ps }, async (t) => {
  const { scratch, mirror, installPS, env } = await fixture(t);
  const target = path.join(scratch, "PowerShell vault");
  await installPS(target, "-DryRun");
  await absent(target);
  await installPS(target, "-Yes");
  await assertVault(target, env, await referenceVault(path.join(scratch, "canonical"), env));
  await writeFile(path.join(mirror, "SHA256SUMS.txt"), `${"0".repeat(64)}  ${zip}\n`);
  const denied = path.join(scratch, "denied");
  await assert.rejects(() => installPS(denied, "-Yes"), /SHA-256/);
  await absent(denied);
});

test("first-project bootstrap registers locally without writes to the selected checkout", { skip: !shell }, async (t) => {
  const { scratch, env, install } = await fixture(t);
  const checkout = path.join(scratch, "app");
  const vault = path.join(scratch, "vault");
  await run("git", ["init", "--quiet", checkout], { env });
  configureFixtureGit(checkout);
  await run("git", ["-C", checkout, "remote", "add", "origin", "https://github.com/example/app.git"], { env });
  const config = await readFile(path.join(checkout, ".git", "config"));
  const args = ["--project", "app", "--repo", "example/app", "--repo-root", checkout];
  const preview = JSON.parse((await install(vault, ...args, "--dry-run")).stdout);
  assert.deepEqual(preview.firstProject, { key: "app", repository: "github.com/example/app", checkout });
  await absent(vault);
  await install(vault, ...args, "--yes");
  assert.match(await readFile(path.join(vault, "projects/app/PROJECT.md"), "utf8"), /example\/app/);
  assert.match(await readFile(path.join(vault, "_meta/local.md"), "utf8"), /"project_key":"app"/);
  await run("git", ["-C", vault, "check-ignore", "--quiet", "_meta/local.md"], { env });
  assert.deepEqual(await readFile(path.join(checkout, ".git", "config")), config);
  assert.deepEqual(await inventory(checkout), {});
});

test("prepack rejects forbidden canonical files before staging", async (t) => {
  const { scratch } = await fixture(t);
  const synthetic = path.join(scratch, "source");
  await mkdir(path.join(synthetic, "packages/delivery-wiki-cli"), { recursive: true });
  await mkdir(path.dirname(path.join(synthetic, skillPath)), { recursive: true });
  await cp(path.join(root, skillPath), path.join(synthetic, skillPath), { recursive: true });
  await copyFile(path.join(root, "packages/delivery-wiki-cli/package.json"), path.join(synthetic, "packages/delivery-wiki-cli/package.json"));
  await writeFile(path.join(synthetic, skillPath, "references/AGENTS.md"), "repository-only content");
  await assert.rejects(() => preparePackage(synthetic), /forbidden package path/);
  await absent(path.join(synthetic, "packages/delivery-wiki-cli/dist"));
});

const doctorModule = "scripts/wiki-skill-doctor.mjs";
const lifecycleModule = "scripts/wiki-oss-pr-lifecycle.mjs";
const contextModule = "scripts/wiki-context.mjs";
const controlModule = "scripts/wiki-train-control.mjs";
const pitfallsModule = "scripts/wiki-pitfalls.mjs";
const localModule = "scripts/local-config.mjs";
const fleetModule = "scripts/wiki-fleet-status.mjs";
const postAdapterModules = ["scripts/wiki-vault-lock.mjs", "scripts/wiki-bus.mjs", doctorModule, lifecycleModule, fleetModule, localModule, contextModule, pitfallsModule, controlModule];
const adapterModule = "scripts/session-rotation-adapters.mjs";
const markdownModule = "scripts/wiki-markdown.mjs";
const reviewModule = "scripts/wiki-review-gates.mjs";
const groomingModule = "scripts/wiki-brief-grooming.mjs";

async function historicalStarter(t, version, additions) {
  const { initVault, upgradeVault } = await import(pathToFileURL(path.join(root, skillPath, "scripts/scaffold.mjs")));
  const vault = await mkdtemp(path.join(await realpath(tmpdir()), "wiki-grooming-upgrade-"));
  t.after(() => rm(vault, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  await run("git", ["init", "-q", vault]);
  configureFixtureGit(vault);
  initVault(vault, { confirm: true, previewId: initVault(vault, { dryRun: true }).previewId });
  const runtime = path.join(vault, "scripts/runtime-manifest.json");
  const baseline = path.join(vault, "_meta/baseline/1.json");
  const record = JSON.parse(await readFile(baseline));
  const owned = JSON.parse(await readFile(runtime));
  const checker = "scripts/wiki-check.mjs";
  const previousChecker = Buffer.from("// Historical checker before new checks\n");
  await writeFile(path.join(vault, checker), previousChecker);
  owned[checker] = digest(previousChecker);
  for (const file of additions) delete owned[file];
  await writeFile(runtime, JSON.stringify(owned));
  const manifest = record.manifest.filter(entry => !additions.includes(entry.path));
  manifest.find(entry => entry.path === checker).sha256 = owned[checker];
  await writeFile(baseline, JSON.stringify({ ...record, skill_version: version, ...canonicalBaseline(manifest) }, null, 2) + "\n");
  const preview = () => upgradeVault(vault, { dryRun: true, replaceRuntime: true });
  assert.throws(preview, /Unowned runtime path/);
  for (const file of additions) await rm(path.join(vault, file));
  return { vault, preview, upgradeVault, runtime };
}

test("1.39.17 adds skill-doctor only at an unoccupied path and records ownership", async t => {
  const { vault, preview, upgradeVault, runtime } = await historicalStarter(t, "1.39.17", [doctorModule, lifecycleModule, fleetModule, localModule, contextModule, pitfallsModule, controlModule]);
  const result = preview();
  assert.deepEqual(result.changes.filter(change => change.action === "create").map(change => change.path), [doctorModule, lifecycleModule, fleetModule, localModule, contextModule, pitfallsModule, controlModule]);
  upgradeVault(vault, { replaceRuntime: true, confirm: true, previewId: result.previewId });
  const bytes = await readFile(path.join(vault, doctorModule));
  assert.deepEqual(bytes, await readFile(path.join(root, skillPath, doctorModule)));
  assert.equal(JSON.parse(await readFile(runtime))[doctorModule], digest(bytes));
  assert.deepEqual(preview().changes, []);
  const help = await run(process.execPath, [path.join(vault, "scripts/wiki.mjs"), "skill-doctor", "--help"]);
  assert.match(help.stdout, /--emit-observations/);
  await writeFile(path.join(vault, doctorModule), "// Local diagnostic override");
  assert.throws(preview, /Locally modified runtime/);
});

test("1.39.0 upgrades rotation with its adapter and records ownership", async t => {
  const { vault, preview, upgradeVault, runtime } = await historicalStarter(t, "1.39.0", [adapterModule, ...postAdapterModules]);
  const result = preview();
  assert.deepEqual(result.changes.filter(change => change.action === "create").map(change => change.path), [adapterModule, ...postAdapterModules]);
  await absent(path.join(vault, adapterModule));
  upgradeVault(vault, { replaceRuntime: true, confirm: true, previewId: result.previewId });
  const bytes = await readFile(path.join(vault, adapterModule));
  assert.deepEqual(bytes, await readFile(path.join(root, skillPath, adapterModule)));
  assert.equal(JSON.parse(await readFile(runtime))[adapterModule], digest(bytes));
  assert.deepEqual(preview().changes, []);
});

test("1.36.0 safely adds the gate-aware parser and retains owned scripts", async t => {
  const { vault, preview, upgradeVault, runtime } = await historicalStarter(t, "1.36.0", [markdownModule, adapterModule, ...postAdapterModules]);
  const result = preview();
  assert.deepEqual(result.changes.filter(change => change.action === "create").map(change => change.path), [markdownModule, adapterModule, ...postAdapterModules]);
  upgradeVault(vault, { replaceRuntime: true, confirm: true, previewId: result.previewId });
  const bytes = await readFile(path.join(vault, markdownModule));
  assert.equal(JSON.parse(await readFile(runtime))[markdownModule], digest(bytes));
  assert.deepEqual(preview().changes, []);
});

test("1.34.0 adds grooming and review modules and previews new dependency checks", async t => {
  const added = [groomingModule, reviewModule, markdownModule, adapterModule, ...postAdapterModules];
  const { vault, preview } = await historicalStarter(t, "1.34.0", added);
  const id = "cycle-01arz3ndektsv4rrffq69g5fav";
  await writeFile(path.join(vault, "projects/wiki/briefs/later", id + ".md"),
    ["---", "type: brief", "project: wiki", "slug: cycle", "lane: later", "status: brief",
      "change_id: " + id, "depends_on: " + id, "---", ""].join("\n"));
  const result = preview();
  assert.deepEqual(result.changes.filter(change => change.action === "create").map(change => change.path), added);
  assert.deepEqual(result.checkPreview.newRules, ["brief-self-dependency"]);
});

test("1.35.0 previews review checks and preserves the project and its rubric during upgrade", async t => {
  const { vault, preview, upgradeVault, runtime } = await historicalStarter(t, "1.35.0", [reviewModule, markdownModule, adapterModule, ...postAdapterModules]);
  const project = path.join(vault, "projects/wiki/PROJECT.md");
  const rubric = path.join(vault, "projects/wiki/checklist.md");
  const fields = "brief_review_gate: required\nbrief_review_rubric: projects/wiki/checklist.md\n";
  const profile = (await readFile(project, "utf8")).replace("---\n", "---\n" + fields);
  await writeFile(project, profile);
  await writeFile(rubric, "# Local review\n");
  const id = "pending-01arz3ndektsv4rrffq69g5fav";
  await writeFile(path.join(vault, "projects/wiki/briefs/next", id + ".md"),
    ["---", "type: brief", "project: wiki", "slug: pending", "lane: next", "status: brief",
      "change_id: " + id, "depends_on: none", "---", "# Pending"].join("\n"));
  const result = preview();
  assert.deepEqual(result.changes.filter(change => change.action === "create").map(change => change.path), [reviewModule, markdownModule, adapterModule, ...postAdapterModules]);
  assert.deepEqual(result.checkPreview.newRules, ["brief-review"]);
  upgradeVault(vault, { replaceRuntime: true, confirm: true, previewId: result.previewId });
  assert.equal(await readFile(project, "utf8"), profile);
  assert.equal(await readFile(rubric, "utf8"), "# Local review\n");
  const bytes = await readFile(path.join(vault, reviewModule));
  assert.deepEqual(bytes, await readFile(path.join(root, skillPath, reviewModule)));
  assert.equal(JSON.parse(await readFile(runtime))[reviewModule], digest(bytes));
  assert.deepEqual(preview().changes, []);
});

test("1.33.4 upgrades install the complete helper set and reject ambiguous ownership", async t => {
  const { initVault, upgradeVault } = await import(pathToFileURL(path.join(root, skillPath, "scripts/scaffold.mjs")));
  const vault = await mkdtemp(path.join(await realpath(tmpdir()), "wiki-upgrade-"));
  t.after(() => rm(vault, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  await run("git", ["init", "-q", vault]);
  configureFixtureGit(vault);
  initVault(vault, { confirm: true, previewId: initVault(vault, { dryRun: true }).previewId });
  const helpers = ["scripts/wiki-env-probe-host.mjs", "scripts/wiki-check-hygiene.mjs", "scripts/wiki-contribution-verify.mjs",
    groomingModule, reviewModule, markdownModule, adapterModule, ...postAdapterModules];
  const runtime = path.join(vault, "scripts/runtime-manifest.json");
  const baseline = path.join(vault, "_meta/baseline/1.json");
  const record = JSON.parse(await readFile(baseline));
  const previous = canonicalBaseline(record.manifest.filter(entry => !helpers.includes(entry.path)));
  await writeFile(baseline, JSON.stringify({ ...record, skill_version: "1.33.4", ...previous }, null, 2) + "\n");
  const owned = JSON.parse(await readFile(runtime));
  const preview = () => upgradeVault(vault, { dryRun: true, replaceRuntime: true });
  delete owned[helpers[0]];
  await writeFile(runtime, JSON.stringify(owned));
  assert.throws(preview, /Ambiguous runtime ownership/);
  for (const file of helpers) delete owned[file];
  await writeFile(runtime, JSON.stringify(owned));
  assert.throws(preview, /Unowned runtime path/);
  for (const file of helpers) await rm(path.join(vault, file));
  const before = preview();
  assert.deepEqual(before.changes.filter(change => change.action === "create").map(change => change.path), helpers);
  upgradeVault(vault, { replaceRuntime: true, confirm: true, previewId: before.previewId });
  const current = JSON.parse(await readFile(runtime));
  for (const file of helpers) {
    const bytes = await readFile(path.join(vault, file));
    assert.deepEqual(bytes, await readFile(path.join(root, skillPath, file)));
    assert.equal(current[file], digest(bytes));
  }
  assert.deepEqual(preview().changes, []);
});

test("upgrade recognizes the 1.6.0 inventory and blocks an unowned bootstrap script", async (t) => {
  const { scratch, env } = await fixture(t);
  const vault = path.join(scratch, "old-vault");
  await git(env, "init", "--quiet", vault);
  configureFixtureGit(vault);
  const files = starterFiles();
  const bootstrap = "scripts/bootstrap.mjs";
  const claims = "scripts/wiki-claims.mjs";
  const runtime = "scripts/runtime-manifest.json";
  const owned = JSON.parse(files[runtime]);
  for (const newer of [bootstrap, claims, "scripts/record-io.mjs", "scripts/wiki-help.mjs", "scripts/wiki-runtime.mjs", "scripts/wiki-transition.mjs",
    "scripts/scaffold-paths.mjs", "scripts/wiki-briefs.mjs", "scripts/wiki-publication-evidence.mjs", "scripts/wiki-env-probe.mjs",
    "scripts/wiki-portfolio.mjs", "scripts/wiki-heartbeat.mjs", "scripts/wiki-issue-intake.mjs", "scripts/wiki-contribution-intake.mjs", "scripts/session-rotation.mjs",
    "scripts/wiki-env-probe-host.mjs", "scripts/wiki-check-hygiene.mjs", "scripts/wiki-contribution-verify.mjs",
    groomingModule, reviewModule, markdownModule, adapterModule, ...postAdapterModules]) {
    delete owned[newer];
    delete files[newer];
  }
  files[runtime] = Buffer.from(JSON.stringify(owned, null, 2) + "\n");
  const baseline = canonicalBaseline(Object.entries(files).filter(([name]) => name !== runtime).map(([name, bytes]) =>
    ({ path: name, sha256: digest(bytes) })));
  files["_meta/baseline/1.json"] = Buffer.from(JSON.stringify({
    schemaVersion: 1, skill_version: "1.6.0", ...baseline, event: "init",
    recorded_at: "2026-01-02T03:04:05.000Z", previous_sha256: null, customizations: [],
  }, null, 2) + "\n");
  for (const [file, bytes] of Object.entries(files)) {
    const target = path.join(vault, file);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, bytes);
  }
  const upgrade = () => run(process.execPath, [canonical, "upgrade", "--root", vault, "--dry-run"], { env });
  const preview = JSON.parse((await upgrade()).stdout);
  assert.equal(preview.baseline.recorded.skill_version, "1.6.0");
  assert.ok(preview.previewId);
  assert.ok(preview.changes.some((entry) => entry.path === bootstrap && entry.action === "create"));
  assert.ok(preview.changes.some((entry) => entry.path === claims && entry.action === "create"));
  await absent(path.join(vault, bootstrap));
  await writeFile(path.join(vault, bootstrap), "user-owned\n");
  await assert.rejects(upgrade, (error) => {
    assert.ok(JSON.parse(error.stdout).conflicts.includes(`Unowned runtime path: ${bootstrap}`));
    return true;
  });
  assert.equal(await readFile(path.join(vault, bootstrap), "utf8"), "user-owned\n");
});

test("hook preview refuses shared and incompatible effective configuration", { skip: !shell }, async (t) => {
  const { scratch, env, install } = await fixture(t);
  const repo = path.join(scratch, "main");
  const linked = path.join(scratch, "linked");
  await git(env, "init", "--quiet", "--template=", repo);
  configureFixtureGit(repo);
  await git(env, "-C", repo, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.test",
    "commit", "--quiet", "--allow-empty", "-m", "root");
  await git(env, "-C", repo, "worktree", "add", "--quiet", "--detach", linked);
  await assert.rejects(() => install(linked, "--yes"), /shared with another worktree/);
  await absent(path.join(linked, "README.md"));
  await git(env, "-C", repo, "config", "--local", "extensions.worktreeConfig", "true");
  await git(env, "config", "--global", "core.hooksPath", "custom-global");
  await assert.rejects(() => install(linked, "--yes"), /Incompatible effective core.hooksPath.*custom-global/);
  const fresh = path.join(scratch, "fresh");
  await assert.rejects(() => install(fresh, "--yes"), /Incompatible effective core.hooksPath.*custom-global/);
  await absent(fresh);
  await git(env, "config", "--global", "--unset", "core.hooksPath");
  await install(linked, "--yes");
  assert.equal((await git(env, "-C", linked, "config", "--worktree", "--get", "core.hooksPath")).stdout.trim(), ".githooks");
  await assert.rejects(() => git(env, "-C", repo, "config", "--get", "core.hooksPath"), { code: 1 });
});

test("hosted extraction and canonical preview reject a temp directory inside the vault", { skip: !shell }, async (t) => {
  const { scratch, dist, mirror, env } = await fixture(t);
  const vault = path.join(scratch, "vault");
  const temp = path.join(vault, "temp");
  await mkdir(temp, { recursive: true });
  const options = { env: { ...env, TMPDIR: temp } };
  await assert.rejects(() => run("sh", [path.join(dist, "install.sh"), "--base-url", pathToFileURL(mirror).href,
    "--dir", vault, "--yes"], options), /Temporary root overlaps/);
  await absent(path.join(vault, ".git"));
  await git(env, "init", "--quiet", vault);
  configureFixtureGit(vault);
  await assert.rejects(() => run(process.execPath, [path.join(root, skillPath, "scripts/bootstrap.mjs"),
    "--dir", vault, "--dry-run"], options), /Temporary root overlaps/);
  assert.deepEqual(await readdir(temp), []);
  await absent(path.join(vault, "README.md"));
});

test("dry-run refuses external Git object storage without changing it", async (t) => {
  const { scratch, env } = await fixture(t);
  const objects = path.join(scratch, "external-objects");
  const target = path.join(scratch, "vault");
  const bootstrap = path.join(root, skillPath, "scripts/bootstrap.mjs");
  await mkdir(objects);
  await writeFile(path.join(objects, "sentinel"), "preserve\n");
  const original = await inventory(objects);
  for (const name of ["GIT_OBJECT_DIRECTORY", "GIT_ALTERNATE_OBJECT_DIRECTORIES"]) {
    await assert.rejects(() => run(process.execPath, [bootstrap, "--dir", target, "--dry-run"], {
      env: { ...env, [name]: objects },
    }), /Clear Git repository overrides/);
    assert.deepEqual(await inventory(objects), original);
    await absent(target);
  }
});

test("bootstrap refuses nested first-project roots before writing a vault", async (t) => {
  const { scratch, env } = await fixture(t);
  const checkout = path.join(scratch, "outer", "app");
  const outer = path.dirname(checkout);
  await mkdir(outer);
  await git(env, "init", "--quiet", outer);
  configureFixtureGit(outer);
  await git(env, "init", "--quiet", checkout);
  configureFixtureGit(checkout);
  await git(env, "-C", checkout, "remote", "add", "origin", "https://github.com/example/app.git");
  const nested = path.join(checkout, "new-vault");
  for (const target of [nested, outer]) {
    await assert.rejects(() => run(process.execPath, [path.join(root, skillPath, "scripts/bootstrap.mjs"),
      "--dir", target, "--project", "app", "--repo", "example/app", "--repo-root", checkout, "--dry-run"], { env }),
    /Vault and repository roots must not overlap/);
  }
  await absent(nested);
  await absent(path.join(outer, "_meta"));
});

test("first-project initialization detects an existing different train before creating private bindings", async (t) => {
  const { scratch, env } = await fixture(t);
  const checkout = path.join(scratch, "app");
  const vault = path.join(scratch, "vault");
  await git(env, "init", "--quiet", checkout);
  configureFixtureGit(checkout);
  await git(env, "-C", checkout, "remote", "add", "origin", "https://github.com/example/app.git");
  await git(env, "init", "--quiet", vault);
  configureFixtureGit(vault);
  const train = path.join(vault, "projects", "app", "TRAIN.md");
  await mkdir(path.dirname(train), { recursive: true });
  await writeFile(train, "# Existing project train\n");
  for (const flag of ["--dry-run", "--yes"]) {
    await assert.rejects(() => run(process.execPath, [path.join(root, skillPath, "scripts/bootstrap.mjs"),
      "--dir", vault, "--project", "app", "--repo", "example/app", "--repo-root", checkout, flag], { env }),
    /Existing project files require reconciliation: projects\/app\/TRAIN.md/);
    await absent(path.join(vault, "_meta", "local.md"));
    await absent(path.join(vault, "README.md"));
    assert.equal(await readFile(train, "utf8"), "# Existing project train\n");
  }
});
