import assert from "node:assert/strict";
import cp from "node:child_process";
import { generateKeyPairSync, randomUUID } from "node:crypto";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import os, { hostname } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { digest, exampleId, loadWiki, privateFixtureDirectory, retainRecap, scratch, skills, snapshotFiles, wikiCli } from "./delivery-operations-fixture.mjs";

const join = path.join;
const mkdir = dir => fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
const put = (file, value = "") => {
  mkdir(path.dirname(file));
  fs.writeFileSync(file, typeof value === "string" ? value : JSON.stringify(value), { mode: 0o600 });
};
const supervisor = name => import(new URL("release-train-supervisor/scripts/" + name + ".mjs", skills));

function readOnly(t, operation) {
  const calls = [];
  const mocks = [];
  for (const [module, pattern] of [[cp, /^(exec|spawn|fork)/],
    [fs, /^(append|chmod|chown|copy|cp|link|mkdir|rename|rm|symlink|truncate|unlink|utimes|write)/]]) {
    for (const name of Object.keys(module).filter(key => pattern.test(key))) {
      mocks.push(t.mock.method(module, name, () => {
        calls.push(name);
        throw new Error("Unexpected " + name);
      }));
    }
  }
  syncBuiltinESMExports();
  try { return operation(); }
  finally {
    for (const mock of mocks) mock.mock.restore();
    syncBuiltinESMExports();
    assert.deepEqual(calls, []);
  }
}

