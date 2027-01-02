import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync,
  rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import * as delivery from "../skills/software-development/openspec-delivery/scripts/agent-configuration.mjs";
import * as review from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-configuration.mjs";
import { finishScratch, pruneRecords, repositoryRecords } from "../skills/software-development/openspec-delivery/scripts/records-maintenance.mjs";
import { captureGateBundle, captureGates } from "../skills/software-development/openspec-delivery/scripts/evidence-cli.mjs";
import { sha256, stableJson } from "../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs";

test("wiki records agree across private identities, canonical vaults and isolated Supervisor dispatch", async t => {
  const { exampleId, privateFixtureDirectory, scratch, skills, loadWiki } = await import("./delivery-operations-fixture.mjs");
  const { wikiRecords, selfRecords } = await loadWiki("local-config");
  const { admissionRoots, legacyAbsence } = await loadWiki("wiki-contribution-intake");
  const { checkIssueIntakeAdmission } = await loadWiki("wiki-issue-intake");
  const { cpSync, renameSync } = await import("node:fs");
  const installed = await scratch(t);
  cpSync(new URL("release-train-supervisor/scripts", skills), installed, { recursive: true });
  const { pathToFileURL } = await import("node:url");
  const { nativePathKey: supervisorKey, verifyPlanningTransport } = await import(pathToFileURL(path.join(installed, "driver-prompt.mjs")));
  const original = process.env;
  const home = privateFixtureDirectory(await scratch(t));
  process.env = { ...original, XDG_STATE_HOME: home, XDG_CONFIG_HOME: path.join(home, "cfg") };
  t.after(() => { process.env = original; });
  for (const key of ["RECORDS_ROOT", "OPENSPEC_DELIVERY_RECORDS_ROOT", "OPENSPEC_DELIVERY_CONFIG_ROOT"]) delete process.env[key];
  const base = path.join(home, "openspec-delivery");
  const legacy = path.join(base, "wiki");
  const expected = path.join(base, "wiki-998b4bc20326");
  const explicit = privateFixtureDirectory(await scratch(t));
  let vault = path.join(home, "original");
  mkdirSync(path.join(vault, "projects/wiki"), { recursive: true });
  mkdirSync(path.join(vault, "_meta"));
  const profile = path.join(vault, "projects/wiki/PROJECT.md");
  writeFileSync(profile, "---\ntype: project\n---\n");
  const local = fields => writeFileSync(path.join(vault, "_meta/local.md"), "---\n" + fields + "\n---\n", { mode: 0o600 });
  const brief = { change_id: exampleId, slug: "maintenance" };
  const dispatch = (extra = {}) => verifyPlanningTransport("ordinary", {
    change: exampleId, project: "wiki", vault, openspec_mode: "none", ...extra,
  });
  assert.throws(() => dispatch({ vault: undefined }), /vault/);
  assert.throws(() => dispatch({ vault: home }));
  const { nativePathKey } = await loadWiki("lib");
  assert.equal(wikiRecords(vault).root, path.join(base, "wiki-" + sha256(nativePathKey(vault)).slice(0, 12)));
  const vector = win("c:/Users/Alice");
  for (const key of [nativePathKey, supervisorKey]) {
    assert.equal(key(vector, path.win32), win("C:/Users/Alice"));
    assert.equal(sha256(key(vector, path.win32)).slice(0, 12), "b75f6c27cdd2");
  }
  assert.throws(() => dispatch(), /Missing active/);
  const laneFile = lane => {
    const dir = path.join(vault, "projects/wiki/briefs", lane);
    mkdirSync(dir, { recursive: true });
    return path.join(dir, exampleId + ".md");
  };
  const header = "---\ntype: brief\nproject: wiki\nslug: pin-note\nchange_id: " + exampleId + "\nlane: now\nstatus: brief\n";
  for (const invalid of [header.replace("wiki", "other"), header.replace("now", "later"),
    header.replace(exampleId, "another"), header + "source_ref: \n", header + "github_issue: invalid\n",
    header + "project: wiki\n", header + "broken\n"]) {
    writeFileSync(laneFile("now"), invalid + "---\n");
    assert.throws(() => dispatch());
  }
  writeFileSync(laneFile("now"), header + "---\n");
  dispatch();
  const wrong = await scratch(t);
  mkdirSync(path.join(wrong, "projects/wiki"), { recursive: true });
  writeFileSync(path.join(wrong, "projects/wiki/PROJECT.md"), "---\ntype: project\n---\n");
  assert.throws(() => dispatch({ vault: wrong }), /Missing active/);
  writeFileSync(laneFile("next"), header.replace("now", "next") + "---\n");
  assert.throws(() => dispatch(), /Unverified wiki brief/);
  rmSync(laneFile("next"));
  const link = path.join(home, "linked-records");
  symlinkSync(explicit, link, process.platform === "win32" ? "junction" : "dir");
  const bind = row => local("projects: " + JSON.stringify(row ? [{ project_key: "wiki", ...row }] : []));
  for (const pair of ["row-cli", "row-env", "cli-env"]) {
    for (const second of [explicit + path.sep, link, home]) {
      bind(pair.startsWith("row") ? { records_root: explicit } : null);
      const recordsRoot = pair === "row-cli" ? second : pair === "cli-env" ? explicit : undefined;
      if (pair.endsWith("env")) process.env.RECORDS_ROOT = second;
      for (const resolve of [() => wikiRecords(vault, recordsRoot), () => dispatch({ recordsRoot })]) {
        if (second === home) assert.throws(resolve, /records-root-ambiguous/);
        else if (second === link) assert.throws(resolve, /Symbolic link|Unverified records ancestor/);
        else resolve();
      }
      delete process.env.RECORDS_ROOT;
    }
  }
  const { fleetStatus } = await loadWiki("wiki-fleet-status");
  mkdirSync(path.join(vault, "scripts"));
  writeFileSync(path.join(vault, "scripts/wiki.mjs"), "");
  writeFileSync(profile, "---\ntype: project\nrepo: team/self\n---\n");
  const full = { repository: "team/self", project_path: "projects/wiki", repository_root: wrong, records_root: explicit };
  const observe = () => fleetStatus(["--vault", vault]).wikis[0]?.projects[0]?.inbox.pending_notes;
  bind(full);
  assert.equal(wikiRecords(vault).root, explicit);
  dispatch();
  assert.equal(observe(), 0);
  for (const invalid of [{ repository_root: vault }, { repository_root: undefined }, { repository_root: link },
    { repository_root: "relative" }, { repository_root: path.join(home, "missing") },
    { repository_root: undefined, [process.platform === "win32" ? "repository_root_linux" : "repository_root_win32"]: wrong },
    { project_path: "projects/other" }, { repository: "team/other" }, { hermes_profile: "default" }, { extra: "unsupported" }]) {
    bind({ ...full, ...invalid });
    assert.throws(() => wikiRecords(vault));
    assert.throws(() => dispatch());
    assert.equal(observe() ?? null, null);
  }
  bind(null);
  await t.test("wiki dispatch requires ignored and untracked private settings in a Git vault", async t => {
    const { gitIn } = await import("./delivery-operations-fixture.mjs");
    const checkout = await scratch(t);
    cpSync(vault, checkout, { recursive: true });
    gitIn(checkout, "init", "-qb", "main");
    const ignore = path.join(checkout, ".gitignore");
    const verify = () => dispatch({ vault: checkout });
    writeFileSync(ignore, "/_meta/local.md\n");
    verify();
    writeFileSync(ignore, "!/_meta/local.md\n");
    assert.throws(verify, /Unverified private settings/);
    gitIn(checkout, "add", "--", "_meta/local.md");
    writeFileSync(ignore, "/_meta/local.md\n");
    assert.throws(verify, /Unverified private settings/);
  });
  const alias = path.join(home, "alias");
  symlinkSync(vault, alias, process.platform === "win32" ? "junction" : "dir");
  assert.deepEqual(wikiRecords(alias), wikiRecords(vault));
  for (const id of ["", "UPPER", "a".repeat(65)]) {
    local("projects: []\nvault_id: " + id);
    assert.throws(() => wikiRecords(vault));
    assert.throws(() => dispatch());
  }
  for (const identity of ["", "\nvault_id: alpha-01"]) {
    local("projects: []" + identity);
    for (const key of ["recordsRoot", "RECORDS_ROOT", "OPENSPEC_DELIVERY_RECORDS_ROOT"]) {
      const options = key === "recordsRoot" ? { recordsRoot: explicit } : {};
      if (key !== "recordsRoot") process.env[key] = explicit;
      assert.equal(admissionRoots("wiki", options, vault).recordsRoot, explicit);
      legacyAbsence(vault, "wiki", brief, options);
      dispatch(options);
      assert.throws(() => admissionRoots("wiki", { ...options, "records-root": home }, vault), /records-root-ambiguous/);
      if (key !== "recordsRoot") delete process.env[key];
    }
  }
  assert.equal(wikiRecords(vault).root, expected);
  renameSync(vault, path.join(home, "moved"));
  vault = path.join(home, "moved");
  assert.equal(wikiRecords(vault).root, expected);
  dispatch();
  const decision = root => {
    const dir = path.join(root, "intake/decisions");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    for (const folder of [root, path.dirname(dir), dir]) privateFixtureDirectory(folder);
    const file = path.join(dir, exampleId + ".json");
    writeFileSync(file, JSON.stringify({ project: "wiki", change_id: exampleId, status: "revoked", source_ref: "report" }));
    return file;
  };
  const scopedFile = decision(expected);
  assert.throws(() => dispatch(), /Missing intake markers/);
  assert.throws(() => legacyAbsence(vault, "wiki", brief, {}), /Missing intake markers/);
  rmSync(scopedFile);
  renameSync(path.join(expected, "intake"), path.join(home, "retained"));
  const file = decision(legacy);
  assert.throws(() => dispatch(), /Missing intake markers/);
  assert.equal(checkIssueIntakeAdmission(vault, "wiki", brief), "intake-review-required");
  assert.throws(() => legacyAbsence(vault, "wiki", brief, {}), /Missing intake markers/);
  const other = "other-" + exampleId.slice(-26);
  writeFileSync(file, JSON.stringify({ project: "wiki", change_id: other, status: "revoked", source_ref: "report" }));
  const unrelated = path.join(path.dirname(file), other + ".json");
  renameSync(file, unrelated);
  dispatch();
  legacyAbsence(vault, "wiki", brief, {});
  const previous = readFileSync(unrelated);
  writeFileSync(unrelated, "{");
  assert.throws(() => dispatch());
  assert.throws(() => legacyAbsence(vault, "wiki", brief, {}));
  writeFileSync(unrelated, previous);
  if (process.platform !== "win32") {
    chmodSync(unrelated, 0);
    try {
      assert.throws(() => dispatch());
      assert.throws(() => legacyAbsence(vault, "wiki", brief, {}));
    } finally { chmodSync(unrelated, 0o600); }
  }
  writeFileSync(laneFile("now"), header + "source_ref: report\n---\n");
  assert.throws(() => dispatch({ brief: { source_ref: "different" } }), /Conflicting wiki source/);
  assert.throws(() => dispatch({ brief: { source_ref: "report" } }), /Missing intake markers/);
  writeFileSync(laneFile("now"), header + "---\n");
  assert.throws(() => legacyAbsence(vault, "wiki", { ...brief, source_ref: "report" }, {}), /Missing intake markers/);
  local("projects: " + JSON.stringify([{ project_key: "wiki", records_root: legacy }]));
  assert.equal(admissionRoots("wiki", {}, vault).recordsRoot, legacy);
  assert.throws(() => dispatch({ recordsRoot: explicit }), /records-root-ambiguous/);
  const cfg = path.join(process.env.XDG_CONFIG_HOME, "openspec-delivery/wiki");
  mkdirSync(cfg, { recursive: true, mode: 0o700 });
  privateFixtureDirectory(cfg);
  writeFileSync(path.join(cfg, "intake-runtime.json"), JSON.stringify({ project: "wiki", vault, recordsRoot: legacy }));
  dispatch();
  legacyAbsence(vault, "wiki", brief, {});
  writeFileSync(file, "{");
  assert.throws(() => dispatch());
  assert.throws(() => legacyAbsence(vault, "wiki", brief, {}));
  for (const platform of ["linux", "win32", "darwin"]) {
    const windows = platform === "win32";
    const paths = windows ? path.win32 : path.posix;
    const targetHome = windows ? win("C:/Users/Alice") : platform === process.platform ? home : fixture.home;
    const context = { paths, platform, windows, home: targetHome, absolute: v => Boolean(v && paths.isAbsolute(v)), get: () => undefined };
    const resolve = (row, settings) => selfRecords(targetHome, { type: "project" }, row ? [{ project_key: "wiki", ...row }] : [],
      { vault_id: "alpha-01", ...settings }, context).root;
    assert.equal(resolve(), paths.join(targetHome, windows ? "AppData/Local" : ".local/state",
      "openspec-delivery/wiki-998b4bc20326", windows ? "state" : ""));
    const native = paths.join(targetHome, "native");
    assert.equal(resolve({ records_root: targetHome, ["records_root_" + platform]: native }), native);
    assert.equal(resolve(null, { wiki_records_root: targetHome, ["wiki_records_root_" + platform]: native }), native);
    assert.equal(resolve({ records_root: targetHome }, { wiki_records_root: native }), targetHome);
    assert.throws(() => resolve({ records_root: home, ["records_root_" + platform]: "" }));
    assert.throws(() => resolve({ [windows ? "records_root_linux" : "records_root_win32"]: native }, { wiki_records_root: home }));
  }
});

