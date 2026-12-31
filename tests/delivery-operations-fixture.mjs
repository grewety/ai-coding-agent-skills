import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { createHash } from "node:crypto";
import fs, { realpathSync } from "node:fs";
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse, stringify } from "yaml";
import { execFixtureSync, testChildEnvironment } from "./test-shards.mjs";

const skills = new URL("../skills/delivery-operations/", import.meta.url);
const wiki = (file) => readFile(new URL("wiki-delivery-sync/" + file, skills), "utf8");
const exampleId = "pin-note-01arz3ndektsv4rrffq69g5fav";
const privateNote = "_meta/local.md";
const date = "2026-01-12";
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

function toolHook(...handlers) {
  return { PreToolUse: [{ matcher: "run_command", hooks: handlers }] };
}

export async function checkAgyHooks(t, inspect) {
  const HOME = await scratch(t);
  const USERPROFILE = await scratch(t);
  const env = { HOME, USERPROFILE };
  const hooks = root => path.join(root, ".gemini/config/hooks.json");
  const script = path.join(HOME, ".orca/agent-hooks/private.sh");
  const marker = path.join(HOME, "executed");
  const command = "sh ~/.orca/agent-hooks/private.sh";
  const config = entry => JSON.stringify({ gate: toolHook(entry) });
  for (const root of [HOME, USERPROFILE]) await mkdir(path.dirname(hooks(root)), { recursive: true });
  await mkdir(path.dirname(script), { recursive: true });
  const check = async (status, reason) => {
    const before = await Promise.all([HOME, USERPROFILE].map(root => snapshotFiles(root)));
    const result = await inspect(env);
    assert.equal(result.status, status);
    if (reason) assert.ok(result.reasons?.includes(reason) || result.message?.includes(reason), reason);
    assert.doesNotMatch(JSON.stringify(result), /private-token|private\.sh|\.gemini|agent-hooks/);
    assert.deepEqual(await Promise.all([HOME, USERPROFILE].map(root => snapshotFiles(root))), before);
    assert.equal(fs.existsSync(marker), false);
  };
  await check("ready");
  const profileScript = path.join(USERPROFILE, ".orca/agent-hooks/private.sh");
  await mkdir(path.dirname(profileScript), { recursive: true });
  await writeFile(profileScript, "exit 0");
  for (const prefix of ["~", "$HOME"]) {
    await writeFile(hooks(USERPROFILE), config({ command: "sh " + prefix + "/.orca/agent-hooks/private.sh" }));
    await check("indeterminate", "unverified_pretooluse_hook");
    await writeFile(script, 'echo \'{"decision":"ask"}\'');
    await check("blocked", "blocking_pretooluse_hook");
    await rm(script);
  }
  const prompt = { command: 'echo {"decision":"ask"}' };
  const unrelated = {
    SessionStart: [prompt], PreInvocation: [prompt], PostInvocation: [prompt], Stop: [prompt],
    PostToolUse: [{ matcher: "run_command", hooks: [prompt] }],
  };
  await writeFile(hooks(USERPROFILE), JSON.stringify({ unrelated }));
  await check("ready");
  for (const event of ["hooks", "pre_tool_use", "pretooluse", "Unknown"]) {
    await writeFile(hooks(USERPROFILE), JSON.stringify({ [event]: [] }));
    await check("indeterminate", "unverified_agy_config");
  }
  await writeFile(hooks(USERPROFILE), "{}");
  for (const decision of ["ask", "force_ask"]) {
    const escaped = 'echo "' + JSON.stringify({ decision }).replaceAll('"', '\\"') + '"';
    await writeFile(hooks(HOME), config({ command: escaped }));
    await check("blocked", "blocking_pretooluse_hook");
    await writeFile(hooks(HOME), config({ command }));
    await writeFile(script, escaped);
    await check("blocked", "blocking_pretooluse_hook");
  }
  for (const shell of ["sh", "bash"]) {
    await writeFile(hooks(HOME), config({ command: command.replace("sh ", shell + " ") }));
    for (const text of ["exit 0\r\n", "\uFEFFexit 0\n"]) {
      await writeFile(script, text);
      await check("indeterminate", "unverified_pretooluse_hook");
    }
  }
  const disabled = { enabled: false, ...toolHook(prompt) };
  const safe = toolHook({ type: "command", command, timeout: 10 });
  const blocking = { enabled: true, PreToolUse: [{ hooks: [{ command }, prompt] }] };
  const named = definitions => writeFile(hooks(HOME), JSON.stringify(definitions));
  await named({ disabled });
  await check("ready");
  await writeFile(script, "exit 0");
  await named({ safe });
  await check("ready");
  await named({ safe, disabled, blocking });
  await check("blocked", "blocking_pretooluse_hook");
  await named({ broken: null, blocking });
  await check("blocked", "blocking_pretooluse_hook");
  for (const malformed of [
    null, [], "bad", { enabled: 0 }, { unknown: [] }, { PreToolUse: {} },
    { PreToolUse: [null] }, { PreToolUse: [{}] }, { PreToolUse: [{ hooks: {} }] },
    { PreToolUse: [{ matcher: false, hooks: [] }] }, { PreToolUse: [{ extra: true, hooks: [] }] },
    { PostToolUse: [{ command }] }, { SessionStart: [{ hooks: [] }] }, { Stop: [null] },
    { enabled: false, ...toolHook({ command: 3 }) }, toolHook({ type: "script", command }),
    toolHook({ command, enabled: false }), toolHook({ command, extra: true }), toolHook({}),
    ...[0, -1, "10", null].map(timeout => toolHook({ command, timeout })),
  ]) {
    await named({ safe, malformed });
    await check("indeterminate", "unverified_agy_config");
  }
  for (const key of ["inherits", "entries", "exclude"]) {
    await named({ [key]: safe });
    await check("indeterminate", "unverified_agy_config");
  }
  await named({ PreToolUse: [{ command }] });
  await check("indeterminate", "unverified_agy_config");
  await writeFile(hooks(HOME), config({ command, timeout: 10 }).replace('"timeout":10', '"timeout":1e999'));
  await check("indeterminate", "unverified_agy_config");
  await rm(script);
  for (const invalid of ["{", "null", "[]", config(null),
    config({ command: "sh ~/missing" }), config({ command: "sh ../outside" }), " ".repeat(65537)]) {
    await writeFile(hooks(HOME), invalid);
    assert.equal((await inspect(env)).status, "indeterminate");
  }
  await writeFile(hooks(HOME), config({ command }));
  await check("indeterminate");
  for (const [body, status] of [
    ["# simple\nexit 0", "ready"], ["echo '{\"decision\":\"allow\"}'", "ready"],
    ["echo '{\"continue\":true}'", "ready"], [" ".repeat(65536), "ready"], [" ".repeat(65537), "indeterminate"],
    ["echo '{\"decision\":\"ask\"}'", "blocked"], ["echo '{\"decision\":\"force_ask\"}'", "blocked"],
    ["echo $decision", "indeterminate"], [". other.sh\nexit 0", "indeterminate"],
    ["if true; then exit 0; fi", "indeterminate"], ["exec sh next", "indeterminate"],
    ["touch " + JSON.stringify(marker) + "\nexit 0", "indeterminate"],
  ]) {
    await writeFile(script, body);
    await check(status);
  }
  for (const [interpreter, body] of [
    ["bash", "exit 0"], ["node", "console.log('{\"decision\":\"allow\"}')"],
    ["pwsh -NoProfile -File", "Write-Output '{\"continue\":true}'"],
  ]) {
    await writeFile(script, interpreter === "bash" ? body : body + "\r\n");
    await writeFile(hooks(HOME), config({ command: interpreter + " $HOME/.orca/agent-hooks/private.sh" }));
    await check("ready");
  }
  await writeFile(script, "exit 0");
  for (const value of ["env " + command, command + " && exit 0", command + " | cat", "sh -c true",
    "node --eval true", "pwsh -EncodedCommand secret", "pwsh -Command exit", "node -e true",
    "bash -x ~/private-token", "sh " + path.join(USERPROFILE, "outside"), command + " > output"]) {
    await writeFile(hooks(HOME), config({ command: value }));
    await check("indeterminate");
  }
  await writeFile(hooks(USERPROFILE), config({ command: 'echo {"decision":"ask"}' }));
  await check("blocked");
  await writeFile(hooks(USERPROFILE), "{");
  await writeFile(hooks(HOME), config({ command }));
  await writeFile(script, 'echo \'{"decision":"force_ask"}\'');
  await check("blocked");
  await writeFile(hooks(USERPROFILE), "{}");
  await rm(script);
  if (process.platform !== "win32") {
    await fs.promises.symlink(hooks(HOME), script);
    assert.equal((await inspect(env)).status, "indeterminate");
    await rm(script);
    childProcess.execFileSync("mkfifo", [script]);
    assert.equal((await inspect(env)).status, "indeterminate");
    await rm(script);
    await fs.promises.rename(path.dirname(script), path.join(HOME, "elsewhere"));
    await fs.promises.symlink(path.join(HOME, "elsewhere"), path.dirname(script));
    await writeFile(script, "exit 0");
    assert.equal((await inspect(env)).status, "indeterminate");
  }
}

