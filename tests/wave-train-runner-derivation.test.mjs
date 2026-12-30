import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { candidate, doctor, encodeCheckpoint, github, gitObservation, lockObservation, nativeMount, ownerObservation,
  pages, readBrief, readCheckpoint, writeCheckpoint } from "../skills/delivery-operations/release-train-supervisor/scripts/runner-custody.mjs";
import { derive, inspection, inspectMember, render } from "../skills/delivery-operations/release-train-supervisor/scripts/runner-derivation.mjs";
import { briefTemplate } from "../skills/delivery-operations/wiki-delivery-sync/scripts/wiki-transition.mjs";
import { emptyRecap, retainRecap } from "./delivery-operations-fixture.mjs";
import { claimWave, settleWave, grantDigest } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train.mjs";
import { status } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-runner.mjs";

const runner = fileURLToPath(new URL("../skills/delivery-operations/release-train-supervisor/scripts/wave-train-runner.mjs", import.meta.url));
const now = Date.parse("2026-01-01T12:00:00Z");
const clock = () => now;
const stamp = new Date(now - 3600000).toISOString();
const head = "b".repeat(40);
const change_id = "sample";
const wave_id = "grant-wave-1";
const plan = { change_id, head, planCommit: "a".repeat(40), planDigest: "c".repeat(64) };
const pass = { ...plan, identity: "unit", verdict: "pass", evidence: "d".repeat(64) };
const review = { ...pass, identity: "auditor", verdict: "approved" };
const slot = { ...plan, schema_version: 1, wave_id, state: "exited", stage: "brief", host_id: "host", boot_id: "boot",
  pid: 123, start_token: "secret", launch_id: "launch", launched_at: stamp, deadline_at: "2026-01-01T11:30:00Z",
  last_tick_at: stamp, attempts: 1, spend: 2, gates: [pass], review };
const member = { change_id, worktree: path.resolve("sample"), brief: path.resolve("sample.md"), lane: "now",
  stage: "brief", repository: "owner/repo", base: "main", initial_head: head, max_attempts: 3, max_spend: 10,
  checks: ["unit"], reviewer: "auditor" };
const wave = { schema_version: 1, wave_id, grant_id: "grant", wave_ordinal: 1, members: [member], started_at: stamp, closeout: {} };
const brief = { change_id, lane: "now", stage: "brief", scope_paths: ["src"] };
const grant = { grant_id: "grant", ordinal: 1, active: true };
const git = { head, busy: false, dirty: [] };
const base = { wave, slot, custody: true, owner: "exited", grant, brief, git: { ...git, after: head },
  discovery: { complete: true, pr: null }, plan: { approved: true, head, tasks: "- [x] 1.1 Complete" } };
const fresh = { ...slot, state: "new", attempts: 0, spend: 0, host_id: null, boot_id: null, pid: null, start_token: null,
  launch_id: null, launched_at: null, deadline_at: null, gates: null, review: null, planDigest: null, planCommit: null };
const checks = (...list) => list.map((verdict, i) => ({ name: i ? "other" : "unit", verdict }));
const pr = { head, state: "OPEN", merged: false, merge: "CLEAN", mergeable: "MERGEABLE",
  draft: false, checks: checks("SUCCESS"), review: "APPROVED", unresolved: 0 };

function expect(state, patch) {
  const input = { ...base, ...patch };
  const before = structuredClone(input);
  const result = derive(input, clock);
  assert.equal(result.state, state, JSON.stringify({ patch, result }));
  assert.deepEqual(input, before);
  if (state === "hold") assert.equal(result.action, null);
}

test("slot guard order, ownership, work history and exact plan receipts", () => {
  expect("push-and-pr", {});
  for (const key of Object.keys(base)) expect("hold", { [key]: undefined });
  for (const patch of [{ custody: false }, { owner: "unknown" }, { owner: "live" }, { owner: "none" },
    { grant: { ...grant, active: false } }, { grant: { ...grant, ordinal: 2 } }, { grant: { ...grant, grant_id: "other" } },
    { discovery: { complete: false, pr: null } }, { plan: { ...base.plan, head: plan.planCommit } },
    { plan: { ...base.plan, approved: false } }, { plan: { ...base.plan, tasks: "" } },
    { git: { ...base.git, after: plan.planCommit } }, { git: { ...base.git, busy: true, dirty: ["src/a"] } },
    { wave: { ...wave, members: [member, member] } }]) expect("hold", patch);
  for (const patch of [{ lane: "next" }, { stage: "other" }, { change_id: "fake" },
    { scope_paths: ["../src"] }, { scope_paths: [] }]) expect("hold", { brief: { ...brief, ...patch } });
  for (const patch of [{ attempts: 3 }, { spend: 10 }, { state: "running" }, { state: "launching", pid: null, start_token: null },
    { gates: null }, { review: null }, { gates: [pass, pass] }, { gates: [{ ...pass, verdict: "fail" }] },
    { gates: [{ ...pass, identity: "unknown" }] }, { review: { ...review, identity: "other" } },
    { review: { ...review, head: plan.planCommit } }, { review: { ...review, planDigest: pass.evidence } }]) {
    expect("hold", { slot: { ...slot, ...patch } });
  }
  expect("running", { slot: { ...slot, state: "running", spend: 10 }, owner: "live", grant: { ...grant, active: false } });
  expect("inspect-and-recover", { git: { ...base.git, dirty: ["src/a", "src/b"] } });
  for (const file of ["src-other", "src/../file", "/src/file", "src\\escape", "src//x"]) {
    expect("hold", { git: { ...base.git, dirty: ["src/a", file] } });
  }
  expect("phase1-propose", { slot: fresh, owner: "none", plan: { pristine: true } });
  expect("hold", { slot: fresh, owner: "none", plan: { pristine: false } });
  expect("hold", { slot: fresh, owner: "none", git: { ...base.git, dirty: ["src/a"] } });
  for (const tasks of ["- [ ] 1.1 Work", "- [X] Done\n- [ ] More"]) {
    expect("phase2-apply", { plan: { ...base.plan, tasks } });
  }
  expect("run-gates", { slot: { ...slot, gates: "awaiting", review: null } });
  expect("dispatch-review", { slot: { ...slot, review: "awaiting" } });
  expect("review-fix", { slot: { ...slot, review: { ...review, verdict: "findings" } } });
});