test("wiki runtime and admission use the same vault without hiding legacy holds", async t => {
  const { boot, gitIn, loadWiki, privateFixtureDirectory, scratch, run, read } = await import("./delivery-operations-fixture.mjs");
  const { initVault } = await loadWiki("scaffold");
  const { briefNew, briefMove } = await loadWiki("wiki-briefs");
  const { checkVault, doctor } = await loadWiki("wiki-check");
  const { runGrooming } = await loadWiki("wiki-brief-grooming");
  const { wikiRecords } = await loadWiki("local-config");
  const original = process.env;
  const home = await scratch(t);
  process.env = { ...original, XDG_STATE_HOME: home, XDG_CONFIG_HOME: path.join(home, "cfg") };
  t.after(() => { process.env = original; });
  for (const key of ["RECORDS_ROOT", "OPENSPEC_DELIVERY_RECORDS_ROOT", "OPENSPEC_DELIVERY_CONFIG_ROOT"]) delete process.env[key];
  const vault = await scratch(t);
  gitIn(vault, "init", "-qb", "main");
  boot(initVault, vault);
  const project = "wiki";
  const change = briefNew(vault, { project, title: "Ordinary", slug: "maintenance", lane: "later" });
  const values = { project, "change-id": change };
  const pathToBrief = "projects/wiki/briefs/later/" + change + ".md";
  const before = await read(vault, pathToBrief);
  const { root, legacy } = wikiRecords(vault);
  mkdirSync(root, { recursive: true, mode: 0o700 });
  privateFixtureDirectory(root);
  const cli = path.join(vault, "scripts/wiki.mjs");
  run(process.execPath, [cli, "runtime-state", "--project", project, "--change-id", change],
    { input: JSON.stringify({ checks: "vault-only" }), stdio: ["pipe", "pipe", "pipe"] });
  assert.match(run(process.execPath, [cli, "view"]), /vault-only/);
  assert.match(await read(root, "changes/" + change + "/runtime-state.json"), /vault-only/);
  assert.equal(existsSync(legacy), false);
  const advisory = () => doctor(vault).checks.filter(check => check.name === "legacy-wiki-records-unattributed");
  assert.equal(advisory().length, 0);
  const snapshots = path.join(legacy, "intake/snapshots");
  mkdirSync(snapshots, { recursive: true, mode: 0o700 });
  for (const dir of [legacy, path.dirname(snapshots), snapshots]) privateFixtureDirectory(dir);
  const { storeEvidence } = await loadWiki("wiki-contribution-intake");
  const { encode } = await loadWiki("wiki-contribution-verify");
  const evidence = encode({ schema_version: 1, kind: "manual", source_ref: "report", body_sha256: sha256("sample") });
  storeEvidence({ recordsRoot: legacy })(evidence, vault, project, change);
  assert.equal(advisory().length, 1);
  assert.ok(checkVault(vault).some(row => row.message === "Missing intake markers"));
  assert.throws(() => briefMove(vault, { ...values, lane: "next" }), /intake-review-required/);
  assert.throws(() => runGrooming(vault, { positionals: ["brief-reprioritize"], values: { ...values, priority: "1" } },
    ["project", "change-id", "priority"]), /Missing intake markers/);
  assert.equal(await read(vault, pathToBrief), before);
  if (process.platform !== "win32") {
    chmodSync(snapshots, 0o000);
    try { assert.throws(() => briefMove(vault, { ...values, lane: "now" }), /intake-review-required/); }
    finally { chmodSync(snapshots, 0o700); }
  }
});

