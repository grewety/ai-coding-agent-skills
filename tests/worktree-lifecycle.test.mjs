import { createHash } from "node:crypto";
import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { invokeHook, runWorktreeHook, within as lifecycleWithin } from "../scripts/worktree-lifecycle.mjs";
import {
  evaluateHookVerdict, finalizeHookConfig, hookPolicy,
  argvString, boundedTimeout, formatError, formatResult, hasActionHelp, hookKeys, matchingBranch,
  parseLifecycleArgs, samePath, validateHooks, within,
} from "../scripts/worktree-lifecycle-helpers.mjs";

const lifecycleCli = fileURLToPath(new URL("../scripts/worktree-lifecycle.mjs", import.meta.url));
const archiveCli = fileURLToPath(new URL("../scripts/archive-change.mjs", import.meta.url));
const yamlPackage = '{"name":"yaml","version":"0.0.0-fixture"}\n';
const run = (cwd, executable, ...args) => execFileSync(executable, args, {
  cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
});
const git = (repo, ...args) => run(repo, "git", ...args).trim();

test("lifecycle paths and branch checks retain the public containment function", () => {
  assert.strictEqual(lifecycleWithin, within);
  assert.equal(samePath("repo", "repo/sub/.."), true);
  assert.equal(samePath("repo", "repo/sub"), false);
  assert.equal(within("repo", "repo/sub"), true);
  assert.equal(within("repo", "repo/../repo-other"), false);
  assert.equal(matchingBranch("change/demo", "change/demo"), "change/demo");
  assert.throws(() => matchingBranch("main", "change/demo"), /does not match/);
});

test("lifecycle argument parsing reserves option values and validates hook options", () => {
  assert.equal(hasActionHelp(["--repo", "project", "-h"]), true);
  assert.equal(hasActionHelp(["--branch", "-h", "--", "--help"]), false);
  const { action, values, shared } = parseLifecycleArgs(["hook", "--repo", "project", "--worktree", "linked",
    "--branch", "topic", "--stage", "after_run", "--hooks-file", "hooks.json", "--hook-timeout-ms", "120"]);
  assert.equal(action, "hook");
  assert.equal(values.stage, "after_run");
  assert.equal(shared.hooksFile, "hooks.json");
  assert.equal(shared.hookTimeoutMs, 120);
  assert.equal(shared.hookAdapter, "native");
  assert.throws(() => parseLifecycleArgs(["hook", "--hook-adapter", "auto"]), /hook-adapter/);
  assert.throws(() => parseLifecycleArgs(["hook", "--hooks-digest", "abc"]), /hooks-digest/);
  assert.throws(() => parseLifecycleArgs(["retire", "--hooks-file", "hooks.json"]), /requires --run-hooks/);
  assert.throws(() => parseLifecycleArgs(["hook", "--hook-timeout-ms", "1.5"]), /Expected an integer/);
});

test("hook schema accepts direct argv and bounded overrides and rejects unsafe entries", () => {
  assert.equal(hookKeys({ command: "node" }, ["command"]), true);
  assert.equal(hookKeys({ shell: true }, ["command"]), false);
  assert.equal(argvString("two words"), true);
  assert.equal(argvString("bad\0arg"), false);
  assert.equal(boundedTimeout(300_000), 300_000);
  assert.throws(() => boundedTimeout(300_001), /Hook timeout/);
  const config = hooks => ({ schemaVersion: 1, hooks });
  assert.deepEqual(validateHooks(config({
    before_run: ["node", "check.mjs"], after_run: { command: "report", timeoutMs: 42 },
  }), 120), new Map([
    ["before_run", { command: "node", args: ["check.mjs"], timeout: 120 }],
    ["after_run", { command: "report", args: [], timeout: 42 }],
  ]));
  assert.throws(() => validateHooks(config({ unknown: ["node"] })), /known lifecycle hook stages/);
  assert.throws(() => validateHooks(config({ before_run: ["sh", "-c"] })), /direct executable/);
  assert.throws(() => validateHooks(config({ after_run: ["node", 2] })), /string arguments/);
});

test("lifecycle JSON preserves hook diagnostics and omits absent hooks", () => {
  assert.equal(formatResult({ ok: true, branch: "topic" }), '{"ok":true,"branch":"topic"}');
  assert.throws(() => formatResult({ invalid: 1n }), TypeError);
  assert.equal(formatError(new Error("missing")), '{"ok":false,"error":"missing"}');
  assert.equal(formatError({ message: "failed", hook: { status: 1 } }),
    '{"ok":false,"error":"failed","hook":{"status":1}}');
});

test("lifecycle help lists shared and action options without a checkout", t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "lifecycle-help-"));
  t.after(() => fs.rmdirSync(root));
  for (const action of [[], ["create"], ["retire"], ["hook"]]) {
    for (const flag of ["--help", "-h"]) {
      const help = run(root, process.execPath, lifecycleCli, ...action, flag, "--repo", "missing-checkout");
      assert.match(help, /^Usage: node scripts\/worktree-lifecycle\.mjs <create\|retire\|hook>/);
      for (const option of ["repo", "worktree", "branch", "base", "link-node-modules",
        "no-link-node-modules", "copy-node-modules", "remove-copied-node-modules",
        "delete-branch", "force-branch", "skip-ff", "json", "run-hooks", "stage", "hooks-file",
        "hook-adapter", "hooks-digest", "project-key", "change-id", "hook-timeout-ms"]) {
        assert.match(help, new RegExp(`^  --${option} `, "m"));
      }
    }
  }
  assert.deepEqual(fs.readdirSync(root), []);
});

test("archive help exits zero without inspecting a repository", () => {
  const help = run(process.cwd(), process.execPath, archiveCli, "--help", "--repo", "missing-checkout");
  assert.match(help, /^Usage: node scripts\/archive-change\.mjs --change-id NAME/);
  assert.match(help, /--repo defaults to the current working directory/);
});

test("lifecycle action help takes precedence over strict option validation", t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "lifecycle-help-"));
  t.after(() => fs.rmdirSync(root));
  for (const args of [
    ["retire", "--help", "--base", "x"],
    ["create", "--help", "--force-branch"],
    ["retire", "-h", "--base", "x"],
    ["retire", "-h", "--", "--help"],
  ]) {
    assert.match(run(root, process.execPath, lifecycleCli, ...args), /^Usage:/);
  }
  for (const flag of ["--help", "-h"]) {
    assert.throws(() => run(root, process.execPath, lifecycleCli, "retire", "--", flag), error => {
      assert.equal(error.status, 1);
      assert.equal(error.stdout, "");
      assert.match(error.stderr, /Unexpected argument/);
      return true;
    });
  }
  assert.throws(() => run(root, process.execPath, lifecycleCli, "retire", "--base", "x"), /Unknown option '--base'/);
  assert.deepEqual(fs.readdirSync(root), []);
});

test("lifecycle leaves string option values and grouped short flags to strict parsing", () => {
  for (const [args, diagnostic] of [
    [["create", "--branch", "-h"], /Option '--branch' argument is ambiguous/],
    [["create", "--branch", "--", "--help"], /Option '--branch' argument is ambiguous/],
    [["create", "--base", "--help"], /Option '--base' argument is ambiguous/],
    [["retire", "--base", "--help"], /Unknown option '--base'/],
    [["retire", "-hj"], /Unknown option '-j'/],
  ]) {
    assert.throws(() => run(process.cwd(), process.execPath, lifecycleCli, ...args), error => {
      assert.equal(error.status, 1);
      assert.equal(error.stdout, "");
      assert.match(error.stderr, diagnostic);
      return true;
    });
  }
  assert.match(run(process.cwd(), process.execPath, lifecycleCli, "create", "--branch=-h", "--help"), /^Usage:/);
});

function fixture(t) {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "lifecycle-"));
  const repo = path.join(root, "primary");
  const worktree = path.join(root, "linked checkout");
  const link = path.join(worktree, "node_modules");
  t.after(() => {
    if (fs.lstatSync(link, { throwIfNoEntry: false })?.isSymbolicLink()) fs.unlinkSync(link);
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
  });
  fs.mkdirSync(repo);
  git(repo, "init", "-b", "main");
  configureFixtureGit(repo);
  git(repo, "config", "user.name", "Lifecycle Fixture");
  git(repo, "config", "user.email", "fixture@example.invalid");
  fs.copyFileSync(new URL("../.gitignore", import.meta.url), path.join(repo, ".gitignore"));
  git(repo, "add", ".gitignore");
  commit(repo);
  const manifest = path.join(repo, "node_modules", "yaml", "package.json");
  fs.mkdirSync(path.dirname(manifest), { recursive: true });
  fs.writeFileSync(manifest, yamlPackage);
  return { repo, worktree, link, manifest };
}

function commit(repo) {
  git(repo, "commit", "--no-gpg-sign", "-m", "fixture");
}

function lifecycle(repo, worktree, action, ...args) {
  return JSON.parse(run(repo, process.execPath, lifecycleCli, action,
    "--repo", repo, "--worktree", worktree, "--skip-ff", "--json", ...args));
}

function fixtureHook(repo, name, command) {
  const hooks = path.join(repo, ".git", "hooks");
  fs.mkdirSync(hooks, { recursive: true });
  git(repo, "config", "core.hooksPath", hooks);
  fs.writeFileSync(path.join(hooks, name), `#!/bin/sh\n${command}\n`, { mode: 0o755 });
}

test("lifecycle CLI retires a native directory link and preserves the primary package", t => {
  const { repo, worktree, link, manifest } = fixture(t);
  const before = fs.statSync(manifest, { bigint: true });
  const created = lifecycle(repo, worktree, "create", "--branch", "topic");
  assert.equal(created.linkedNodeModules, true);
  assert.equal(created.copiedNodeModules, false);
  assert.equal(fs.lstatSync(link).isSymbolicLink(), true);
  assert.equal(fs.realpathSync(link), fs.realpathSync(path.dirname(path.dirname(manifest))));
  assert.equal(lifecycle(repo, worktree, "retire").deletedBranch, true);
  assert.equal(fs.existsSync(worktree), false);
  assert.equal(git(repo, "branch", "--list", "topic"), "");
  const after = fs.statSync(manifest, { bigint: true });
  assert.equal(after.ino, before.ino);
  assert.equal(after.mtimeNs, before.mtimeNs);
  assert.equal(fs.readFileSync(manifest, "utf8"), yamlPackage);
});

const directoryLinkType = process.platform === "win32" ? "junction" : "dir";

test("checkedPath returns exact BigInt identities without relaxing path guards", async t => {
  const { checkedPath } = await import("../scripts/worktree-lifecycle.mjs");
  const repo = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "checked-path-"));
  const alias = path.join(repo, "linked dependencies");
  t.after(() => {
    if (fs.lstatSync(alias, { throwIfNoEntry: false })) fs.unlinkSync(alias);
    fs.rmdirSync(repo);
  });
  const exact = checkedPath(repo, { bigint: true });
  const regular = checkedPath(repo);
  for (const field of ["dev", "ino"]) {
    assert.equal(typeof exact[field], "bigint");
    assert.equal(exact[field], fs.lstatSync(repo, { bigint: true })[field]);
    assert.equal(typeof regular[field], "number");
  }
  const options = { allowMissing: true, bigint: true };
  assert.equal(checkedPath(path.join(repo, "missing", "child"), options), undefined);
  fs.symlinkSync(repo, alias, directoryLinkType);
  assert.throws(() => checkedPath(alias, options), /Missing or linked path/);
  assert.throws(() => checkedPath(path.join(alias, "package.json"), options), /Missing or linked path/);
});

function declareDependencies(repo, ...names) {
  const dependencies = Object.fromEntries(names.map(name => [name, "1.0.0"]));
  fs.writeFileSync(path.join(repo, "package.json"), JSON.stringify({ dependencies }));
  git(repo, "add", "package.json");
  commit(repo);
}

