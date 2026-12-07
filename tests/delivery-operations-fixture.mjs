import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { lstat, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parse, stringify } from "yaml";
import { execFixtureSync } from "./test-shards.mjs";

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
const shell = (code, bindings) => run("sh", ["-eu", "-c", code], { env: { ...process.env, ...bindings } });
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

async function scratch(t) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "delivery-operations-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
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