const day = 86_400_000;
const win = (value) => value.replaceAll("/", "\\");
const fixture = { project: "demo", change: "sample", exists: () => false, home: "/home/alice", env: {} };

test("Wave-Train preflight honors private claim and decision roots without publishing records", async t => {
  const { privateFixtureDirectory, scratch } = await import("./delivery-operations-fixture.mjs");
  const { trainPreflight } = await import("../skills/delivery-operations/release-train-supervisor/scripts/wave-train.mjs");
  const root = await scratch(t);
  const claims = privateFixtureDirectory(await scratch(t));
  const decisions = privateFixtureDirectory(await scratch(t));
  const grant = { schema_version: 1, grant_id: "train", project: "app", issued_at_ms: Date.now(),
    expires_at_ms: Date.now() + day, max_waves: 1, max_wall_hours: 1, pause_file: "wave-train.pause",
    auto_promote_loop_improvements: false };
  const inspect = async (extra, recordsRoot = claims, ambient = claims) => {
    const bytes = JSON.stringify({ ...grant, ...extra });
    const file = path.join(claims, "grant.json");
    writeFileSync(file, bytes);
    const report = await trainPreflight({ project: "app", root, recordsRoot, ambient });
    assert.equal(readFileSync(file, "utf8"), bytes);
    assert.equal(readdirSync(decisions).length, 0);
    assert.ok(!JSON.stringify(report).includes(claims));
    return report.checks[2].status;
  };
  assert.equal(await inspect({}), "pass");
  assert.equal(await inspect({}, claims, claims + path.sep + "."), "pass");
  assert.equal(await inspect({}, claims, decisions), "fail");
  assert.equal(await inspect({ project: "other" }), "fail");
  assert.equal(await inspect({ issued_at_ms: 0, expires_at_ms: 1 }), "fail");
  assert.equal(await inspect({ requirePinnedDecisionRoot: true }), "fail");
  assert.equal(await inspect({ decisionRecordsRoot: decisions }), "fail");
  const pinned = { ...grant, decisionRecordsRoot: decisions };
  writeFileSync(path.join(claims, "grant.json"), JSON.stringify(pinned));
  const report = await trainPreflight({ root, project: "app", ambient: claims });
  assert.equal(report.checks[2].status, "pass");
  if (process.platform !== "win32") {
    for (const mode of [0o755, 0o500]) {
      chmodSync(decisions, mode);
      try {
        const denied = await trainPreflight({ root, project: "app", ambient: claims });
        assert.equal(denied.checks[2].status, "fail");
        assert.match(denied.checks[2].remedy, /0700/);
      } finally {
        chmodSync(decisions, 0o700);
      }
    }
  }
  assert.deepEqual(readdirSync(claims), ["grant.json"]);
  writeFileSync(path.join(claims, grant.pause_file), "");
  assert.equal(await inspect({}), "fail");
});