export function emptyRecap(claim, settlement) {
  const evidence_sha256 = settlement.evidence_sha256;
  return { schema_version: 1, claim_id: claim.claim_id, wave: claim.wave, grant_sha256: claim.grant_sha256,
    handover_sha256: claim.handover_sha256, outcome: settlement.outcome, evidence_sha256,
    shipped_ids: [], shipment_count: 0, shipment_receipts: [],
    answers: { 1: "Dispatch verification was the only wait.", 2: "No repeated verification rounds.",
      3: "The short handover avoided context reload.", 4: "Check for pending launch on every retry.",
      5: "No packet budget was consumed.", 6: "No human decision was needed.",
      7: "Retain the existing priority order." },
    friction_miner: "No recurrent defect in dispatch.", pitfalls: { active_count: 0, changes: "No fixed rules to prune." },
    next: "Keep unshipped work in the existing order.",
    governance: { hard: false, auto_promote: false, disposition: "No eligible promotions." },
    drift: { status: "no-scope", rationale: "No integrated changes in this wave.", evidence_sha256 },
    roi: { status: "not-applicable", rationale: "No candidate available for measurement.", evidence_sha256 },
    framework_relay_status: "none", relay_evidence: "No new framework findings." };
}

export function retainRecap({ directory, grant, wave, settlement }) {
  const folder = path.join(directory, grant.grant_id + "-wave-" + wave);
  const claim = JSON.parse(fs.readFileSync(folder + ".claim.json"));
  const bytes = JSON.stringify(emptyRecap(claim, settlement));
  if (!fs.existsSync(folder)) fs.mkdirSync(folder, { mode: 0o700 });
  const file = path.join(folder, "recap.json");
  if (!fs.existsSync(file)) fs.writeFileSync(file, bytes);
  return { ...settlement, recap_sha256: digest(bytes) };
}

function note(source) {
  const match = /^---\n([\s\S]+?)\n---\n([\s\S]*)$/.exec(source);
  assert.ok(match, "expected frontmatter");
  return { data: parse(match[1]), body: match[2] };
}

const markdown = ({ data, body }) => "---\n" + stringify(data) + "---\n" + body;
const run = (program, args, options = {}) => {
  // A confirmed project-add invokes doctor as part of its result.
  const isolate = program === process.execPath && args.some(arg => ["doctor", "env-probe", "project-add", "rotate"].includes(arg));
  const root = isolate && fs.mkdtempSync(path.join(os.tmpdir(), "wiki-cli-"));
  let output;
  try {
    output = execFixtureSync(program, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...options,
      ...(isolate && { env: wikiChildEnv(root, options.env) }) }).trim();
  } finally {
    if (root) fs.rmSync(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
  }
  // Direct init calls in the delivery suites always supply a destination.
  if (program === "git" && args[0] === "init") {
    configureFixtureGit(path.resolve(options.cwd ?? process.cwd(), args.at(-1)), { bare: args.includes("--bare") });
  }
  return output;
};
const gitIn = (root, ...args) => {
  const output = run("git", ["-C", root, ...args]);
  if (args[0] === "init") configureFixtureGit(root, { bare: args.includes("--bare") });
  return output;
};

export function cloneFixture(root, source, destination, ...options) {
  gitIn(root, "clone", ...options, source, destination);
  configureFixtureGit(path.resolve(root, destination), {
    bare: options.includes("--bare") || options.includes("--mirror"),
  });
}

function shell(code, bindings = {}) {
  const isPath = key => process.platform === "win32" && key.toUpperCase() === "PATH";
  const inherited = Object.keys(bindings).some(isPath)
    ? Object.fromEntries(Object.entries(process.env).filter(([key]) => !isPath(key)))
    : testChildEnvironment(process.env);
  return run("sh", ["-eu", "-c", code], { env: { ...inherited, ...bindings } });
}
const read = (root, file) => readFile(path.join(root, file), "utf8");
const write = (root, file, value, flag = "w") => writeFile(path.join(root, file), value, { flag });
export function privateFixtureDirectory(directory) {
  if (process.platform !== "win32") return directory;
  const system = process.env.SystemRoot;
  const powershell = path.join(system, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  run(powershell, ["-NoProfile", "-NonInteractive", "-Command", String.raw`
$ErrorActionPreference = 'Stop'
$directory = [IO.DirectoryInfo]::new($env:WIKI_TEST_PRIVATE_DIRECTORY)
$acl = $directory.GetAccessControl()
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$acl.SetAccessRuleProtection($true, $false)
foreach ($rule in $acl.GetAccessRules($true, $false, [Security.Principal.SecurityIdentifier])) {
  $acl.RemoveAccessRuleSpecific($rule)
}
foreach ($sid in @($identity.User.Value, 'S-1-5-18', 'S-1-5-32-544') | Select-Object -Unique) {
  $principal = [Security.Principal.SecurityIdentifier]::new($sid)
  $permission = [Security.AccessControl.FileSystemAccessRule]::new($principal, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow')
  $acl.AddAccessRule($permission)
}
$directory.SetAccessControl($acl)
`], {
    env: { ...process.env, WIKI_TEST_PRIVATE_DIRECTORY: directory },
    timeout: 15000,
  });
  return directory;
}

export function removeScratch(target, remove = rm) {
  return remove(target, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
}

async function scratch(t) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "delivery-operations-"));
  t.after(() => removeScratch(directory));
  return realpathSync.native(directory);
}

async function exists(file) {
  try {
    await lstat(file);
    return true;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return false;
  }
}