test("link and copy preflight require all declared runtime dependency manifests", t => {
  const { repo, worktree, link } = fixture(t);
  declareDependencies(repo, "yaml", "fflate", "@fixture/scoped");
  const modules = path.join(repo, "node_modules");
  const fflate = path.join(modules, "fflate", "package.json");
  const scoped = path.join(modules, "@fixture", "scoped", "package.json");
  const create = (...args) => lifecycle(repo, worktree, "create", "--branch", "topic", ...args);
  const assertIncomplete = (name, ...args) => {
    assert.throws(() => create(...args), error => {
      assert.match(error.stderr, /Run npm ci in the primary checkout/);
      assert.ok(error.stderr.includes(`Primary dependency ${name} is missing or incomplete`));
      return true;
    });
    assert.equal(fs.existsSync(worktree), false);
    assert.equal(git(repo, "branch", "--list", "topic"), "");
  };
  assertIncomplete("fflate");
  fs.mkdirSync(path.dirname(fflate));
  fs.writeFileSync(fflate, "");
  assertIncomplete("fflate", "--copy-node-modules");
  assert.equal(create("--no-link-node-modules").linkedNodeModules, false);
  assert.equal(fs.existsSync(link), false);
  lifecycle(repo, worktree, "retire");

  fs.writeFileSync(fflate, '{"name":"fflate"}');
  assertIncomplete("@fixture/scoped");
  fs.mkdirSync(path.dirname(scoped), { recursive: true });
  fs.writeFileSync(scoped, '{"name":"@fixture/scoped"}');
  assert.equal(create().linkedNodeModules, true);
  lifecycle(repo, worktree, "retire");
  assert.equal(create("--copy-node-modules").copiedNodeModules, true);
});

test("creation refuses a declared package manifest reached through a linked directory", t => {
  const { repo, worktree, manifest } = fixture(t);
  declareDependencies(repo, "yaml", "fflate");
  const external = path.join(path.dirname(repo), "external");
  const linked = path.join(repo, "node_modules", "fflate");
  fs.mkdirSync(external);
  fs.copyFileSync(manifest, path.join(external, "package.json"));
  fs.symlinkSync(external, linked, directoryLinkType);
  try {
    assert.throws(() => lifecycle(repo, worktree, "create", "--branch", "topic"),
      /Primary dependency fflate is missing or incomplete.*Run npm ci in the primary checkout.*linked path/);
    assert.equal(fs.existsSync(worktree), false);
    assert.equal(git(repo, "branch", "--list", "topic"), "");
  } finally {
    fs.unlinkSync(linked);
  }
});

test("creation rejects unsafe dependency names before adding a worktree", t => {
  const { repo, worktree } = fixture(t);
  for (const name of ["../yaml", "/yaml", "@fixture/../yaml"]) {
    declareDependencies(repo, name);
    assert.throws(() => lifecycle(repo, worktree, "create", "--branch", "topic"), /Invalid dependency name/);
    assert.equal(fs.existsSync(worktree), false);
  }
});

test("creation without a manifest requires a nonempty dependency directory and validates yaml when present", t => {
  const { repo, worktree, manifest } = fixture(t);
  const yaml = path.dirname(manifest);
  const modules = path.dirname(yaml);
  fs.unlinkSync(manifest);
  const create = () => lifecycle(repo, worktree, "create", "--branch", "topic");
  assert.throws(create, /Primary dependency yaml.*Run npm ci in the primary checkout/);
  fs.rmdirSync(yaml);
  assert.throws(create, /Primary node_modules is empty.*Run npm ci in the primary checkout/);
  fs.mkdirSync(path.join(modules, "other-package"));
  assert.equal(create().linkedNodeModules, true);
});

test("one explicit config drives all lifecycle stages with verified bindings", t => {
  const { repo, worktree, link } = fixture(t);
  const hooksFile = path.join(path.dirname(repo), "lifecycle hooks.json");
  const stages = ["after_create", "before_run", "after_run", "before_remove"];
  const script = `
    const fs = require("node:fs");
    const names = ["WORKTREE_PATH", "BRANCH", "PROJECT_KEY", "CHANGE_ID", "HOOK_STAGE"];
    console.log(JSON.stringify({ cwd: process.cwd(), dependencies: fs.existsSync("node_modules/yaml"),
      values: names.map(name => process.env["DELIVERY_" + name]) }));
  `;
  const hooks = Object.fromEntries(stages.map(stage => [stage, [process.execPath, "-e", script]]));
  fs.writeFileSync(hooksFile, JSON.stringify({ schemaVersion: 1, hooks }));
  const explicit = ["--hooks-file", hooksFile, "--project-key", "fixture", "--change-id", "fixture-change"];
  function check(hook, stage) {
    assert.equal(hook.status, "ran");
    assert.deepEqual(JSON.parse(hook.stdout), { cwd: worktree, dependencies: true,
      values: [worktree, "topic", "fixture", "fixture-change", stage] });
  }
  check(lifecycle(repo, worktree, "create", "--branch", "topic", "--run-hooks", ...explicit).hook, "after_create");
  for (const stage of ["before_run", "after_run"]) {
    check(lifecycle(repo, worktree, "hook", "--stage", stage, ...explicit, "--branch", "topic"), stage);
  }
  assert.throws(() => lifecycle(repo, worktree, "hook", "--stage", "before_run", ...explicit,
    "--branch", "different"), /Requested branch does not match/);
  assert.ok(fs.existsSync(link));
  check(lifecycle(repo, worktree, "retire", "--run-hooks", ...explicit).hook, "before_remove");
  assert.equal(fs.existsSync(worktree), false);
});

test("hooks require opt-in and recognize detached checkouts and absent stages", t => {
  const { repo, worktree } = fixture(t);
  const hooksFile = path.join(path.dirname(repo), "hooks.json");
  const marker = path.join(path.dirname(repo), "ran");
  const action = [process.execPath, "-e", 'require("node:fs").writeFileSync(process.argv[1], "")', marker];
  fs.writeFileSync(hooksFile, JSON.stringify({ schemaVersion: 1, hooks: { after_create: action, before_remove: action } }));
  for (const folder of [".cursor", ".claude", ".codex"]) {
    fs.mkdirSync(path.join(repo, folder));
    fs.writeFileSync(path.join(repo, folder, "hooks.json"), "invalid vendor file");
    git(repo, "add", "-f", folder + "/hooks.json");
  }
  commit(repo);
  const config = ["--hooks-file", hooksFile];
  for (const [option, value] of [config, ["--project-key", "fixture"], ["--change-id", "fixture-change"],
    ["--hook-adapter", "cursor"], ["--hooks-digest", "a".repeat(64)], ["--hook-timeout-ms", "120"]]) {
    assert.throws(() => lifecycle(repo, worktree, "create", "--branch", "topic", option, value),
      new RegExp(`${option} requires --run-hooks on create`));
  }
  assert.equal(fs.existsSync(worktree), false);
  assert.equal(lifecycle(repo, worktree, "create", "--branch", "topic").hook, undefined);
  for (const [option, value] of [config, ["--project-key", "fixture"], ["--change-id", "fixture-change"],
    ["--hook-adapter", "cursor"], ["--hooks-digest", "a".repeat(64)], ["--hook-timeout-ms", "120"]]) {
    assert.throws(() => lifecycle(repo, worktree, "retire", option, value),
      new RegExp(`${option} requires --run-hooks on retire`));
  }
  assert.equal(lifecycle(repo, worktree, "retire").hook, undefined);
  assert.equal(fs.existsSync(marker), false);

  git(repo, "worktree", "add", "--detach", worktree, "main");
  const detached = [process.execPath, "-e", 'console.log(JSON.stringify([process.env.DELIVERY_BRANCH, process.env.DELIVERY_PROJECT_KEY, process.env.DELIVERY_CHANGE_ID]))'];
  fs.writeFileSync(hooksFile, JSON.stringify({ schemaVersion: 1, hooks: { before_run: detached } }));
  assert.deepEqual(JSON.parse(lifecycle(repo, worktree, "hook", "--stage", "before_run", ...config).stdout),
    ["", "", ""]);
  assert.equal(lifecycle(repo, worktree, "hook", "--stage", "after_run", ...config).status, "skipped");
});

test("plain hook failure reports a bounded stderr excerpt or falls back to stdout", t => {
  const { repo, worktree } = fixture(t);
  const hooksFile = path.join(path.dirname(repo), "hooks.json");
  lifecycle(repo, worktree, "create", "--branch", "topic");
  for (const stream of ["stderr", "stdout"]) {
    fs.writeFileSync(hooksFile, JSON.stringify({ schemaVersion: 1, hooks: {
      before_run: [process.execPath, "-e",
        `process.${stream}.write("setup detail " + "x".repeat(300000) + "hidden tail"); process.exitCode = 7;`],
    } }));
    assert.throws(() => run(repo, process.execPath, lifecycleCli, "hook", "--stage", "before_run",
      "--repo", repo, "--worktree", worktree, "--hooks-file", hooksFile), error => {
      assert.equal(error.status, 1);
      assert.match(error.stderr, /Lifecycle hook before_run failed \(exit 7\)/);
      assert.match(error.stderr, /setup detail x+…/);
      assert.doesNotMatch(error.stderr, /hidden tail|ENOBUFS/);
      assert.ok(error.stderr.length < 2400);
      assert.equal(error.stdout, "");
      return true;
    });
  }
});

test("lifecycle rejects invalid configs and keeps a worktree when preservation fails", t => {
  const { repo, worktree, link } = fixture(t);
  const configDir = path.join(path.dirname(repo), "config");
  fs.mkdirSync(configDir);
  const hooksFile = path.join(configDir, "hooks.json");
  const hookCommand = { command: process.execPath, args: ["-e", "process.exit(7)"] };
  const writeHooks = hooks => fs.writeFileSync(hooksFile, JSON.stringify({ schemaVersion: 1, hooks }));
  const config = ["--hooks-file", hooksFile];
  const retire = () => lifecycle(repo, worktree, "retire", "--run-hooks", ...config);
  fs.writeFileSync(hooksFile, " ".repeat(64 * 1024 + 1));
  assert.throws(() => lifecycle(repo, worktree, "create", "--branch", "topic", "--run-hooks", ...config),
    /hooks file within the size limit/);
  writeHooks({ unknown: hookCommand });
  assert.throws(() => lifecycle(repo, worktree, "create", "--branch", "topic", "--run-hooks", ...config),
    /known lifecycle hook stages/);
  assert.equal(fs.existsSync(worktree), false);
  lifecycle(repo, worktree, "create", "--branch", "topic");
  assert.throws(() => lifecycle(repo, worktree, "hook", "--stage", "unknown", ...config), /known lifecycle hook stage/);
  assert.throws(() => lifecycle(repo, worktree, "hook", "--stage", "before_run"), /explicit --hooks-file/);
  for (const entry of [[], [" "], { ...hookCommand, args: "invalid" }, [process.execPath, 1], ["sh", "-c", "exit 0"]]) {
    writeHooks({ before_remove: entry });
    assert.throws(retire, /Expected a command|Use a direct executable/);
  }
  writeHooks({ before_remove: { ...hookCommand, timeoutMs: 300001 } });
  assert.throws(retire, /Hook timeout must be an integer/);
  writeHooks({ before_remove: hookCommand });
  function failed(runHook, fields) {
    assert.throws(runHook, error => {
      assert.equal(error.status, 1);
      const report = JSON.parse(error.stderr);
      assert.equal(report.ok, false);
      for (const [key, value] of Object.entries(fields)) assert.equal(report.hook[key], value);
      return true;
    });
  }
  failed(retire, { stage: "before_remove", exitCode: 7 });
  writeHooks({ before_remove: [path.join(configDir, "missing-command")] });
  failed(retire, { stage: "before_remove", code: "ENOENT" });
  writeHooks({ before_remove: [process.execPath, "-e", "setTimeout(() => {}, 60000)"] });
  failed(() => lifecycle(repo, worktree, "retire", "--run-hooks", ...config, "--hook-timeout-ms", "120"),
    { stage: "before_remove", code: "ETIMEDOUT" });
  const alias = path.join(path.dirname(repo), "alias");
  fs.symlinkSync(configDir, alias, directoryLinkType);
  try {
    assert.throws(() => lifecycle(repo, worktree, "retire", "--run-hooks", "--hooks-file", path.join(alias, "hooks.json")),
      /Missing or linked path/);
    assert.throws(() => lifecycle(repo, alias, "hook", "--stage", "before_run", ...config), /Missing or linked path/);
  } finally {
    fs.unlinkSync(alias);
  }
  assert.ok(fs.lstatSync(link).isSymbolicLink());
  assert.match(git(repo, "worktree", "list", "--porcelain"), /refs\/heads\/topic/);
});