export async function testFleet(t) {
  const { fleetStatus, rotationBounds } = await loadWiki("wiki-fleet-status");
  const { readBindings } = await loadWiki("scaffold");
  const { nativePathKey } = await loadWiki("lib");
  const { executeRotation } = await loadWiki("session-rotation");
  const root = await scratch(t);
  const vault = join(root, "store");
  const alias = join(root, "alpha-delivery-wiki");
  const directory = join(root, "records");
  const now = Date.parse("2026-01-12T12:00:00Z");
  const env = ["VAULT_STATE", "XDG_STATE_HOME", "OPENSPEC_DELIVERY_RECORDS_ROOT"];
  const saved = env.map(key => process.env[key]);
  t.after(() => env.forEach((key, index) => {
    if (saved[index] === undefined) delete process.env[key];
    else process.env[key] = saved[index];
  }));
  delete process.env.VAULT_STATE;
  process.env.XDG_STATE_HOME = join(root, "isolated");
  process.env.OPENSPEC_DELIVERY_RECORDS_ROOT = directory;
  await t.test("private train controls", trainControls);
  await t.test("wiki fleet suppresses both peers before reading shared records", async t => {
    const previous = process.env.XDG_STATE_HOME;
    t.after(() => { process.env.XDG_STATE_HOME = previous; });
    process.env.XDG_STATE_HOME = await scratch(t);
    const base = join(process.env.XDG_STATE_HOME, "openspec-delivery");
    const clones = ["left", "right"].map(name => join(root, name, "same"));
    const note = (vault, fields) => put(join(vault, "_meta/local.md"), "---\n" + fields + "\n---\n");
    const inspect = () => readOnly(t, () => fleetStatus(clones.flatMap(value => ["--vault", value])));
    for (const clone of clones) {
      put(join(clone, "scripts/wiki.mjs"), "throw Error()");
      put(join(clone, "projects/wiki/PROJECT.md"), "---\ntype: project\n---\n");
      mkdir(join(clone, "projects/wiki/briefs/now"));
      const store = join(base, "wiki-" + digest(nativePathKey(clone)).slice(0, 12));
      mkdir(store);
      privateFixtureDirectory(store);
      if (clone === clones[0]) put(join(store, "inbox/private.md"), "secret");
    }
    const clean = inspect();
    assert.deepEqual(clean.diagnostics, []);
    assert.deepEqual(clean.wikis.map(w => w.projects[0].inbox.pending_notes), [1, 0]);
    put(join(base, "wiki/inbox/old.md"), "secret");
    const shared = join(base, "wiki-998b4bc20326");
    put(join(shared, "inbox/hidden.md"), "secret");
    put(join(clones[0], "projects/wiki/briefs/now/active.md"));
    for (const fields of ["vault_id: alpha-01\nprojects: []",
      "projects: " + JSON.stringify([{ project_key: "wiki", records_root: shared }])]) {
      for (const clone of clones) note(clone, fields);
      const result = inspect();
      assert.equal(result.diagnostics.filter(d => d.reason === "legacy-wiki-records-unattributed").length, 1);
      const collisions = result.diagnostics.filter(d => d.reason === "records-root-shared");
      assert.deepEqual(collisions.map(d => d.peers), [[clones[1]], [clones[0]]]);
      assert.doesNotMatch(JSON.stringify(result), /secret|alpha-01|998b4bc20326/);
      assert.deepEqual(result.wikis.map(w => w.projects[0].lanes.now), [1, 0]);
      for (const { projects: [row] } of result.wikis) {
        assert.deepEqual([row.inbox.pending_notes, row.train, row.budget], [null, null, null]);
      }
    }
    const linked = join(base, "linked-store");
    fs.symlinkSync(shared, linked, "junction");
    note(clones[1], "projects: " + JSON.stringify([{ project_key: "wiki", records_root: linked }]));
    const mixed = inspect();
    const diagnostic = (vault, reason) => mixed.diagnostics.find(d =>
      d.vault === vault && d.field === "records_root" && d.reason === reason);
    assert.ok(diagnostic(clones[1], "Unavailable wiki records binding"));
    assert.deepEqual(diagnostic(clones[0], "records-root-shared")?.peers, [clones[1]]);
    for (const { projects: [row] } of mixed.wikis) {
      assert.deepEqual([row.inbox.pending_notes, row.train, row.budget], [null, null, null]);
    }
    assert.doesNotMatch(JSON.stringify(mixed), /secret|linked-store|998b4bc20326/);
    note(clones[0], "vault_id: INVALID\nprojects: []");
    assert.equal(inspect().wikis[0].projects[0].train, null);
  });
  mkdir(join(directory, "inbox"));
  privateFixtureDirectory(directory);
  put(join(vault, "scripts/wiki.mjs"), 'throw new Error("Never execute this file");');
  const lanes = { now: 0, next: 0, later: 0, parked: 0, contributed: 0 };
  for (const lane in lanes) mkdir(join(vault, "projects/alpha/briefs", lane));
  put(join(vault, "projects/alpha/briefs/next/new.md"));
  put(join(vault, "projects/alpha/briefs/next/skip.txt"));
  put(join(directory, "inbox/note.md"));
  put(join(directory, "inbox/note.json"));
  put(join(directory, "inbox/note.txt"));
  mkdir(join(directory, "inbox/folder.md"));
  put(join(directory, "waves/wave-1.log"));
  fs.symlinkSync(vault, alias, "junction");
  fs.symlinkSync(root, join(vault, "cycle"), "junction");
  for (const prune of [".git", "node_modules", ".worktrees", ".cache"]) mkdir(join(root, prune, "bad-delivery-wiki"));
  const local = join(vault, "_meta/local.md");
  const windowsRoot = path.win32.join("C:", "\\", "synthetic");
  const binding = { project_key: "alpha", project_path: "projects/alpha", repository: "team/alpha",
    repository_root: vault, repository_root_linux: "/synthetic", repository_root_darwin: "/synthetic",
    repository_root_win32: windowsRoot, records_root: join(root, "unused"),
    records_root_win32: path.win32.join(windowsRoot, "state"), records_root_linux: "/linux-state",
    records_root_darwin: "/darwin-state",
    ["records_root_" + process.platform]: directory };
  const note = rows => "---\nprojects: " + JSON.stringify(rows) + "\n---\n";
  put(local, note([binding]));
  for (const platform of ["linux", "win32", "darwin"]) {
    const key = "records_root_" + platform;
    const fallback = platform === "win32" ? path.win32.join(windowsRoot, "fallback") : "/fallback";
    const row = { ...binding, records_root: fallback };
    assert.equal(readBindings(note([row]), vault, platform)[0].records_root, binding[key]);
    delete row[key];
    assert.equal(readBindings(note([row]), vault, platform)[0].records_root, fallback);
  }
  const id = digest(nativePathKey(vault));
  const state = join(root, ".vault-state-" + id);
  const host = { host: hostname(), platform: process.platform };
  put(join(state, "state.json"), { state, ...host });
  put(join(state, "vault.json"), { id, ...host });
  put(join(state, "bus/target.json"), { project: "alpha" });
  const inbox = join(state, "bus/inbox");
  put(join(inbox, "incoming/a.json"));
  put(join(inbox, "incoming/skip.md"));
  const held = join(inbox, "pending", randomUUID() + "-b.json");
  put(held);
  put(join(inbox, "pending", randomUUID() + "-c.json"));
  put(join(inbox, "held/b.json.receipt"));
  const budgetFile = join(directory, "portfolio-alpha-budget.json");
  const ledger = { schema_version: 1, project: "alpha",
    limits: { daily_usd: 1000000, weekly_usd: null, weekly_runs: null, daily_runs: null, warn_pct: 80, pause_pct: 100 },
    entries: [{ at: now, id: "run", runs: 1, usd: 1250000, dispatch: true }] };
  put(budgetFile, ledger);
  const args = ["--root", root, "--root", root, "--max-depth", "1", "--now", new Date(now).toISOString(), "--json"];
  const status = () => fleetStatus(args);
  const alpha = () => status().wikis[0].projects[0];
  const train = () => alpha().train;
  const idle = { state: "idle", reason: "no-grant", paused: false, wave: null, max_waves: null,
    waves_remaining: null, deadline_ms: null };
  const golden = { schema_version: 1, observed_at_ms: now, diagnostics: [], wikis: [{ vault, alias, projects: [{
    project: "alpha", lanes: { ...lanes, next: 1 }, inbox: { incoming: 1, pending: 1, held: 1, pending_notes: 2 },
    train: idle, budget: { paused: true, daily_usd: { used: 1.25, cap: 1 }, weekly_usd: { used: 1.25, cap: null },
      signals: [{ window: "daily", metric: "usd", level: "paused", used: 1.25, cap: 1, percentage: 125 }] },
  }] }] };
  const before = await snapshotFiles(directory);
  assert.deepEqual(readOnly(t, status), golden);
  assert.deepEqual(await snapshotFiles(directory), before);
  const bindingFailure = (reason, provenance) => {
    const result = readOnly(t, status);
    const item = result.wikis[0].projects[0];
    assert.deepEqual(item.lanes, golden.wikis[0].projects[0].lanes);
    assert.deepEqual(item.inbox, { ...golden.wikis[0].projects[0].inbox, pending_notes: null });
    assert.equal(item.train, null);
    assert.equal(item.budget, null);
    assert.deepEqual(result.diagnostics.find(d => d.field === "records_root"),
      { vault, project: "alpha", field: "records_root", reason, provenance, severity: "error" });
    assert.doesNotMatch(JSON.stringify(result), /private-canary/);
  };
  put(local, note([binding, binding]));
  bindingFailure("Duplicate project binding", "unknown");
  put(local, note([{ ...binding, project_path: "projects/private-canary" }]));
  bindingFailure("Project path mismatch", "platform");
  put(local, note([binding]));
  const open = fs.openSync;
  const deniedBinding = t.mock.method(fs, "openSync", (file, ...args) => {
    if (file === local) throw Object.assign(new Error("private-canary"), { code: "EACCES" });
    return open(file, ...args);
  });
  try { bindingFailure("Unavailable bindings", "unknown"); }
  finally {
    deniedBinding.mock.restore();
    syncBuiltinESMExports();
  }
  put(local, note([]));
  const missingHome = t.mock.method(os, "homedir", () => { throw new Error("private-canary"); });
  try { bindingFailure("Unavailable records root", "default"); }
  finally {
    missingHome.mock.restore();
    syncBuiltinESMExports();
    put(local, note([binding]));
  }
  fs.unlinkSync(budgetFile);
  golden.wikis[0].projects[0].budget = null;
  assert.deepEqual(status(), golden);
  for (const invalid of ["", "private-canary", {}, { ...ledger, project: "beta" },
    { ...ledger, entries: [null] }, "x".repeat(1024 * 1024 + 1)]) {
    put(budgetFile, invalid);
    const result = readOnly(t, status);
    assert.equal(result.wikis[0].projects[0].budget, null);
    assert.deepEqual(result.diagnostics.map(item => item.field), ["budget"]);
    assert.doesNotMatch(JSON.stringify(result), /private-canary/);
  }
  fs.unlinkSync(budgetFile);
  const briefs = join(vault, "projects/alpha/briefs");
  const notes = join(directory, "inbox");
  const clean = structuredClone(golden);
  const empty = clean.wikis[0].projects[0];
  empty.lanes = lanes;
  empty.inbox = { incoming: null, pending: null, held: null, pending_notes: 0 };
  const check = () => readOnly(t, status);
  const fields = () => check().diagnostics.map(item => item.field);
  fs.renameSync(briefs, join(root, "saved-briefs"));
  assert.deepEqual(fields(), Object.keys(lanes));
  mkdir(briefs);
  fs.renameSync(notes, join(root, "saved-notes"));
  fs.renameSync(state, join(root, "saved-state"));
  assert.deepEqual(check(), clean);
  const defaultParent = join(process.env.XDG_STATE_HOME, "openspec-delivery");
  const defaultRoot = join(defaultParent, "alpha");
  const missing = (provenance, severity = "error") => {
    const result = check();
    const item = result.wikis[0].projects[0];
    assert.deepEqual([item.train, item.budget, item.inbox.pending_notes], [null, null, null]);
    const diagnostic = result.diagnostics.find(d => d.field === "records_root");
    assert.equal(diagnostic.provenance, provenance);
    assert.equal(diagnostic.severity, severity);
    assert.doesNotMatch(JSON.stringify(result), /isolated|_meta/);
  };
  put(local, note([]));
  missing("default");
  mkdir(defaultParent);
  missing("default-uninitialized", "advisory");
  put(join(briefs, "now/active.md"));
  missing("default");
  fs.unlinkSync(join(briefs, "now/active.md"));
  fs.rmdirSync(join(briefs, "now"));
  fs.rmdirSync(briefs);
  missing("default");
  mkdir(briefs);
  mkdir(defaultRoot);
  assert.deepEqual(check(), clean);
  fs.rmdirSync(defaultRoot);
  for (const [key, source] of [["records_root", "explicit"], ["records_root_" + process.platform, "platform"]]) {
    put(local, note([{ project_key: "alpha", project_path: "projects/alpha", repository: "team/alpha", [key]: defaultRoot }]));
    missing(source);
  }
  put(local, note([binding]));
  // Keep the real filesystem identity while simulating Windows canonical casing.
  const platform = Object.getOwnPropertyDescriptor(process, "platform");
  const native = fs.realpathSync.native;
  put(local, note([{ ...binding, records_root_win32: directory, records_root_linux: directory }]));
  const casing = t.mock.method(fs.realpathSync, "native", (target, ...args) =>
    target === directory ? join(root, "Records") : native(target, ...args));
  try {
    if (platform.value !== "win32") {
      Object.defineProperty(process, "platform", { value: "linux" });
      assert.deepEqual(fields(), ["records_root"]);
    }
    Object.defineProperty(process, "platform", { value: "win32" });
    assert.deepEqual(check(), clean);
  } finally {
    Object.defineProperty(process, "platform", platform);
    casing.mock.restore();
    put(local, note([binding]));
  }
  assert.deepEqual(fs.readdirSync(briefs), []);
  assert.equal(fs.existsSync(notes), false);
  assert.equal(fs.existsSync(state), false);
  process.env.VAULT_STATE = join(root, "saved-state");
  assert.deepEqual(fields(), ["bus"]);
  delete process.env.VAULT_STATE;
  mkdir(state);
  assert.deepEqual(fields(), ["bus"]);
  put(join(state, "state.json"), { state, ...host });
  assert.deepEqual(fields(), ["bus"]);
  put(join(state, "vault.json"), { id, ...host });
  assert.deepEqual(check(), clean);
  mkdir(join(state, "bus"));
  assert.deepEqual(check(), clean);
  put(join(state, "bus/target.json"), { project: "unknown" });
  assert.deepEqual(fields(), ["bus"]);
  put(join(state, "bus/target.json"), { project: "alpha" });
  assert.deepEqual(fields(), ["incoming", "pending", "held"]);
  fs.rmSync(state, { recursive: true, maxRetries: 6, retryDelay: 50 });
  fs.renameSync(join(root, "saved-state"), state);
  fs.rmdirSync(briefs);
  fs.renameSync(join(root, "saved-briefs"), briefs);
  fs.renameSync(join(root, "saved-notes"), notes);
  put(budgetFile, ledger);
  const unavailable = field => {
    const result = check();
    assert.deepEqual(result.diagnostics.map(item => item.field), [field]);
    const project = result.wikis[0].projects[0];
    assert.equal(project.lanes.next, 1);
    assert.equal(project.inbox.incoming, 1);
    assert.equal(project.inbox.pending_notes, ["pending_notes", "records_root"].includes(field) ? null : 2);
    assert.equal(project.budget === null, ["budget", "records_root"].includes(field));
    assert.deepEqual(project.train, field === "records_root" ? null : idle);
    assert.ok(!JSON.stringify(result).includes(JSON.stringify(directory).slice(1, -1)));
  };
  for (const [file, field] of [[directory, "records_root"], [budgetFile, "budget"],
    [notes, "pending_notes"], [join(notes, "note.md"), "pending_notes"]]) {
    const access = fs.accessSync;
    const denied = t.mock.method(fs, "accessSync", (target, flags) => {
      if (target === file) throw Object.assign(new Error("private-canary"), { code: "EACCES" });
      return access(target, flags);
    });
    try { unavailable(field); } finally { denied.mock.restore(); }
    if (process.platform !== "win32") {
      const mode = fs.statSync(file).mode & 0o777;
      for (const unsafe of [0, mode | 0o040]) {
        fs.chmodSync(file, unsafe);
        try {
          unavailable(field);
          if (unsafe) {
            const [issue] = check().diagnostics;
            assert.equal(issue.reason, "Unsafe record permissions");
            assert.equal(issue.record, path.relative(directory, file).split(path.sep).join("/") || ".");
            assert.equal(issue.severity, "error");
            assert.match(issue.remediation, /ownership.*0700.*0600/);
          }
        } finally { fs.chmodSync(file, mode); }
      }
      const lstat = fs.lstatSync;
      const wrongOwner = t.mock.method(fs, "lstatSync", (target, options) => {
        const info = lstat(target, options);
        if (target === file && options?.bigint) info.uid += 1n;
        return info;
      });
      try { unavailable(field); } finally { wrongOwner.mock.restore(); }
    }
  }
  // Model a reparse redirection that is not reported as a symbolic link.
  const realpath = fs.realpathSync.native;
  const redirected = t.mock.method(fs.realpathSync, "native", (target, ...args) =>
    target === notes ? directory : realpath(target, ...args));
  try { unavailable("pending_notes"); } finally { redirected.mock.restore(); }
  const stat = fs.statSync;
  const replaced = t.mock.method(fs, "statSync", (target, options) => {
    const info = stat(target, options);
    if (target === notes && options?.bigint) info.ino += 1n;
    return info;
  });
  try { unavailable("pending_notes"); } finally { replaced.mock.restore(); }
  for (const [file, field] of [[directory, "records_root"], [notes, "pending_notes"],
    [budgetFile, "budget"], [join(briefs, "now"), "now"]]) {
    const saved = join(root, "original");
    fs.renameSync(file, saved);
    if (file === directory) unavailable(field);
    fs.symlinkSync(root, file, "junction");
    unavailable(field);
    fs.unlinkSync(file);
    if (file === budgetFile) mkdir(file);
    else put(file);
    unavailable(field);
    fs.rmSync(file, { recursive: true, maxRetries: 6, retryDelay: 50 });
    fs.renameSync(saved, file);
  }
  fs.unlinkSync(budgetFile);
  fs.unlinkSync(held);
  assert.equal(alpha().inbox.held, 0);
  put(join(state, "state.json"), { state, ...host, host: "elsewhere" });
  assert.equal(alpha().inbox.pending, null);
  assert.deepEqual(fields(), ["bus"]);
  put(join(state, "state.json"), { state, ...host });
  assert.equal(fleetStatus(["--root", root, "--max-depth", "0"]).wikis.length, 0);
  assert.equal(fleetStatus(["--root", root, "--filter", "store", "--vault", alias, "--vault", vault]).wikis.length, 1);
  assert.equal(fleetStatus(["--root", join(root, "missing"), "--vault", directory]).diagnostics.length, 2);
  const special = join(root, "Team.+(x)-wiki");
  fs.symlinkSync(vault, special, "junction");
  const matches = filter => fleetStatus(["--root", root, "--max-depth", "1", "--filter", filter]).wikis.length;
  assert.equal(matches("T?am.+(x)-*"), 1);
  assert.equal(matches("T?amX+(x)-*"), 0);
  assert.equal(matches("T??am.+(x)-*"), 0);
  assert.equal(matches("team.+(x)-*"), process.platform === "win32" ? 1 : 0);
  const linkedWave = join(directory, "waves/wave-link");
  fs.symlinkSync(vault, linkedWave, "junction");
  assert.equal(train().state, "unverified");
  fs.unlinkSync(linkedWave);
  assert.deepEqual(train(), idle);
  const wave = join(directory, "waves/wave-1");
  const handover = join(wave, "handover.md");
  put(handover, "private-canary");
  if (process.platform !== "win32") {
    fs.chmodSync(handover, 0o644);
    assert.equal(check().diagnostics[0].record, "waves/wave-1/handover.md");
    fs.chmodSync(handover, 0o600);
    const hostile = join(notes, "private-canary\\..\n.md");
    put(hostile);
    fs.chmodSync(hostile, 0o644);
    const result = check();
    assert.equal(result.diagnostics[0].record, "[redacted]");
    assert.doesNotMatch(JSON.stringify(result), /private-canary/);
    fs.unlinkSync(hostile);
  }
  const reason = "handover-without-grant";
  const checkHandover = () => {
    const result = check();
    assert.deepEqual(result.wikis[0].projects[0].train, { ...idle, state: "unverified", reason });
    assert.deepEqual(result.diagnostics, [{ vault, project: "alpha", field: "train", reason, severity: "advisory" }]);
    assert.doesNotMatch(JSON.stringify(result), /private-canary/);
  };
  checkHandover();
  for (const name of ["rotation-prompt.md", "rotation.json", "retrospective-notes.jsonl"]) put(join(wave, name));
  checkHandover();
  const pause = join(directory, "wave-train.pause");
  put(pause);
  const longestId = "a".repeat(173) + exampleId.slice(-27);
  assert.equal(longestId.length, 200);
  for (const conflict of [longestId + "/runner-slot.json", "waves/wave-2/state.json", "train-wave-1.claim.json", "train-wave-1.settled.json",
    "wave-train-extensions.json", "wave-train-extensions.json.update", "wave-train-extension-receipt-1.json",
    "runner.lock", "grant.json", exampleId + "/runner-slot.json", "waves/train-wave-1.json"]) {
    const target = join(directory, conflict);
    put(target, "{");
    const result = check();
    assert.deepEqual(result.wikis[0].projects[0].train,
      { ...idle, state: "unverified", reason: "invalid-evidence", paused: true });
    assert.ok(result.diagnostics.some(item => item.field === "train" && item.severity === "error"));
    fs.unlinkSync(target);
  }
  fs.unlinkSync(pause);
  fs.unlinkSync(handover);
  for (const conflict of [exampleId + "/runner-slot.json", "waves/train-wave-1.json"]) {
    const target = join(directory, conflict);
    put(target);
    assert.deepEqual(readOnly(t, train), { ...idle, state: "unverified", reason: "invalid-evidence" });
    fs.unlinkSync(target);
  }
  fs.rmSync(wave, { recursive: true, maxRetries: 6, retryDelay: 50 });
  assert.deepEqual(train(), idle);
  for (const lane in lanes) mkdir(join(vault, "projects/wiki/briefs", lane));
  put(join(vault, "projects/wiki/briefs/now/current.md"));
  put(join(state, "bus/target.json"), { project: "wiki" });
  const wiki = status().wikis[0].projects[1];
  assert.equal(wiki.project, "wiki");
  assert.deepEqual(wiki.lanes, { ...lanes, now: 1 });
  assert.equal(wiki.inbox.incoming, 1);
  assert.equal(alpha().inbox.incoming, null);
  put(join(state, "bus/target.json"), { project: "alpha" });
  mkdir(join(vault, "projects/beta/briefs/now"));
  const beta = () => status().wikis[0].projects[1];
  assert.equal(beta().train, null);
  assert.equal(beta().inbox.incoming, null);
  assert.equal(beta().lanes.now, 0);
  assert.equal(beta().lanes.next, 0);
  const foreign = { project_key: "beta", project_path: "projects/beta", repository: "team/beta",
    repository_root: vault, records_root: process.platform === "win32" ? "/foreign" : windowsRoot };
  put(local, note([binding, foreign]));
  assert.equal(readBindings(note([binding, foreign])).length, 2);
  for (const bad of [false, null, foreign.records_root, directory + "\t", directory + "`"]) {
    assert.equal(readBindings(note([{ ...foreign, records_root: bad }]))[0].records_root, null);
  }
  assert.equal(beta().train, null);
  assert.deepEqual(train(), idle);
  const prompt = join(directory, "waves/wave-1/state.json");
  put(prompt);
  assert.deepEqual(readOnly(t, train), { ...idle, state: "unverified", reason: "invalid-evidence" });
  fs.unlinkSync(prompt);
  const file = join(directory, "grant.json");
  const grant = { schema_version: 1, grant_id: "train", project: "alpha", max_waves: 1, max_wall_hours: 1,
    issued_at_ms: now - 1000, expires_at_ms: now + 10800000, pause_file: "pause-train", auto_promote_loop_improvements: false };
  put(file, "{");
  assert.equal(train().state, "unverified");
  put(file, { ...grant, project: "beta" });
  assert.equal(train().max_waves, null);
  const rotate = (project = "alpha", midWave = false) => rotationBounds(directory, project, vault, midWave, now);
  assert.throws(() => rotate(), /mismatch/);
  put(file, grant);
  assert.throws(() => rotate("all"), /single/);
  fs.renameSync(join(vault, "projects/beta"), join(root, "beta"));
  assert.equal(rotate("all").wavesRemaining, 1);
  assert.deepEqual(train(), { state: "ready", reason: "unspent-grant", paused: false, wave: 0, max_waves: 1,
    waves_remaining: 1, deadline_ms: grant.issued_at_ms + 3600000 });
  for (const name of [grant.pause_file, "wave-train.pause"]) {
    put(join(directory, name));
    assert.equal(train().paused, true);
    fs.unlinkSync(join(directory, name));
  }
  const owner = join(directory, "runner.lock/owner.json");
  mkdir(path.dirname(owner));
  assert.equal(train().state, "unverified");
  const kill = t.mock.method(process, "kill", () => {});
  for (const value of [{ pid: 0 }, { pid: 1, machine: digest("elsewhere") }]) {
    put(owner, value);
    assert.equal(train().state, "unverified");
  }
  assert.equal(kill.mock.callCount(), 0);
  put(owner, { pid: 1, machine: digest(hostname()) });
  assert.equal(train().state, "running");
  assert.deepEqual(kill.mock.calls[0].arguments, [1, 0]);
  for (const [code, expected] of [["EPERM", "running"], ["ESRCH", "crashed"], ["EINVAL", "unverified"]]) {
    kill.mock.mockImplementation(() => { throw Object.assign(new Error(), { code }); });
    assert.equal(train().state, expected);
  }
  kill.mock.restore();
  fs.rmSync(path.dirname(owner), { recursive: true, maxRetries: 6, retryDelay: 50 });
  const { claimWave, settleWave, grantDigest } = await supervisor("wave-train-lifecycle");
  const { recordExtension, effectiveBounds } = await supervisor("wave-train-extensions");
  const grant_sha256 = grantDigest(grant);
  const handoverSha256 = digest("handover");
  const live = { grant_sha256, handover_sha256: handoverSha256, revoked: false, phase_authority: true,
    live_scope_verified: true, adapter: "herdr", adapter_qualified: true, goal_drift: false,
    scope_drift: false, invariant_drift: false, ci_failure: false, security_finding: false };
  const settlementKey = generateKeyPairSync("ed25519").privateKey;
  const claim = claimWave({ directory, grant, handoverSha256, settlementKey, readLive: () => live, clock: () => now, env: {} });
  assert.equal(train().state, "held");
  assert.equal(train().wave, 1);
  assert.equal(train().waves_remaining, 0);
  assert.equal(rotate("alpha", true).wavesRemaining, 1);
  const later = now + 3600000;
  const expired = () => fleetStatus(["--vault", vault, "--now", new Date(later).toISOString()]).wikis[0].projects[0].train;
  assert.equal(expired().state, "held");
  const clock = t.mock.method(Date, "now", () => now);
  const options = { adapter: "orca", wikiRoot: vault, recordsRoot: directory, project: "alpha", wave: "wave-1",
    maxWallHours: 1, autoPromote: false, skipCleanCheck: true, dryRun: true, wavesRemaining: 99, deadline: "invalid" };
  const source = "projects/alpha/briefs/now/" + exampleId + ".md";
  put(join(vault, source), "active");
  const payload = { rotation_prompt: "Resume the open wave", handover: {
    recommendation: { mode: "resume", briefs: [{ project: "alpha", changeId: exampleId }] },
    evidence: { brief_lane: "now", briefs: [{ source, sha256: digest("active") }] },
  } };
  const attempt = midWave => executeRotation({ ...options, midWave }, (_, argv) => {
    assert.equal(argv[argv.indexOf("--waves-remaining") + 1], "1");
    assert.equal(argv[argv.indexOf("--deadline") + 1], rotate("alpha", true).deadline);
    return { status: 0, stdout: argv.includes("--pointer") ? "Resume" : JSON.stringify(payload) };
  });
  assert.equal(attempt(true).ok, true);
  const rotation = await import("../skills/delivery-operations/wiki-delivery-sync/scripts/session-rotation.mjs");
  const home = await scratch(t);
  const agyEnv = { HOME: home, USERPROFILE: home };
  const hooks = join(home, ".gemini/config/hooks.json");
  for (const [command, code] of [['echo {"decision":"force_ask"}', "blocking_pretooluse_hook"],
    ["sh ~/unknown-private-script", "unverified_pretooluse_hook"]]) {
    put(hooks, { gate: { PreToolUse: [{ hooks: [{ command }] }] } });
    for (const zeroTouch of [false, true]) {
      const launch = { ...options, env: agyEnv, midWave: true, dryRun: false, zeroTouch, agent: "agy" };
      assert.throws(() => rotation.buildAgentLaunchCommand({ ...launch, wikiRoot: home, pointer: "Resume" }), new RegExp(code));
      assert.equal(rotation.buildAgentLaunchCommand({ ...launch, wikiRoot: home, pointer: "Resume", agent: "codex" }).agent, "codex");
      for (const adapter of ["orca", "herdr", "herdr-core"]) {
        const refused = rotation.executeRotation({ ...launch, adapter }, (command, argv) => {
          if (command === process.execPath) {
            return { status: 0, stdout: argv.includes("--pointer") ? "Resume" : JSON.stringify(payload) };
          }
          assert.equal(command, "hc");
          if (argv[0] === "server") return { status: 0, stdout: JSON.stringify({ version: "0.1.23", core: { id: "a".repeat(32) } }) };
          assert.equal(argv[0], "get");
          return { status: 3, stdout: JSON.stringify({ kind: "not_found" }) };
        });
        assert.equal(refused.ok, false);
        assert.equal(refused.safeToRetirePredecessor, false);
        assert.match(refused.reason, new RegExp(code));
        assert.doesNotMatch(refused.reason, /unknown-private-script/);
      }
    }
  }
  const rejected = () => executeRotation({ ...options, env: {}, midWave: true, dryRun: false }, (command, argv) => {
    assert.equal(command, process.execPath, "unsafe output must block launch");
    return { status: 0, stdout: argv.includes("--pointer") ? "Resume" : JSON.stringify(payload) };
  });
  const promptFile = join(wave, "rotation-prompt.md");
  fs.symlinkSync(vault, promptFile, "junction");
  assert.throws(rejected, /Symbolic link|junction/);
  fs.unlinkSync(promptFile);
  if (process.platform !== "win32") {
    const waves = path.dirname(wave);
    fs.chmodSync(waves, 0o755);
    assert.throws(rejected, /owner-private directory/);
    fs.chmodSync(waves, 0o700);
    put(promptFile, "original");
    fs.chmodSync(promptFile, 0o644);
    assert.throws(rejected, /permissions/);
    assert.equal(fs.readFileSync(promptFile, "utf8"), "original");
    assert.equal(fs.existsSync(handover), false);
    fs.unlinkSync(promptFile);
  }
  // Rendering reads the ledger after preflight and before publication.
  for (const swapDirectory of [true, false]) {
    const target = swapDirectory ? wave : handover;
    const saved = target + ".saved";
    put(handover, "original");
    const lstat = fs.lstatSync;
    let swapped = false;
    const swap = t.mock.method(fs, "lstatSync", (file, ...args) => {
      if (!swapped && file === join(wave, "retrospective-notes.jsonl")) {
        swapped = true;
        fs.renameSync(target, saved);
        put(handover, "original");
      }
      return lstat(file, ...args);
    });
    syncBuiltinESMExports();
    try {
      assert.throws(rejected, swapDirectory ? /Rotation directory changed/ : /Rotation destination changed/);
    } finally {
      swap.mock.restore();
      syncBuiltinESMExports();
    }
    assert.equal(swapped, true);
    assert.equal(fs.readFileSync(handover, "utf8"), "original");
    assert.equal(fs.readFileSync(swapDirectory ? join(saved, "handover.md") : saved, "utf8"), "original");
    assert.deepEqual(fs.readdirSync(wave).sort(), swapDirectory ? ["handover.md"] : ["handover.md", "handover.md.saved"]);
    fs.unlinkSync(handover);
    if (swapDirectory) fs.rmdirSync(wave);
    fs.renameSync(saved, target);
    fs.unlinkSync(handover);
  }
  const guard = join(directory, "wave-train-extensions.json.update");
  for (const [index, adapter] of ["orca", "herdr", "herdr-core"].entries()) {
    const mask = process.umask([0o002, 0o022, 0o077][index]);
    let result;
    try {
      result = executeRotation({ ...options, adapter, env: {}, midWave: true, dryRun: false }, (command, argv) => {
        if (command === process.execPath) {
          return { status: 0, stdout: argv.includes("--pointer") ? "Resume" : JSON.stringify(payload) };
        }
        if (command === "hc") {
          if (argv[0] === "server") return { status: 0, stdout: JSON.stringify({ version: "0.1.23", core: { id: "a".repeat(32) } }) };
          if (argv[0] === "get") return { status: 3, stdout: JSON.stringify({ kind: "not_found" }) };
          assert.equal(argv[0], "run");
          mkdir(guard);
          return { status: 0, stdout: JSON.stringify({ address: "t2" }) };
        }
        assert.equal(command, adapter);
        if (argv[1] === "read") mkdir(guard);
        const stdout = adapter === "orca" ? JSON.stringify({ result: { handle: "t2", screen: "Working" } }) :
          argv[1] === "split" ? "t2" : "Working";
        return { status: 0, stdout };
      });
    } finally { process.umask(mask); }
    if (process.platform !== "win32") {
      for (const file of [handover, join(wave, "rotation-prompt.md")]) assert.equal(fs.statSync(file).mode & 0o777, 0o600);
      for (const dir of [wave, path.dirname(wave)]) assert.equal(fs.statSync(dir).mode & 0o777, 0o700);
    }
    assert.equal(result.ok, false);
    assert.equal(result.newHandle, "t2");
    assert.equal(result.safeToRetirePredecessor, false);
    if (adapter === "herdr-core") assert.match(result.attemptedName, /^supervisor-/);
    assert.throws(() => attempt(true), /Extension writer busy/);
    fs.rmdirSync(guard);
  }
  clock.mock.mockImplementation(() => later);
  assert.throws(() => attempt(true), /deadline/);
  clock.mock.mockImplementation(() => now);
  const settlement = { claim_id: claim.claim_id, outcome: "never_launched", no_pending_launch_verified: true,
    evidence_sha256: digest("evidence") };
  settleWave({ directory, grant, wave: 1, settlementKey,
    settlement: retainRecap({ directory, grant, wave: 1, settlement }) });
  fs.chmodSync(join(directory, "train-wave-1/recap.json"), 0o600);
  assert.equal(train().state, "ended");
  assert.throws(() => attempt(false), /waves-remaining/);
  assert.throws(() => attempt(true), /open claim/);

  recordExtension({ directory, grant, changeId: exampleId, extendHours: 1, extendWaves: 1, clock: () => now,
    readAuthority: () => ({ authorized: true, revoked: false, grant_sha256, change_id: exampleId,
      directory, hours: 1, waves: 1, reference: "test", expires_at_ms: grant.expires_at_ms }) }, grant_sha256);
  const expected = effectiveBounds(directory, grant, grant_sha256);
  assert.deepEqual(readOnly(t, train), { state: "ready", reason: "unspent-grant", paused: false, wave: 1,
    max_waves: expected.max_waves, waves_remaining: 1, deadline_ms: expected.deadline });
  assert.equal(rotate().deadline, new Date(expected.deadline).toISOString());
  assert.deepEqual(rotationBounds(directory + path.sep, "alpha", vault, false, now), rotate());
  const preview = executeRotation({ ...options, recordsRoot: directory + path.sep }, (_, argv) => {
    assert.equal(argv[argv.indexOf("--deadline") + 1], rotate().deadline);
    const handover = { recommendation: { mode: "sequential", briefs: [{}] } };
    return { status: 0, stdout: argv.includes("--pointer") ? "Resume" : JSON.stringify({ ...payload, handover }) };
  });
  assert.equal(preview.ok, true);
  clock.mock.restore();
  for (const name of ["train-wave-1/recap.json", "train-wave-1.claim.json", "train-wave-1.settled.json",
    "wave-train-extension-receipt-1.json"]) {
    const target = join(directory, name);
    const original = fs.readFileSync(target);
    put(target, {});
    assert.equal(train().state, "unverified");
    assert.equal(train().wave, null);
    assert.throws(() => rotate());
    fs.writeFileSync(target, original);
  }
}