test("delivery and review resolve identical Linux, macOS and independent Windows fallbacks", () => {
  for (const { resolveRecordsLayout } of [delivery, review]) {
    for (const platform of ["linux", "darwin"]) {
      const { hostConfig, records, worktrees, trash } = resolveRecordsLayout({ ...fixture, platform });
      assert.deepEqual([hostConfig, records, worktrees, trash], [
        "/home/alice/.config/openspec-delivery/demo/host.json", "/home/alice/.local/state/openspec-delivery/demo/changes/sample",
        "/home/alice/.cache/openspec-delivery/demo/worktrees", "/home/alice/.cache/openspec-delivery/demo/trash",
      ]);
    }
    const profile = win("C:/Users/Alice"), env = { USERPROFILE: profile };
    const local = win("C:/Users/Alice/AppData/Local");
    const windows = { ...fixture, platform: "win32", home: profile };
    for (const APPDATA of [undefined, win("D:/Alice/Roaming")]) {
      let prior;
      for (const LOCALAPPDATA of [undefined, local, win("D:/Alice/Local")]) {
        const layout = resolveRecordsLayout({ ...windows, env: { ...env, APPDATA, LOCALAPPDATA } });
        const root = LOCALAPPDATA ?? local;
        const roaming = APPDATA ?? win("C:/Users/Alice/AppData/Roaming");
        assert.equal(layout.config, roaming + win("/openspec-delivery/demo"));
        assert.equal(layout.records, root + win("/openspec-delivery/demo/state/changes/sample"));
        assert.equal(layout.worktrees, root + win("/openspec-delivery/demo/cache/worktrees"));
        assert.equal(layout.trash, root + win("/openspec-delivery/demo/cache/trash"));
        if (LOCALAPPDATA === local) assert.deepEqual(layout, prior);
        prior = layout;
      }
    }
  }
});