test("PR decisions classify causes before BLOCKED and stop at both lock boundaries", () => {
  const check = (state, patch, lock = "clear") => expect(state, { discovery: { complete: true, pr: { ...pr, ...patch } }, lock });
  for (const [verdict, state] of [["SUCCESS", "merge-ready"], ["FAILURE", "review-fix"], ["PENDING", "wait"]]) {
    const duplicates = [...checks("SUCCESS"), ...checks(verdict)];
    check(state, { checks: duplicates });
    check(state, { checks: duplicates.reverse() });
  }
  check("closeout", { state: "MERGED", merged: true, commit: plan.planCommit });
  for (const patch of [{ state: "MERGED", merged: true }, { state: "CLOSED" }, { merged: true }, { draft: true },
    { merge: "DIRTY", checks: checks("FAILURE") }, { mergeable: "CONFLICTING" }, { merge: "BLOCKED" },
    { mergeable: "UNKNOWN" }, { head: plan.planCommit }, { unresolved: 1 }, { checks: [] }, { checks: checks("UNKNOWN") },
    { review: "REVIEW_REQUIRED" }]) check("hold", patch);
  for (const key of Object.keys(pr)) check("hold", { [key]: undefined });
  check("review-fix", { merge: "BLOCKED", checks: checks("PENDING", "FAILURE") });
  check("review-fix", { merge: "BLOCKED", review: "REQUEST_CHANGES" });
  check("review-fix", { merge: "BEHIND", review: "CHANGES_REQUESTED" }, "held");
  check("wait", { merge: "BLOCKED", checks: checks("PENDING") });
  check("wait", { checks: checks("RUNNING") });
  for (const [patch, action] of [[{}, "merge-ready"], [{ merge: "BEHIND", checks: checks("PENDING") }, "update-branch"]]) {
    check(action, patch);
    check("wait", patch, "other");
    for (const lock of ["held", "mismatched", "unreadable", null]) check("hold", patch, lock);
    expect("hold", { discovery: { complete: true, pr: { ...pr, ...patch } } });
  }
});

function rootFor(t) {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "slot-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 5 }));
  if (process.platform === "win32") execFileSync("icacls", [root, "/inheritance:r", "/grant:r", process.env.USERNAME + ":(OI)(CI)F"]);
  for (const name of ["waves", change_id]) fs.mkdirSync(path.join(root, name), { mode: 0o700 });
  return root;
}

