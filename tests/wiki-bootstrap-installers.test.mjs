import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, lstat, mkdtemp, mkdir, readFile, readdir, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { test } from "node:test";
import { zipSync } from "fflate";
import { buildDistribution } from "../scripts/build-distribution.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const run = promisify(execFile);
const zip = "delivery-wiki-starter.zip";
const isWindows = process.platform === "win32";
const shell = !isWindows && spawnSync("sh", ["-c", ":"], { stdio: "ignore" }).status === 0;
const ps = ["pwsh", ...(isWindows ? ["powershell.exe"] : [])].find((command) =>
  spawnSync(command, ["-NoProfile", "-NonInteractive", "-Command", "exit 0"], { stdio: "ignore" }).status === 0);

async function fixture(t) {
  const scratch = await mkdtemp(path.join(await realpath(tmpdir()), "wiki-installer-fixture-"));
  t.after(() => rm(scratch, { recursive: true, force: true }));
  const dist = path.join(scratch, "dist");
  await buildDistribution({ root, output: dist });
  const mirror = path.join(scratch, "mirror");
  await mkdir(mirror);
  for (const [source, target] of [[path.join(dist, "downloads", zip), zip], [path.join(dist, "SHA256SUMS.txt"), "SHA256SUMS.txt"]]) {
    await copyFile(source, path.join(mirror, target));
  }
  const fixedClock = path.join(scratch, "clock.mjs");
  await writeFile(fixedClock, 'const RealDate = Date; globalThis.Date = class extends RealDate { constructor(...args) { super(...(args.length ? args : ["2026-01-02T03:04:05.000Z"])); } };\n');
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
    !/^(?:GIT_|DELIVERY_WIKI_|NODE_OPTIONS$|NODE_TEST_CONTEXT$)/i.test(name)));
  Object.assign(env, { NODE_OPTIONS: `--import=${pathToFileURL(fixedClock).href}`, GIT_CONFIG_NOSYSTEM: "1",
    PATH: [path.dirname(process.execPath), process.env.PATH].filter(Boolean).join(path.delimiter),
    GIT_CONFIG_GLOBAL: path.join(scratch, "no-global-git-config"), npm_config_cache: path.join(scratch, "cache"),
    npm_config_userconfig: path.join(scratch, "no-user-npm-config"), npm_config_update_notifier: "false" });
  const base = pathToFileURL(mirror).href;
  const install = (target, ...args) => run("sh", [path.join(dist, "install.sh"), "--base-url", base, "--dir", target, ...args], { env, cwd: scratch });
  const installPS = (target, ...args) => run(ps,
    ["-NoProfile", "-NonInteractive", "-File", path.join(dist, "install.ps1"), "-BaseUrl", base, "-Dir", target, ...args], { env, cwd: scratch });
  return { scratch, dist, mirror, install, installPS, env };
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

test("shell installer matches the packed npm CLI scaffold and its baseline", { skip: !shell }, async (t) => {
  const { scratch, env, install } = await fixture(t);
  const shellTarget = path.join(scratch, "shell vault");
  const npmTarget = path.join(scratch, "npm vault");
  const pack = await run("npm", ["pack", "./packages/delivery-wiki-cli", "--offline", "--pack-destination", scratch], { env, cwd: root });
  const tarball = pack.stdout.trim().split("\n").at(-1);
  const consumer = path.join(scratch, "consumer");
  await mkdir(consumer);
  await run("npm", ["install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "--prefix", consumer, path.join(scratch, tarball)],
    { env, cwd: scratch });
  const cli = path.join(consumer, "node_modules/@grewety/delivery-wiki/bin/delivery-wiki.mjs");
  assert.match((await run(process.execPath, [cli, "--version"], { env })).stdout, /^1\.7\.0\s*$/);
  assert.match((await run(process.execPath, [cli, "--help"], { env })).stdout, /project-add.*upgrade.*doctor.*reconcile.*view/);
  await install(shellTarget, "--yes");
  await run(process.execPath, [cli, "init", npmTarget, "--yes"], { env, cwd: consumer });
  const actual = await inventory(npmTarget);
  assert.deepEqual(actual, await inventory(shellTarget));
  assert.ok(actual[path.join("_meta", "baseline", "1.json")]);
  assert.match((await run("git", ["-C", npmTarget, "config", "--local", "--get", "core.hooksPath"], { env })).stdout, /^\.githooks\s*$/);
  for (const command of ["doctor", "reconcile", "view"]) await run(process.execPath, [cli, command, "--root", npmTarget], { env });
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
  const { scratch, env, install } = await fixture(t);
  const target = path.join(scratch, "vault");
  const preview = await install(target, "--dry-run", "--no-hooks");
  assert.match(preview.stdout, /"dryRun": true/);
  await absent(target);
  await assert.rejects(() => install(target), /Confirmation requires a terminal/);
  await absent(target);
  await assert.rejects(() => install(target, "--project", "app", "--yes"), /checkout root together/);
  await absent(target);
  await mkdir(target);
  await run("git", ["init", "--quiet", target], { env });
  const readme = path.join(target, "README.md");
  await writeFile(readme, "user-owned\n");
  await assert.rejects(() => install(target, "--yes"), /Existing files require reconciliation/);
  assert.equal(await readFile(readme, "utf8"), "user-owned\n");
  const alias = path.join(scratch, "alias");
  await symlink(target, alias, "dir");
  await assert.rejects(() => install(alias, "--yes"), /canonical vault directory/);
  const existing = path.join(scratch, "hooks");
  await run("git", ["init", "--quiet", existing], { env });
  await run("git", ["-C", existing, "config", "--local", "core.hooksPath", "custom"], { env });
  await install(existing, "--yes", "--no-hooks");
  assert.equal((await run("git", ["-C", existing, "config", "--local", "--get", "core.hooksPath"], { env })).stdout.trim(), "custom");
});

test("PowerShell installer parses, previews and verifies the same starter", { skip: !ps }, async (t) => {
  const { scratch, mirror, installPS, install } = await fixture(t);
  const target = path.join(scratch, "PowerShell vault");
  await installPS(target, "-DryRun");
  await absent(target);
  await installPS(target, "-Yes");
  if (shell) {
    const reference = path.join(scratch, "shell reference");
    await install(reference, "--yes");
    assert.deepEqual(await inventory(target), await inventory(reference));
  }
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
  await run("git", ["-C", checkout, "remote", "add", "origin", "https://github.com/example/app.git"], { env });
  const config = await readFile(path.join(checkout, ".git", "config"));
  const args = ["--project", "app", "--repo", "example/app", "--repo-root", checkout];
  await install(vault, ...args, "--dry-run");
  await absent(vault);
  await install(vault, ...args, "--yes");
  assert.match(await readFile(path.join(vault, "projects/app/PROJECT.md"), "utf8"), /example\/app/);
  assert.match(await readFile(path.join(vault, "_meta/local.md"), "utf8"), /"project_key":"app"/);
  await run("git", ["-C", vault, "check-ignore", "--quiet", "_meta/local.md"], { env });
  assert.deepEqual(await readFile(path.join(checkout, ".git", "config")), config);
  assert.deepEqual(await inventory(checkout), {});
});