test("explicit path pins win and legacy host discovery only advises explicit selection", () => {
  for (const { resolveRecordsLayout } of [delivery, review]) {
    const env = {
      XDG_CONFIG_HOME: "/xdg/config", XDG_STATE_HOME: "/xdg/state", XDG_CACHE_HOME: "/xdg/cache",
      OPENSPEC_DELIVERY_CONFIG_ROOT: "/env/config", OPENSPEC_DELIVERY_RECORDS_ROOT: "/env/state",
      OPENSPEC_DELIVERY_CACHE_ROOT: "/env/cache", OPENSPEC_DELIVERY_HOST_CONFIG: "/env/host.json",
    };
    const warnings = [];
    const selected = resolveRecordsLayout({ ...fixture, platform: "linux", env, configRoot: "/pin/config",
      recordsRoot: "/pin/state", cacheRoot: "/pin/cache", hostConfig: "/pin/state/host-configs/custom.json",
      warn: (message) => warnings.push(message) });
    assert.deepEqual([selected.config, selected.records, selected.worktrees, selected.hostConfig],
      ["/pin/config", "/pin/state/changes/sample", "/pin/cache/worktrees", "/pin/state/host-configs/custom.json"]);
    assert.match(warnings[0], /pinned legacy/);
    const defaults = resolveRecordsLayout({ ...fixture, platform: "linux", env, exists: () => true });
    assert.deepEqual([defaults.config, defaults.records, defaults.trash, defaults.hostConfig],
      ["/env/config", "/env/state/changes/sample", "/env/cache/trash", "/env/host.json"]);
    const { hostConfig, records, worktrees } = resolveRecordsLayout({ ...fixture, platform: "linux",
      env: { XDG_CONFIG_HOME: env.XDG_CONFIG_HOME, XDG_STATE_HOME: env.XDG_STATE_HOME, XDG_CACHE_HOME: env.XDG_CACHE_HOME },
      exists: (file) => file.endsWith("host-configs"), warn: (message) => warnings.push(message) });
    assert.deepEqual([hostConfig, records, worktrees], ["/xdg/config/openspec-delivery/demo/host.json",
      "/xdg/state/openspec-delivery/demo/changes/sample", "/xdg/cache/openspec-delivery/demo/worktrees"]);
    assert.ok(warnings.some((message) => message.includes("/home/alice/verification-records/demo/host-configs")));
    assert.throws(() => resolveRecordsLayout({ ...fixture, platform: "linux", env: { ...env, OPENSPEC_DELIVERY_HOST_CONFIG: "/env/state/host.json" } }),
      /requires --host-config/);
    assert.throws(() => resolveRecordsLayout({ ...fixture, platform: "linux", repo: "/env", env }), /overlaps the working tree/);
    assert.throws(() => resolveRecordsLayout({ ...fixture, change: ".." }), /Unsafe project or change/);
  }
});