test("copy mode rebases contained links and retirement removes only the local copy", t => {
  const { repo, worktree, link, manifest } = fixture(t);
  const primaryAlias = path.join(path.dirname(path.dirname(manifest)), "yaml-alias");
  fs.symlinkSync(path.dirname(manifest), primaryAlias, directoryLinkType);
  const before = fs.statSync(manifest, { bigint: true });

  const created = lifecycle(repo, worktree, "create", "--branch", "topic", "--copy-node-modules");
  assert.equal(created.linkedNodeModules, false);
  assert.equal(created.copiedNodeModules, true);
  assert.ok(fs.lstatSync(link).isDirectory());
  const copiedAlias = path.join(link, "yaml-alias");
  assert.ok(fs.lstatSync(copiedAlias).isSymbolicLink());
  assert.equal(fs.realpathSync(copiedAlias), fs.realpathSync(path.join(link, "yaml")));
  const copiedManifest = path.join(copiedAlias, "package.json");
  assert.equal(fs.readFileSync(copiedManifest, "utf8"), yamlPackage);
  fs.writeFileSync(copiedManifest, "changed only in the copy");
  assert.equal(fs.readFileSync(manifest, "utf8"), yamlPackage);
  assert.throws(() => lifecycle(repo, worktree, "retire"), /Use --remove-copied-node-modules/);
  assert.equal(fs.readFileSync(copiedManifest, "utf8"), "changed only in the copy");

  assert.equal(lifecycle(repo, worktree, "retire", "--remove-copied-node-modules").deletedBranch, true);
  assert.equal(fs.existsSync(worktree), false);
  assert.equal(git(repo, "branch", "--list", "topic"), "");
  const after = fs.statSync(manifest, { bigint: true });
  assert.equal(after.ino, before.ino);
  assert.equal(after.mtimeNs, before.mtimeNs);
  assert.equal(fs.readFileSync(path.join(primaryAlias, "package.json"), "utf8"), yamlPackage);
});

test("retiring an emptied dependency copy preserves the primary dependencies", t => {
  const { repo, worktree, link, manifest } = fixture(t);
  const before = fs.statSync(manifest, { bigint: true });

  const created = lifecycle(repo, worktree, "create", "--branch", "topic", "--copy-node-modules");
  assert.equal(created.copiedNodeModules, true);
  assert.equal(created.linkedNodeModules, false);
  const copiedManifest = path.join(link, "yaml", "package.json");
  assert.equal(fs.readFileSync(copiedManifest, "utf8"), yamlPackage);
  fs.unlinkSync(copiedManifest);
  fs.rmdirSync(path.dirname(copiedManifest));
  assert.deepEqual(fs.readdirSync(link), []);

  assert.equal(lifecycle(repo, worktree, "retire", "--remove-copied-node-modules").deletedBranch, true);
  assert.equal(fs.existsSync(worktree), false);
  assert.equal(git(repo, "branch", "--list", "topic"), "");
  const after = fs.statSync(manifest, { bigint: true });
  assert.equal(after.ino, before.ino);
  assert.equal(after.mtimeNs, before.mtimeNs);
  assert.equal(fs.readFileSync(manifest, "utf8"), yamlPackage);
});

test("retire gives recovery guidance when local dependencies replace a link and primary dependencies are unavailable", t => {
  const { repo, worktree, link, manifest } = fixture(t);
  const primaryModules = path.dirname(path.dirname(manifest));
  const created = lifecycle(repo, worktree, "create", "--branch", "topic", "--link-node-modules");
  assert.equal(created.linkedNodeModules, true);
  fs.unlinkSync(link);
  fs.mkdirSync(link);
  const localFile = path.join(link, "local-package");
  fs.writeFileSync(localFile, "preserve local dependencies");

  assert.throws(() => lifecycle(repo, worktree, "retire"), error => {
    const { error: message } = JSON.parse(error.stderr);
    assert.match(message, /Use --remove-copied-node-modules/);
    assert.doesNotMatch(message, /npm ci --offline/);
    return true;
  });
  fs.unlinkSync(manifest);
  fs.rmdirSync(path.dirname(manifest));
  for (const state of ["empty", "missing"]) {
    if (state === "missing") fs.rmdirSync(primaryModules);
    assert.throws(() => lifecycle(repo, worktree, "retire"), error => {
      assert.equal(error.status, 1);
      const { error: message } = JSON.parse(error.stderr);
      assert.match(message, /Use --remove-copied-node-modules/);
      assert.match(message, /Run npm ci --offline in the primary checkout/);
      assert.match(message, /--copy-node-modules for sandboxed Drivers such as Windows Codex/);
      return true;
    }, state);
    assert.equal(fs.readFileSync(localFile, "utf8"), "preserve local dependencies");
    assert.equal(git(worktree, "branch", "--show-current"), "topic");
  }
});

test("retire preserves its refusal when primary dependency inspection fails", t => {
  const { repo, worktree, link, manifest } = fixture(t);
  const primaryModules = path.dirname(path.dirname(manifest));
  lifecycle(repo, worktree, "create", "--branch", "topic", "--no-link-node-modules");
  fs.mkdirSync(link);
  const localFile = path.join(link, "local-package");
  fs.writeFileSync(localFile, "preserve local dependencies");

  // An existing regular file fails dependency inspection on every platform.
  fs.renameSync(primaryModules, path.join(repo, "saved-dependencies"));
  fs.writeFileSync(primaryModules, "preserve the unexpected primary file");

  assert.throws(() => lifecycle(repo, worktree, "retire"), error => {
    assert.equal(error.status, 1);
    assert.equal(error.stdout, "");
    const { error: message } = JSON.parse(error.stderr);
    assert.equal(message, "Worktree node_modules is a real directory, not a symlink or junction. " +
      "Use --remove-copied-node-modules to safely remove a verified untracked worktree directory.");
    return true;
  });
  assert.equal(fs.readFileSync(primaryModules, "utf8"), "preserve the unexpected primary file");
  assert.equal(fs.readFileSync(localFile, "utf8"), "preserve local dependencies");
  assert.equal(git(worktree, "branch", "--show-current"), "topic");
});

test("copy mode preflights conflicting options, a missing source and escaping links", t => {
  const { repo, worktree, manifest } = fixture(t);
  const create = (...flags) => lifecycle(repo, worktree, "create", "--branch", "topic", "--copy-node-modules", ...flags);
  for (const flag of ["--link-node-modules", "--no-link-node-modules"]) {
    assert.throws(() => create(flag), /mutually exclusive/);
  }
  const source = path.dirname(path.dirname(manifest));
  const relocated = path.join(path.dirname(repo), "relocated-dependencies");
  fs.renameSync(source, relocated);
  assert.throws(() => create(), /Primary node_modules is missing/);
  fs.renameSync(relocated, source);
  const escape = path.join(source, "escape");
  fs.symlinkSync(path.dirname(repo), escape, directoryLinkType);
  try {
    assert.throws(() => create(), /Dependency link escapes its allowed root/);
  } finally {
    fs.unlinkSync(escape);
  }
  assert.equal(fs.existsSync(worktree), false);
  assert.equal(git(repo, "branch", "--list", "topic"), "");
  assert.equal(fs.readFileSync(manifest, "utf8"), yamlPackage);
});

test("copy mode refuses a dangling source link before creating the worktree or branch", t => {
  const { repo, worktree, manifest } = fixture(t);
  const source = path.dirname(path.dirname(manifest));
  const directory = path.join(source, "target");
  const dangling = path.join(source, "dangling");
  fs.mkdirSync(directory);
  fs.symlinkSync(directory, dangling, directoryLinkType);
  fs.rmdirSync(directory);
  try {
    assert.throws(() => lifecycle(repo, worktree, "create", "--branch", "topic", "--copy-node-modules"),
      /Refusing an unresolved dependency link/);
    assert.ok(fs.lstatSync(dangling).isSymbolicLink());
    assert.equal(fs.existsSync(worktree), false);
    assert.equal(git(repo, "branch", "--list", "topic"), "");
    assert.equal(fs.readFileSync(manifest, "utf8"), yamlPackage);
  } finally {
    fs.unlinkSync(dangling);
  }
});

test("copy failure cleans partial staging and identifies the created worktree and branch", t => {
  const { repo, worktree, link, manifest } = fixture(t);
  const alias = path.join(path.dirname(path.dirname(manifest)), "alias");
  fs.symlinkSync(path.dirname(manifest), alias, directoryLinkType);
  // Git runs the hook after source preflight and before the staged copy.
  fixtureHook(repo, "post-checkout", 'mv ../primary/node_modules/yaml/package.json ../source-manifest');
  assert.throws(() => lifecycle(repo, worktree, "create", "--branch", "topic", "--copy-node-modules"), error => {
    assert.equal(error.status, 1);
    const report = JSON.parse(error.stderr);
    assert.equal(report.ok, false);
    assert.ok(report.error.includes(`Worktree ${worktree} and branch topic were created`));
    assert.match(report.error, /dependency copy failed: ENOENT.*package\.json/);
    return true;
  });
  assert.equal(git(worktree, "branch", "--show-current"), "topic");
  assert.equal(fs.existsSync(link), false);
  assert.deepEqual(fs.readdirSync(worktree).filter(name => name.startsWith(".node-modules-")), []);
  assert.equal(fs.readFileSync(path.join(path.dirname(repo), "source-manifest"), "utf8"), yamlPackage);
  assert.ok(fs.lstatSync(alias).isSymbolicLink());
});

function dependencyStage(worktree) {
  const stages = fs.readdirSync(worktree).filter(name => name.startsWith(".node-modules-"));
  assert.equal(stages.length, 1);
  return path.join(worktree, stages[0]);
}