async function trainControls(t) {
  const previous = process.env.XDG_STATE_HOME;
  process.env.XDG_STATE_HOME = await scratch(t);
  t.after(() => { process.env.XDG_STATE_HOME = previous; });
  const { fleetStatus } = await loadWiki("wiki-fleet-status");
  const root = privateFixtureDirectory(await scratch(t));
  const vault = join(root, "vault");
  const directory = join(root, "private-sentinel");
  const local = join(vault, "_meta/local.md");
  const marker = join(directory, "wave-train.pause");
  const special = join(directory, "pause-train");
  const file = join(directory, "grant.json");
  const now = Date.now();
  const grant = { schema_version: 1, grant_id: "train", project: "alpha", max_waves: 1, max_wall_hours: 1,
    issued_at_ms: now - 10000, expires_at_ms: now - 5000, pause_file: "pause-train", auto_promote_loop_improvements: false };
  mkdir(directory);
  mkdir(join(vault, "projects/alpha/briefs/now"));
  put(join(vault, "scripts/wiki.mjs"), "throw Error('private-sentinel')");
  const binding = { project_key: "alpha", project_path: "projects/alpha", repository: "team/alpha" };
  const platform = "records_root_" + process.platform;
  const configure = rows => put(local, "---\nprojects: " + JSON.stringify(rows) + "\n---\n");
  const configured = { ...binding, records_root: join(root, "unused"), [platform]: directory };
  configure([configured]);
  const args = ["--vault", vault, "--project", "alpha"];
  const observe = () => readOnly(t, () => fleetStatus(["--vault", vault]).wikis[0].projects[0].train);
  const call = (command, extra = [], prefix = []) => cp.spawnSync(process.execPath,
    [...prefix, wikiCli, command, ...args, ...extra], { encoding: "utf8" });
  function result(command, action, extra = ["--json"], prefix) {
    const { status, stderr, stdout } = call(command, extra, prefix);
    if (!action) {
      assert.deepEqual([status, stdout, stderr], [1, "", "Train control failed.\n"]);
      return;
    }
    const paused = command === "train-pause";
    const line = extra.includes("--json") ? JSON.stringify({ schema_version: 1, project: args[3], paused, action }) :
      args[3] + ": " + action;
    assert.deepEqual([status, stdout, stderr], [0, line + "\n", ""]);
  }
  const pause = "train-pause", resume = "train-resume";
  const explicit = ["--records-root", directory];
  const fault = code => ["--import", "data:text/javascript," + encodeURIComponent(
    "import fs from 'node:fs'; import {syncBuiltinESMExports} from 'node:module';" + code + ";syncBuiltinESMExports()")];
  for (const extra of [["--json", "--json"], ["--project", "beta"], ["--private-sentinel"],
    ["--records-root", root], ["--records-root", directory + path.sep + "."]]) result(pause, null, extra);
  for (const rows of [[configured, configured], [{ ...binding, records_root: null }],
    [{ ...binding, [platform === "records_root_linux" ? "records_root_win32" : "records_root_linux"]: directory }]]) {
    configure(rows);
    result(pause, null, explicit);
  }
  assert.equal(fs.existsSync(marker), false);
  configure([configured]);
  mkdir(join(vault, "projects/beta/briefs/now"));
  const peerBinding = { project_key: "beta", project_path: "projects/beta", repository: "team/beta", records_root: directory };
  configure([configured, peerBinding]);
  result(pause, null);
  configure([configured]);
  const failRecheck = (target, replace = "") => fault(`
    const list = fs.readdirSync;
    const target = ${JSON.stringify(target)};
    fs.readdirSync = (...args) => {
      if (fs.existsSync(target)) {
        fs.readdirSync = list;
        ${replace}
        throw Error("private-sentinel");
      }
      return list(...args);
    }`);
  result(pause, null, [], failRecheck(marker));
  assert.equal(fs.existsSync(marker), false);
  result(pause, null, [], failRecheck(marker, "fs.appendFileSync(target, 'peer update')"));
  assert.equal(fs.readFileSync(marker, "utf8"), "peer update");
  fs.unlinkSync(marker);
  result(pause, null, [], failRecheck(marker, "fs.renameSync(target, target + '.old'); fs.writeFileSync(target, 'peer')"));
  assert.equal(fs.readFileSync(marker, "utf8"), "peer");
  fs.unlinkSync(marker);
  const { createPrivateMarker } = await loadWiki("scaffold");
  const originalError = new Error("verification failure");
  const { unchanged } = await loadWiki("wiki-runtime");
  const parentInfo = fs.statSync(directory, { bigint: true });
  let replacement;
  assert.throws(() => createPrivateMarker(directory, parentInfo, "wave-train.pause", opened => {
    fs.unlinkSync(marker);
    fs.writeFileSync(marker, "", { flag: "wx", mode: 0o600 });
    replacement = fs.lstatSync(marker, { bigint: true });
    assert.equal(unchanged(opened, replacement), false);
    throw originalError;
  }), error => error === originalError);
  assert.ok(unchanged(replacement, fs.lstatSync(marker, { bigint: true })));
  for (const key of ["ino", "ctimeNs", "mtimeNs", "birthtimeNs"]) {
    assert.equal(unchanged(replacement, { ...replacement, [key]: replacement[key] + 1n }), false, key);
  }
  fs.unlinkSync(marker);
  const failCleanup = () => { throw new Error("cleanup failure"); };
  const unlink = t.mock.method(fs, "unlinkSync", failCleanup);
  syncBuiltinESMExports();
  try {
    assert.throws(() => createPrivateMarker(directory, parentInfo, "wave-train.pause",
      () => { throw originalError; }), error => error === originalError);
    assert.equal(unlink.mock.callCount(), 1);
  } finally {
    unlink.mock.restore();
    syncBuiltinESMExports();
  }
  fs.unlinkSync(marker);
  const wikiProfile = join(vault, "projects/wiki/PROJECT.md");
  mkdir(path.dirname(wikiProfile));
  const changeProfile = (collide = false) => fault(`
    const list = fs.readdirSync;
    const profile = ${JSON.stringify(wikiProfile)};
    let reads = 0;
    fs.readdirSync = (dir, ...args) => {
      if (dir === ${JSON.stringify(join(vault, "projects"))} && ++reads === 2) {
        fs.writeFileSync(profile, "---\\ntype: project\\nrepo: team/alpha\\n---\\n");
        if (${collide}) fs.writeFileSync(${JSON.stringify(local)}, ${JSON.stringify(
          "---\nprojects: " + JSON.stringify([configured, { project_key: "wiki", records_root: directory }]) + "\n---\n")});
      }
      return list(dir, ...args);
    }`);
  result(pause, null, [], changeProfile());
  assert.equal(fs.existsSync(marker), false);
  fs.unlinkSync(wikiProfile);
  result(pause, "paused");
  put(wikiProfile, "---\ntype: project\nrepo: team/wiki\n---\n");
  const pausedMarker = fs.statSync(marker, { bigint: true });
  result(resume, null, [], changeProfile());
  assert.equal(fs.statSync(marker, { bigint: true }).ino, pausedMarker.ino);
  fs.unlinkSync(wikiProfile);
  result(resume, "resumed");
  result(pause, null, [], changeProfile(true));
  assert.equal(fs.existsSync(marker), false);
  put(wikiProfile, "---\ntype: project\nrepo: team/wiki\n---\n");
  const stale = { project_key: "wiki", project_path: "projects/wiki", repository: "team/wiki", repository_root: join(root, "gone") };
  configure([configured, stale]);
  result(pause, "paused");
  result(resume, "resumed");
  configure([configured, { ...stale, records_root: directory }]);
  result(pause, null);
  put(file, "private-sentinel");
  put(special, "keep");
  const redirected = join(root, "redirect");
  fs.symlinkSync(directory, redirected, "junction");
  configure([configured, { project_key: "wiki", records_root: redirected }]);
  result(pause, null);
  configure([{ ...binding, records_root: redirected }]);
  result(pause, null);
  configure([configured]);
  const independent = ["runner.lock/owner.json", "portfolio-alpha-budget.json", "pending-governance.json"];
  for (const name of independent) put(join(directory, name), "private-sentinel");
  result(pause, "paused", [...explicit, "--json"]);
  assert.equal(observe().paused, true);
  put(marker, "preserved");
  const original = fs.statSync(marker);
  result(pause, "already-paused", []);
  assert.equal(fs.statSync(marker).ino, original.ino);
  for (const bad of ["{", { ...grant, project: "beta" }, { ...grant, pause_file: "../private-sentinel" }]) {
    put(file, bad);
    result(resume, null);
    assert.equal(fs.readFileSync(marker, "utf8"), "preserved");
    assert.equal(fs.readFileSync(special, "utf8"), "keep");
  }
  put(file, grant);
  const peer = join(directory, "peer");
  fs.linkSync(special, peer);
  result(resume, null);
  fs.unlinkSync(peer);
  if (process.platform !== "win32") {
    for (const target of [directory, marker, special, file]) {
      const mode = fs.statSync(target).mode;
      fs.chmodSync(target, 0o755);
      result(resume, null);
      fs.chmodSync(target, mode);
    }
  }
  fs.renameSync(special, peer);
  fs.symlinkSync(root, special, "junction");
  result(resume, null);
  fs.unlinkSync(special);
  fs.renameSync(peer, special);
  result(resume, null, [], fault("fs.unlinkSync = () => { throw Error('private-sentinel') }"));
  assert.equal(fs.existsSync(marker), true);
  result(resume, null, [], fault("const unlink = fs.unlinkSync; fs.unlinkSync = p => { unlink(p); fs.appendFileSync(p.replace('pause-train','grant.json'), ' ') }"));
  assert.equal(fs.existsSync(special), false);
  assert.equal(fs.existsSync(marker), true);
  put(file, grant);
  put(special);
  result(resume, "resumed");
  assert.equal(observe().paused, false);
  for (const name of independent) {
    assert.equal(fs.readFileSync(join(directory, name), "utf8"), "private-sentinel");
    fs.unlinkSync(join(directory, name));
  }
  fs.rmdirSync(join(directory, "runner.lock"));
  assert.equal(observe().reason, "expired");
  assert.equal(fs.readFileSync(file, "utf8"), JSON.stringify(grant));
  result(resume, "already-resumed", []);
  fs.unlinkSync(file);
  put(special);
  result(pause, "already-paused", ["--json"], fault("const open = fs.openSync; fs.openSync = (p, flags, mode) => { if (flags === 'wx') fs.closeSync(open(p, flags, mode)); return open(p, flags, mode) }"));
  result(resume, "resumed");
  assert.ok(fs.existsSync(special));
  configure([{ ...binding, records_root: directory }]);
  const concurrent = await Promise.all([1, 2].map(() => promisify(cp.execFile)(process.execPath, [wikiCli, pause, ...args])));
  assert.deepEqual(concurrent.map(r => r.stdout).sort(), ["alpha: already-paused\n", "alpha: paused\n"]);
  for (const response of concurrent) assert.equal(response.stderr, "");
  put(file, { ...grant, expires_at_ms: now + 600000 });
  result(resume, "resumed", explicit);
  assert.equal(fs.existsSync(special), false);
  fs.unlinkSync(file);
  configure([]);
  const parent = join(process.env.XDG_STATE_HOME, "openspec-delivery");
  const fallback = join(parent, "alpha");
  result(resume, null);
  mkdir(parent);
  privateFixtureDirectory(parent);
  result(resume, "already-resumed");
  result(pause, "paused", explicit);
  assert.equal(observe(), null);
  assert.ok(fs.existsSync(marker));
  result(resume, "resumed", explicit);
  assert.equal(fs.existsSync(fallback), false);
  const { runTrainControl } = await loadWiki("wiki-train-control");
  const listFiles = fs.readdirSync;
  const list = t.mock.method(fs, "readdirSync", (...params) => {
    if (fs.existsSync(fallback)) throw originalError;
    return listFiles(...params);
  });
  const remove = t.mock.method(fs, "rmdirSync", failCleanup);
  try {
    assert.throws(() => runTrainControl([pause, ...args]), error => error === originalError);
    assert.equal(remove.mock.callCount(), 1);
  } finally {
    list.mock.restore();
    remove.mock.restore();
  }
  fs.rmdirSync(fallback);
  result(pause, null, [], failRecheck(fallback));
  assert.equal(fs.existsSync(fallback), false);
  result(pause, null, [], failRecheck(fallback, "fs.utimesSync(target, 1000, 1000)"));
  assert.equal(fs.statSync(fallback).mtimeMs, 1000000);
  fs.rmdirSync(fallback);
  result(pause, null, [], failRecheck(fallback, "fs.renameSync(target, target + '.old'); fs.mkdirSync(target)"));
  fs.rmdirSync(fallback);
  if (process.platform !== "win32") {
    result(pause, null, [], fault("process.umask(0o200)"));
    assert.equal(fs.existsSync(fallback), false);
  }
  for (const mask of [0o002, 0o022, 0o077]) {
    result(pause, "paused", ["--json"], fault("process.umask(" + mask + ")"));
    assert.equal(observe().paused, true);
    if (process.platform !== "win32") {
      assert.equal(fs.statSync(fallback).mode & 0o777, 0o700);
      assert.equal(fs.statSync(join(fallback, "wave-train.pause")).mode & 0o777, 0o600);
    }
    result(resume, "resumed");
    assert.equal(observe().paused, false);
    fs.rmdirSync(fallback);
  }
  args[3] = "wiki";
  put(join(vault, "projects/wiki/PROJECT.md"), "---\ntype: project\n---\n");
  put(local, "---\nvault_id: alpha-01\nprojects: []\n---\n");
  result(pause, "paused");
  assert.ok(fs.existsSync(join(parent, "wiki-998b4bc20326/wave-train.pause")));
  result(resume, "resumed");
  configure([{ project_key: "wiki", records_root: directory }]);
  result(pause, "paused");
  assert.ok(fs.existsSync(marker));
  result(resume, "resumed");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  test("fleet observations and train controls", testFleet);
}