test("private codecs, immutable membership, closeout replay and failure-safe publication", t => {
  const root = rootFor(t);
  const write = (value, probes) => writeCheckpoint(root, value, probes);
  assert.equal(write(wave), "published");
  const closed = { ...wave, closeout: { recap: pass.evidence } };
  assert.equal(write(closed), "published");
  assert.equal(write(closed), "unchanged");
  assert.throws(() => write(wave));
  assert.throws(() => write({ ...closed, closeout: { recap: plan.planDigest } }));
  assert.throws(() => write({ ...closed, members: [{ ...member, stage: "different" }] }));
  assert.equal(write(slot), "published");
  const file = path.join(root, change_id, "runner-slot.json");
  const bytes = fs.readFileSync(file);
  assert.equal(bytes.toString(), JSON.stringify(slot, null, 2) + "\n");
  for (const patch of [{ schema_version: 2 }, { planDigest: null }, { unknown: true }, { attempts: -1 },
    { spend: Number.MAX_SAFE_INTEGER + 1 }, { pid: null }, { launched_at: "2026-02-31T12:00:00Z" },
    { change_id: "../bad" }, { wave_id: "con" }]) assert.throws(() => encodeCheckpoint({ ...slot, ...patch }));
  assert.throws(() => write({ ...slot, spend: 1 }));
  const next = { ...slot, spend: 3 };
  const fail = () => { throw Object.assign(new Error("busy"), { code: "EBUSY" }); };
  let tries = 0;
  assert.throws(() => write(next, { platform: "win32", rename() { tries++; fail(); } }));
  assert.equal(tries, 4);
  for (const probes of [{ publish: fail }, { rename: fail }, { mount: () => false }]) {
    assert.throws(() => write(next, probes));
    assert.deepEqual(fs.readFileSync(file), bytes);
    assert.deepEqual(fs.readdirSync(path.dirname(file)), ["runner-slot.json"]);
  }
  assert.equal(write(next, { syncDirectory: fail }), "hold");
  const read = () => readCheckpoint(root, "slot", change_id);
  assert.deepEqual(read(), next);
  const link = path.join(root, "link");
  fs.linkSync(file, link);
  assert.throws(read);
  fs.unlinkSync(link);
  if (process.platform !== "win32") {
    fs.chmodSync(file, 0o640);
    assert.throws(read);
    fs.chmodSync(file, 0o600);
    fs.chmodSync(path.dirname(file), 0o750);
    assert.throws(read);
    fs.chmodSync(path.dirname(file), 0o700);
  } else assert.throws(() => readCheckpoint(root, "slot", change_id, { acl: () => false }));
  for (const data of [bytes.subarray(0, -3), '{"pid":1,' + bytes.toString().slice(1),
    JSON.stringify({ ...slot, change_id: "other" }), Buffer.alloc(1048577)]) {
    fs.writeFileSync(file, data);
    assert.throws(read);
  }
  fs.symlinkSync(path.dirname(file), link, "junction");
  assert.throws(() => readCheckpoint(root, "slot", "link"));
});

test("DrvFs aliases, bounded doctor and process reuse fail closed", () => {
  const table = "1 0 8:1 / / rw - ext4 /dev/sda rw\n2 1 0:1 / /alias rw - 9p drvfs rw";
  assert.ok(nativeMount("/native/records", table));
  for (const file of ["/mnt/c/private", "/alias/private"]) assert.equal(nativeMount(file, table), false);
  const root = path.resolve("private");
  const probes = [];
  const good = doctor(root, (tool, args) => { probes.push([tool, ...args]); return "sensitive"; }, x => x, () => true);
  assert.equal(good.ready, true);
  assert.deepEqual(probes.slice(-3, -1), [["gh", "auth", "status", "--hostname", "github.com"], ["ssh-add", "-l"]]);
  for (const [ssh, https] of [[false, true], [true, false], [false, false]]) {
    const result = doctor(root, (tool, args) => {
      if (tool === "ssh-add" && !ssh || args[0] === "config" && !https) throw Error("unavailable");
      return "private";
    }, x => x, () => true);
    assert.equal(result.checks.ssh_agent, ssh);
    assert.equal(result.checks.https_credentials, https);
    assert.equal(result.checks.git_credentials, ssh || https);
    assert.equal(result.ready, ssh || https);
    assert.doesNotMatch(render(result, true), /"private"/);
  }
  assert.doesNotMatch(render(good, true), /sensitive/);
  const bad = doctor(root, () => { throw Error("secret timeout"); }, x => x, () => false);
  assert.equal(bad.ready, false);
  assert.doesNotMatch(render(bad), /secret/);
  if (process.platform === "linux") {
    const current = { ...slot, state: "running", host_id: os.hostname(), pid: process.pid,
      boot_id: fs.readFileSync("/proc/sys/kernel/random/boot_id", "utf8").trim() };
    assert.equal(ownerObservation(current), "unknown");
    const stat = fs.readFileSync("/proc/self/stat", "utf8");
    assert.equal(ownerObservation({ ...current, start_token: stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19] }), "live");
  }
});

test("pagination rejects missing, ambiguous, stale and failed discovery", () => {
  const page = (nodes, totalCount = nodes.length, more = false) => ({ nodes, totalCount,
    pageInfo: { hasNextPage: more, endCursor: "cursor" } });
  assert.equal(pages(cursor => cursor ? page([{ id: "two" }], 2) : page([{ id: "one" }], 2, true)).length, 2);
  assert.throws(() => pages(() => page([], 1)));
  assert.throws(() => pages(() => page([{ id: "one" }], 2, true)));
  const response = nodes => (tool, args) => {
    assert.equal(tool, "gh");
    assert.match(args.at(-1), /query=.?query .*states:\[OPEN,CLOSED,MERGED\]/);
    return JSON.stringify({ data: { repository: { nameWithOwner: member.repository, pullRequests: page(nodes) } } });
  };
  assert.deepEqual(github(member, head, response([])), base.discovery);
  for (const execute of [response([{ id: "a" }, { id: "b" }]), response([{ id: "a", number: 1,
    headRefName: "change/sample", headRefOid: plan.planCommit }]), () => '{"errors":[{}]}']) {
    assert.throws(() => github(member, head, execute));
  }
});

function tree(root) {
  return fs.readdirSync(root, { recursive: true }).sort().map(name => {
    const file = path.join(root, name);
    const stat = fs.lstatSync(file);
    return [name, stat.mtimeMs, stat.isFile() && fs.readFileSync(file).toString("base64")];
  });
}