test("copy failure reports refused staging cleanup and preserves the copy cause", async t => {
  const { repo, worktree, link, manifest } = fixture(t);
  const { createWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  const copyError = new Error("fixture copy failure");
  const cleanupError = new Error("fixture staging removal refused");
  let stage;
  const copyFile = t.mock.method(fs, "copyFileSync", () => {
    stage = dependencyStage(worktree);
    throw copyError;
  });
  const remove = t.mock.method(fs, "rmSync", directory => {
    assert.equal(directory, stage);
    throw cleanupError;
  });
  syncBuiltinESMExports();
  try {
    assert.throws(() => createWorktree({ repo, worktree, branch: "topic", copyNodeModules: true }), error => {
      assert.ok(error.message.includes(`Worktree ${worktree} and branch topic were created`));
      const diagnostic = `${copyError.message}. Could not clean up dependency staging at ${stage}: ${cleanupError.message}`;
      assert.ok(error.message.includes(diagnostic));
      assert.equal(error.cause.message, diagnostic);
      assert.equal(error.cause.cause, copyError);
      return true;
    });
  } finally {
    copyFile.mock.restore();
    remove.mock.restore();
    syncBuiltinESMExports();
  }
  assert.equal(remove.mock.callCount(), 1);
  assert.ok(fs.lstatSync(stage).isDirectory());
  assert.equal(git(worktree, "branch", "--show-current"), "topic");
  assert.equal(fs.existsSync(link), false);
  assert.equal(fs.readFileSync(manifest, "utf8"), yamlPackage);
});

test("copy failure refuses to remove a non-directory staging entry and preserves the copy cause", async t => {
  const { repo, worktree, link, manifest } = fixture(t);
  const { createWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  const copyError = new Error("fixture copy failure");
  const stagingContents = "fixture replacement file";
  let stage;
  const copyFile = t.mock.method(fs, "copyFileSync", () => {
    stage = dependencyStage(worktree);
    fs.renameSync(stage, path.join(path.dirname(worktree), "displaced-stage"));
    fs.writeFileSync(stage, stagingContents);
    throw copyError;
  });
  const remove = t.mock.method(fs, "rmSync");
  syncBuiltinESMExports();
  try {
    assert.throws(() => createWorktree({ repo, worktree, branch: "topic", copyNodeModules: true }), error => {
      const diagnostic = `${copyError.message}. Could not clean up dependency staging at ${stage}: Expected a staging directory`;
      assert.equal(error.message, `Worktree ${worktree} and branch topic were created, but dependency copy failed: ${diagnostic}`);
      assert.equal(error.cause.message, diagnostic);
      assert.equal(error.cause.cause, copyError);
      return true;
    });
  } finally {
    copyFile.mock.restore();
    remove.mock.restore();
    syncBuiltinESMExports();
  }
  assert.equal(remove.mock.callCount(), 0);
  assert.ok(fs.lstatSync(stage).isFile());
  assert.equal(fs.readFileSync(stage, "utf8"), stagingContents);
  assert.equal(git(worktree, "branch", "--show-current"), "topic");
  assert.equal(fs.existsSync(link), false);
  assert.equal(fs.readFileSync(manifest, "utf8"), yamlPackage);
});

test("copy retirement refuses a substituted dependency root and preserves its external target", t => {
  const { repo, worktree, link, manifest } = fixture(t);
  lifecycle(repo, worktree, "create", "--branch", "topic", "--copy-node-modules");
  const root = path.dirname(worktree);
  const target = path.join(root, "external dependencies");
  const marker = path.join(target, "marker");
  const displacedCopy = path.join(root, "original copy");
  fs.mkdirSync(target);
  fs.writeFileSync(marker, "keep external dependencies");
  fs.renameSync(link, displacedCopy);
  try {
    fs.symlinkSync(target, link, directoryLinkType);
    assert.throws(() => lifecycle(repo, worktree, "retire", "--remove-copied-node-modules"), error => {
      assert.equal(error.status, 1);
      assert.match(error.stderr, /Worktree node_modules does not point to the primary dependency directory/);
      return true;
    });
    assert.ok(fs.lstatSync(link).isSymbolicLink());
    assert.equal(fs.realpathSync(link), fs.realpathSync(target));
    assert.ok(fs.lstatSync(target).isDirectory());
    assert.equal(fs.readFileSync(marker, "utf8"), "keep external dependencies");
    assert.equal(git(worktree, "branch", "--show-current"), "topic");
    assert.equal(fs.readFileSync(manifest, "utf8"), yamlPackage);
  } finally {
    try {
      fs.rmSync(displacedCopy, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
    } catch {
      // Let the fixture's t.after hook retry without masking an assertion failure.
    }
  }
});

test("copy retirement refuses a regular file at the dependency root", t => {
  const { repo, worktree, link, manifest } = fixture(t);
  const before = fs.statSync(manifest, { bigint: true });
  const created = lifecycle(repo, worktree, "create", "--branch", "topic", "--copy-node-modules");
  assert.equal(created.copiedNodeModules, true);
  fs.rmSync(link, { recursive: true, maxRetries: 6, retryDelay: 50 });
  const contents = "keep this replacement file";
  fs.writeFileSync(link, contents);

  assert.throws(() => lifecycle(repo, worktree, "retire", "--remove-copied-node-modules"), error => {
    assert.equal(error.status, 1);
    assert.match(
      JSON.parse(error.stderr).error,
      /^Worktree node_modules is not a symlink or junction\. Use --remove-copied-node-modules for a real directory\.$/,
    );
    return true;
  });
  assert.ok(fs.lstatSync(link).isFile());
  assert.equal(fs.readFileSync(link, "utf8"), contents);
  assert.equal(git(worktree, "branch", "--show-current"), "topic");
  const after = fs.statSync(manifest, { bigint: true });
  assert.equal(after.ino, before.ino);
  assert.equal(after.mtimeNs, before.mtimeNs);
  assert.equal(fs.readFileSync(manifest, "utf8"), yamlPackage);
});

test("copy retirement refuses a dangling link before modifying local dependencies", t => {
  const { repo, worktree, link, manifest } = fixture(t);
  lifecycle(repo, worktree, "create", "--branch", "topic", "--copy-node-modules");
  const target = path.join(link, "target");
  const dangling = path.join(link, "dangling");
  fs.mkdirSync(target);
  fs.symlinkSync(target, dangling, directoryLinkType);
  fs.rmdirSync(target);
  try {
    assert.throws(() => lifecycle(repo, worktree, "retire", "--remove-copied-node-modules"),
      /Refusing an unresolved dependency link/);
    assert.ok(fs.lstatSync(dangling).isSymbolicLink());
    assert.equal(git(worktree, "branch", "--show-current"), "topic");
    assert.equal(fs.readFileSync(path.join(link, "yaml", "package.json"), "utf8"), yamlPackage);
    assert.equal(fs.readFileSync(manifest, "utf8"), yamlPackage);
  } finally {
    fs.unlinkSync(dangling);
  }
});

test("copy retirement preserves dependency link targets elsewhere in the verified worktree", async t => {
  const { repo, worktree, link, manifest } = fixture(t);
  const { retireWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  fs.mkdirSync(path.join(repo, "tracked"));
  fs.writeFileSync(path.join(repo, "tracked", "witness"), "primary tracked file");
  git(repo, "add", "tracked");
  commit(repo);
  lifecycle(repo, worktree, "create", "--branch", "topic", "--copy-node-modules");
  const alias = path.join(link, "tracked-alias");
  fs.symlinkSync(path.join(worktree, "tracked"), alias, directoryLinkType);
  assert.equal(fs.readFileSync(path.join(alias, "witness"), "utf8"), "primary tracked file");

  const removeDirectory = fs.rmSync;
  const remove = t.mock.method(fs, "rmSync", (directory, options) => {
    assert.equal(directory, link);
    removeDirectory(directory, options);
    assert.equal(fs.existsSync(link), false);
    assert.equal(fs.readFileSync(path.join(worktree, "tracked", "witness"), "utf8"), "primary tracked file");
  });
  syncBuiltinESMExports();
  try {
    assert.equal(retireWorktree({ repo, worktree, removeCopiedNodeModules: true }).deletedBranch, true);
  } finally {
    remove.mock.restore();
    syncBuiltinESMExports();
  }
  assert.equal(remove.mock.callCount(), 1);
  assert.equal(fs.existsSync(worktree), false);
  assert.equal(fs.readFileSync(path.join(repo, "tracked", "witness"), "utf8"), "primary tracked file");
  assert.equal(fs.readFileSync(manifest, "utf8"), yamlPackage);
});

test("copy retirement requires the primary witness before removing dependencies", t => {
  const { repo, worktree, link, manifest } = fixture(t);
  lifecycle(repo, worktree, "create", "--branch", "topic", "--copy-node-modules");
  fs.truncateSync(manifest, 0);
  assert.throws(() => lifecycle(repo, worktree, "retire", "--remove-copied-node-modules"),
    /Expected a nonempty primary yaml package manifest/);
  assert.equal(git(worktree, "branch", "--show-current"), "topic");
  assert.equal(fs.readFileSync(path.join(link, "yaml", "package.json"), "utf8"), yamlPackage);
});

for (const primaryState of ["empty", "without yaml", "absent"]) {
  test(`copy retirement preserves primary node_modules when ${primaryState}`, t => {
    const { repo, worktree, link, manifest } = fixture(t);
    lifecycle(repo, worktree, "create", "--branch", "topic", "--copy-node-modules");
    const yaml = path.dirname(manifest);
    const modules = path.dirname(yaml);
    assert.equal(fs.readFileSync(path.join(link, "yaml", "package.json"), "utf8"), yamlPackage);
    fs.unlinkSync(manifest);
    fs.rmdirSync(yaml);
    const other = path.join(modules, "other-package");
    if (primaryState === "without yaml") fs.writeFileSync(other, "keep primary entry");
    if (primaryState === "absent") fs.rmdirSync(modules);
    const snapshot = () => {
      const info = fs.lstatSync(modules, { throwIfNoEntry: false, bigint: true });
      if (!info) return null;
      return { dev: info.dev, ino: info.ino, mtime: info.mtimeNs, entries: fs.readdirSync(modules) };
    };
    const before = snapshot();
    assert.equal(lifecycle(repo, worktree, "retire", "--remove-copied-node-modules").deletedBranch, true);
    assert.equal(fs.existsSync(worktree), false);
    assert.deepEqual(snapshot(), before);
    if (primaryState === "without yaml") assert.equal(fs.readFileSync(other, "utf8"), "keep primary entry");
  });
}

test("linked retirement still requires the primary yaml witness with copied removal enabled", t => {
  const { repo, worktree, link, manifest } = fixture(t);
  lifecycle(repo, worktree, "create", "--branch", "topic");
  fs.unlinkSync(manifest);
  assert.throws(() => lifecycle(repo, worktree, "retire", "--remove-copied-node-modules"), /Missing or linked path/);
  assert.equal(fs.lstatSync(link).isSymbolicLink(), true);
  assert.equal(git(worktree, "branch", "--show-current"), "topic");
});

test("copy retirement detects a change to the primary witness during fast-forward", async t => {
  const { repo, worktree, manifest } = fixture(t);
  const { retireWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  lifecycle(repo, worktree, "create", "--branch", "topic", "--copy-node-modules");
  fs.writeFileSync(path.join(worktree, "change.txt"), "integrated");
  git(worktree, "add", "change.txt");
  commit(worktree);
  const integrated = git(worktree, "rev-parse", "HEAD");
  git(repo, "remote", "add", "origin", path.join(path.dirname(repo), "origin.git"));
  git(repo, "update-ref", "refs/remotes/origin/main", integrated);
  fixtureHook(repo, "post-merge", "printf 'changed witness' > node_modules/yaml/package.json");
  assert.throws(() => retireWorktree({ repo, worktree, removeCopiedNodeModules: true }),
    /Primary yaml package integrity changed during retirement/);
  assert.equal(git(repo, "rev-parse", "main"), integrated);
  assert.equal(fs.existsSync(worktree), false);
  assert.equal(fs.readFileSync(manifest, "utf8"), "changed witness");
});

test("copy retirement tolerates unrelated primary dependency maintenance without YAML", async t => {
  const { repo, worktree, manifest } = fixture(t);
  const { retireWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  lifecycle(repo, worktree, "create", "--branch", "topic", "--copy-node-modules");
  fs.unlinkSync(manifest);
  fs.writeFileSync(path.join(worktree, "change.txt"), "integrated");
  git(worktree, "add", "change.txt");
  commit(worktree);
  const integrated = git(worktree, "rev-parse", "HEAD");
  git(repo, "remote", "add", "origin", path.join(path.dirname(repo), "origin.git"));
  git(repo, "update-ref", "refs/remotes/origin/main", integrated);
  fixtureHook(repo, "post-merge", "printf 'installed' > node_modules/other-package");

  assert.equal(retireWorktree({ repo, worktree, removeCopiedNodeModules: true }).deletedBranch, true);
  assert.equal(fs.existsSync(worktree), false);
  assert.equal(git(repo, "rev-parse", "main"), integrated);
  assert.equal(fs.readFileSync(path.join(repo, "node_modules", "other-package"), "utf8"), "installed");
});

test("opt-in retirement rejects escaping links and tracked local dependencies before deletion", t => {
  const { repo, worktree, link, manifest } = fixture(t);
  lifecycle(repo, worktree, "create", "--branch", "topic", "--no-link-node-modules");
  fs.mkdirSync(link);
  const witness = path.join(link, "witness");
  fs.writeFileSync(witness, "local dependency");
  const escape = path.join(link, "escape");
  fs.symlinkSync(path.dirname(manifest), escape, directoryLinkType);
  const retire = () => lifecycle(repo, worktree, "retire", "--remove-copied-node-modules", "--no-delete-branch");
  try {
    assert.throws(retire, /Dependency link escapes its allowed root/);
    assert.equal(fs.readFileSync(path.join(escape, "package.json"), "utf8"), yamlPackage);
  } finally {
    fs.unlinkSync(escape);
  }
  git(worktree, "add", "-f", "--", "node_modules/witness");
  commit(worktree);
  assert.throws(retire, /Worktree node_modules is tracked/);
  assert.equal(fs.readFileSync(witness, "utf8"), "local dependency");
  assert.equal(fs.readFileSync(manifest, "utf8"), yamlPackage);
});

test("retirement uses origin/main unless the caller skips the fast-forward", async t => {
  const { repo, worktree, link } = fixture(t);
  const { createWorktree, retireWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  const mainBefore = git(repo, "rev-parse", "main");
  createWorktree({ repo, worktree, branch: "topic" });
  fs.writeFileSync(path.join(worktree, "change.txt"), "integrated on origin/main");
  git(worktree, "add", "change.txt");
  commit(worktree);
  const integrated = git(worktree, "rev-parse", "HEAD");
  git(repo, "remote", "add", "origin", path.join(path.dirname(repo), "origin.git"));
  git(repo, "update-ref", "refs/remotes/origin/main", integrated);
  assert.equal(git(repo, "rev-parse", "main"), mainBefore);
  assert.notEqual(integrated, mainBefore);

  assert.throws(() => retireWorktree({ repo, worktree, skipFf: true }), /ancestor.*refs\/heads\/main/);
  assert.ok(fs.lstatSync(link).isSymbolicLink());
  assert.equal(retireWorktree({ repo, worktree }).deletedBranch, true);
  assert.equal(git(repo, "rev-parse", "main"), integrated);
  assert.equal(git(repo, "branch", "--list", "topic"), "");
  assert.equal(fs.existsSync(worktree), false);
});

test("retirement refuses a real dependency directory and preserves both checkouts", async t => {
  const { repo, worktree, link, manifest } = fixture(t);
  const { createWorktree, retireWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  createWorktree({ repo, worktree, branch: "topic", linkNodeModules: false });
  fs.mkdirSync(link);
  const witness = path.join(link, "witness");
  fs.writeFileSync(witness, "keep");
  assert.throws(() => retireWorktree({ repo, worktree }), /not a symlink or junction/);
  assert.equal(git(worktree, "branch", "--show-current"), "topic");
  assert.equal(fs.readFileSync(witness, "utf8"), "keep");
  assert.equal(fs.readFileSync(manifest, "utf8"), yamlPackage);
});

for (const squash of [false, true]) {
  test(`retirement preserves an ${squash ? "independently squash-merged" : "unmerged"} checkout until forced`, async t => {
    const { repo, worktree, link, manifest } = fixture(t);
    const { createWorktree, retireWorktree } = await import("../scripts/worktree-lifecycle.mjs");
    const before = fs.statSync(manifest, { bigint: true });
    createWorktree({ repo, worktree, branch: "topic" });
    fs.writeFileSync(path.join(worktree, "change.txt"), "feature");
    git(worktree, "add", "change.txt");
    commit(worktree);
    if (squash) {
      git(repo, "merge", "--squash", "topic");
      git(repo, "commit", "--no-gpg-sign", "-m", "Squash topic");
    }

    assert.throws(() => retireWorktree({ repo, worktree }), /ancestor.*--force-branch/);
    assert.equal(git(worktree, "branch", "--show-current"), "topic");
    assert.ok(fs.lstatSync(link).isSymbolicLink());
    assert.equal(retireWorktree({ repo, worktree, forceBranch: true }).deletedBranch, true);
    assert.equal(fs.existsSync(worktree), false);
    assert.equal(git(repo, "branch", "--list", "topic"), "");
    const after = fs.statSync(manifest, { bigint: true });
    assert.equal(after.ino, before.ino);
    assert.equal(after.mtimeNs, before.mtimeNs);
    assert.equal(fs.readFileSync(manifest, "utf8"), yamlPackage);
  });
}

test("retirement uses primary main when HEAD is on another branch and origin has no main", async t => {
  const { repo, worktree } = fixture(t);
  const { createWorktree, retireWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  createWorktree({ repo, worktree, branch: "topic" });
  fs.writeFileSync(path.join(worktree, "change.txt"), "feature");
  git(worktree, "add", "change.txt");
  commit(worktree);
  git(repo, "switch", "-c", "operator");
  git(repo, "branch", "-f", "main", "topic");
  git(repo, "remote", "add", "origin", path.join(path.dirname(repo), "origin.git"));
  assert.equal(retireWorktree({ repo, worktree }).deletedBranch, true);
  assert.equal(git(repo, "branch", "--show-current"), "operator");
});

test("creation refuses a dependency path already tracked by the base before adding a worktree", async t => {
  const { repo, worktree } = fixture(t);
  const { createWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  git(repo, "add", "-f", "--", "node_modules");
  commit(repo);
  assert.throws(() => createWorktree({ repo, worktree, branch: "topic" }), /base already contains node_modules/);
  assert.equal(fs.existsSync(worktree), false);
  assert.equal(git(repo, "branch", "--list", "topic"), "");
});

function deregister(repo, worktree) {
  const held = worktree + "-held";
  fs.renameSync(worktree, held);
  git(repo, "worktree", "prune", "--expire=now");
  fs.renameSync(held, worktree);
  assert.doesNotMatch(git(repo, "worktree", "list"), /linked checkout/);
}

test("retire retries a registered checkout after Git reports permission denied", async t => {
  const { retireWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  const { repo, worktree } = fixture(t);
  git(repo, "worktree", "add", "-b", "topic", worktree);
  const delays = [];
  let calls = 0;
  const remove = (...args) => {
    if (++calls === 1) throw Object.assign(new Error("Git failed"), { stderr: Buffer.from("Permission denied") });
    git(...args);
  };
  retireWorktree({ repo, worktree, remove, wait: ms => delays.push(ms) });
  assert.equal(calls, 2);
  assert.deepEqual(delays, [50]);
  assert.equal(git(repo, "branch", "--list", "topic"), "");
});

test("retire retries residual cleanup after deregistration before deleting the branch", async t => {
  const { retireWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  const { repo, worktree } = fixture(t);
  git(repo, "worktree", "add", "-b", "topic", worktree);
  const delays = [];
  const remove = () => {
    deregister(repo, worktree);
    throw Object.assign(new Error("Git failed"), { code: "EACCES" });
  };
  let attempts = 0;
  const removeDirectory = directory => {
    assert.equal(directory, worktree);
    assert.equal(git(repo, "branch", "--list", "topic"), "topic");
    if (++attempts === 1) throw Object.assign(new Error("busy"), { code: "EBUSY" });
    fs.rmdirSync(directory);
  };
  retireWorktree({ repo, worktree, deleteBranch: true, remove, removeDirectory, wait: ms => delays.push(ms) });
  assert.deepEqual(delays, [50, 100]);
  assert.equal(fs.existsSync(worktree), false);
  assert.equal(git(repo, "branch", "--list", "topic"), "");
});

test("retire clears a read-only residual file on the first cleanup pass", async t => {
  const { retireWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  const { repo, worktree } = fixture(t);
  git(repo, "worktree", "add", "-b", "topic", worktree);
  const file = path.join(worktree, ".gitignore");
  fs.chmodSync(file, 0o444);
  const unlink = fs.unlinkSync;
  let inspected = false;
  const mock = t.mock.method(fs, "unlinkSync", target => {
    if (target === file) {
      inspected = true;
      if (process.platform === "win32") assert.ok(fs.statSync(file).mode & 0o200);
    }
    return unlink(target);
  });
  syncBuiltinESMExports();
  t.after(() => {
    mock.mock.restore();
    syncBuiltinESMExports();
  });
  const delays = [];
  const remove = () => {
    deregister(repo, worktree);
    throw Object.assign(new Error("busy"), { code: "EBUSY" });
  };
  retireWorktree({ repo, worktree, remove, wait: ms => delays.push(ms) });
  assert.ok(inspected);
  assert.deepEqual(delays, [50]);
  assert.equal(fs.existsSync(worktree), false);
});

test("retire bounds transient retries and stops immediately on permanent errors", async t => {
  const { retireWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  const { repo, worktree } = fixture(t);
  git(repo, "worktree", "add", "-b", "topic", worktree);
  const delays = [];
  const wait = ms => delays.push(ms);
  const locked = () => { throw new Error("worktree is locked"); };
  assert.throws(() => retireWorktree({ repo, worktree, remove: locked, wait }), /worktree is locked/);
  const refusal = new Error(`Worktree contents changed: ${path.join(worktree, "EPERM")}`);
  const refuse = () => { throw refusal; };
  assert.throws(() => retireWorktree({ repo, worktree, remove: refuse, wait }), error => error === refusal);
  assert.deepEqual(delays, []);
  const cause = Object.assign(new Error("busy"), { code: "EPERM" });
  const remove = () => { throw cause; };
  assert.throws(() => retireWorktree({ repo, worktree, remove, wait }), error => {
    assert.equal(error.cause, cause);
    assert.ok(error.message.includes(worktree));
    assert.match(error.message, /5 attempts.*EPERM.*busy/);
    return true;
  });
  assert.deepEqual(delays, [50, 100, 200, 400]);
  assert.equal(git(worktree, "branch", "--show-current"), "topic");
});

test("retire refuses new files in a deregistered checkout", async t => {
  const { retireWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  const { repo, worktree } = fixture(t);
  git(repo, "worktree", "add", "-b", "topic", worktree);
  const extra = path.join(worktree, "EPERM");
  const delays = [];
  const remove = () => {
    deregister(repo, worktree);
    fs.writeFileSync(extra, "keep");
    throw Object.assign(new Error("Git failed"), { code: "EACCES" });
  };
  assert.throws(() => retireWorktree({ repo, worktree, remove, wait: ms => delays.push(ms) }), /contents changed/);
  assert.deepEqual(delays, [50]);
  assert.equal(fs.readFileSync(extra, "utf8"), "keep");
  assert.equal(git(repo, "branch", "--list", "topic"), "topic");
});

test("retire leaves a replacement directory at the deregistered path intact", async t => {
  const { retireWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  const { repo, worktree } = fixture(t);
  git(repo, "worktree", "add", "-b", "topic", worktree);
  const remove = () => {
    fs.renameSync(worktree, worktree + "-original");
    git(repo, "worktree", "prune", "--expire=now");
    fs.mkdirSync(worktree);
    throw Object.assign(new Error("Git failed"), { code: "EACCES" });
  };
  assert.throws(() => retireWorktree({ repo, worktree, remove, wait() {} }), /root changed/);
  assert.ok(fs.statSync(worktree).isDirectory());
  assert.equal(git(repo, "branch", "--list", "topic"), "topic");
});

test("retirement stops on unlink refusal or a surviving link", async t => {
  const { repo, worktree, link, manifest } = fixture(t);
  const { createWorktree, retireWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  createWorktree({ repo, worktree, branch: "topic" });
  const refused = () => { throw new Error("unlink refused"); };
  assert.throws(() => retireWorktree({ repo, worktree, unlink: refused }), /unlink refused/);
  assert.throws(() => retireWorktree({ repo, worktree, unlink: () => {} }), /still exists/);
  assert.equal(fs.lstatSync(link).isSymbolicLink(), true);
  assert.equal(git(worktree, "branch", "--show-current"), "topic");
  assert.equal(fs.readFileSync(manifest, "utf8"), yamlPackage);
});

const currentSpec = (repo, capability) => path.join(repo, "openspec", "specs", capability, "spec.md");
const metadata = capability => `---\nmetadata_version: 1\nartifact: spec\ncapability: ${capability}\n---\n`;
const requirements = "## Requirements\n\n### Requirement: Fixture\n\nThe system SHALL keep the fixture.\n\n"
  + "#### Scenario: Fixture exists\n\n- **WHEN** validation runs\n- **THEN** the fixture remains\n";

function spec(repo, capability, source) {
  const file = currentSpec(repo, capability);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, source);
  return file;
}

test("archive CLI repairs a new current spec and preserves existing frontmatter byte for byte", t => {
  const { repo } = fixture(t);
  const existing = capability => metadata(capability) + "# Existing Specification\n\n"
    + "## Purpose\n\nPreserve the current fixture capability.\n\n";
  spec(repo, "existing", existing("existing") + requirements);
  git(repo, "add", "openspec");
  commit(repo);
  const modifiedContent = existing("existing") + requirements + "\nAdditional text.\n";
  const modified = spec(repo, "existing", modifiedContent);
  const fresh = spec(repo, "promoted", "# Promoted Specification\n\n" + requirements);
  const native = spec(repo, "native", metadata("native") + "# Native Specification\n\n## Purpose\n\n"
    + "TBD - created by archiving change add-fixture. Update Purpose after archive.\n\n" + requirements);
  const result = JSON.parse(run(repo, process.execPath, archiveCli, "--repo", repo,
    "--change-id", "add-fixture", "--skip-openspec-cli", "--json"));
  assert.deepEqual(result.repaired, ["openspec/specs/native/spec.md", "openspec/specs/promoted/spec.md"]);
  const repaired = fs.readFileSync(fresh, "utf8");
  assert.ok(repaired.startsWith(metadata("promoted")));
  assert.match(repaired, /\n## Purpose\n\n[^\n]{50,}\n/);
  assert.ok(repaired.endsWith(requirements));
  assert.equal(fs.readFileSync(modified, "utf8"), modifiedContent);
  const repairedNative = fs.readFileSync(native, "utf8");
  assert.ok(repairedNative.startsWith(metadata("native")));
  assert.match(repairedNative, /\n## Purpose\n\n[^\n]{50,}\n/);
  assert.doesNotMatch(repairedNative, /TBD/);
});

test("archive accepts a lifecycle dependency link and rejects unrelated files", async t => {
  const { createWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  const { archiveChanges } = await import("../scripts/archive-change.mjs");
  const { repo, worktree, link } = fixture(t);
  const result = await createWorktree({ repo, worktree, branch: "topic", skipFf: true, linkNodeModules: true });
  assert.equal(result.linkedNodeModules, true);
  assert.ok(fs.lstatSync(link).isSymbolicLink());
  assert.equal(fs.realpathSync(link), fs.realpathSync(path.join(repo, "node_modules")));
  assert.equal(git(worktree, "status", "--porcelain", "--untracked-files=all"), "");
  spec(worktree, "promoted", "# Promoted Specification\n\n" + requirements);
  const archive = () => archiveChanges({ repo: worktree, changeIds: ["fixture"], skipOpenSpecCli: true });
  assert.deepEqual((await archive()).repaired, ["openspec/specs/promoted/spec.md"]);
  const report = path.join(path.dirname(worktree), "archive.json");
  const fd = fs.openSync(report, "wx");
  try {
    execFileSync(process.execPath, [archiveCli, "--repo", worktree, "--change-id", "fixture",
      "--skip-openspec-cli", "--json"], { cwd: worktree, stdio: ["ignore", fd, "pipe"] });
  } finally {
    fs.closeSync(fd);
  }
  assert.deepEqual(JSON.parse(fs.readFileSync(report, "utf8")), {
    ok: true, changeIds: ["fixture"], repaired: [], skippedOpenSpecCli: true, warnings: [],
  });
  fs.writeFileSync(path.join(worktree, "unrelated.txt"), "outside");
  await assert.rejects(archive, /Change outside openspec\/: unrelated\.txt/);
});

test("archive CLI defaults to the current checkout root", t => {
  const { repo } = fixture(t);
  const fresh = spec(repo, "promoted", "# Promoted Specification\n\n" + requirements);
  const result = JSON.parse(run(repo, process.execPath, archiveCli,
    "--change-id", "fixture", "--skip-openspec-cli", "--json"));
  assert.deepEqual(result.repaired, ["openspec/specs/promoted/spec.md"]);
  assert.ok(fs.readFileSync(fresh, "utf8").startsWith(metadata("promoted")));
});

test("archive rejects out-of-scope Git paths before and after the archive runner", async t => {
  const { repo } = fixture(t);
  const { archiveChanges } = await import("../scripts/archive-change.mjs");
  const outside = path.join(repo, "unexpected.txt");
  fs.writeFileSync(outside, "untracked");
  await assert.rejects(archiveChanges({
    repo, changeIds: ["fixture"], runOpenSpec: () => assert.fail("runner was called"),
  }), /outside openspec/);
  fs.unlinkSync(outside);
  fs.mkdirSync(path.join(repo, "openspec", "changes", "fixture"), { recursive: true });
  await assert.rejects(archiveChanges({
    repo, changeIds: ["fixture"], runOpenSpec: () => fs.writeFileSync(outside, "from runner"),
  }), /outside openspec/);
});

test("archive refuses oversized promoted specs before rewriting them", async t => {
  const { repo } = fixture(t);
  const { archiveChanges } = await import("../scripts/archive-change.mjs");
  const original = "# Oversized\n\n" + "é".repeat(50001);
  const file = spec(repo, "oversized", original);
  await assert.rejects(archiveChanges({ repo, changeIds: ["fixture"], skipOpenSpecCli: true }), /100000 bytes/);
  assert.equal(fs.readFileSync(file, "utf8"), original);
  const oversized = Buffer.alloc(100_001, 0xff);
  fs.writeFileSync(file, oversized);
  await assert.rejects(archiveChanges({ repo, changeIds: ["fixture"], skipOpenSpecCli: true }), /100000 bytes/);
  assert.deepEqual(fs.readFileSync(file), oversized);
});

test("archive bounds short reads even when the promoted file grows after opening", async t => {
  const { repo } = fixture(t);
  const { readPromotedSpec } = await import("../scripts/archive-change.mjs");
  const file = spec(repo, "growing", "# Small");
  let total = 0;
  let closed = false;
  const io = {
    openSync(name, flags) {
      assert.equal(flags, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0) | (fs.constants.O_NONBLOCK || 0));
      return fs.openSync(name, flags);
    },
    fstatSync: fs.fstatSync,
    readSync(fd, bytes, offset, length, position) {
      if (!total) fs.appendFileSync(file, Buffer.alloc(200_000));
      const count = fs.readSync(fd, bytes, offset, Math.min(8192, length), position);
      total += count;
      return count;
    },
    closeSync(fd) {
      fs.closeSync(fd);
      closed = true;
    },
  };
  assert.throws(() => readPromotedSpec(file, "growing", io), /100000 bytes/);
  assert.equal(total, 100_001);
  assert.equal(closed, true);
});

test("archive refuses linked promoted specs without changing the target", async t => {
  const { repo } = fixture(t);
  const { archiveChanges, readPromotedSpec } = await import("../scripts/archive-change.mjs");
  const file = spec(repo, "linked", "# Untouched");
  const target = path.join(repo, "openspec", "target.md");
  fs.renameSync(file, target);
  try {
    fs.symlinkSync(target, file, "file");
  } catch (error) {
    if (process.platform === "win32" && error.code === "EPERM") return t.skip("Symlink creation unavailable");
    throw error;
  }
  assert.throws(() => readPromotedSpec(file, "linked"), /linked path/);
  await assert.rejects(archiveChanges({ repo, changeIds: ["fixture"], skipOpenSpecCli: true }), /linked path/);
  assert.equal(fs.readFileSync(target, "utf8"), "# Untouched");
});

test("archive measures raw UTF-8 boundaries and rejects metadata growth before writing", async t => {
  const { archiveChanges } = await import("../scripts/archive-change.mjs");
  const { repo } = fixture(t);
  const valid = (capability, size) => {
    const prefix = metadata(capability) + "# Existing Specification\n\n## Purpose\n\nKeep this fixture.\n\n" + requirements;
    return prefix + " ".repeat(size - Buffer.byteLength(prefix, "utf8"));
  };
  spec(repo, "below-warning", valid("below-warning", 44_999));
  const archive = () => archiveChanges({ repo, changeIds: ["fixture"], skipOpenSpecCli: true });
  assert.deepEqual((await archive()).warnings, []);
  const warningFile = spec(repo, "warning-boundary", valid("warning-boundary", 45_000));
  const maximumFile = spec(repo, "maximum-boundary", valid("maximum-boundary", 100_000));
  const text = spawnSync(process.execPath, [archiveCli, "--repo", repo, "--change-id", "fixture",
    "--skip-openspec-cli"], { encoding: "utf8" });
  assert.equal(text.status, 0, text.stderr);
  const warnings = text.stderr.trim().split("\n");
  assert.equal(warnings.length, 2);
  assert.ok(warnings.some(line => line.includes("warning-boundary/spec.md: 45000 UTF-8 bytes")));
  assert.ok(warnings.some(line => line.includes("maximum-boundary/spec.md: 100000 UTF-8 bytes")));
  assert.ok(warnings.includes("openspec/specs/warning-boundary/spec.md: 45000 UTF-8 bytes " +
    "(headroom warning at 45000); consider splitting the capability by domain"));
  assert.equal(fs.statSync(warningFile).size, 45_000);
  assert.equal(fs.statSync(maximumFile).size, 100_000);

  const capability = "one-byte-over";
  const header = metadata(capability);
  const body = valid(capability, 100_001).slice(header.length);
  assert.equal(Buffer.byteLength(header + body), 100_001);
  const oneOver = spec(repo, capability, body);
  await assert.rejects(archive(), /one-byte-over\/spec\.md exceeds 100000 bytes with metadata/);
  assert.equal(fs.readFileSync(oneOver, "utf8"), body);
  fs.unlinkSync(oneOver);

  const overflow = "# Missing Metadata\n\n" + "x".repeat(99_980);
  const overflowFile = spec(repo, "metadata-overflow", overflow);
  await assert.rejects(archiveChanges({ repo, changeIds: ["fixture"], skipOpenSpecCli: true }), /100000 bytes with metadata/);
  assert.equal(fs.readFileSync(overflowFile, "utf8"), overflow);
});

test("archive reports UTF-8 spec headroom only after validation and keeps JSON stderr clean", t => {
  const { repo } = fixture(t);
  const file = spec(repo, "promoted", "# Promoted Specification\n\n" + "é".repeat(23001));
  const json = spawnSync(process.execPath, [archiveCli, "--repo", repo, "--change-id", "fixture",
    "--skip-openspec-cli", "--json"], { encoding: "utf8" });
  assert.equal(json.status, 0, json.stderr);
  assert.equal(json.stderr, "");
  const report = JSON.parse(json.stdout);
  assert.equal(report.warnings.length, 1);
  assert.equal(report.warnings[0].spec, "openspec/specs/promoted/spec.md");
  assert.ok(report.warnings[0].bytes >= 45000 && report.warnings[0].bytes < 100000);

  const { repo: invalidRepo } = fixture(t);
  const invalid = spec(invalidRepo, "mismatch", metadata("different") + "# Existing\n\n" + "x".repeat(45000));
  git(invalidRepo, "add", "openspec");
  commit(invalidRepo);
  fs.appendFileSync(invalid, "\nTouched after the base commit.\n");
  const failed = spawnSync(process.execPath, [archiveCli, "--repo", invalidRepo, "--change-id", "fixture",
    "--skip-openspec-cli", "--json"], { encoding: "utf8" });
  assert.equal(failed.status, 1);
  assert.equal(failed.stdout, "");
  const failure = JSON.parse(failed.stderr);
  assert.deepEqual(Object.keys(failure).sort(), ["error", "ok"]);
  assert.equal(failure.ok, false);
  assert.match(failure.error, /metadata|capability/iu);
  assert.ok(fs.existsSync(invalid));
  assert.ok(fs.readFileSync(file, "utf8").includes("é"));
});

function boundFixture(t) {
  const { repo, worktree } = fixture(t);
  const local = path.join(repo, "openspec", ".local");
  const store = path.join(path.dirname(repo), "external store");
  fs.mkdirSync(store);
  fs.mkdirSync(local, { recursive: true });
  const file = path.join(local, "store-checkout.yaml");
  const binding = { version: 1, store: "team", path: store, project: repo };
  fs.writeFileSync(path.join(local, ".gitignore"), "*\n");
  fs.writeFileSync(file, JSON.stringify(binding));
  const create = () => lifecycle(repo, worktree, "create", "--branch", "topic", "--no-link-node-modules");
  return { repo, worktree, store, binding, file, create };
}

test("dedicated store accepts equivalent project spelling and retires without the store", t => {
  const { repo, worktree, store, binding, file, create } = boundFixture(t);
  const project = process.platform === "win32"
    ? repo.replaceAll("\\", "/").replace(/^\w:/, drive => drive.toLowerCase())
    : repo + "/.";
  fs.writeFileSync(file, JSON.stringify({ ...binding, project }));
  assert.equal(create().propagatedStoreBinding, true);
  fs.rmdirSync(store);
  assert.equal(lifecycle(repo, worktree, "retire").ok, true);
  assert.equal(fs.existsSync(worktree), false);
});

test("failed Git removal restores the exact local store files", async t => {
  const { retireWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  const { repo, worktree, create } = boundFixture(t);
  create();
  const local = path.join(worktree, "openspec", ".local");
  const files = ["store-checkout.yaml", ".gitignore"].map(name => path.join(local, name));
  fs.appendFileSync(files[0], "# preserve this comment\n");
  const bytes = files.map(file => fs.readFileSync(file));
  await assert.rejects(retireWorktree({ repo, worktree, remove() {
    for (const file of files) assert.equal(fs.existsSync(file), false);
    throw new Error("simulated Git refusal");
  } }), /simulated Git refusal/);
  assert.deepEqual(files.map(file => fs.readFileSync(file)), bytes);
  assert.equal(lifecycle(repo, worktree, "retire").ok, true);
});

test("failed store propagation rolls back the new checkout and branch", async t => {
  const { createWorktree } = await import("../scripts/worktree-lifecycle.mjs");
  const { repo, worktree } = boundFixture(t);
  const mkdir = fs.mkdirSync;
  try {
    fs.mkdirSync = (directory, ...args) => {
      if (directory === path.join(worktree, "openspec", ".local")) throw new Error("binding mkdir failed");
      return mkdir(directory, ...args);
    };
    syncBuiltinESMExports();
    await assert.rejects(createWorktree({ repo, worktree, branch: "topic", linkNodeModules: false }),
      /binding mkdir failed/);
  } finally {
    fs.mkdirSync = mkdir;
    syncBuiltinESMExports();
  }
  assert.equal(fs.existsSync(worktree), false);
  assert.equal(git(repo, "branch", "--list", "topic"), "");
  assert.equal(git(repo, "worktree", "list", "--porcelain").match(/^worktree /gm).length, 1);
});

test("dedicated store follows the linked project and retirement preserves foreign state", async t => {
  const { parse } = await import("yaml");
  const { repo, worktree, store, binding, file, create } = boundFixture(t);
  assert.equal(create().propagatedStoreBinding, true);
  const local = path.join(worktree, "openspec", ".local");
  const linked = path.join(local, "store-checkout.yaml");
  const linkedBytes = fs.readFileSync(linked, "utf8");
  assert.deepEqual(parse(linkedBytes), { ...binding, project: fs.realpathSync.native(worktree) });
  assert.equal(fs.readFileSync(path.join(local, ".gitignore"), "utf8"), "*\n");
  assert.equal(git(worktree, "status", "--porcelain"), "");
  const retire = () => lifecycle(repo, worktree, "retire");
  const dirty = path.join(worktree, "unrelated");
  fs.writeFileSync(dirty, "pending");
  assert.throws(retire, /must be clean/);
  assert.equal(fs.readFileSync(linked, "utf8"), linkedBytes);
  assert.equal(fs.readFileSync(path.join(local, ".gitignore"), "utf8"), "*\n");
  fs.unlinkSync(dirty);
  const ignore = path.join(local, ".gitignore");
  fs.writeFileSync(ignore, "!\n");
  assert.throws(retire, /unexpected/i);
  fs.writeFileSync(ignore, "*\n");
  const keep = path.join(local, "keep");
  fs.writeFileSync(keep, "private");
  assert.throws(retire, /unexpected/i);
  assert.equal(fs.readFileSync(keep, "utf8"), "private");
  fs.unlinkSync(keep);
  fs.writeFileSync(linked, JSON.stringify(binding));
  assert.throws(retire, /project/i);
  fs.writeFileSync(linked, linkedBytes);
  git(worktree, "add", "-f", "openspec/.local/store-checkout.yaml");
  assert.throws(retire, /tracked/i);
  git(worktree, "reset", "--", "openspec/.local/store-checkout.yaml");
  assert.equal(retire().ok, true);
  assert.equal(fs.existsSync(worktree), false);
  assert.equal(fs.readFileSync(file, "utf8"), JSON.stringify(binding));
  assert.deepEqual(fs.readdirSync(store), []);
});

test("dedicated store rejects malformed, overlapping and linked sources before branch creation", t => {
  const { repo, worktree, store, binding, file, create } = boundFixture(t);
  const alias = path.join(path.dirname(repo), "alias");
  fs.symlinkSync(store, alias, process.platform === "win32" ? "junction" : "dir");
  for (const override of [{ store: " " }, { path: repo }, { path: path.dirname(worktree) },
    { path: alias }, { path: file }, { path: worktree }, { project: store }, { project: "" }]) {
    fs.writeFileSync(file, JSON.stringify({ ...binding, ...override }));
    assert.throws(create, /store|linked path/i);
  }
  fs.writeFileSync(file, "bad: [");
  assert.throws(create, /store|YAML/i);
  fs.unlinkSync(file);
  fs.symlinkSync(store, file, process.platform === "win32" ? "junction" : "dir");
  assert.throws(create, /linked path/i);
  fs.unlinkSync(file);
  fs.renameSync(path.dirname(file), path.join(repo, "saved"));
  fs.symlinkSync(path.join(repo, "saved"), path.dirname(file), process.platform === "win32" ? "junction" : "dir");
  assert.throws(create, /linked path/i);
  assert.equal(fs.existsSync(worktree), false);
  assert.equal(git(repo, "branch", "--list", "topic"), "");
});

function vendorConfig(adapter, event, entries) {
  if (adapter === "cursor") return { version: 1, hooks: { [event]: entries } };
  return { hooks: { [event]: entries.map(entry => ({ hooks: [{ type: "command", ...entry }] })) } };
}

function snapshot(hooks) {
  return finalizeHookConfig(Buffer.from(JSON.stringify({ schemaVersion: 1, hooks })));
}

for (const adapter of ["cursor", "claude", "codex"]) {
  test(`${adapter} accepts direct commands and diagnoses ambiguous or unsafe bindings`, () => {
    const load = (event, ...entries) => finalizeHookConfig(
      Buffer.from(JSON.stringify(vendorConfig(adapter, event, entries))), { hookAdapter: adapter });
    const command = { command: "node", timeout: 0.125 };
    const start = adapter === "cursor" ? "sessionStart" : "SessionStart";
    const stop = adapter === "cursor" ? "stop" : "Stop";
    assert.equal(load(start, command).stages.before_run.timeoutMs, 125);
    assert.equal(load(start, { ...command, timeout: 1.001 }).stages.before_run.timeoutMs, 1001);
    const stages = load(stop, command, { ...command, stage: "before_remove" }).stages;
    assert.equal(stages.after_run.source, `${adapter}:${stop}:0`);
    assert.equal(stages.before_remove.source, `${adapter}:${stop}:1`);
    assert.throws(() => load(start, command, command), error =>
      error.hook.code === "DUPLICATE_STAGE" && error.hook.source === `${adapter}:${start}:1`);
    for (const event of ["WorktreeCreate", "WorktreeRemove", "beforeShellExecution", "afterFileEdit"]) {
      assert.throws(() => load(event, command));
      assert.ok(load(event, { ...command, stage: "after_create" }).stages.after_create);
    }
    if (adapter !== "cursor") {
      const hooks = [{ type: "command", ...command }];
      for (const group of [{ matcher: "Bash", hooks }, { hooks: [] }]) {
        const config = { hooks: { [start]: [group] } };
        assert.throws(() => finalizeHookConfig(JSON.stringify(config), { hookAdapter: adapter }),
          { code: "INVALID_HOOK" });
      }
    }
    for (const patch of [{ type: "prompt" }, { command: "/opt/my tool" }, { command: "/opt/(tool)" },
      { command: "setsid" }, { command: "wscript.exe" }, { allowedEffects: [] },
      { command: "node run" }, { command: "a|b" }, { command: "/bin/bash" },
      { command: "env", args: ["sh"] }, { type: "agent" }, { matcher: "*" }, { prompt: "?" },
      { timeout: 301 }, { timeout: 0.0001 }, { strict: "yes" }, { allowedEffects: ["allow"] }]) {
      assert.throws(() => load(start, { ...command, ...patch }), error => error.hook.adapter === adapter);
    }
  });
}

const driveRoot = path.win32.parse("C:\\Work").root;

test("native APIs preserve literal executable paths and reject command strings and wrappers", () => {
  const config = command => ({ schemaVersion: 1, hooks: { before_run: [command] } });
  for (const command of [
    "/opt/My Shell Tools/tool",
    path.win32.join(driveRoot, "Program Files", "PowerShell 7", "tool.exe"),
    path.win32.join(driveRoot, "Program Files (x86)", "Tool", "tool.exe"),
    path.posix.join("/Users", "O'Brien", "bin", "node"),
    path.win32.join(driveRoot, "Foo - Bar", "node.exe"),
    path.win32.join(driveRoot, "Program Files", "My App", "my tool.exe"),
  ]) {
    assert.equal(validateHooks(config(command)).get("before_run").command, command);
    assert.equal(snapshot(config(command).hooks).stages.before_run.command, command);
  }
  for (const command of [
    "/bin/sh /tmp/evil.sh", "/bin/sh -c /bin/true", "node x", "/usr/bin/node x",
    "su", "doas", "setsid", "stdbuf", "rbash", "cscript", "wscript.exe", "mshta",
    "tool.vbs", "tool.wsf", "tool.com",
  ]) {
    assert.throws(() => validateHooks(config(command)), { code: "INVALID_HOOK" });
    assert.throws(() => snapshot(config(command).hooks), { code: "INVALID_HOOK" });
  }
  assert.throws(() => snapshot({ before_run: { command: "node", allowedEffects: [] } }),
    { code: "INVALID_HOOK" });
});

test("native snapshots retain validated bytes across edits and reject conflicting or forged inputs", t => {
  const { repo, worktree } = fixture(t);
  const hooksFile = path.join(path.dirname(repo), "hooks.json");
  const entry = { command: process.execPath, args: ["-e", 'console.log("original")'] };
  for (const patch of [{ source: " " }, { allowedEffects: ["other"] }, { args: ["\0"] },
    { command: "pwsh.exe" }, { command: "/bin/sh -c /bin/true" }, { command: "node x" }, { timeout: 1 }]) {
    assert.throws(() => snapshot({ before_run: { ...entry, ...patch } }));
  }
  fs.writeFileSync(hooksFile, JSON.stringify({ schemaVersion: 1, hooks: { before_run: entry, after_run: entry } }));
  const hooksSnapshot = finalizeHookConfig(fs.readFileSync(hooksFile));
  const binding = hooksSnapshot.stages.before_run;
  assert.equal(binding.source, "native:before_run");
  for (const item of [hooksSnapshot, hooksSnapshot.stages, binding, binding.args, binding.allowedEffects]) {
    assert.ok(Object.isFrozen(item));
  }
  lifecycle(repo, worktree, "create", "--branch", "topic");
  const options = { repo, worktree, hooksSnapshot, stage: "before_run" };
  fs.writeFileSync(hooksFile, "invalid");
  assert.equal(runWorktreeHook(options).stdout.trim(), "original");
  fs.unlinkSync(hooksFile);
  assert.equal(runWorktreeHook({ ...options, stage: "after_run" }).stdout.trim(), "original");
  assert.throws(() => runWorktreeHook({ ...options, hooksDigest: "0".repeat(64) }), /digest mismatch/i);
  assert.throws(() => runWorktreeHook({ ...options, hooksFile }), /conflict/i);
  assert.throws(() => runWorktreeHook({ ...options, hooksSnapshot: { ...hooksSnapshot } }), /snapshot/i);
});

test("CLI pins the committed worktree hook bytes across processes", t => {
  const { repo, worktree } = fixture(t);
  const file = "hooks.json";
  const marker = path.join(path.dirname(repo), "executed");
  const nodeCommand = /\s/.test(process.execPath) ? "node" : process.execPath;
  const config = script => {
    const entry = { command: nodeCommand, args: ["-e", script] };
    return JSON.stringify(vendorConfig("cursor", "stop", [entry, { ...entry, stage: "before_remove" }]));
  };
  const raw = config('console.log("control")') + "  ";
  fs.writeFileSync(path.join(repo, file), raw);
  git(repo, "add", file);
  commit(repo);
  const adapter = ["--hook-adapter", "cursor"];
  const create = args => lifecycle(repo, worktree, "create", "--branch", "topic", "--run-hooks",
    ...adapter, "--hooks-file", file, ...args);
  assert.throws(() => create(["--hooks-digest", "0".repeat(64)]), /digest/i);
  assert.equal(fs.existsSync(worktree), false);
  const { hooksDigest } = create([]);
  assert.equal(hooksDigest, createHash("sha256").update(raw).digest("hex"));
  const copy = path.join(worktree, file);
  const pinned = [...adapter, "--hooks-file", copy, "--hooks-digest", hooksDigest];
  const hook = () => lifecycle(repo, worktree, "hook", "--stage", "after_run", ...pinned);
  const control = hook();
  assert.equal(control.hooksDigest, hooksDigest);
  assert.equal(control.stdout.trim(), "control");
  fs.writeFileSync(copy, config(`require('fs').writeFileSync(${JSON.stringify(marker)}, 'edited')`));
  assert.throws(hook, /digest/i);
  assert.equal(fs.existsSync(marker), false);
  const retire = () => lifecycle(repo, worktree, "retire", "--run-hooks", ...pinned);
  assert.throws(retire, /digest mismatch/i);
  assert.equal(fs.existsSync(marker), false);
  assert.equal(fs.existsSync(worktree), true);
  fs.writeFileSync(copy, raw);
  assert.equal(retire().hooksDigest, hooksDigest);
});

const allowedEffects = ["observe", "annotate", "require_confirmation", "deny"];

test("Windows policy paths preserve drive and share boundaries across hosts", () => {
  const binding = { allowedEffects };
  const check = (entry, target) => evaluateHookVerdict({ denylist: [entry] }, undefined,
    { binding, targetPaths: [target] }).decision;
  assert.equal(check(driveRoot, "c:/work/file"), "deny");
  assert.equal(check("C:\\Work\\wt\\secrets", "c:\\work\\wt\\secrets\\a"), "deny");
  const share = "//server/share";
  const directory = path.win32.join(share, "dir");
  assert.equal(check(directory, share.toUpperCase() + "/dir/file"), "deny");
  assert.equal(check(directory, "/server/share/dir/file"), "allow");
  assert.equal(check(".", path.win32.join(driveRoot, "outside", "file").replaceAll("\\", "/")), "allow");
  assert.equal(check(".", share + "/file"), "allow");
  const worktree = "C:\\Work\\wt";
  assert.equal(hookPolicy(binding, "", { worktree, basePolicy: { denylist: [directory] },
    targetPaths: [share.toUpperCase() + "/dir/file"] }).decision, "deny");
  for (const entry of [driveRoot, "secrets"]) {
    assert.equal(hookPolicy(binding, "", { worktree, basePolicy: { denylist: [entry] },
      targetPaths: ["c:/WORK/wt/secrets/a"] }).decision, "deny");
  }
});

test("direct verdicts check both spellings of double-slash POSIX paths", () => {
  for (const [entry, target] of [
    ["/server/share", "//server/share/project"],
    ["//server/share", "/server/share/project"],
  ]) {
    const binding = { allowedEffects };
    const basePolicy = { denylist: [entry] };
    const targetPaths = [target];
    assert.equal(evaluateHookVerdict(basePolicy, undefined, { binding, targetPaths }).decision, "deny");
  }
});

test("POSIX worktrees collapse double slashes on either side of a path floor", {
  skip: process.platform === "win32",
}, () => {
  const check = (entry, target) => hookPolicy({ allowedEffects }, "", {
    worktree: "/server", basePolicy: { denylist: [entry] }, targetPaths: [target],
  }).decision;
  assert.equal(check("/server/share", "//server/share/project"), "deny");
  assert.equal(check("//server/share", "/server/share/project"), "deny");
  assert.equal(check("//server/share", "//server/share/project".toUpperCase()), "allow");
});

test("both policy APIs diagnose malformed inputs before applying path floors", () => {
  const worktree = process.cwd();
  for (const { basePolicy, targetPaths, binding = { allowedEffects } } of [
    ...[null, [], "allow", new Date()].map(basePolicy => ({ basePolicy })),
    ...[[], null, "observe", ["allow"]].map(allowedEffects => ({ binding: { allowedEffects } })),
    ...[null, "file", [42], ["a\0b"]].flatMap(paths => [
      { targetPaths: paths }, { basePolicy: { denylist: paths } },
      { basePolicy: { denylist: ["."], protectedPaths: paths } },
    ]),
  ]) {
    const invalid = error => error.hook?.code === "INVALID_HOOK";
    assert.throws(() => evaluateHookVerdict(basePolicy, undefined, { binding, targetPaths }), invalid);
    assert.throws(() => hookPolicy(binding, "", { worktree, basePolicy, targetPaths }), invalid);
  }
});

test("verdict matrix preserves normalized path floors and rejects undeclared effects", () => {
  const evaluate = (policy, effect, ...targetPaths) => evaluateHookVerdict(policy, { effect },
    { binding: { allowedEffects }, targetPaths });
  const decisions = ["allow", "require_confirmation", "deny"];
  for (const decision of decisions) {
    for (const effect of allowedEffects) {
      const expected = decisions[Math.max(decisions.indexOf(decision), decisions.indexOf(effect))];
      assert.deepEqual(evaluate({ decision }, effect), {
        decision: expected, tightened: expected !== decision, effect, annotations: [], reasons: [],
      });
    }
  }
  for (const entry of ["secrets/", "./secrets", "dir\\..\\secrets\\"]) {
    const policy = { decision: "allow", denylist: [entry] };
    assert.equal(evaluate(policy, "annotate", "./secrets/").decision, "deny");
    assert.equal(evaluate(policy, "require_confirmation", "secrets\\file").decision, "deny");
    assert.equal(evaluate(policy, "observe", "secrets2").decision, "allow");
    assert.equal(evaluate({ protectedPaths: [entry] }, "observe", "secrets/a").decision, "require_confirmation");
  }
  assert.equal(evaluate({ denylist: ["/"] }, "observe", "/file").decision, "deny");
  for (const effect of ["allow", "unknown", "deny"]) {
    assert.equal(evaluateHookVerdict({}, { effect }, { binding: { allowedEffects: ["annotate"] } }).decision, "deny");
  }
});

function outputHook(script, options = {}) {
  return snapshot({ after_run: { command: process.execPath, args: ["-e", script], allowedEffects, ...options } });
}

test("invokeHook and CLI stop on confirmation and denial with structured evidence", t => {
  const { repo, worktree } = fixture(t);
  lifecycle(repo, worktree, "create", "--branch", "topic");
  const hooksFile = path.join(path.dirname(repo), "verdict.json");
  for (const [effect, code] of [["deny", "HOOK_DENIED"], ["require_confirmation", "HOOK_CONFIRMATION_REQUIRED"]]) {
    const script = `console.log('log\\nWORKTREE_HOOK_VERDICT {"effect":"${effect}","reason":"guard"}')`;
    assert.throws(() => invokeHook(outputHook(script), "after_run", { worktree }), error =>
      error.code === code && error.hook.verdict.reasons.includes("guard"));
    fs.writeFileSync(hooksFile, JSON.stringify({ schemaVersion: 1, hooks: {
      after_run: { command: process.execPath, args: ["-e", script], allowedEffects },
    } }));
    assert.throws(() => lifecycle(repo, worktree, "hook", "--stage", "after_run", "--hooks-file", hooksFile),
      error => error.status === 1 && JSON.parse(error.stderr).hook.code === code);
  }
});

test("malformed policy inputs prevent hook execution", t => {
  const { repo: worktree } = fixture(t);
  const marker = path.join(worktree, "executed");
  const hook = outputHook('require("node:fs").writeFileSync("executed", "")');
  for (const context of [{ basePolicy: { denylist: "secrets" } }, { targetPaths: "file" }]) {
    assert.throws(() => invokeHook(hook, "after_run", { worktree, ...context }), { code: "INVALID_HOOK" });
    assert.equal(fs.existsSync(marker), false);
  }
  invokeHook(hook, "after_run", { worktree });
  assert.equal(fs.existsSync(marker), true);
});

test("optional verdicts preserve worktree-relative guards and only tolerate missing or malformed JSON", t => {
  const { repo: worktree } = fixture(t);
  const invoke = (script, options, context) =>
    invokeHook(outputHook(script, options), "after_run", { worktree, ...context });
  for (const script of ["", "console.log('bad')"]) {
    assert.equal(invoke(script).verdict.decision, "allow");
    assert.throws(() => invoke(script, { strict: true }), { code: "HOOK_DENIED" });
    assert.throws(() => invoke(script, {}, { basePolicy: { protectedPaths: ["./"] } }),
      { code: "HOOK_CONFIRMATION_REQUIRED" });
    assert.throws(() => invoke(script, {}, { basePolicy: { denylist: ["secrets/"] }, targetPaths: ["./secrets\\x"] }),
      { code: "HOOK_DENIED" });
  }
  for (const output of ["null", "[]", "{}", '{"effect":"allow"}', '{"effect":"deny","targetPaths":[]}',
    '{"effect":"observe","annotations":[1]}', '{"effect":"observe","targetPaths":[]}', '{"effect":"unknown"}']) {
    assert.throws(() => invoke(`console.log('${output}')`), { code: "HOOK_DENIED" });
  }
  const boundary = "process.stdout.write(JSON.stringify({effect:'observe'}).padEnd(16384))";
  assert.equal(invoke(boundary, { strict: true }).verdict.decision, "allow");
  assert.throws(() => invoke("console.log('x'.repeat(16384))"), { code: "HOOK_DENIED" });
  const script = 'console.log(\'{"effect":"annotate","annotations":["ok"]}\')';
  assert.deepEqual(invoke(script).verdict.annotations, ["ok"]);
  assert.throws(() => invoke(script, { allowedEffects: ["deny"] }), { code: "HOOK_DENIED" });
  assert.equal(invoke(script, { allowedEffects: ["observe"], strict: true }).verdict, undefined);
});

test("hook execution failures always stop before optional verdict handling", t => {
  const { repo: worktree } = fixture(t);
  for (const strict of [false, true]) {
    const fail = (script, options = {}) => invokeHook(outputHook(script, { strict, ...options }), "after_run", { worktree });
    assert.throws(() => fail("", { command: "missing-hook-fixture-1151" }), /ENOENT/);
    assert.throws(() => fail("setTimeout(() => {}, 5000)", { timeoutMs: 20 }), /ETIMEDOUT/);
    assert.throws(() => fail("process.exit(3)"), /exit 3/);
    assert.throws(() => fail("process.stdout.write('a'.repeat(3000000))"), /ENOBUFS/);
    if (process.platform !== "win32") assert.throws(() => fail("process.kill(process.pid, 'SIGTERM')"), /SIGTERM/);
  }
});