test("Windows rejects unpinned public, UNC and out-of-profile choices; long paths require Git opt-in", () => {
  for (const { resolveRecordsLayout, requireLongPaths } of [delivery, review]) {
    const home = win("C:/Users/Alice"), env = { USERPROFILE: home };
    const input = { ...fixture, platform: "win32", home };
    for (const root of [win("C:/Users/Public/shared"), win("//files.example/shared"), win("D:/unrelated")]) {
      assert.throws(() => resolveRecordsLayout({ ...input, env: { ...env, XDG_STATE_HOME: root } }), /private profile/);
      assert.equal(resolveRecordsLayout({ ...input, env, recordsRoot: root }).state, path.win32.resolve(root));
    }
    assert.throws(() => resolveRecordsLayout({ ...input, env: { ...env, APPDATA: win("C:/Users/Public") } }), /private profile/);
    assert.throws(() => requireLongPaths(() => "false", "win32"), /core.longpaths=true/);
    assert.doesNotThrow(() => requireLongPaths(() => "true", "win32"));
    assert.doesNotThrow(() => requireLongPaths(() => assert.fail("POSIX Git check"), "darwin"));
  }
});

test("atomic rename retries only the three Windows transient errors within a finite bound", async () => {
  for (const { renameRecordsFile } of [delivery, review]) {
    const waits = [];
    let attempts = 0;
    await renameRecordsFile("file.tmp", "file", {
      platform: "win32", wait: (ms) => waits.push(ms), move: () => {
        const code = ["EPERM", "EBUSY", "EACCES"][attempts++];
        if (code) throw Object.assign(new Error(code), { code });
      },
    });
    assert.equal(attempts, 4);
    assert.deepEqual(waits, [25, 50, 100]);
    for (const [platform, code, limit] of [["win32", "EBUSY", 4], ["win32", "EXDEV", 1], ["darwin", "EPERM", 1]]) {
      attempts = 0;
      await assert.rejects(renameRecordsFile("file.tmp", "file", {
        platform, wait: () => {}, move: () => { attempts++; throw Object.assign(new Error(code), { code }); },
      }), { code });
      assert.equal(attempts, limit);
    }
  }
});

function repository(t) {
  const root = mkdtempSync(path.join(realpathSync(os.tmpdir()), "xdg-records-"));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const repo = path.join(root, "repo");
  mkdirSync(repo, { mode: 0o700 });
  const gitAt = (cwd, ...args) => execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const git = (...args) => gitAt(repo, ...args);
  git("init", "-q", "-b", "main");
  configureFixtureGit(repo);
  git("config", "user.name", "Fixture");
  git("config", "user.email", "fixture@example.invalid");
  git("config", "core.longpaths", "true");
  writeFileSync(path.join(repo, ".gitignore"), "node_modules/\n");
  git("add", ".");
  git("commit", "-qm", "base");
  const base = git("rev-parse", "HEAD");
  const options = { repo, target: "refs/remotes/origin/main", configRoot: path.join(root, "config"),
    recordsRoot: path.join(root, "state"), cacheRoot: path.join(root, "cache") };
  const layout = repositoryRecords(options);
  return { root, repo, git, gitAt, base, options, layout };
}