export async function snapshotFiles(root) {
  const entries = await readdir(root, { withFileTypes: true, recursive: true });
  const files = entries.filter((entry) => entry.isFile()).map((entry) => path.join(entry.parentPath, entry.name)).sort();
  return Promise.all(files.map(async (file) => [path.relative(root, file), digest(await readFile(file))]));
}

export async function setupProviderProbe(root) {
  const probe = path.join(root, "provider-probe.mjs");
  const calls = path.join(root, "provider-calls.log");
  await writeFile(probe, `
    import childProcess from "node:child_process";
    import { appendFileSync } from "node:fs";
    import { syncBuiltinESMExports } from "node:module";
    const { spawnSync } = childProcess;
    childProcess.spawnSync = (file, args, options) => {
      if (/^(?:.*[\\\\/])?gh(?:\\.exe|\\.cmd)?$/i.test(file)) {
        appendFileSync(${JSON.stringify(calls)}, JSON.stringify(args) + "\\n");
        return { status: 0, stdout: "[]", stderr: "" };
      }
      return spawnSync(file, args, options);
    };
    syncBuiltinESMExports();
  `);
  const preload = ["--import", pathToFileURL(probe).href];
  run(process.execPath, [...preload, "-e", 'require("node:child_process").spawnSync("gh", ["--version"])']);
  assert.deepEqual(JSON.parse(await readFile(calls, "utf8")), ["--version"]);
  await rm(calls);
  return { preload, calls };
}

export { date, digest, exampleId, exists, gitIn, markdown, note, privateNote, read, run, scratch, shell, skills, wiki, write };

function guardProfile(fs, home, violation) {
  const restore = [];
  for (const name of ["lstatSync", "statSync", "openSync", "readFileSync", "realpathSync", "existsSync"]) {
    const original = fs[name];
    const guarded = (file, ...args) => {
      if (typeof file === "string" && /(?:^|[\\/])\.gemini(?:[\\/]|$)/i.test(file)) {
        const relative = path.relative(home, file);
        if (relative.startsWith("..") || path.isAbsolute(relative)) violation();
      }
      return original(file, ...args);
    };
    fs[name] = Object.assign(guarded, original);
    restore.push(() => { fs[name] = original; });
  }
  syncBuiltinESMExports();
  return () => {
    for (const reset of restore) reset();
    syncBuiltinESMExports();
  };
}

function fixtureHome(root) {
  const ambient = path.join(root, "ambient", ".gemini", "config");
  const home = path.join(root, "clean");
  fs.mkdirSync(ambient, { recursive: true });
  fs.mkdirSync(home);
  const blocking = path.join(ambient, "hooks.json");
  fs.writeFileSync(blocking, JSON.stringify({ gate: toolHook({ command: 'echo {"decision":"ask"}' }) }));
  const binary = path.join(home, process.platform === "win32" ? "agy.exe" : "agy");
  fs.writeFileSync(binary, "", { mode: 0o755 });
  return { home, blocking };
}

function wikiEnv(home, env) {
  const values = { ...env, HOME: home, USERPROFILE: home };
  const pathKeys = Object.keys(values).filter(key => key.toUpperCase() === "PATH");
  const foundPath = pathKeys.map(key => env[key]).find(value => value != null);
  const raw = env.PATH ?? foundPath ?? "";
  const inherited = raw.split(path.delimiter)
    .filter(entry => entry && !/(?:^|[\\/])\.gemini(?:[\\/]|$)/i.test(entry));
  for (const key of pathKeys) delete values[key];
  values.PATH = [home, ...inherited].join(path.delimiter);
  return values;
}

export function wikiChildEnv(root, env = process.env) {
  const { home, blocking } = fixtureHome(realpathSync.native(root));
  const preload = path.join(root, "guard.mjs");
  fs.writeFileSync(preload, [
    'import fs from "node:fs";',
    'import path from "node:path";',
    'import { syncBuiltinESMExports } from "node:module";',
    guardProfile.toString(),
    'let hits = 0;',
    'guardProfile(fs, ' + JSON.stringify(home) + ', () => { if (++hits > 1) process.exit(93); });',
    'fs.lstatSync(' + JSON.stringify(blocking) + ');',
    'if (hits !== 1) process.exit(94);',
  ].join("\n"));
  return { ...wikiEnv(home, env),
    NODE_OPTIONS: [env.NODE_OPTIONS, "--import=" + pathToFileURL(preload).href].filter(Boolean).join(" ") };
}

function isolatedWiki(operation, args, index) {
  const root = realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "wiki-home-")));
  const { home, blocking } = fixtureHome(root);
  const options = args[index] ?? {};
  const profile = options.filesystem && options.home ? options.home : home;
  const env = options.filesystem ? { ...(options.env ?? process.env), HOME: profile, USERPROFILE: profile } :
    wikiEnv(home, options.env ?? process.env);
  let hits = 0;
  const restore = guardProfile(fs, home, () => {
    hits++;
    throw new Error("Ambient AgY access");
  });
  try {
    assert.throws(() => fs.lstatSync(blocking), /Ambient AgY/);
    args[index] = { home, filesystem: fs, ...options, env };
    return operation(...args);
  } finally {
    restore();
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
    assert.equal(hits, 1);
  }
}