test("inspection ignores forged handovers, compares stable evidence and never invokes effects", t => {
  const root = rootFor(t);
  writeCheckpoint(root, wave);
  writeCheckpoint(root, slot);
  fs.writeFileSync(path.join(root, change_id, "driver-handover.json"), JSON.stringify({
    state: "ready", head, gates: [pass], review, merged: true, deadline_at: stamp, pid: process.pid }));
  const before = tree(root);
  const deny = () => assert.fail("unexpected effect");
  const probes = { clock, brief: () => brief, git: () => git, owner: () => "exited", github: () => base.discovery,
    candidate: () => base.plan, lock: deny, dispatch: deny, kill: deny, write: deny };
  const result = inspection(root, change_id, {}, grant, probes);
  assert.equal(result.slots[0].state, "push-and-pr");
  assert.equal(result.slots[0].age_seconds, 3600);
  assert.deepEqual(JSON.parse(render(result, true)), result);
  for (const value of ["push-and-pr", head, "3600", "approved", "pass", stamp]) assert.ok(render(result).includes(value));
  assert.doesNotMatch(render(result), /secret|start_token/);
  const inspect = patch => inspectMember(root, wave, member, grant, { ...probes, ...patch });
  for (const source of ["brief", "owner", "git", "github", "candidate"]) {
    const held = inspect({ [source]: () => { throw Error("secret"); } });
    assert.equal(held.state, "hold");
    assert.doesNotMatch(render(held, true), /secret/);
  }
  assert.equal(inspect({ revalidate: () => false }).state, "hold");
  let reads = 0;
  assert.equal(inspect({ git: () => ++reads === 1 ? git : { ...git, head: plan.planCommit } }).state, "hold");
  assert.equal(inspect({ github: () => ({ complete: true, pr }), lock: () => "other" }).state, "wait");
  assert.deepEqual(tree(root), before);
  fs.unlinkSync(path.join(root, change_id, "runner-slot.json"));
  assert.equal(inspection(root, undefined, {}, grant, probes).slots[0].state, "hold");
});

test("CLI preserves legacy status, rejects mixed selectors and surfaces missing members without loading the host", t => {
  const root = rootFor(t);
  fs.rmdirSync(path.join(root, "waves"));
  const value = { schema_version: 1, project: "demo", grant_id: "grant", issued_at_ms: now, expires_at_ms: now + 100000,
    max_waves: 1, max_wall_hours: 1, pause_file: "wave-train.pause", auto_promote_loop_improvements: false };
  fs.writeFileSync(path.join(root, "grant.json"), JSON.stringify(value), { mode: 0o600 });
  fs.writeFileSync(path.join(root, "runner-host.mjs"), 'import fs from "node:fs";fs.writeFileSync(new URL("marker",import.meta.url),"loaded")');
  const cli = (...args) => spawnSync(process.execPath, [runner, ...args, "--records-root", root], { encoding: "utf8" });
  assert.deepEqual(JSON.parse(cli("status", "--json").stdout), JSON.parse(JSON.stringify(status(root))));
  assert.match(cli("status").stdout, /stage idle/);
  const folder = path.join(root, wave_id);
  fs.mkdirSync(folder, { mode: 0o700 });
  for (const hold of ["Unconfirmed Driver custody", "CanceledByReconciliation", "Evidence or authority required", "private text"]) {
    fs.writeFileSync(path.join(folder, "state.json"), JSON.stringify({ stage: "FIX", hold }), { mode: 0o600 });
    const expected = JSON.parse(JSON.stringify(status(root)));
    if (hold === "private text") expected.hold = "held";
    assert.deepEqual(JSON.parse(cli("status", "--json").stdout), expected);
  }
  fs.rmSync(folder, { recursive: true, maxRetries: 5 });
  fs.mkdirSync(path.join(root, "waves"), { mode: 0o700 });
  writeCheckpoint(root, wave);
  const before = tree(root);
  const model = JSON.parse(cli("status", "--json").stdout);
  assert.equal(model.slots[0].state, "hold");
  assert.equal(cli("explain-slot", change_id).stdout.trim(), render(model));
  for (const args of [["status", "--json", "--json"], ["status", "--timer-context"], ["explain-slot", "../bad"],
    ["explain-slot", "unknown"], ["doctor"], ["status", "--host-sha256", "bad"]]) assert.equal(cli(...args).status, 1);
  assert.deepEqual(tree(root), before);

  const settlementKey = generateKeyPairSync("ed25519").privateKey;
  const handoverSha256 = plan.planDigest;
  const claimLegacy = () => claimWave({ directory: root, grant: value, handoverSha256, clock, settlementKey,
    readLive: () => ({ grant_sha256: grantDigest(value), revoked: false, phase_authority: true,
      live_scope_verified: true, handover_sha256: handoverSha256, adapter: "herdr", adapter_qualified: true,
      goal_drift: false, scope_drift: false, invariant_drift: false, ci_failure: false, security_finding: false }) });
  assert.throws(claimLegacy, /tick engine/);
  fs.renameSync(path.join(root, "waves"), path.join(root, "inspection-fixture"));
  const claim = claimLegacy();
  fs.renameSync(path.join(root, "inspection-fixture"), path.join(root, "waves"));
  const input = { directory: root, grant: value, wave: 1, settlementKey, settlement: { claim_id: claim.claim_id,
    outcome: "never_launched", no_pending_launch_verified: true, evidence_sha256: pass.evidence } };
  settleWave({ ...input, settlement: retainRecap(input) });
  fs.writeFileSync(path.join(folder, "state.json"), JSON.stringify({ stage: "LOOP" }), { mode: 0o600 });
  assert.equal(status(root).stage, "exhausted");
  assert.deepEqual(JSON.parse(cli("status", "--json").stdout), JSON.parse(JSON.stringify(status(root))));
  assert.equal(JSON.parse(cli("explain-slot", change_id, "--json").stdout).slots[0].change_id, change_id);
});

