import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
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

function note(source) {
  const match = /^---\n([\s\S]+?)\n---\n([\s\S]*)$/.exec(source);
  assert.ok(match, "expected frontmatter");
  return { data: parse(match[1]), body: match[2] };
}

const markdown = ({ data, body }) => "---\n" + stringify(data) + "---\n" + body;
const run = (program, args, options = {}) =>
  execFixtureSync(program, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...options }).trim();
const gitIn = (root, ...args) => run("git", ["-C", root, ...args]);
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

export const loadWiki = (script) => import(new URL(`wiki-delivery-sync/scripts/${script}.mjs`, skills));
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
  const root = await scratch(t), vault = path.join(root, "vault"), repo = path.join(root, "repo");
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