export async function loadWiki(script) {
  const module = await import(new URL(`wiki-delivery-sync/scripts/${script}.mjs`, skills));
  const result = { ...module };
  for (const name of ["doctor", "envProbe", "executeRotation", "buildAgentLaunchCommand"]) {
    if (module[name]) result[name] = (...args) =>
      isolatedWiki(module[name], args, ["doctor", "envProbe"].includes(name) ? 1 : 0);
  }
  return result;
}
export function boot(init, root, hooks) {
  const { previewId } = init(root, { dryRun: true });
  return init(root, { confirm: true, previewId }, hooks);
}
export function commitFixture(root) {
  gitIn(root, "-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "--allow-empty", "-qm", "initial");
}
export async function seedExistingBrief(root, project, slug, title) {
  const { generateChangeId } = await loadWiki("lib");
  const id = generateChangeId(slug);
  await write(root, `projects/${project}/briefs/now/${id}.md`, markdown({
    data: { type: "brief", project, slug, title, change_id: id, lane: "now", status: "brief", depends_on: "none", updated: date },
    body: "# Brief\n",
  }));
  return id;
}
export const wikiCli = fileURLToPath(new URL("wiki-delivery-sync/scripts/wiki.mjs", skills));

export async function repoPair(t, remote = "https://github.com/team/alpha.git") {
  const root = privateFixtureDirectory(await scratch(t)), vault = path.join(root, "vault"), repo = path.join(root, "repo");
  for (const dir of [vault, repo]) {
    await mkdir(dir);
    gitIn(dir, "init", "-qb", "main");
  }
  gitIn(repo, "remote", "add", "origin", remote);
  return { root, vault, repo };
}

function stagedBinding(error) {
  return String(error.stderr ?? error.message).match(/Merge the proposed binding from "([^\r\n]+)", then rerun/)?.[1];
}

export async function registerProject(root, vault, apply) {
  const tmp = await realpath(await mkdtemp(path.join(root, "bindings-")));
  const local = path.join(vault, privateNote);
  const original = await readFile(local);
  const env = ["TMPDIR", "TMP", "TEMP"].map((key) => [key, process.env[key]]);
  let proposal;
  try {
    for (const [key] of env) process.env[key] = tmp;
    assert.throws(apply, (error) => Boolean(proposal = stagedBinding(error)));
  } finally {
    for (const [key, value] of env) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  assert.deepEqual(await readFile(local), original);
  assert.ok(path.isAbsolute(proposal));
  const relative = path.relative(tmp, await realpath(proposal));
  assert.ok(relative && !path.isAbsolute(relative) && relative.split(path.sep)[0] !== "..");
  assert.ok((await lstat(proposal)).isFile());
  await writeFile(local, await readFile(proposal));
  return apply();
}

export async function testWaveScopes(t, openSpecReports, offlineOpenSpec) {
  await t.test("OpenSpec 2.4 lifecycle pins and change diagnostics stay offline", async t => {
    const { repo } = await repoPair(t);
    const { inspectPlanning, validSpecKey, extractSpecNamesFromText } = await loadWiki("wiki-briefs");
    for (const key of ["a//b", "/a", "auth/../b", "auth/o--b", "b/", "a".repeat(201)]) assert.ok(!validSpecKey(key));
    assert.deepEqual([...extractSpecNamesFromText("specs/a/b/spec.md openspec/specs/auth/oauth-token/spec.md")],
      ["a/b", "auth/oauth-token"]);
    await mkdir(path.join(repo, "openspec/packs/presets"), { recursive: true });
    const config = text => write(repo, "openspec/config.yaml", text);
    const trigger = "{ on: change.apply.before, action: verify, mode: auto }";
    const source = ["lifecycle:", "  actions:", "    verify:", "      instructions: |", "        Review the build",
      "  triggers: [" + trigger + "]"].join("\n");
    const inspect = () => inspectPlanning(repo).lifecycle;
    await config(source);
    const summary = inspect();
    assert.equal(summary.status, "ok");
    assert.equal(summary.auto_triggers.length, 1);
    assert.match(summary.issues.join(), /untrusted mode: auto/);
    const { parseConfig } = await loadWiki("scaffold-paths");
    assert.equal(parseConfig("text: |\n  Review").text, "Review");
    for (const [marker, ending] of [["|", "\n"], ["|-", ""], ["|+", "\n\n\n"]]) {
      assert.equal(parseConfig("text: " + marker + "\n  Review\n\n\nnext: yes").text, "Review" + ending);
    }
    await config(source.replace("build", "build  \n\n"));
    assert.equal(inspect().lifecycle_sha256, summary.lifecycle_sha256);
    const pin = { trusted_lifecycle_sha256: summary.lifecycle_sha256 };
    assert.deepEqual(inspectPlanning(repo, {}, pin).findings, []);
    assert.deepEqual(inspectPlanning(repo, pin, { lifecycle_policy: "hold" }).findings, summary.issues);
    const guidance = "operations:\n  archive:\n    guidance:\n      - Before archiving: run npm test";
    await config(guidance + "\n" + source);
    const clean = inspectPlanning(repo, {}, pin);
    assert.deepEqual(clean.findings, []);
    assert.deepEqual(clean.lifecycle.operations, ["archive"]);
    assert.equal(clean.lifecycle.lifecycle_sha256, summary.lifecycle_sha256);
    assert.deepEqual(clean.lifecycle.auto_triggers, summary.auto_triggers);
    for (const bad of ["skillsScope: local", "githubCopilot: { cloudAgent: 1 }", "operations: []",
      "operations: { other: {} }", "operations: { apply: { guidance: text } }", "operations: ["]) {
      await config(bad + "\n" + source);
      const invalid = inspectPlanning(repo, {}, pin).lifecycle;
      assert.equal(invalid.status, "invalid", bad);
      assert.match(invalid.issues.join(), /Invalid/);
      assert.equal(invalid.lifecycle_sha256, summary.lifecycle_sha256, bad);
      assert.deepEqual(invalid.auto_triggers, summary.auto_triggers, bad);
    }
    await config(source.replace("build", "tests"));
    assert.match(inspectPlanning(repo, pin).findings.join(), /untrusted/);
    for (const bad of [source + "\nlifecycle: {}", source.replace("verify:", "verify: &unsafe"),
      source.replace("instructions:", "title: one\n      title: two\n      instructions:"),
      source.replace("auto", "always"), source.replace("action: verify", "action: missing"),
      source.replace(trigger, trigger + ", " + trigger), "lifecycle: *alias", "lifecycle: { policy: auto }",
      "presets: [{ path: C:foo, use: [demo] }]", "presets: [{ repo: remote, use: [demo] }]"]) {
      await config(bad);
      assert.equal(inspect().status, "invalid", bad);
    }
    await write(repo, "openspec/packs/presets/demo.yaml", source);
    const remote = sha => "{ repo: org/repo, sha: " + sha.repeat(40) + ", use: [remote] }";
    await config("presets: [{ path: packs, use: [demo] }, " + remote("a") + "]");
    const linked = inspect().lifecycle_sha256;
    assert.notEqual(linked, summary.lifecycle_sha256);
    assert.equal(inspect().auto_triggers.length, 1);
    await config("presets: [{ path: ./packs/, use: [demo] }, " + remote("A") + "]");
    assert.equal(inspect().lifecycle_sha256, linked);
    const trusted = { lifecycle_policy: "trusted" };
    const repin = () => ({ ...trusted, trusted_lifecycle_sha256: inspect().lifecycle_sha256 });
    await config("presets: [" + remote("a") + "]");
    assert.match(inspectPlanning(repo, trusted).findings.join(), /uninspected preset lifecycle \(remote\)/);
    const pinned = repin();
    assert.match(inspectPlanning(repo, { trusted_lifecycle_sha256: pinned.trusted_lifecycle_sha256 }).findings.join(),
      /uninspected preset lifecycle/);
    assert.deepEqual(inspectPlanning(repo, pinned).findings, []);
    await config("presets: [" + remote("b") + "]");
    assert.match(inspectPlanning(repo, pinned).findings.join(), /uninspected preset lifecycle/);
    assert.deepEqual(inspectPlanning(repo, repin()).findings, []);
    await config("presets: [{ path: packs, use: [missing] }]");
    assert.match(inspect().issues.join(), /uninspected preset lifecycle \(missing\)/);
    const outside = path.resolve(repo, "../outside/presets");
    await mkdir(outside, { recursive: true });
    await write(outside, "demo.yaml", source);
    await config('presets: [{ path: "../../outside", use: [demo] }]');
    const reads = t.mock.method(fs, "readFileSync");
    syncBuiltinESMExports();
    try {
      const escaped = inspect();
      assert.match(escaped.issues.join(), /uncontained local preset path/);
      assert.deepEqual(escaped.auto_triggers, []);
      assert.ok(!reads.mock.calls.some(call => call.arguments[0] === path.join(outside, "demo.yaml")));
    } finally {
      reads.mock.restore();
      syncBuiltinESMExports();
    }
    await mkdir(path.join(repo, "openspec/changes/area/sub"), { recursive: true });
    await mkdir(path.join(repo, "openspec/changes/demo/specs/area"), { recursive: true });
    await write(repo, "openspec/changes/area/sub/proposal.md", "# Proposal");
    await write(repo, "openspec/changes/demo/specs/area/notes.md", "# Delta");
    await write(repo, "openspec/changes/demo/.openspec.yaml", "preset: absent\nissue: 3\nx-extra: ok\nskip_specs: true");
    const findings = inspectPlanning(repo).findings.join();
    for (const pattern of [/nested change/, /unlinked preset/, /skip_specs/, /unknown .*issue/]) assert.match(findings, pattern);
    assert.doesNotMatch(findings, /x-extra/);
  });
  async function retirementFixture(t, mode) {
    const external = mode === "external";
    const shadow = mode === "shadow";
    const { root, vault, repo } = await repoPair(t);
    const { initVault, addProject } = await loadWiki("scaffold");
    const { auditWave } = await loadWiki("wiki-wave-recap");
    boot(initVault, vault);
    const store = shadow ? path.join(vault, "projects/alpha") : external ? path.join(root, "store") : repo;
    const spec = "openspec/specs/auth/token/spec.md";
    const archive = "openspec/changes/archive/2026-01-01-" + exampleId;
    const register = () => registerProject(root, vault, () => addProject(vault, {
      project: "alpha", repository: "team/alpha", repositoryRoot: repo, confirm: true,
      ...(external && { openspecStore: "fork-one", openspecStoreRoot: store }),
    }));
    await write(repo, "src.mjs", "export const test = true;\n");
    if (shadow) {
      gitIn(repo, "add", ".");
      commitFixture(repo);
      await register();
    }
    for (const folder of ["openspec/specs/auth/token", archive + "/specs/auth/old"]) {
      await mkdir(path.join(store, folder), { recursive: true });
    }
    if (external) {
      gitIn(store, "init", "-qb", "main");
      await mkdir(path.join(store, ".openspec-store"));
      await write(store, ".openspec-store/store.yaml", "id: fork-one\n");
      await mkdir(path.join(repo, "openspec"));
      await write(repo, "openspec/config.yaml", "store: fork-one\n");
    }
    await write(store, spec, "See src.mjs\nSecond line\n");
    await write(store, archive + "/specs/auth/old/spec.md", "## REMOVED Requirements\n\n### Requirement: Old\n");
    await write(store, archive + "/.openspec.yaml", "schema: spec-driven\nretire_capabilities: true\n");
    if (!shadow) {
      for (const dir of new Set([repo, store])) {
        gitIn(dir, "add", ".");
        commitFixture(dir);
      }
      await register();
    }
    const lane = "projects/alpha/briefs/shipped/2026-01";
    await mkdir(path.join(vault, lane), { recursive: true });
    await write(vault, lane + "/" + exampleId + ".md", markdown({ data: {
      type: "brief", project: "alpha", slug: exampleId.slice(0, -27), change_id: exampleId, lane: "shipped",
      status: "shipped", updated: date, scope_specs: "auth/token, auth/old" }, body: "# Shipped\n" }));
    const header = { schema_version: 1, project: "alpha", wave_id: "audit" };
    const log = JSON.stringify({ ...header, events: [], complete: true });
    await write(root, "log.json", log);
    await write(root, "wave.json", JSON.stringify({ ...header, date, state: "completed", shipped_change_ids: [exampleId],
      friction_log: { source: "log.json", sha256: digest(log) } }));
    const audit = options => auditWave(vault, { project: "alpha", waveRecord: "wave.json", evidenceRoot: root, ...options }).drift;
    if (shadow) {
      await mkdir(path.join(vault, "projects/beta/openspec/specs/other"), { recursive: true });
      await write(vault, "projects/beta/openspec/specs/other/spec.md", "Other project");
      gitIn(vault, "add", ".");
      commitFixture(vault);
    }
    return { audit, root, repo, store, archive, spec, vault };
  }
  await t.test("in-repo retirement requires a pure removal", async t => {
    const { audit, repo, archive } = await retirementFixture(t, "product");
    assert.deepEqual(audit().retired_capabilities, ["auth/old"]);
    const delta = archive + "/specs/auth/old/spec.md";
    const removal = await read(repo, delta);
    for (const heading of ["## ADDED Requirements", "## MODIFIED Requirements", "  ##  MODIFIED Requirements"]) {
      await write(repo, delta, removal + "\n" + heading + "\n\n### Requirement: Still active\n");
      gitIn(repo, "add", delta);
      commitFixture(repo);
      assert.throws(() => audit(), /Missing canonical spec/);
    }
  });
  await t.test("local planning masks a store pointer without shadow evidence", async t => {
    const { audit, repo, spec } = await retirementFixture(t, "product");
    await write(repo, "openspec/config.yaml", "store: masked\n");
    gitIn(repo, "add", ".");
    commitFixture(repo);
    const [request] = audit().requests;
    assert.equal(request.spec, spec);
    assert.equal(request.head, gitIn(repo, "rev-parse", "HEAD").trim());
    assert.equal(request.store_head, undefined);
  });
  await t.test("shadow specs tolerate a product stub but reject competing tracked specs", async t => {
    const { audit, repo, spec, vault, store } = await retirementFixture(t, "shadow");
    await mkdir(path.dirname(path.join(repo, spec)), { recursive: true });
    await write(repo, spec, await read(store, spec));
    assert.equal(audit().requests[0].store_head, gitIn(vault, "rev-parse", "HEAD").trim());
    gitIn(repo, "add", ".");
    commitFixture(repo);
    assert.throws(() => audit(), /Conflicting shadow and product OpenSpec ownership/);
    assert.throws(() => audit({ allSpecs: true }), /Conflicting shadow and product OpenSpec ownership/);
  });
  await t.test("all specs rejects ignored files, empty shadow trees and root gitlinks", async t => {
    const { audit, store, vault } = await retirementFixture(t, "shadow");
    const all = () => audit({ allSpecs: true });
    const base = "projects/alpha/openspec";
    await write(vault, ".git/info/exclude", "/" + base + "/ignored.md\n");
    await write(store, "openspec/ignored.md", "# Ignored");
    assert.throws(all, /Ignored shadow store files/);
    const shadow = path.join(store, "openspec");
    fs.rmSync(shadow, { recursive: true, maxRetries: 6, retryDelay: 50 });
    assert.throws(all, /clean OpenSpec store/);
    gitIn(vault, "add", ".");
    commitFixture(vault);
    await mkdir(shadow);
    assert.throws(all, /Empty shadow store/);
    await mkdir(path.join(shadow, "specs"));
    assert.throws(all, /Empty shadow store/);
    const head = gitIn(vault, "rev-parse", "HEAD").trim();
    gitIn(vault, "update-index", "--add", "--cacheinfo", "160000," + head + "," + base);
    commitFixture(vault);
    assert.throws(all, /Unexpected shadow store path/);
    await removeScratch(path.join(shadow, "specs"));
    assert.throws(all, /Unexpected shadow store path/);
  });
  await t.test("shadow drift binds scoped vault evidence and product citations through final retirement", async t => {
    const { audit, root, repo, store, archive, spec, vault } = await retirementFixture(t, "shadow");
    const { requests, retired_capabilities } = audit();
    assert.deepEqual(retired_capabilities, ["auth/old"]);
    assert.deepEqual(audit({ allSpecs: true }).requests.map(item => item.spec), [spec]);
    const [request] = requests;
    assert.equal(request.spec, spec);
    assert.equal(request.head, gitIn(repo, "rev-parse", "HEAD").trim());
    assert.equal(request.store_head, gitIn(vault, "rev-parse", "HEAD").trim());
    assert.deepEqual(request.paths, ["src.mjs"]);
    const findings = () => audit({ findings: "results.json" });
    const record = (line, code) => write(root, "results.json", JSON.stringify([{ request_id: request.request_id,
      findings: [{ key: "missing", confirmed: true, type: "spec-ahead", summary: "Check token",
        spec_citations: [line], code_citations: [code] }] }]));
    for (const line of [spec, spec + ":3", "openspec/specs/other/spec.md:1"]) {
      await record(line, "src.mjs:1");
      assert.throws(findings, /Invalid drift citation/);
    }
    await record(spec + ":2", "src.mjs:2");
    assert.throws(findings, /Invalid drift citation/);
    await record(spec + ":2", "src.mjs:1");
    assert.ok(findings().complete);
    await write(vault, "unrelated.md", "Untracked");
    assert.throws(findings, /clean OpenSpec store/);
    gitIn(vault, "add", ".");
    assert.throws(() => audit({ allSpecs: true }), /clean OpenSpec store/);
    commitFixture(vault);
    assert.notEqual(audit().requests[0].request_id, request.request_id);
    assert.throws(findings, /Unexpected drift response/);
    if (process.platform !== "win32") {
      await rm(path.join(store, spec));
      fs.symlinkSync("missing", path.join(store, spec));
      gitIn(vault, "add", ".");
      commitFixture(vault);
      assert.throws(() => audit({ allSpecs: true }), /Unsafe shadow store entry/);
    }
    await removeScratch(path.join(store, "openspec/specs"));
    gitIn(vault, "add", ".");
    commitFixture(vault);
    assert.throws(() => audit(), /Missing canonical spec/);
    await mkdir(path.join(store, archive, "specs/auth/token"), { recursive: true });
    await write(store, archive + "/specs/auth/token/spec.md", "## REMOVED Requirements\n\n### Requirement: Token\n");
    gitIn(vault, "add", ".");
    commitFixture(vault);
    assert.deepEqual(audit().retired_capabilities, ["auth/old", "auth/token"]);
    assert.deepEqual(audit({ allSpecs: true }).requests, []);
    await mkdir(path.join(repo, "openspec"));
    assert.throws(() => audit(), /Conflicting shadow and product OpenSpec ownership/);
  });
  await t.test("nested drift binds clean pointer store and product commits and verifies retirement", async t => {
    const { audit, root, repo, store, archive, spec } = await retirementFixture(t, "external");
    const { requests, retired_capabilities } = audit();
    assert.deepEqual(retired_capabilities, ["auth/old"]);
    assert.equal(audit({ allSpecs: true }).requests[0].capability, "auth/token");
    const [request] = requests;
    assert.equal(request.head, gitIn(repo, "rev-parse", "HEAD").trim());
    assert.equal(request.store_head, gitIn(store, "rev-parse", "HEAD").trim());
    assert.deepEqual(request.paths, ["src.mjs"]);
    const record = lines => write(root, "results.json", JSON.stringify([{ request_id: request.request_id,
      findings: [{ key: "missing", confirmed: true, type: "spec-ahead", summary: "Check token", citations: lines }] }]));
    await record([spec + ":2", "src.mjs:1"]);
    assert.ok(audit({ findings: "results.json" }).complete);
    await write(root, "results.json", JSON.stringify([{ request_id: request.request_id,
      findings: [{ key: "missing", confirmed: true, type: "spec-ahead", summary: "Check token",
        spec_citations: [spec + ":2"], code_citations: ["src.mjs:1"] }] }]));
    assert.ok(audit({ findings: "results.json" }).complete);
    await record([spec + ":2", "src.mjs:2"]);
    assert.throws(() => audit({ findings: "results.json" }), /Invalid drift citation/);
    commitFixture(store);
    assert.notEqual(audit().requests[0].request_id, request.request_id);
    await write(store, archive + "/.openspec.yaml", "schema: spec-driven\n");
    assert.throws(() => audit(), /clean OpenSpec store/);
    gitIn(store, "add", ".");
    commitFixture(store);
    assert.throws(() => audit(), /Missing canonical spec/);
  });
  await t.test("external store separates clean product worktrees from proposal and capability evidence", async t => {
    const { root, vault, repo } = await repoPair(t);
    const store = path.join(root, "store");
    await mkdir(path.join(store, ".openspec-store"), { recursive: true });
    await write(store, ".openspec-store/store.yaml", "version: 1\n'id': fork-one # pinned\nremote: https://example.invalid/repo\n");
    await mkdir(path.join(store, "openspec/specs"), { recursive: true });
    await write(store, "openspec/config.yml", [
      "context: >-", "  Use foo: bar", "  store: ignored", "rules:", "  proposal:",
      "    - Use foo: bar", "operations:", "  apply:", "    guidance:", "      - >-", "        multi-line", "        continuation",
      "githubCopilot: {}", "presets: []", "lifecycle: {}", "references: [fork-one]",
    ].join("\n"));
    const { initVault } = await loadWiki("scaffold");
    const { lintNextBriefs } = await loadWiki("wiki-overlap");
    boot(initVault, vault);
    commitFixture(repo);
    const hooks = offlineOpenSpec(root);
    const bin = path.join(root, "fixture-bin");
    const windows = process.platform === "win32";
    const entry = path.join(bin, windows ? "node_modules/@fission-ai/openspec/bin/openspec.js" : "openspec");
    await mkdir(path.dirname(entry), { recursive: true });
    if (windows) await write(bin, "openspec.cmd", "@exit /b 1\n");
    await writeFile(entry, [
      "#!/usr/bin/env node",
      "if (process.env.OPENSPEC_NO_UPDATE_CHECK !== '1') process.exit(1);",
      "const reports = " + JSON.stringify(openSpecReports(windows)) + ";",
      "const report = reports[process.argv.slice(2).join(' ')];",
      "if (!report) process.exit(1);",
      "console.log(JSON.stringify(report));",
    ].join("\n"), { mode: 0o755 });
    const invoke = (...args) => run(process.execPath, [wikiCli, ...args, "--root", vault], {
      env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH },
    });
    const flags = ["--openspec-store", "fork-one", "--openspec-store-root", store];
    await registerProject(root, vault, () => invoke("project-add", "--project", "alpha", "--repository", "team/alpha",
      "--repository-root", repo, ...flags, "--confirm"));
    const file = "projects/alpha/PROJECT.md";
    const profile = await read(vault, file);
    assert.match(profile, /openspec_store: fork-one/);
    assert.ok(!profile.includes(store));
    const local = await read(vault, privateNote);
    const report = JSON.parse(invoke("env-probe", ...flags, "--json"));
    assert.equal(report.projects[1].reciprocalPointerStatus, "not-applicable");
    assert.ok(!report.verification.pendingActions.some(action => /reciprocal/i.test(action)));
    assert.equal(await read(vault, privateNote), local);
    assert.match(invoke("doctor", "--json"), /not-applicable \(external-store\)/);

    const id = "feature-01arz3ndektsv4rrffq69g5fav";
    await write(vault, `projects/alpha/briefs/next/${id}.md`, markdown({ data: {
      type: "brief", project: "alpha", slug: "feature", change_id: id, lane: "next", status: "ready",
      updated: date, depends_on: "none", scope_paths: "none", scope_specs: "planned",
    }, body: "# Brief\n" }));
    gitIn(vault, "add", "--all");
    commitFixture(vault);
    assert.match(invoke("reconcile", "--json"), /"pending": false/);
    const plan = () => invoke("wave-plan", "--project", "alpha", "--max-drivers", "2", "--readiness-lint", "--json");
    const missingSpec = "missing scope openspec/specs/planned/spec.md";
    assert.ok(JSON.parse(plan()).readiness.some(row => row.message.includes(missingSpec)));
    assert.ok(JSON.parse(invoke("doctor", "--readiness-lint", "--json")).checks.some(row => row.message.includes(missingSpec)));
    await mkdir(path.join(store, "openspec/specs/planned"));
    await write(store, "openspec/specs/planned/spec.md", "# Planned");
    const before = JSON.parse(plan());
    assert.equal(before.topSingle?.changeId, id);
    assert.deepEqual(before.readiness, []);
    const { doctor, wavePlan } = await loadWiki("wiki");
    const { readBindings } = await loadWiki("scaffold");
    const original = readBindings(local);
    const shared = local.replace(JSON.stringify(original), JSON.stringify([{ ...original[0],
      repository_root: path.join(root, "unused"), openspec_store_root: path.join(root, "unused-store"),
      ["repository_root_" + process.platform]: repo, ["openspec_store_root_" + process.platform]: store }]));
    await write(vault, privateNote, shared);
    const { findLocalBinding } = await loadWiki("wiki-briefs");
    assert.equal(findLocalBinding(shared, "Target Repository", "alpha", null, "team/alpha"), repo);
    assert.equal(JSON.parse(invoke("env-probe", "--json")).projects[1].repository_root, repo);
    assert.match(invoke("reconcile", "--json"), /"pending": false/);
    assert.equal(JSON.parse(plan()).topSingle?.changeId, id);
    assert.equal(await read(vault, privateNote), shared);
    const binding = { ...original[0] };
    delete binding.openspec_store_root;
    const setBinding = entry => write(vault, privateNote, local.replace(JSON.stringify(original), JSON.stringify([entry])));
    await setBinding(binding);
    const registry = stores => () => ({ status: 0, stdout: JSON.stringify({ stores, status: [] }) });
    const { checks } = doctor(vault, { ...hooks, listStores: registry([]) });
    assert.ok(checks.some(check => check.name === "local:alpha:store" && check.status === "fail" && /fork-one/.test(check.message)));
    assert.ok(checks.some(check => check.name === "gh"));
    const listStores = registry([{ id: "fork-one", root: store }]);
    const planned = wavePlan(vault, { ...hooks, project: "alpha", readinessLint: true, listStores });
    assert.equal(planned.topSingle?.changeId, id);
    assert.deepEqual(planned.readiness, []);
    await setBinding({ ...binding, repository_root: path.join(root, "absent") });
    const { envProbe } = await loadWiki("wiki-env-probe");
    const missing = envProbe(vault, { listStores, command: (file, args, options) =>
      args.includes("-C") ? childProcess.spawnSync(file, args, options) : {} });
    assert.equal(missing.projects[1].reciprocalPointerStatus, "checkout-unverified");
    assert.equal(missing.projects[1].openspecStoreRoot, store);
    const { createOverlapCheck } = await loadWiki("wiki-overlap");
    assert.doesNotThrow(() => createOverlapCheck(vault, "alpha", { listStores: () => assert.fail("unexpected registry lookup") }));
    assert.throws(() => wavePlan(vault, { project: "alpha", listStores }), /unverified/);
    await write(vault, privateNote, local);
    const wt = path.join(root, id);
    gitIn(repo, "worktree", "add", "-qb", "change/" + id, wt);
    assert.deepEqual(lintNextBriefs(vault, "alpha"), []);
    assert.equal(JSON.parse(plan()).topSingle?.changeId, id);
    const change = "openspec/changes/" + id;
    await mkdir(path.join(store, change, "specs/billing"), { recursive: true });
    assert.match(lintNextBriefs(vault, "alpha").join(), /Missing or invalid proposal/);
    await write(store, change + "/.openspec.yaml", "schema: custom\n");
    assert.deepEqual(lintNextBriefs(vault, "alpha"), []);
    await mkdir(path.join(store, change, "docs"));
    await write(store, change + "/docs/plan.md", "See specs/auth/oauth/spec.md");
    await mkdir(path.join(store, change, "specs/auth/token"), { recursive: true });
    await write(store, change + "/specs/auth/token/spec.md", "# Token");
    await write(store, change + "/.openspec.yaml", "preset: demo\n");
    assert.match(lintNextBriefs(vault, "alpha").join(), /unlinked preset demo/);
    await write(store, change + "/.openspec.yaml", "schema: [");
    assert.match(lintNextBriefs(vault, "alpha").join(), /invalid .openspec.yaml/);
    await rm(path.join(store, change, ".openspec.yaml"));
    await write(store, change + "/proposal.md", "# Proposal\n");
    await write(store, change + "/specs/billing/spec.md", "# Billing\n");
    const other = await seedExistingBrief(vault, "alpha", "other", "Other");
    const now = `projects/alpha/briefs/now/${other}.md`;
    await write(vault, now, (await read(vault, now)).replace("lane: now", "scope_specs: billing\nlane: now"));
    assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), e => /spec_overlap/.test(e.stdout));
    const { checkVault } = await loadWiki("wiki-check");
    await write(vault, file, profile.replace("fork-one", "../private"));
    assert.ok(checkVault(vault).some(finding => finding.file === file && /openspec_store/.test(finding.message)));
    await write(vault, file, profile.replace("fork-one", "different"));
    assert.throws(() => lintNextBriefs(vault, "alpha"), /disagrees/);
    await write(vault, file, profile.replace("openspec_store: fork-one\n", ""));
    assert.deepEqual(lintNextBriefs(vault, "alpha"), []);
    await write(vault, file, profile.replace("openspec_store: fork-one", "openspec_mode: external-store"));
    assert.deepEqual(lintNextBriefs(vault, "alpha"), []);
    await write(vault, file, profile.replace("openspec_store: fork-one\n", ""));
    await write(vault, privateNote, local.replace(/,"openspec_store":"fork-one","openspec_store_root":"[^"]+"/, ""));
    assert.match(lintNextBriefs(vault, "alpha").join(), /Missing change directory in matching worktree/);
    for (const checkout of [repo, wt]) assert.deepEqual(fs.readdirSync(checkout), [".git"]);
    await mkdir(path.join(repo, "openspec/.local"), { recursive: true });
    const configure = text => write(repo, "openspec/config.yaml", text);
    await configure("store: { id: fork-one, checkout: dedicated }\n");
    await write(repo, "openspec/.local/store-checkout.yaml", JSON.stringify({ project: repo, path: store, store: "fork-one" }));
    await write(repo, "openspec/.gitignore", ".local/\n");
    gitIn(repo, "add", "openspec");
    commitFixture(repo);
    await mkdir(path.join(wt, "openspec/.local"), { recursive: true });
    await write(wt, "openspec/config.yaml", await read(repo, "openspec/config.yaml"));
    const checkout = "openspec/.local/store-checkout.yaml";
    await write(wt, checkout, await read(repo, checkout));
    assert.match(lintNextBriefs(vault, "alpha").join(), /worktree-lifecycle/);
    await write(wt, checkout, JSON.stringify({ project: wt, path: store, store: "fork-one" }));
    assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), e => /spec_overlap/.test(e.stdout));
    assert.deepEqual(lintNextBriefs(vault, "alpha"), []);
    const empty = path.join(root, "empty-store");
    await mkdir(path.join(empty, ".openspec-store"), { recursive: true });
    await write(empty, ".openspec-store/store.yaml", "id: fork-one\n");
    await write(wt, checkout, JSON.stringify({ project: wt, path: empty, store: "fork-one" }));
    assert.deepEqual(lintNextBriefs(vault, "alpha"), []);
    assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), e => /spec_overlap/.test(e.stdout));
    const { reconcile } = await loadWiki("wiki");
    const verify = pattern => {
      assert.match(JSON.stringify(doctor(vault, { ...hooks, listStores }).checks), pattern);
      assert.match(reconcile(vault, { listStores }).messages.join(), pattern);
      const observation = envProbe(vault, { listStores, command: (file, args, options) =>
        args.includes("-C") ? childProcess.spawnSync(file, args, options) : {} });
      assert.match(observation.projects[1].relationships.join(), pattern);
    };
    await configure("store: { id: fork-one, checkout: dedicated }\n");
    gitIn(vault, "add", "--all");
    commitFixture(vault);
    assert.deepEqual(wavePlan(vault, { ...hooks, project: "alpha", readinessLint: true }).readiness, []);
    await configure("store: [");
    verify(/root_pointer_invalid/);
    const pointer = "store: fork-one\nskillsScope: project\ngithubCopilot: { cloudAgent: false }\n";
    await configure(pointer + "presets: []\nlifecycle: {}\nreferences: [ignored]\ncontext: text\nrules: {}\noperations: {}\n");
    verify(/inertPointerDeclarations: references, presets, lifecycle, context, rules, operations/);
    await configure(pointer);
    // Shared pointers must not retain dedicated checkout metadata.
    assert.throws(() => lintNextBriefs(vault, "alpha", { listStores }), /Cannot verify OpenSpec store/);
    await rm(path.join(repo, checkout));
    await fs.promises.rmdir(path.join(repo, "openspec/.local"));
    gitIn(repo, "rm", "openspec/.gitignore");
    gitIn(repo, "add", "openspec/config.yaml");
    commitFixture(repo);
    assert.doesNotMatch(reconcile(vault, { listStores }).messages.join(), /inertPointerDeclarations/);
    await write(store, "openspec/config.yml", "references: [fork-one, { id: missing, remote: https://example.invalid }]");
    verify(/Unavailable OpenSpec reference: missing/);
    await write(store, "openspec/config.yml", [
      "skillsScope: ignored-in-store", "githubCopilot: { cloudAgent: ignored }",
      "operations:", "  apply: { guidance: [Review] }", "  archive:", "    guidance:",
      "      - Before archiving: run npm test",
      "lifecycle:", "  actions: { check: { instructions: Review } }",
      "  triggers: [{ on: custom.review, action: check, mode: auto }]",
    ].join("\n"));
    verify(/untrusted mode: auto/);
    assert.match(lintNextBriefs(vault, "alpha", { listStores }).join(), /untrusted mode: auto/);
    const summary = doctor(vault, { ...hooks, listStores }).checks.find(check => check.name === "local:alpha:lifecycle").lifecycle;
    assert.match(summary.lifecycle_sha256, /^[a-f0-9]{64}$/);
    const probe = JSON.parse(invoke("env-probe", ...flags, "--json"));
    const lifecycle = probe.projects.find(entry => entry.project_key === "alpha").lifecycle;
    for (const result of [summary, probe.projects.find(entry => entry.project_key === "alpha")]) {
      assert.equal(result.skillsScope, "project");
      assert.deepEqual(result.operations, ["apply", "archive"]);
    }
    assert.equal(lifecycle.lifecycle_sha256, summary.lifecycle_sha256);
    assert.equal(summary.status, "ok");
    assert.deepEqual(summary.auto_triggers, lifecycle.auto_triggers);
    assert.deepEqual(lifecycle.auto_triggers, [{ on: "custom.review", action: "check", mode: "auto" }]);
    const { renderOverview } = await loadWiki("wiki-env-probe");
    assert.ok(renderOverview(probe).includes("alpha lifecycle ok, SHA-256 " + summary.lifecycle_sha256 + ", automatic triggers 1."));
    const previous = await read(vault, privateNote);
    const [active] = readBindings(previous);
    await setBinding({ ...active, trusted_lifecycle_sha256: summary.lifecycle_sha256 });
    assert.deepEqual(lintNextBriefs(vault, "alpha", { listStores }), []);
    await write(vault, privateNote, previous);
    await mkdir(path.join(repo, "openspec/changes"));
    verify(/root_pointer_ignored/);
    await configure("store: [");
    verify(/root_pointer_invalid/);
  });
  const { root, vault, repo } = await repoPair(t);
  const { initVault, addProject } = await loadWiki("scaffold"); boot(initVault, vault);
  await registerProject(root, vault, () => addProject(vault, {project: "alpha", repository: "team/alpha", repositoryRoot: repo, confirm: true}));
  const invoke = (...args) => run(process.execPath, [wikiCli, ...args, "--root", vault]);
  const a = await seedExistingBrief(vault, "alpha", "one", "One");
  const b = await seedExistingBrief(vault, "alpha", "two", "Two");
  const first = `projects/alpha/briefs/now/${a}.md`, second = `projects/alpha/briefs/now/${b}.md`;
  await write(vault, first, (await read(vault, first)).replace("lane: now", "scope_paths: none\nscope_specs: shared\nlane: now"));
  await write(vault, second, (await read(vault, second)).replace("lane: now", "scope_paths: none\nscope_specs: shared\nlane: now"));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), (error) => /spec_overlap/.test(error.stdout));
  await write(vault, second, (await read(vault, second)).replace("scope_specs: shared", "scope_specs: other"));
  assert.match(invoke("overlap-check", "--project", "alpha", a, b), /overlap-check ok/);
  await write(vault, first, (await read(vault, first)).replace("scope_specs: shared", "scope_specs: billing/invoices"));
  const pathScope = (await read(vault, second)).replace("scope_paths: none", "scope_paths: openspec/specs/billing/invoices/spec.md");
  await write(vault, second, pathScope);
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), (error) => /path_overlap/.test(error.stdout));
  const withPunctuation = note(pathScope.replace("scope_paths: openspec/specs/billing/invoices/spec.md", "scope_paths: docs"));
  const { overlapCheck } = await loadWiki("wiki");
  for (const reference of ["openspec/specs/billing/invoices.", "openspec/specs/billing/invoices/",
    "[Requirements](openspec/specs/billing/invoices/spec.md#requirements)"]) {
    withPunctuation.body = `# Brief\n\n## Scope\n\nUpdate ${reference} and **openspec/specs/billing/taxes/spec.md**.\n`;
    await write(vault, second, markdown(withPunctuation));
    const compared = overlapCheck(vault, { project: "alpha", changeIds: [a, b] });
    assert.deepEqual(compared.briefs[1].specs, ["billing/invoices", "billing/taxes", "other"]);
    assert.ok(compared.conflicts.some(({ type }) => type === "spec_overlap"));
  }
  const projectFile = "projects/alpha/PROJECT.md";
  const project = await read(vault, projectFile);
  await rm(path.join(vault, projectFile));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), /Missing or invalid PROJECT.md/);
  await write(vault, projectFile, project.replace(/^(repo|repository):.*\n/gm, ""));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), /disagrees with private binding/);
  await write(vault, projectFile, project);
  await write(vault, second, pathScope.replace("scope_paths: openspec/specs/billing/invoices/spec.md", "scope_paths: none"));
  await write(vault, second, (await read(vault, second)).replace("scope_paths: none", "scope_paths: none, docs"));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), /Invalid explicit brief scope/);
}