test("real Git probes read tasks at the pinned commit and see tracked and untracked paths", t => {
  const root = rootFor(t);
  const worktree = path.join(root, "repo");
  fs.mkdirSync(worktree);
  const invoke = (...args) => execFileSync("git", ["-C", worktree, ...args], { encoding: "utf8" }).trim();
  invoke("init", "-q", "-b", "change/sample");
  invoke("remote", "add", "origin", "https://github.com/Owner/Repo.git");
  const dir = path.join(worktree, "openspec", "changes", change_id);
  fs.mkdirSync(dir, { recursive: true });
  const task = path.join(dir, "tasks.md");
  fs.writeFileSync(task, "+   [ ] 1.1 Pending\n");
  invoke("add", ".");
  invoke("-c", "user.name=Fixture", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", "commit", "-qm", "plan");
  const sha = invoke("rev-parse", "HEAD");
  fs.writeFileSync(task, "+   [x] 1.1 Pending\n");
  fs.writeFileSync(path.join(worktree, "untracked"), "work");
  const file = path.join(root, change_id, "supervisor-decision.json");
  fs.writeFileSync(file, JSON.stringify({ schema_version: 1, change_id, decision_id: "approval", action: "approve",
    planCommit: sha, planDigest: plan.planDigest, issued_at: "2020-01-01T00:00:00Z" }), { mode: 0o600 });
  const before = tree(root);
  const observed = gitObservation({ ...member, worktree });
  assert.equal(observed.head, sha);
  assert.deepEqual(observed.dirty.sort(), ["openspec/changes/sample/tasks.md", "untracked"]);
  assert.match(candidate(root, { ...slot, head: sha, planCommit: sha }, observed.git).tasks, /\[ \]/);
  assert.deepEqual(tree(root), before);
  const briefFile = path.join(root, "brief.md");
  fs.writeFileSync(briefFile, "---\nchange_id: sample\nlane: now\nstage: brief\nscope_paths: src\n---\n");
  assert.deepEqual(readBrief(briefFile), brief);
  fs.writeFileSync(briefFile, '---\nchange_id: sample\nlane: now\nstage: brief\nscope_paths: "src, tests"\n---\n');
  assert.deepEqual(readBrief(briefFile).scope_paths, ["src", "tests"]);
  invoke("add", "openspec");
  invoke("-c", "user.name=Fixture", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", "commit", "-qm", "done");
  const completed = candidate(root, { ...slot, head: invoke("rev-parse", "HEAD"), planCommit: sha }, observed.git);
  assert.match(completed.tasks, /^\+   \[x\]/);
  for (const marker of ["rebase-merge", "MERGE_HEAD", "CHERRY_PICK_HEAD", "index.lock"]) {
    const target = path.join(worktree, ".git", marker);
    fs.writeFileSync(target, sha);
    assert.ok(gitObservation({ ...member, worktree }).busy);
    fs.unlinkSync(target);
  }
});

test("Refinery wait requires the matching other worktree, slot and exact initial head", t => {
  const root = rootFor(t);
  const hash = value => createHash("sha256").update(value).digest("hex");
  const repository = hash("network:github.com/owner/repo");
  const other = { ...member, repository: "Owner/Repo", change_id: "second", worktree: path.join(root, "second-work") };
  fs.mkdirSync(path.join(root, "second"), { mode: 0o700 });
  writeCheckpoint(root, { ...fresh, change_id: "second" });
  const claim = { candidate: "second", repository, worktree: hash(other.worktree), acquired_at: 1,
    initial_head: head, released_at: null };
  const check = record => {
    const file = path.join(root, "refinery-" + repository + ".json");
    if (record) fs.writeFileSync(file, JSON.stringify(record), { mode: 0o600 });
    return lockObservation(root, member, { ...wave, members: [member, other] }, request => {
      assert.equal(request.action, "inspect");
      return { repository, record };
    });
  };
  assert.equal(check(null), "clear");
  assert.equal(check(claim), "other");
  assert.equal(check({ ...claim, candidate: change_id }), "held");
  assert.equal(check({ ...claim, initial_head: plan.planCommit }), "held");
  assert.throws(() => check({ ...claim, repository: "wrong" }));
});

test("query-only PR snapshots bind all pages, reject drift and prove squash merges independently", () => {
  const identity = { id: "pr", number: 42, state: "OPEN", headRefOid: head, headRefName: "change/sample",
    headRepository: { nameWithOwner: member.repository }, baseRefName: "main", merged: false, mergedAt: null,
    isDraft: false, mergeStateStatus: "CLEAN", mergeable: "MERGEABLE", reviewDecision: "APPROVED" };
  function connection(nodes, more = false, totalCount = nodes.length) {
    return { nodes, totalCount, pageInfo: { hasNextPage: more, endCursor: "next" } };
  }
  function collect(initial, drift = {}, empty = false) {
    return github(member, head, (tool, args) => {
      assert.equal(tool, "gh");
      assert.deepEqual(args.slice(0, -1), ["api", "--hostname", "github.com", "graphql", "-f"]);
      const query = args.at(-1);
      assert.match(query, /^query=query /);
      assert.doesNotMatch(query, /mutation/);
      const repository = { nameWithOwner: member.repository.toUpperCase() };
      if (query.includes("pullRequests(")) repository.pullRequests = connection([initial]);
      else if (query.includes("object(")) {
        const second = query.includes('after:"next"');
        const contexts = connection([{ id: second ? "b" : "a", name: second ? "unit" : "style",
          status: "COMPLETED", conclusion: "SUCCESS" }], !second, 2);
        repository.object = { oid: head, statusCheckRollup: empty ? null : { contexts } };
      } else {
        repository.pullRequest = { ...initial, ...drift };
        if (query.includes("reviewThreads")) repository.pullRequest.reviewThreads = connection([{ id: "t", isResolved: true }]);
      }
      return JSON.stringify({ data: { repository } });
    });
  }
  expect("merge-ready", { discovery: collect(identity), lock: "clear" });
  expect("merge-ready", { discovery: collect({ ...identity, reviewDecision: null,
    headRepository: { nameWithOwner: "Owner/Repo" } }), lock: "clear" });
  const missing = collect({ ...identity, reviewDecision: "CHANGES_REQUESTED" }, {}, true);
  assert.deepEqual(missing.pr.checks, []);
  expect("review-fix", { discovery: missing });
  expect("update-branch", { discovery: collect({ ...identity, mergeStateStatus: "BEHIND" }, {}, true), lock: "clear" });
  assert.throws(() => collect(identity, { headRefOid: plan.planCommit }));
  assert.throws(() => collect({ ...identity, baseRefName: "other" }));
  const merged = { ...identity, state: "MERGED", merged: true, mergedAt: stamp, mergeCommit: { oid: plan.planCommit } };
  expect("closeout", { discovery: collect(merged) });
  expect("hold", { discovery: collect({ ...merged, mergeCommit: null }) });
  assert.throws(() => collect(merged, { merged: false }));
});

test("Windows retry revalidates the staging identity and preserves a swapped leaf", t => {
  const root = rootFor(t);
  writeCheckpoint(root, slot);
  let replacement;
  let calls = 0;
  assert.throws(() => writeCheckpoint(root, { ...slot, spend: 4 }, { platform: "win32", rename(temp) {
    calls++;
    replacement = temp;
    fs.renameSync(temp, temp + ".original");
    fs.writeFileSync(temp, "foreign", { mode: 0o600 });
    throw Object.assign(Error("busy"), { code: "EPERM" });
  } }));
  assert.equal(calls, 1);
  assert.equal(fs.readFileSync(replacement, "utf8"), "foreign");
  assert.deepEqual(readCheckpoint(root, "slot", change_id), slot);
});

test("wiki template lists and directory scopes retain exact path boundaries", t => {
  const file = path.join(rootFor(t), "brief.md");
  const template = briefTemplate("demo", change_id, "sample", "A: title", "now");
  function read(fields) {
    fs.writeFileSync(file, template.replace("stage: brief", "stage: 'brief'\n\n# scopes\n" + fields));
    return readBrief(file);
  }
  const block = read("scope_paths:\n  - 'src/'\n  # more\n  - tests/\ntags: [a, 'it''s, ok']\ncustom_review_gates:\n  - unit");
  assert.deepEqual(block.prs, []);
  assert.deepEqual(block.tags, ["a", "it's, ok"]);
  assert.deepEqual(block.custom_review_gates, ["unit"]);
  const flow = read('scope_paths: ["src/", \'tests/\'] # directories');
  for (const input of [flow, block, { ...brief, scope_paths: ["src/", "tests/"] }]) {
    if (input === flow || input === block) assert.deepEqual(input.scope_paths, ["src", "tests"]);
    for (const dirty of ["src/a.js", "src-other/a.js", "src/"]) {
      expect(dirty === "src/a.js" ? "inspect-and-recover" : "hold",
        { brief: input, git: { ...base.git, dirty: [dirty] } });
    }
  }
  for (const entry of ["src//", "../src/", "/src/", "src//sub"]) {
    assert.throws(() => read("scope_paths: " + entry));
    expect("hold", { brief: { ...brief, scope_paths: [entry] } });
  }
  for (const value of ["[src", "[src,,test]", "'src", '"src', "src\nstage: brief", "src\n  - x", "[src]junk"]) {
    assert.throws(() => read("scope_paths: " + value));
  }
});

test("admission freezes the starting brief while live stage progress is monotonic", () => {
  const current = { ...brief, stage: "implementing" };
  const working = { ...slot, stage: "implementing" };
  expect("hold", { slot: fresh, owner: "none", plan: { pristine: true }, brief: current });
  expect("push-and-pr", { slot: working, brief: current, wave: { ...wave, members: [{ ...member, lane: "next" }] } });
  const live = { slot: { ...working, state: "running" }, owner: "live" };
  expect("running", { ...live, brief: { ...current, stage: "reviewing" } });
  for (const stage of ["proposing", "unknown", "merged"]) expect("hold", { ...live, brief: { ...current, stage } });
  const shipped = { ...current, lane: "shipped", stage: "merged" };
  expect("hold", { slot: working, brief: shipped });
  expect("closeout", { slot: working, brief: shipped,
    discovery: { complete: true, pr: { ...pr, state: "MERGED", merged: true, commit: plan.planCommit } } });
});

test("inspection follows unique wiki moves and holds on ambiguous or unstable shipment", t => {
  const root = rootFor(t);
  const briefs = path.join(root, "project", "briefs");
  const file = lane => path.join(briefs, lane, change_id + ".md");
  const next = file("next");
  const current = file("now");
  const shipped = file("shipped/2026-12");
  const duplicate = file("shipped/2026-11");
  for (const target of [next, current, shipped, duplicate]) fs.mkdirSync(path.dirname(target), { recursive: true });
  const frozen = { ...member, lane: "next", brief: next };
  const enrolled = { ...wave, members: [frozen] };
  const inspect = (pull, during = () => {}) => inspectMember(root, enrolled, frozen, grant, {
    clock, read: (_, kind) => kind === "slot" ? slot : enrolled,
    owner: () => "exited", git: () => git, lock: () => "clear",
    github: () => {
      during();
      return { complete: true, pr: pull };
    },
  }).state;
  const merged = { ...pr, state: "MERGED", merged: true, commit: plan.planCommit };
  const write = (target, lane, stage, status) => fs.writeFileSync(target,
    `---\nchange_id: ${change_id}\nlane: ${lane}\nstage: ${stage}\nstatus: ${status}\nscope_paths: src\n---\n`);
  write(next, "next", "brief", "ready");
  fs.renameSync(next, current);
  assert.equal(inspect(pr), "hold");
  write(current, "now", "pr-open", "active");
  assert.equal(inspect(pr), "merge-ready");
  fs.renameSync(current, shipped);
  write(shipped, "shipped", "pr-open", "shipped");
  assert.equal(inspect(pr), "hold");
  assert.equal(inspect(merged), "closeout");
  fs.copyFileSync(shipped, duplicate);
  assert.equal(inspect(merged), "hold");
  fs.unlinkSync(duplicate);
  assert.equal(inspect(merged, () => fs.appendFileSync(shipped, "changed body")), "hold");
  assert.equal(inspect(merged, () => fs.renameSync(shipped, duplicate)), "hold");
  fs.unlinkSync(duplicate);
  assert.equal(inspect(merged), "hold");
  if (process.platform !== "win32") {
    fs.symlinkSync(path.dirname(duplicate), path.join(briefs, "shipped", "2026-10"));
    write(duplicate, "shipped", "pr-open", "shipped");
    assert.equal(inspect(merged), "hold");
  }
});

test("Darwin ps rejects dead process states with matching start tokens", () => {
  const current = { ...slot, host_id: os.hostname(), pid: process.pid, state: "running" };
  const observe = state => ownerObservation(current, (tool, args) => {
    if (tool === "/usr/sbin/sysctl") return current.boot_id;
    assert.deepEqual(args, ["-axo", "pid=,state=,lstart="]);
    return process.pid + " " + state + " " + current.start_token;
  }, "darwin");
  assert.equal(observe("S+"), "live");
  for (const state of ["Z+", "X"]) assert.throws(() => observe(state));
});

test("Windows owner probes isolate modules and disable stdin", t => {
  const current = { ...slot, state: "running", host_id: os.hostname(), pid: process.pid };
  if (process.platform !== "win32") {
    const old = process.env.SystemRoot;
    t.after(() => {
      if (old === undefined) delete process.env.SystemRoot;
      else process.env.SystemRoot = old;
    });
    process.env.SystemRoot = path.win32.join("W:", "System");
  }
  assert.equal(ownerObservation(current, (tool, args, env) => {
    assert.equal(env.PSModulePath, path.win32.join(process.env.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "Modules"));
    assert.deepEqual(args.slice(2, 4), ["-InputFormat", "None"]);
    return "boot\r\nsecret\r\n";
  }, "win32"), "live");
  if (process.platform === "win32") {
    const tokens = execFileSync(path.join(process.env.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe"),
      ["-NoProfile", "-NonInteractive", "-InputFormat", "None", "-Command",
        "(Get-CimInstance Win32_OperatingSystem).LastBootUpTime.ToUniversalTime().Ticks; " +
        "(Get-CimInstance Win32_Process -Filter 'ProcessId=" + process.pid + "').CreationDate.ToUniversalTime().Ticks"],
      { encoding: "utf8", timeout: 15000 }).trim().split(/\r?\n/);
    assert.equal(ownerObservation({ ...current, boot_id: tokens[0], start_token: tokens[1] }), "live");
  }
});

test("Windows Git ignores worktree git.exe and observes long paths", { skip: process.platform !== "win32" }, t => {
  const worktree = path.join(rootFor(t), "repo");
  fs.mkdirSync(worktree);
  const git = (...args) => execFileSync("git", ["-C", worktree, "-c", "core.longpaths=true", ...args]);
  git("init", "-q", "-b", "change/sample");
  git("remote", "add", "origin", "https://github.com/Owner/Repo.git");
  git("-c", "user.name=Fixture", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false",
    "commit", "--allow-empty", "-qm", "empty");
  const file = "nested/".repeat(40) + "file";
  fs.mkdirSync(path.dirname(path.join(worktree, file)), { recursive: true });
  fs.writeFileSync(path.join(worktree, file), "changed");
  fs.writeFileSync(path.join(worktree, "git.exe"), "decoy");
  assert.deepEqual(gitObservation({ ...member, worktree: worktree.toUpperCase() }).dirty.sort(), ["git.exe", file]);
});

test("tick-only status advances through verified ordinals and retains final explain-slot", t => {
  const root = rootFor(t);
  const keys = generateKeyPairSync("ed25519");
  const operator = generateKeyPairSync("ed25519");
  const value = { schema_version: 1, project: "demo", grant_id: "grant", issued_at_ms: now, expires_at_ms: now + 100000,
    max_waves: 3, max_wall_hours: 1, pause_file: "wave-train.pause", auto_promote_loop_improvements: false,
    closeout_public_key: keys.publicKey.export({ type: "spki", format: "der" }).toString("base64"),
    recovery_public_key: operator.publicKey.export({ type: "spki", format: "der" }).toString("base64") };
  const publish = (name, data) => fs.writeFileSync(path.join(root, name), JSON.stringify(data), { mode: 0o600 });
  publish("grant.json", value);
  const checksum = value => createHash("sha256").update(value).digest("hex");
  const source = "---\nchange_id: sample\nlane: parked\nstage: brief\nscope_paths: src\n---\n";
  const file = path.join(root, "briefs", "now", "sample.md");
  fs.mkdirSync(path.join(root, "briefs", "parked"), { recursive: true });
  fs.writeFileSync(path.join(root, "briefs", "parked", "sample.md"), source);
  const at = n => ({ ...wave, members: [{ ...member, brief: file }], wave_id: "grant-wave-" + n, wave_ordinal: n, closeout: {} });
  const close = entry => {
    const folder = path.join(root, "briefs");
    for (const lane of ["now", "parked"]) fs.mkdirSync(path.join(folder, lane), { recursive: true });
    const output = (key, artifact) => {
      const receipt = { status: "verified", artifact };
      entry.closeout[key] = checksum(JSON.stringify(receipt));
      publish(entry.wave_id + "." + key + ".json", receipt);
    };
    const park = JSON.stringify(["park", grantDigest(value), entry.wave_id, change_id, head]);
    const approval = sign(null, Buffer.from(park), operator.privateKey).toString("base64");
    const proof = { change_id, wave_id: entry.wave_id, outcome: "parked", approval, brief: checksum(source), head, commit: null };
    output("settlement-" + checksum(change_id), proof);
    const recap = emptyRecap({ wave: entry.wave_ordinal, claim_id: entry.wave_id, grant_sha256: grantDigest(value),
      handover_sha256: checksum(JSON.stringify(entry.members)) }, { outcome: "launched", evidence_sha256: checksum(JSON.stringify([proof])) });
    recap.answers["1"] = "No hosted CI runs for parked work.";
    output("wave-recap", recap);
    output("pitfalls", { audited: true, pitfalls: recap.pitfalls, keys: [] });
    output("relay", { keys: [] });
    const message = JSON.stringify(["tick-closeout-v1", grantDigest(value), entry]);
    const terminal = createHash("sha256").update(message).digest("hex");
    writeCheckpoint(root, { ...entry, closeout: { ...entry.closeout, terminal } });
    assert.throws(() => status(root));
    publish(entry.wave_id + ".terminal.json", { signature: sign(null, Buffer.from(message), keys.privateKey).toString("base64") });
  };
  const view = (...args) => JSON.parse(execFileSync(process.execPath, [runner, ...args, "--records-root", root, "--json"]));
  writeCheckpoint(root, at(1));
  writeCheckpoint(root, at(2));
  assert.throws(() => status(root));
  close(at(1));
  for (const ordinal of [2, 3]) {
    writeCheckpoint(root, at(ordinal));
    assert.equal(view("status").wave, ordinal);
    assert.equal(view("explain-slot", change_id).wave, ordinal);
    close(at(ordinal));
  }
  assert.equal(view("status").stage, "exhausted");
  assert.equal(view("status").slots, undefined);
  assert.equal(view("explain-slot", change_id).slots[0].change_id, change_id);
  expect("hold", { discovery: { complete: true, pr: { ...pr, mergeable: "UNKNOWN", checks: checks("FAILURE") } } });
});