test("dry run and prune protect active, unshipped, recent, unsafe and legacy entries",
  { skip: process.platform === "win32" && "fixture models private records using POSIX ownership and permissions" }, async (t) => {
  const f = repository(t);
  const old = Date.now(), now = old + 10 * day;
  for (const change of ["finished", "branch-active", "workspace-active", "alias", "legacy", "unknown", "bad-receipt"]) {
    const records = path.join(f.layout.changes, change);
    delivery.recordsPath(records, { create: true, privateDirectory: true });
    writeFileSync(path.join(records, "gates.json"), "sealed\n", { mode: 0o600 });
    if (change === "unknown") continue;
    const archive = path.join(f.repo, "openspec", "changes", "archive", "2026-01-01-" + change);
    mkdirSync(path.join(archive, "evidence"), { recursive: true });
    writeFileSync(path.join(archive, "tasks.md"), "- [x] 1.1 Complete\n");
    writeFileSync(path.join(archive, "evidence", "receipt.json"),
      JSON.stringify({ schemaVersion: 1, change, integrated: change === "bad-receipt" ? "0".repeat(40) : f.base }));
  }
  f.git("add", "."); f.git("commit", "-qm", "archive"); f.git("update-ref", f.options.target, "HEAD");
  f.git("branch", "change/branch-active");
  const checkout = path.join(f.root, "workspace-active");
  f.git("worktree", "add", "--detach", checkout, f.base);
  delivery.recordsPath(f.layout.config, { create: true, privateDirectory: true });
  const host = path.join(f.layout.config, "host.json");
  writeFileSync(host, "durable\n", { mode: 0o600 });
  symlinkSync(host, path.join(f.layout.changes, "alias", "linked"));
  mkdirSync(path.join(f.layout.changes, "legacy", "host-configs"), { mode: 0o700 });
  const obsolete = await delivery.scratchQuarantine(f.layout.trash, "finished", old);
  const recent = await delivery.scratchQuarantine(f.layout.trash, "finished", now - day);
  const unknown = await delivery.scratchQuarantine(f.layout.trash, "unknown", old);
  const impostor = await delivery.scratchQuarantine(f.layout.trash, "finished", old);
  writeFileSync(path.join(impostor, "quarantine.json"), "{}\n");
  const dry = pruneRecords({ ...f.options, dryRun: true }, now);
  assert.equal(dry.ttlDays, 7);
  assert.deepEqual(dry.entries.filter((entry) => entry.state === "eligible").map((entry) => entry.path),
    [obsolete, path.join(f.layout.changes, "finished")]);
  assert.ok(existsSync(obsolete));
  const result = pruneRecords(f.options, now);
  assert.deepEqual(result.entries.filter((entry) => entry.state === "removed").map((entry) => entry.path),
    dry.entries.filter((entry) => entry.state === "eligible").map((entry) => entry.path));
  assert.equal(existsSync(obsolete), false);
  assert.ok([recent, unknown, impostor, ...["branch-active", "workspace-active", "legacy", "alias", "unknown", "bad-receipt"]
    .map((change) => path.join(f.layout.changes, change))].every(existsSync));
  assert.equal(readFileSync(host, "utf8"), "durable\n");
  assert.throws(() => pruneRecords({ ...f.options, ttlDays: -1 }, now), /Invalid TTL/);
});

