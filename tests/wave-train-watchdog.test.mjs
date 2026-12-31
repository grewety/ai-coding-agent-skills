import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync,
  symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compilePipeline } from "../skills/delivery-operations/release-train-supervisor/scripts/pipeline-schema.mjs";
import { grantDigest, validatedGrant } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-lifecycle.mjs";
import { templates, watchdog } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-watchdog.mjs";

const scripts = fileURLToPath(new URL("../skills/delivery-operations/release-train-supervisor/scripts/", import.meta.url));
function fixture(t) {
  const root = mkdtempSync(path.join(realpathSync(tmpdir()), "private & runner's "));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5 }));
  if (process.platform === "win32") {
    const acl = spawnSync("icacls", [root, "/inheritance:r", "/grant:r", process.env.USERNAME + ":(OI)(CI)F"]);
    assert.equal(acl.status, 0);
  }
  return root;
}

function scaffold(root, ...args) {
  const result = spawnSync(process.execPath, [path.join(scripts, "wave-train-pipeline.mjs"),
    "scaffold", "--records-root", root, ...args], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(result.stderr);
  return JSON.parse(result.stdout);
}

test("scaffold previews an inert pipeline and exclusively applies reviewed bytes", async t => {
  const root = fixture(t);
  const preview = scaffold(root);
  assert.deepEqual(scaffold(root, "--dry-run"), preview);
  const { files, preview_sha256: digest, commands } = preview;
  assert.match(digest, /^[a-f0-9]{64}$/);
  assert.deepEqual(Object.keys(files).sort(), ["grant.json", "pipeline.json", "runner-host.mjs"]);
  const pipeline = compilePipeline(Buffer.from(files["pipeline.json"]));
  const grant = validatedGrant(JSON.parse(files["grant.json"]));
  assert.equal(grant.project, pipeline.project);
  for (const [field, file] of [["host_sha256", "runner-host.mjs"], ["pipeline_sha256", "pipeline.json"]]) {
    assert.equal(grant[field], createHash("sha256").update(files[file]).digest("hex"));
  }
  assert.ok(grant.expires_at_ms < Date.now());
  const host = (await import("data:text/javascript," + encodeURIComponent(files["runner-host.mjs"]))).default;
  assert.deepEqual(host.pipelines, []);
  assert.notEqual(host.grant, grantDigest(grant));
  assert.throws(() => host.observe(), /qualif/i);
  assert.match(commands.grant, /grantDigest/);
  assert.match(commands.enroll, /--grant-sha256.*--global-config-root/);
  assert.throws(() => scaffold(root, "--apply", digest, "--dry-run"));
  assert.throws(() => scaffold(root, "--apply", "0".repeat(64)), /preview/i);
  assert.throws(() => scaffold(fixture(t), "--apply", digest), /preview/i);
  assert.deepEqual(readdirSync(root), []);
  scaffold(root, "--apply", digest);
  assert.deepEqual(readdirSync(root).sort(), Object.keys(files).sort());
  for (const [name, data] of Object.entries(files)) {
    const file = path.join(root, name);
    assert.equal(readFileSync(file, "utf8"), data);
    if (process.platform !== "win32") assert.equal(statSync(file).mode & 0o777, 0o600);
  }
  if (process.platform !== "win32") {
    const run = (command, env = {}) => {
      const result = spawnSync("/bin/sh", ["-c", command], { encoding: "utf8", env: { ...process.env, ...env } });
      assert.equal(result.status, 0, result.stderr);
      return result.stdout.trim();
    };
    assert.equal(run(commands.grant), grantDigest(grant));
    const pin = run(commands.host);
    assert.equal(pin, createHash("sha256").update(files["runner-host.mjs"]).digest("hex"));
    const env = { CONFIG_ROOT: fixture(t), HOST_PIN: pin, OPENSPEC_DELIVERY_CONFIG_ROOT: "" };
    assert.equal(JSON.parse(run(commands.dryRun, env)).project, pipeline.project);
    assert.equal(JSON.parse(run(commands.status, env)).stage, "idle");
  }
  assert.throws(() => scaffold(root, "--apply", digest), /exists/);
});

test("scaffold refuses collisions and unsafe custody without loading host code", t => {
  const root = fixture(t);
  const host = path.join(root, "runner-host.mjs");
  const apply = ["--apply", scaffold(root).preview_sha256];
  writeFileSync(host, "throw Error('must never import')");
  assert.throws(() => scaffold(root, ...apply), /exists/);
  assert.equal(readFileSync(host, "utf8"), "throw Error('must never import')");
  assert.deepEqual(readdirSync(root), ["runner-host.mjs"]);
  assert.throws(() => scaffold(path.join(root, "missing"), ...apply));
  if (process.platform !== "win32") {
    rmSync(host);
    symlinkSync("absent", host);
    assert.throws(() => scaffold(root, ...apply), /exists/);
    assert.deepEqual(readdirSync(root), ["runner-host.mjs"]);
    chmodSync(root, 0o755);
    assert.throws(() => scaffold(root, ...apply), /owner-private directory/);
  }
});

test("interrupted scaffold rolls back only its own files and reports foreign entries", t => {
  const root = fixture(t);
  const { files, preview_sha256 } = scaffold(root);
  writeFileSync(path.join(root, "existing"), "keep");
  // Intercept only this child process, immediately before the third exclusive link.
  const interrupt = `
    import fs from "node:fs";
    import path from "node:path";
    import { syncBuiltinESMExports } from "node:module";
    const link = fs.linkSync;
    fs.linkSync = (stage, target) => {
      if (path.basename(target) === "runner-host.mjs") {
        const pipeline = path.join(path.dirname(target), "pipeline.json");
        // Keep the original inode alive while replacing it with identical bytes.
        fs.renameSync(pipeline, pipeline + ".original");
        fs.writeFileSync(pipeline, fs.readFileSync(pipeline + ".original"), { flag: "wx", mode: 0o600 });
        fs.writeFileSync(target, "foreign host", { flag: "wx", mode: 0o600 });
      }
      link(stage, target);
    };
    syncBuiltinESMExports();
  `;
  const result = spawnSync(process.execPath, ["--import", "data:text/javascript," + encodeURIComponent(interrupt),
    path.join(scripts, "wave-train-pipeline.mjs"), "scaffold", "--records-root", root, "--apply", preview_sha256],
  { encoding: "utf8" });
  assert.equal(result.status, 1, result.stderr);
  assert.equal(JSON.parse(result.stderr).reason, "Inspect unresolved starter files: runner-host.mjs, pipeline.json");
  assert.deepEqual(readdirSync(root).sort(), ["existing", "pipeline.json", "pipeline.json.original", "runner-host.mjs"]);
  const read = name => readFileSync(path.join(root, name), "utf8");
  assert.equal(read("existing"), "keep");
  assert.equal(read("runner-host.mjs"), "foreign host");
  assert.equal(read("pipeline.json"), files["pipeline.json"]);
  assert.equal(read("pipeline.json.original"), files["pipeline.json"]);
});

test("watchdog previews escaped single-pass timer arguments and preserves detached workers", async () => {
  const registry = "/srv/Test & Co/100% $cash/registry.json";
  const result = templates(registry, "/opt/node $bin 100%/node", "/opt/a'b/watchdog.mjs");
  const { plist, bootstrap, bootout } = result.launchd;
  assert.match(plist, /<key>StartInterval<\/key>\s*<integer>60<\/integer>/);
  for (const key of ["RunAtLoad", "AbandonProcessGroup"]) {
    assert.match(plist, new RegExp("<key>" + key + "</key>\\s*<true\\s*/>"));
  }
  const argv = [...plist.split("<array>")[1].split("</array>")[0].matchAll(/<string>(.*?)<\/string>/g)]
    .map(match => match[1].replaceAll("&amp;", "&").replaceAll("&apos;", "'"));
  assert.deepEqual(argv, ["/opt/node $bin 100%/node", "/opt/a'b/watchdog.mjs", "--registry", registry, "--once", "--json"]);
  assert.ok(plist.includes("Test &amp; Co"));
  assert.match(bootstrap, /launchctl bootstrap/);
  assert.match(bootout, /launchctl bootout/);
  assert.match(result.systemdUser.service, /KillMode=process/);
  assert.ok(result.systemdUser.service.includes('ExecStart="/opt/node $bin 100%%/node"'));
  assert.ok(result.systemdUser.service.includes("100%% $$cash"));
  assert.ok(result.cron.includes("100\\%"));
  assert.match(result.taskScheduler.trigger, /skip overlapping/);
  const win = path.win32.join("C:", "fixture", "Node Tools");
  const task = templates(path.win32.join(win, "registry.json"), path.win32.join(win, "node.exe"),
    path.win32.join(win, "watchdog.mjs")).taskScheduler;
  assert.equal(task.program, path.win32.join(win, "node.exe"));
  assert.ok(task.arguments.includes('"' + path.win32.join(win, "registry.json") + '"'));
  assert.ok(result.herdrOrOrca.includes("--once"));
  assert.ok((await watchdog(["--install-service"])).launchd);
  await assert.rejects(watchdog(["--install-service", "--registry", "relative"]));
});

test("runner guide is linked and covers setup through recovery", () => {
  const guide = "wave-train-runner-setup.md";
  const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
  for (const file of ["README.md", "docs/delivery-operations.md", "docs-lab/README.md",
    "docs-lab/message-map.md", "docs-lab/guides/release-train-supervision.md"]) {
    assert.ok(read(file).includes(guide + ")"), file);
  }
  const source = read("docs-lab/guides/" + guide);
  const checks = source.split("## 4. ")[1].split("## 5. ")[0];
  assert.match(checks, /^node wave-train\.mjs --preflight .* --global-config-root "\$CONFIG_ROOT"(?: |$)/m);
  assert.equal(source.match(/^## [1-6]\. /gm)?.length, 6);
  for (const term of ["ext4", "_meta/local.md", "0700", "NTFS", "--apply", "--preflight", "doctor",
    "--enroll", "--once", "launchctl", "enable-linger", "Task Scheduler", "wave-train.pause", "--rollback"]) {
    assert.ok(source.includes(term), term);
  }
});