test("managed gate captures retain unique evidence on corrections and quarantine settled failures",
  { skip: process.platform === "win32" && "fixture uses POSIX private records and gate scratch setup" }, async (t) => {
  const f = repository(t);
  const planDir = path.join(f.repo, "openspec", "changes", "sample");
  mkdirSync(path.join(planDir, "specs", "sample"), { recursive: true });
  writeFileSync(path.join(f.repo, "openspec", "config.yaml"), "schema: spec-driven\n");
  writeFileSync(path.join(planDir, ".openspec.yaml"), "schema: spec-driven\n");
  writeFileSync(path.join(planDir, "proposal.md"), "# Proposal\n");
  writeFileSync(path.join(planDir, "tasks.md"), "# Tasks\n\n- [ ] 1.1 Complete\n");
  writeFileSync(path.join(planDir, "specs", "sample", "spec.md"), "## ADDED Requirements\n");
  f.git("add", ".");
  f.git("commit", "-qm", "freeze plan");
  const plan = f.git("rev-parse", "HEAD");
  const gates = [{ argv: ["git", "--version"], timeoutMs: 5000 }];
  const { target, ...roots } = f.options;
  const bundle = { ...roots, change: "sample", gates };
  const run = { ...bundle, implementation: f.repo, base: f.base, plan };
  const first = await captureGates({ ...run, head: plan });
  writeFileSync(path.join(f.repo, "correction.txt"), "fix\n");
  f.git("add", ".");
  f.git("commit", "-qm", "correct candidate");
  const head = f.git("rev-parse", "HEAD");
  const second = await captureGates({ ...run, head });
  const bundled = await captureGateBundle({ ...bundle, head });
  const retry = await captureGateBundle({ ...bundle, head });
  const failSetup = (_repo, _head, root) => {
    writeFileSync(path.join(root, "partial-checkout.txt"), "setup stopped\n");
    throw new Error("Snapshot setup stopped");
  };
  const failedBundle = await captureGateBundle({ ...bundle, head }, { prepareSnapshot: failSetup });
  const failedRun = await captureGates({ ...run, head }, { prepareSnapshot: failSetup });
  const failedCommand = await captureGates({ ...run, head,
    gates: [{ argv: ["git", "unknown-fixture-command"], timeoutMs: 5000 }] });
  const results = [first, second, bundled, retry, failedBundle, failedRun, failedCommand];
  assert.deepEqual(results.map(({ ok }) => ok), [true, true, true, true, false, false, false]);
  assert.equal(new Set(results.map(({ output }) => output)).size, results.length);
  for (const result of results) {
    assert.equal(path.dirname(result.output), path.join(f.layout.changes, "sample", "gates"));
    assert.match(path.basename(result.output), new RegExp(result.head));
    assert.equal(lstatSync(result.output).mode & 0o777, 0o600);
    const bytes = readFileSync(result.output);
    const { wrapperSha256, ...payload } = JSON.parse(bytes);
    assert.equal(sha256(bytes), result.fileSha256);
    assert.equal(sha256(stableJson(payload)), wrapperSha256);
  }
  assert.equal(JSON.parse(readFileSync(failedBundle.output)).kind, "rejected-gate-bundle");
  assert.equal(JSON.parse(readFileSync(failedRun.output)).reason, "Snapshot setup stopped");
  assert.ok(JSON.parse(readFileSync(failedCommand.output)).commands[0].exitStatus > 0);
  assert.deepEqual(readdirSync(f.layout.worktrees), []);
  const retired = readdirSync(f.layout.trash);
  assert.equal(retired.length, results.length);
  assert.ok(retired.every((name) => name.startsWith("obsolete-sample-")));
  assert.equal(retired.filter((name) => existsSync(path.join(f.layout.trash, name, "gate-scratch", "partial-checkout.txt"))).length, 2);
  const finished = await finishScratch({ repo: f.repo, source: f.repo, repository: "fixture", change: "sample", target: head,
    ownership: [], writers: { verified: true, reference: "settled", idle: [] }, recordsLayout: roots, apply: true });
  assert.ok(finished.every(({ state }) => !["blocked", "eligible"].includes(state)));
});

test("protected scratch retirement waits for settled writers, deregisters the worktree and preserves untracked files",
  { skip: process.platform === "win32" && "fixture uses POSIX private scratch and filesystem ownership" }, async (t) => {
    const f = repository(t);
    delivery.recordsPath(f.layout.worktrees, { create: true, privateDirectory: true });
    const workspace = path.join(f.layout.worktrees, "sample-gate");
    const previousUmask = process.umask(0o022);
    try { f.git("worktree", "add", "--detach", workspace, f.base); }
    finally { process.umask(previousUmask); }
    assert.equal(lstatSync(workspace).mode & 0o777, 0o755);
    writeFileSync(path.join(workspace, "kept.txt"), "preserve\n");
    mkdirSync(path.join(workspace, "node_modules"));
    writeFileSync(path.join(workspace, "node_modules", "dep.js"), "dependency\n");
    const evidence = path.join(f.layout.changes, "sample");
    delivery.recordsPath(evidence, { create: true, privateDirectory: true });
    writeFileSync(path.join(evidence, "result.json"), "sealed\n", { mode: 0o600 });
    const input = { repo: f.repo, source: f.repo, change: "sample", repository: "fixture", target: f.base, apply: true,
      recordsLayout: f.options, ownership: [{ workspace, verified: true, reference: "worktree-readback", repository: "fixture",
        change: "sample", commonDirectory: path.join(f.repo, ".git"), role: "verification", ref: null, head: f.base }] };
    const stopped = await finishScratch(input);
    assert.equal(stopped.find((row) => row.workspace === workspace).state, "blocked");
    assert.ok(existsSync(workspace));
    const rows = await finishScratch({ ...input, writers: { verified: true, reference: "writer-readback", idle: [workspace] } });
    const removed = rows.find((row) => row.workspace === workspace);
    assert.equal(removed.state, "removed");
    assert.equal(existsSync(workspace), false);
    assert.ok(!f.git("worktree", "list", "--porcelain").includes(workspace));
    assert.equal(readFileSync(path.join(removed.quarantine, "contents", "kept.txt"), "utf8"), "preserve\n");
    assert.equal(readFileSync(path.join(removed.quarantine, "contents", "node_modules", "dep.js"), "utf8"), "dependency\n");
    assert.equal(readFileSync(path.join(evidence, "result.json"), "utf8"), "sealed\n");
  });
