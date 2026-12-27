import { fixtureTest } from "./test-shards.mjs";
import "./wiki-brief-grooming.mjs";
import { reviewAdmittedBrief } from "./wiki-review-gates.mjs";
import "./wiki-issue-intake.mjs";
import childProcess from "node:child_process";
import { pathToFileURL } from "node:url";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import fs from "node:fs";
import assert from "node:assert/strict";
import { cp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import path from "node:path";
import {
  boot, cloneFixture, commitFixture, date, digest, exampleId, exists, gitIn, loadWiki, markdown, note, privateNote, privateFixtureDirectory,
  read, registerProject, repoPair, run, scratch, seedExistingBrief, snapshotFiles, testWaveScopes, wikiCli, write,
} from "./delivery-operations-fixture.mjs";

function openSpecReports(windows, version = "2.4.2") {
  return {
    "version --json": { schemaVersion: 1, version, install: windows ?
      { scope: "global", packageManager: "npm" } : { scope: "standalone", packageManager: null } },
    "config list --json": {}, "workset list --json": { worksets: [], status: [] },
    "update --dry-run --json": { notes: [], asks: false, changes: [], failures: [] },
  };
}

function offlineOpenSpec(home, { calls = [] } = {}) {
  const reports = openSpecReports(false, "2.5.0");
  return {
    platform: "linux", home, env: { PATH: "/fixture" },
    filesystem: { statSync: file => ({ isFile: () => file === "/fixture/openspec" }),
      realpathSync: file => file, accessSync() {} },
    command(file, argv, options) {
      calls.push({ file, argv, options });
      const report = reports[argv.join(" ")];
      if (!report || options.env.OPENSPEC_NO_UPDATE_CHECK !== "1") return { status: 1 };
      return { status: 0, stdout: JSON.stringify(report) };
    },
  };
}

async function protectClaimFixture(remote) {
  const hook = path.join(remote, "hooks", "pre-receive");
  await writeFile(hook, [
    "#!/bin/sh",
    "while read old new ref; do",
    '  [ "$ref" = refs/heads/claims ] || continue',
    '  [ "$new" != 0000000000000000000000000000000000000000 ] || exit 1',
    '  git merge-base --is-ancestor "$old" "$new" || exit 1',
    "done",
    "",
  ].join("\n"), { mode: 0o755 });
  return hook;
}

function claimFixtureProvider(remote, now = Date.now) {
  return {
    defaultBranch: "main",
    now,
    protection: () => fs.existsSync(path.join(remote, "hooks", "pre-receive"))
      ? { oid: gitIn(remote, "rev-parse", "refs/heads/claims"), time: now() }
      : null,
    inFlight: () => ({ branch: null, branchTime: null, pulls: [], issue: null }),
  };
}

async function checkWikiHelpers() {
  const [lib, claims, evidence, scaffold, paths, check, runtime, overlap, briefs] = await Promise.all([
    "lib", "wiki-claims", "wiki-publication-evidence", "scaffold", "scaffold-paths",
    "wiki-check", "wiki-runtime", "wiki-overlap", "wiki-briefs",
  ].map(loadWiki));
  for (const [source, destination, names] of [
    [lib, evidence, ["githubIdentity", "parseRoster", "parseApiResponse", "parseWorktrees", "validateRuleset", "ClaimRefusal"]],
    [claims, evidence, ["latestClaim", "validateCheckpoint", "dependencyIds", "claimCard", "projectClaim", "validateCustody"]],
    [scaffold, paths, ["parseBaselineGeneration", "parseRuntimeOwnership"]],
    [check, runtime, ["checkAdapters", "checkLogs", "checkHot", "checkOrphans", "extractHeadings", "matchesHeading"]],
    [overlap, briefs, ["readGoalContract", "normalizeScopePath", "resolveScopeToken", "pathsOverlap"]],
  ]) {
    for (const name of names) {
      assert.equal(typeof destination[name], "function", name);
      assert.equal(source[name], destination[name], name);
    }
  }
  assert.deepEqual([...lib.parseRoster("one, two")], ["one", "two"]);
  assert.throws(() => lib.parseRoster("one, ONE"), /roster is missing or malformed/);
  assert.deepEqual(lib.parseApiResponse({ status: 0, stdout: "[[1],[2]]" }, true).data, [1, 2]);
  assert.throws(() => lib.parseApiResponse({ status: 0, stdout: "[1]" }, true), /incomplete evidence/);
  const event = { epoch: 1, seq: 1, state: "released" };
  assert.equal(claims.latestClaim([event]), event);
  assert.throws(() => claims.latestClaim([event, { ...event, seq: 2 }]), /history is inconsistent/);
  assert.deepEqual(claims.dependencyIds("none"), []);
  assert.throws(() => claims.dependencyIds("partial"), /distinct full change IDs/);
  const manifest = Object.fromEntries(paths.runtimeNames.map(name => [name, "a".repeat(64)]));
  assert.deepEqual(scaffold.parseRuntimeOwnership(Buffer.from(JSON.stringify(manifest))).previous, manifest);
  assert.throws(() => scaffold.parseRuntimeOwnership(Buffer.from("{}")), /Ambiguous runtime ownership/);
  const headings = check.extractHeadings("# **A title**\n~~~\n# Hidden\n~~~");
  assert.ok(check.matchesHeading(headings, "a-title"));
  assert.ok(!check.matchesHeading(headings, "hidden"));
  assert.equal(overlap.normalizeScopePath("./src\\file.js"), "src/file.js");
  assert.throws(() => overlap.normalizeScopePath("src/../file.js"), /Unsafe scope path/);
  assert.equal(overlap.readGoalContract("~~~openspec-goal-contract\n{}\n~~~"), "{}");
  assert.throws(() => overlap.readGoalContract("~~~openspec-goal-contract"), /Invalid goal contract fence/);
}

fixtureTest("claim rules require full active GitHub protection and no hidden bypass", async () => {
  const { githubClaimProtection } = await loadWiki("wiki-claims");
  const oid = "a".repeat(40);
  const allow = {
    "/branches/claims": { name: "claims", protected: true, commit: { sha: oid }, protection: { enabled: false } },
    "/rules/branches/claims": ["deletion", "non_fast_forward"].map(type => ({ type, ruleset_id: 1, ruleset_source_type: "Repository" })),
    "/rulesets/1": { id: 1, target: "branch", enforcement: "active", conditions: { ref_name: { include: ["refs/heads/claims"], exclude: [] } },
      bypass_actors: [], current_user_can_bypass: "never", rules: [{ type: "deletion" }, { type: "non_fast_forward" }] },
  };
  const host = { host: "github.com", repository: "fixture/wiki" };
  const readProtection = (shape) => githubClaimProtection(host, (_, route) => ({ data: shape[route.slice("repos/fixture/wiki".length)], time: 100 }));
  assert.deepEqual(readProtection(allow), { oid, time: 100 });
  for (const mutate of [
    (shape) => { delete shape["/rulesets/1"].bypass_actors; },
    (shape) => { shape["/rulesets/1"].bypass_actors.push({ actor_id: 1 }); },
    (shape) => { shape["/rulesets/1"].current_user_can_bypass = "always"; },
    (shape) => { shape["/rulesets/1"].conditions.ref_name.exclude.push("refs/heads/claims"); },
    (shape) => { shape["/rulesets/1"].enforcement = "disabled"; },
    (shape) => { shape["/branches/claims"].protected = false; },
    (shape) => { shape["/branches/claims"].protection.enabled = true; },
    (shape) => { shape["/rules/branches/claims"].push({ type: "pull_request" }); },
    (shape) => { shape["/rules/branches/claims"][0].ruleset_source_type = "Organization"; },
    (shape) => { delete shape["/rulesets/1"]; },
  ]) {
    const changed = structuredClone(allow);
    mutate(changed);
    assert.throws(() => readProtection(changed), { result: "pending-unverifiable", exitCode: 5 });
  }
  assert.throws(() => githubClaimProtection(host, (_, route) => {
    if (route.endsWith("/rulesets/1")) throw Object.assign(new Error("Forbidden"), { status: 403 });
    return { data: allow[route.slice("repos/fixture/wiki".length)], time: 100 };
  }), { result: "pending-unverifiable", exitCode: 5 });
});

async function seedProtectedClaims(t) {
  const root = await scratch(t);
  const source = path.join(root, "seed");
  run("git", ["init", "-qb", "main", source], { cwd: root });
  await mkdir(path.join(source, "projects/demo/briefs/next"), { recursive: true });
  await write(source, "projects/demo/PROJECT.md", markdown({
    data: { type: "project", project_key: "demo", repository: "fixture/product", owners: "alice,bob" }, body: "# Demo\n",
  }));
  const first = "first-01arz3ndektsv4rrffq69g5fav";
  const second = "second-01arz3ndektsv4rrffq69g5fav";
  const third = "third-01arz3ndektsv4rrffq69g5fav";
  for (const id of [first, second, third]) {
    await write(source, "projects/demo/briefs/next/" + id + ".md", markdown({
      data: { type: "brief", project: "demo", slug: id.slice(0, -27), change_id: id, lane: "next",
        owner: "alice", status: "ready", depends_on: "none" }, body: "# Brief\n",
    }));
  }
  const later = "later-01arz3ndektsv4rrffq69g5fav";
  const laterPath = "projects/demo/briefs/later/" + later + ".md";
  await mkdir(path.join(source, path.dirname(laterPath)), { recursive: true });
  await write(source, laterPath, markdown({
    data: { type: "brief", project: "demo", slug: "later", change_id: later, lane: "later", status: "ready", depends_on: "none" },
    body: "# Recap fixture\n",
  }));
  gitIn(source, "add", ".");
  commitFixture(source);
  gitIn(source, "branch", "claims");
  const remote = path.join(root, "protected.git");
  cloneFixture(root, source, remote, "--bare");
  const hook = await protectClaimFixture(remote);
  return { root, source, remote, hook, first, second, third, later, laterPath };
}

fixtureTest("protected claim appends handle disjoint and same-path races", async (t) => {
  const { root, remote, source, hook, first, second, third } = await seedProtectedClaims(t);
  const one = path.join(root, "one");
  cloneFixture(root, remote, one);
  const two = path.join(root, "two");
  cloneFixture(root, remote, two);
  for (const directory of [source, remote, one, two]) {
    assert.equal(gitIn(directory, "config", "--local", "maintenance.auto"), "false");
    assert.equal(gitIn(directory, "config", "--local", "gc.auto"), "0");
  }
  const { runClaim } = await loadWiki("wiki-claims");
  const time = Date.parse("2026-03-01T10:00:00.000Z");
  const fixture = claimFixtureProvider(remote, () => time);
  const opts = (action, id, fields = {}) => ({ action, project: "demo", "change-id": id, owner: "alice", ...fields });
  const unsafe = path.join(root, "unprotected.git");
  const control = path.join(root, "control");
  cloneFixture(root, source, unsafe, "--bare");
  cloneFixture(root, unsafe, control);
  const controlBase = gitIn(unsafe, "rev-parse", "refs/heads/claims");
  const controlTree = await snapshotFiles(path.join(control, "projects"));
  assert.throws(() => runClaim(control, opts("acquire", first), claimFixtureProvider(unsafe, () => time)),
    { result: "pending-unverifiable", exitCode: 5 });
  assert.throws(() => runClaim(control, opts("acquire", first)), { result: "pending-unverifiable" });
  assert.equal(gitIn(unsafe, "rev-parse", "refs/heads/claims"), controlBase);
  assert.deepEqual(await snapshotFiles(path.join(control, "projects")), controlTree);
  commitFixture(control);
  gitIn(control, "push", "origin", "HEAD:refs/heads/claims");
  gitIn(control, "push", "--force", "origin", controlBase + ":refs/heads/claims");
  gitIn(control, "push", "origin", ":refs/heads/claims");
  assert.doesNotMatch(gitIn(unsafe, "for-each-ref", "--format=%(refname)"), /refs\/heads\/claims/);

  let disjoint;
  const acquire = runClaim(one, opts("acquire", first), {
    ...fixture,
    beforePush({ attempt }) {
      if (attempt === 1) disjoint = runClaim(two, opts("acquire", second), fixture);
    },
  });
  assert.equal(acquire.result, "acquire");
  assert.equal(disjoint.result, "acquire");
  assert.equal(gitIn(remote, "rev-list", "--count", controlBase + "..refs/heads/claims"), "2");
  assert.throws(() => runClaim(one, opts("acquire", third), {
    ...fixture, beforePush() { assert.equal(runClaim(two, opts("acquire", third), fixture).result, "acquire"); },
  }), { result: "claim-lost", exitCode: 9 });
  assert.throws(() => gitIn(one, "push", "--force", "origin", controlBase + ":refs/heads/claims"), /remote rejected|hook declined/);
  assert.throws(() => gitIn(one, "push", "origin", ":refs/heads/claims"), /remote rejected|hook declined/);
  assert.ok(await exists(hook));
  assert.equal(gitIn(remote, "show", "-s", "--format=%an %cn", acquire.head), "alice alice");
});

fixtureTest("protected claim roster and offline observations preserve custody", async (t) => {
  const { root, remote, first, later, laterPath } = await seedProtectedClaims(t);
  const one = path.join(root, "one");
  cloneFixture(root, remote, one);
  const { runClaim, claimProjection, claimSnapshot, validateClaimRecord, checkOwnerEdits, checkLaneCustody } = await loadWiki("wiki-claims");
  let time = Date.parse("2026-03-01T10:00:00.000Z");
  const fixture = claimFixtureProvider(remote, () => time);
  const opts = (action, id, fields = {}) => ({ action, project: "demo", "change-id": id, owner: "alice", ...fields });
  const { runWikiCli } = await loadWiki("wiki");
  const acquireCli = (vault, change, claimProvider, probe) => {
    const output = [];
    const log = t.mock.method(console, "log", text => output.push(text));
    try {
      runWikiCli(["brief-claim", "acquire", "--project", "demo", "--change-id", change,
        "--owner", "alice", "--root", vault, "--json"], { claimProvider, probe });
    } finally {
      log.mock.restore();
    }
    assert.equal(output.length, 1);
    const result = JSON.parse(output[0]);
    assert.equal(result.result, "acquire");
    return result;
  };
  await t.test("bound claim checks the product CLI without requiring a clean wave checkout", async sub => {
    const seed = await seedProtectedClaims(sub);
    const vault = path.join(seed.root, "bound");
    const product = path.join(seed.root, "product");
    cloneFixture(seed.root, seed.remote, vault);
    run("git", ["init", "-qb", "main", product], { cwd: seed.root });
    gitIn(product, "remote", "add", "origin", "https://github.com/fixture/product.git");
    commitFixture(product);
    await write(product, "AGENTS.md", "<!-- openspec-minimum: 2.5.0 -->\n");
    await mkdir(path.join(vault, "_meta"));
    await write(vault, ".git/info/exclude", "_meta/local.md\n");
    const projects = [{ project_key: "demo", project_path: "projects/demo", repository: "fixture/product", repository_root: product }];
    await write(vault, privateNote, "---\nprojects: " + JSON.stringify(projects) + "\n---\n");
    const calls = [];
    acquireCli(vault, seed.first, claimFixtureProvider(seed.remote, () => time), offlineOpenSpec(seed.root, { calls }));
    assert.ok(calls.some(({ argv }) => argv.join(" ") === "update --dry-run --json"));
  });
  const acquire = acquireCli(one, first, fixture, { env: {} });
  const protectedRefs = () => gitIn(remote, "for-each-ref", "--format=%(refname) %(objectname)");
  const protectedTree = () => snapshotFiles(path.join(one, "projects"));
  const priorRefs = protectedRefs();
  const priorTree = await protectedTree();
  assert.throws(() => runClaim(one, opts("renew", first, { owner: "bob" }), fixture), { result: "owner-mismatch" });
  assert.throws(() => checkLaneCustody(one, opts("move", first, { owner: "bob", "expected-upstream": "e".repeat(40) }), "bob", { fixture }),
    { result: "owner-mismatch" });
  assert.equal(protectedRefs(), priorRefs);
  assert.deepEqual(await protectedTree(), priorTree);

  const profileFile = "projects/demo/PROJECT.md";
  const profile = await read(one, profileFile);
  const tampered = profile.replace("owners: alice,bob", "owners: alice,bob,carol");
  await write(one, profileFile, tampered);
  gitIn(one, "add", "--", profileFile);
  assert.deepEqual(checkOwnerEdits(one, "demo", [], fixture).map(({ file, detail }) => [file, detail.split(":")[0]]),
    [[profileFile, "working roster"], [profileFile, "staged roster"]]);
  assert.throws(() => runClaim(one, opts("renew", first, { owner: "carol" }), fixture), { result: "owner-mismatch" });
  await write(one, profileFile, profile.replace(/^owners: .+\n/m, ""));
  gitIn(one, "add", "--", profileFile);
  commitFixture(one);
  assert.equal(checkOwnerEdits(one, "demo", [], fixture).length, 2);
  await write(one, profileFile, profile);
  gitIn(one, "add", "--", profileFile);
  commitFixture(one);
  const rosterOptions = { project: "demo", owner: "alice", owners: "alice,bob,carol", operation: "roster" };
  const rosterFile = path.join(root, "roster-card.json");
  await writeFile(rosterFile, JSON.stringify(runClaim(one, { ...rosterOptions, action: "card" }, fixture)));
  assert.equal(runClaim(one, { ...rosterOptions, action: "roster", card: rosterFile, confirm: true }, fixture).result, "roster");
  const previousOperator = process.env.WIKI_OPERATOR;
  try {
    process.env.WIKI_OPERATOR = "alice";
    gitIn(one, "add", "--", profileFile);
    assert.deepEqual(checkOwnerEdits(one, "demo", [], fixture), []);
    commitFixture(one);
    assert.equal(runClaim(one, { ...rosterOptions, action: "verify" }, fixture).result, "verified-roster-publication");
  } finally {
    if (previousOperator === undefined) delete process.env.WIKI_OPERATOR;
    else process.env.WIKI_OPERATOR = previousOperator;
  }
  await write(one, profileFile, profile);
  gitIn(one, "add", "--", profileFile);
  commitFixture(one);
  const nextPath = "projects/demo/briefs/next/" + first + ".md";
  const firstText = await read(one, nextPath);
  const counterfeit = firstText.replace("owner: alice", "owner: bob");
  await write(one, nextPath, counterfeit);
  gitIn(one, "add", "--", nextPath);
  await write(one, nextPath, firstText);
  assert.match(checkOwnerEdits(one, "demo", [[nextPath, firstText]], fixture)[0].detail, /staged owner/);
  const { checkVault } = await loadWiki("wiki-check");
  assert.ok(checkVault(one, { claimFixture: fixture }).some(({ file, rule, message }) =>
    file === nextPath && rule === "claim-owner" && message.startsWith("staged owner")));
  const { starterFiles } = await loadWiki("scaffold");
  for (const [file, bytes] of Object.entries(starterFiles())) {
    if (file !== ".githooks/pre-commit" && !/^scripts\/[^/]+\.mjs$/.test(file)) continue;
    const target = path.join(one, file);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, bytes, { mode: file.endsWith("pre-commit") ? 0o755 : 0o644 });
  }
  assert.throws(() => gitIn(one, "-c", "core.hooksPath=.githooks", "-c", "user.name=Fixture",
    "-c", "user.email=fixture@example.invalid", "commit", "-qm", "Counterfeit staged owner"),
  (error) => /\[claim-owner\]/.test(String(error.stderr)));
  gitIn(one, "add", "--", nextPath);
  assert.match(checkOwnerEdits(one, "demo", [[nextPath, counterfeit]], fixture)[0].detail, /working owner/);
  assert.deepEqual(checkOwnerEdits(one, "demo", [[laterPath, await read(one, laterPath)]], fixture), []);
  const ownerCard = path.join(root, "owner-card.json");
  await writeFile(ownerCard, JSON.stringify(runClaim(one, opts("card", later, { operation: "owner", "new-owner": "alice" }), fixture)));
  const bootstrapped = runClaim(one, opts("owner", later, { "new-owner": "alice", card: ownerCard, confirm: true }), fixture);
  assert.equal(bootstrapped.owner, "alice");
  assert.equal(note(await read(one, laterPath)).data.owner, "alice");
  assert.throws(() => runClaim(one, opts("acquire", later), fixture), { result: "owner-mismatch" });
  assert.throws(() => checkLaneCustody(one, opts("move", later, { "expected-upstream": "e".repeat(40) }), null, { fixture }),
    { result: "needs-operator-card" });
  const file = acquire.record.epoch + "-" + acquire.record.nonce + "-" + acquire.record.seq + ".json";
  assert.throws(() => validateClaimRecord({ ...acquire.record, max_ttl: 1e9 }, first, file), { result: "pending-unverifiable" });
  assert.throws(() => validateClaimRecord({ ...acquire.record, state: undefined }, first, file), { result: "pending-unverifiable" });

  time += 16 * 60_000;
  let forbiddenCalls = 0;
  const forbidden = { ...fixture, protection() { forbiddenCalls++; assert.fail("offline protection call"); },
    api() { forbiddenCalls++; assert.fail("offline API call"); } };
  assert.equal(claimProjection(one, "demo", [first], { owner: "alice" }, forbidden)[first].result, "pending-unverifiable");
  claimSnapshot(one, { online: true }, fixture);
  const originalSpawn = childProcess.spawnSync;
  let healthy;
  try {
    childProcess.spawnSync = (command, args, options) => {
      if (command === "gh" || (command === "git" && args.some((arg) => ["fetch", "push", "ls-remote"].includes(arg)))) {
        forbiddenCalls++;
        assert.fail("Offline observation invoked a transport or API");
      }
      return originalSpawn(command, args, options);
    };
    syncBuiltinESMExports();
    healthy = claimProjection(one, "demo", [first], { owner: "alice" }, forbidden)[first];
  } finally {
    childProcess.spawnSync = originalSpawn;
    syncBuiltinESMExports();
  }
  assert.equal(forbiddenCalls, 0);
  assert.equal(healthy.result, "claimed");
  assert.equal(healthy.live, true);
  const clockMissing = { ...fixture, protection() { return { ...fixture.protection(), time: null }; } };
  assert.throws(() => claimSnapshot(one, { online: true }, clockMissing), { result: "pending-unverifiable" });
  assert.equal(claimSnapshot(one, { online: true, "clock-override": true }, clockMissing).snapshot.clockOverride, true);
  assert.throws(() => claimSnapshot(one, { online: true, "clock-override": true }, {
    ...fixture, protection() { return { ...fixture.protection(), time: time - 16 * 60_000 }; },
  }), { result: "pending-unverifiable" });
});

fixtureTest("protected claim appends recover lost acknowledgments and reject forgeries after expiry and ledger history", async (t) => {
  const { root, remote, first, second } = await seedProtectedClaims(t);
  const one = path.join(root, "one");
  cloneFixture(root, remote, one);
  const two = path.join(root, "two");
  cloneFixture(root, remote, two);
  const { runClaim, claimSnapshot, checkLaneCustody } = await loadWiki("wiki-claims");
  let time = Date.parse("2026-03-01T10:00:00.000Z");
  const fixture = claimFixtureProvider(remote, () => time);
  const opts = (action, id, fields = {}) => ({ action, project: "demo", "change-id": id, owner: "alice", ...fields });
  runClaim(one, opts("acquire", first), fixture);
  runClaim(two, opts("acquire", second), fixture);
  const protectedRefs = () => gitIn(remote, "for-each-ref", "--format=%(refname) %(objectname)");
  const protectedTree = () => snapshotFiles(path.join(one, "projects"));
  time += 16 * 60_000;

  const lostAck = new Error("Synthetic lost acknowledgment");
  assert.throws(() => runClaim(one, opts("renew", first, { state: "awaiting-ci", ttl: "6h" }), {
    ...fixture, afterPush(push) { assert.equal(push.status, 0); throw lostAck; },
  }), lostAck);
  const recovered = runClaim(one, opts("renew", first), fixture);
  assert.equal(recovered.recovered, true);
  assert.equal(recovered.record.state, "awaiting-ci");

  const beforeFailedPush = protectedRefs();
  const beforeFailedTree = await protectedTree();
  assert.throws(() => runClaim(one, opts("renew", first), {
    ...fixture, push: () => ({ status: null, stdout: "", stderr: "Process timed out" }),
  }), { result: "cas-conflict" });
  assert.throws(() => runClaim(one, opts("renew", first), fixture), { result: "cas-conflict" });
  const cleared = runClaim(one, opts("settle", first), fixture);
  assert.equal(cleared.result, "pending-append-cleared");
  const { ledger } = claimSnapshot(one, {}, fixture);
  const checkpoint = JSON.parse(await read(ledger.directory, first + ".json"));
  for (const field of ["pending_target_oid", "pending_op", "pending_seq", "pending_nonce", "pending_started_at"]) {
    assert.equal(checkpoint[field], null);
  }
  assert.equal(checkpoint.expected_oid, cleared.head);
  assert.equal(protectedRefs(), beforeFailedPush);
  assert.deepEqual(await protectedTree(), beforeFailedTree);
  assert.equal(runClaim(one, opts("renew", first), fixture).record.seq, recovered.record.seq + 1);
  assert.throws(() => runClaim(one, opts("renew", first), { ...fixture, afterPush() { throw lostAck; } }), lostAck);
  const secondHolder = runClaim(two, opts("renew", second), fixture);
  const descendant = runClaim(one, opts("settle", first), fixture);
  assert.equal(descendant.recovered, true);
  assert.notEqual(descendant.head, gitIn(remote, "rev-parse", "refs/heads/claims"));

  const cardFile = path.join(root, "revoke.json");
  const card = runClaim(two, opts("card", first, { operation: "revoke", owner: "bob" }), fixture);
  await writeFile(cardFile, JSON.stringify(card));
  const revoked = runClaim(two, opts("revoke", first, { owner: "bob", card: cardFile, confirm: true }), fixture);
  assert.equal(revoked.record.revoked_by, "bob");
  assert.equal(revoked.log.staged, false);
  assert.throws(() => runClaim(one, opts("renew", first), fixture), { result: "claim-lost" });
  for (const action of ["acquire", "steal", "renew", "release"]) {
    assert.throws(() => runClaim(one, opts(action, first, { owner: "not-rostered" }), fixture), { result: "claim-lost" });
  }
  assert.throws(() => checkLaneCustody(one, opts("move", first, { owner: "not-rostered", "expected-upstream": "e".repeat(40) }),
    "bob", { fixture }), { result: "claim-lost" });
  const recoveryCard = runClaim(two, opts("card", first, { operation: "steal" }), fixture);
  await writeFile(cardFile, JSON.stringify(recoveryCard));
  const stolen = runClaim(two, opts("steal", first, { card: cardFile, confirm: true }), fixture);
  assert.equal(stolen.record.epoch, revoked.record.epoch + 1);
  assert.equal(runClaim(two, opts("release", first), fixture).record.state, "released");
  assert.throws(() => runClaim(one, opts("acquire", first), fixture), { result: "claim-lost", message: /brief-claim settle/ });
  assert.throws(() => runClaim(one, opts("inspect", first), fixture), { result: "claim-lost" });
  const beforeRetirement = protectedRefs();
  const retired = runClaim(one, opts("settle", first), fixture);
  assert.equal(retired.result, "superseded-checkpoint-retired");
  assert.equal(retired.record.state, "released");
  assert.equal(protectedRefs(), beforeRetirement);
  assert.equal(await exists(path.join(ledger.directory, first + ".json")), false);
  assert.equal(runClaim(one, opts("acquire", first), fixture).record.epoch, stolen.record.epoch + 1);
  runClaim(one, opts("release", first), fixture);
  assert.equal(runClaim(two, opts("gc", first), fixture).record.state, "gc");

  time = Date.parse(secondHolder.record.expires_at) + 1;
  const expired = runClaim(two, opts("settle", second), fixture);
  assert.equal(expired.result, "no-pending-append");
  assert.equal(expired.live, false);
  const foreign = path.join(root, "foreign");
  cloneFixture(root, remote, foreign, "--branch", "claims");
  const prefix = "claims/" + second;
  async function appendForeignEvent(event) {
    await write(foreign, `${prefix}/${event.epoch}-${event.nonce}-${event.seq}.json`, JSON.stringify(event) + "\n");
    gitIn(foreign, "add", "--", prefix);
    commitFixture(foreign);
    gitIn(foreign, "push", "origin", "HEAD:refs/heads/claims");
  }
  const forged = { ...secondHolder.record, seq: secondHolder.record.seq + 1 };
  await appendForeignEvent(forged);
  assert.throws(() => runClaim(two, opts("renew", second), fixture), { result: "claim-lost" });
  assert.throws(() => runClaim(two, opts("settle", second), fixture), { result: "claim-lost" });
  await appendForeignEvent({ ...forged, seq: forged.seq + 1, state: "released", expires_at: forged.renewed_at });
  assert.equal(runClaim(two, opts("settle", second), fixture).result, "superseded-checkpoint-retired");
  gitIn(foreign, "rm", "-r", "--", prefix);
  commitFixture(foreign);
  gitIn(foreign, "push", "origin", "HEAD:refs/heads/claims");
  assert.throws(() => runClaim(one, opts("acquire", second), fixture), { result: "claim-lost" });
});

fixtureTest("first shared roster requires its exact confirmed card with or without a shared profile", async (t) => {
  const root = await scratch(t);
  const source = path.join(root, "seed");
  run("git", ["init", "-qb", "main", source], { cwd: root });
  const original = (project) => markdown({
    data: { type: "project", project_key: project, repository: "fixture/product" },
    body: "# Profile\n\nowners: This text belongs to the body.\n",
  });
  const register = async (target, project) => {
    await mkdir(path.join(target, "projects", project), { recursive: true });
    await write(target, "projects/" + project + "/PROJECT.md", original(project));
  };
  await register(source, "existing");
  gitIn(source, "add", ".");
  commitFixture(source);
  gitIn(source, "branch", "claims");
  const remote = path.join(root, "protected.git");
  cloneFixture(root, source, remote, "--bare");
  await protectClaimFixture(remote);
  const fixture = claimFixtureProvider(remote);
  const { runClaim, claimSnapshot } = await loadWiki("wiki-claims");
  const { checkVault } = await loadWiki("wiki-check");
  const previousOperator = process.env.WIKI_OPERATOR;
  try {
    delete process.env.WIKI_OPERATOR;
    for (const project of ["existing", "new"]) {
      const vault = path.join(root, project);
      const file = "projects/" + project + "/PROJECT.md";
      cloneFixture(root, remote, vault);
      if (project === "new") await register(vault, project);
      const { snapshot } = claimSnapshot(vault, { online: true }, fixture);
      const options = { project, operation: "roster", owner: "alice", owners: "alice,bob" };
      const rosterFile = path.join(root, project + "-card.json");
      const checkRoster = () => checkVault(vault, { claimFixture: fixture })
        .filter((finding) => finding.file === file && finding.rule === "claim-owner");
      const edited = original(project).replace("\n---\n", '\nowners: "alice,bob"\n---\n');
      await write(vault, file, edited.replace('"alice,bob"', "null"));
      gitIn(vault, "add", "--", file);
      assert.equal(checkRoster().length, 2);
      await write(vault, file, edited);
      gitIn(vault, "add", "--", file);
      assert.equal(checkRoster().length, 2);
      assert.throws(() => runClaim(vault, { ...options, action: "card", owner: "carol" }, fixture), { result: "owner-mismatch" });
      const card = runClaim(vault, { ...options, action: "card" }, fixture);
      assert.equal(card.ledger_oid, snapshot.oid);
      assert.equal(card.shared_oid, snapshot.sharedOid);
      assert.equal(card.profile_sha256, project === "new" ? "absent" : createHash("sha256").update(original(project)).digest("hex"));
      await writeFile(rosterFile, JSON.stringify(card));
      assert.equal(checkRoster().length, 2);
      const apply = { ...options, action: "roster", card: rosterFile, confirm: true };
      assert.throws(() => runClaim(vault, { ...apply, owners: "alice,carol" }, fixture), { result: "needs-operator-card" });
      assert.equal(runClaim(vault, apply, fixture).result, "roster");
      assert.equal(await read(vault, file), edited);
      assert.deepEqual(checkRoster(), []);
      await write(vault, file, edited + "Changed staged content.\n");
      gitIn(vault, "add", "--", file);
      await write(vault, file, edited);
      assert.match(checkRoster()[0].message, /staged roster/);
      gitIn(vault, "add", "--", file);
      assert.deepEqual(checkRoster(), []);
      commitFixture(vault);
      const verify = { ...apply, action: "verify" };
      assert.throws(() => runClaim(vault, { ...verify, confirm: false }, fixture), { result: "needs-operator-card" });
      assert.equal(runClaim(vault, verify, fixture).result, "verified-roster-publication");
      assert.equal(gitIn(remote, "rev-parse", "refs/heads/claims"), snapshot.oid);
    }
  } finally {
    if (previousOperator === undefined) delete process.env.WIKI_OPERATOR;
    else process.env.WIKI_OPERATOR = previousOperator;
  }
});

fixtureTest("foreground lease monitor renews on its own timer and stops on lost custody", async () => {
  const { watchClaim } = await loadWiki("wiki-wave");
  const { ClaimRefusal } = await loadWiki("wiki-claims");
  for (const [state, hours] of [["working", 2], ["awaiting-ci", 6]]) {
    let now = Date.parse("2026-03-01T09:00:00.000Z");
    const start = now;
    const makeRecord = () => ({ state, renewed_at: new Date(now).toISOString(),
      expires_at: new Date(now + hours * 60 * 60_000).toISOString() });
    let record = makeRecord();
    const waits = [];
    const renewals = [];
    await assert.rejects(() => watchClaim("unused", { owner: "alice" }, {
      now: () => now,
      sleep: async (ms) => { waits.push(ms); now += ms; },
      run(_, { action }) {
        if (action === "renew") { renewals.push(now); record = makeRecord(); }
        else if (renewals.length) throw new ClaimRefusal("claim-lost", "Synthetic revocation");
        return { result: action, record };
      },
    }), { result: "claim-lost" });
    assert.deepEqual(waits, [...Array(hours).fill(30 * 60_000), 1, 30 * 60_000]);
    assert.deepEqual(renewals, [start + hours * 30 * 60_000 + 1]);
  }
});


fixtureTest("publication-pending custody survives transitive prerequisite regression", async (t) => {
  const root = await scratch(t);
  const local = path.join(root, "vault");
  run("git", ["init", "-qb", "main", local], { cwd: root });
  await mkdir(path.join(local, "projects/demo/briefs/next"), { recursive: true });
  await mkdir(path.join(local, "projects/demo/briefs/shipped/2026-03"), { recursive: true });
  await write(local, "projects/demo/PROJECT.md", markdown({
    data: { type: "project", project_key: "demo", repository: "fixture/product", owners: "alice,bob" }, body: "# Demo\n",
  }));
  const dependent = "dependent-01arz3ndektsv4rrffq69g5fav";
  const middle = "prerequisite-01arz3ndektsv4rrffq69g5fav";
  const windowsHerdr = "windows-herdr-01arz3ndektsv4rrffq69g5fav";
  const ancestor = "b".repeat(40);
  const tip = "c".repeat(40);
  const briefData = (id, lane, dependencies) => ({
    type: "brief", project: "demo", change_id: id, slug: id.slice(0, -27), lane, owner: "alice",
    status: lane === "shipped" ? "shipped" : "ready", depends_on: dependencies,
  });
  const put = (id, file, fields) => write(local, "projects/demo/briefs/" + file + "/" + id + ".md", markdown({ data: fields, body: "# Brief\n" }));
  await put(dependent, "next", briefData(dependent, "next", middle));
  await put(middle, "shipped/2026-03", { ...briefData(middle, "shipped", windowsHerdr), shipped_date: "2026-03-01",
    shipped_commit: tip, receipt_sha256: "none", summary: "First prerequisite", prs: "none" });
  await put(windowsHerdr, "shipped/2026-03", { ...briefData(windowsHerdr, "shipped", "none"), shipped_date: "2026-03-01",
    shipped_commit: ancestor, receipt_sha256: "none", summary: "Synthetic Windows Herdr prerequisite", stage: "pr-open", prs: "218,219" });
  gitIn(local, "add", ".");
  commitFixture(local);
  gitIn(local, "branch", "claims");
  const remote = path.join(root, "shared.git");
  cloneFixture(root, local, remote, "--bare");
  gitIn(local, "remote", "add", "origin", remote);
  await protectClaimFixture(remote);
  let regressed = false;
  const fixture = {
    ...claimFixtureProvider(remote),
    api(_, endpoint) {
      assert.match(endpoint, /^repos\/fixture\/product(?:\/|$)/);
      const route = endpoint.slice("repos/fixture/product".length);
      if (!route) return { data: { full_name: "fixture/product", default_branch: "main" } };
      if (route === "/branches/main") return { data: { name: "main", commit: { sha: tip } } };
      if (route === "/commits/" + tip) return { data: { sha: tip } };
      if (route === "/commits/" + ancestor) return { data: { sha: ancestor } };
      if (route === "/compare/" + tip + "..." + tip) return {
        data: { status: "identical", merge_base_commit: { sha: tip }, base_commit: { sha: tip } },
      };
      if (route === "/compare/" + ancestor + "..." + tip) return {
        data: { status: regressed ? "diverged" : "ahead", merge_base_commit: { sha: regressed ? "d".repeat(40) : ancestor },
          base_commit: { sha: ancestor } },
      };
      if (route === "/commits/" + tip + "/pulls?per_page=100" || route.startsWith("/pulls?")) return { data: [] };
      const number = Number(/^\/pulls\/(218|219)$/.exec(route)?.[1]);
      if (number) return { data: { number, merged: true, base: { repo: { full_name: "fixture/product" } } } };
      assert.fail("Unexpected publication evidence route: " + route);
    },
  };
  const { claimProjection, runClaim, checkLaneCustody } = await loadWiki("wiki-claims");
  const { briefMove, briefNew, briefShip } = await loadWiki("wiki");
  const options = { project: "demo", "change-id": dependent, owner: "alice" };
  const action = (name, override = {}) => runClaim(local, { ...options, action: name, ...override }, fixture);
  const held = action("acquire");
  assert.deepEqual(claimProjection(local, "demo", [dependent], options, fixture)[dependent].dependencies.observations,
    [{ changeId: windowsHerdr, observation: "stale-pr-open" }]);
  assert.throws(() => action("acquire", { "change-id": windowsHerdr, owner: undefined }), { result: "already-published", exitCode: 1 });
  gitIn(local, "config", "user.name", "Wiki Fixture");
  gitIn(local, "config", "user.email", "wiki@example.com");
  const { generateChangeId } = await loadWiki("lib");
  const mint = (slug) => generateChangeId(slug, 0, Buffer.alloc(10));
  const intakePath = `projects/demo/briefs/later/${mint("atomic-intake")}.md`;
  await mkdir(path.dirname(path.join(local, intakePath)));
  await write(local, intakePath, "# Already staged\n");
  gitIn(local, "add", "--", intakePath);
  await rm(path.join(local, intakePath));
  const newBrief = () => briefNew(local, { project: "demo", owner: "alice", slug: "atomic-intake", title: "Atomic intake",
    lane: "later", commitTransition: true }, { fixture, mint });
  assert.throws(newBrief, /existing staged, unstaged/);
  assert.equal(gitIn(local, "show", `:${intakePath}`), "# Already staged");
  gitIn(local, "reset", "--quiet", "HEAD", "--", intakePath);
  const minted = newBrief();
  assert.equal(gitIn(local, "show", "--format=", "--name-only", "HEAD"), `projects/demo/briefs/later/${minted}.md`);
  const nextPath = `projects/demo/briefs/next/${dependent}.md`;
  const nextBytes = await read(local, nextPath);
  await write(local, nextPath, nextBytes + "\nPending edit\n");
  const move = () => briefMove(local, { ...options, lane: "now", commitTransition: true }, { fixture });
  assert.throws(move, /existing staged, unstaged/);
  gitIn(local, "add", "--", nextPath);
  assert.throws(move, /existing staged, unstaged/);
  gitIn(local, "reset", "--quiet", "HEAD", "--", nextPath);
  await write(local, nextPath, nextBytes);
  const hooks = path.join(root, "reject-commit");
  await mkdir(hooks);
  await writeFile(path.join(hooks, "pre-commit"), "#!/bin/sh\necho 'fixture refused commit' >&2\nexit 1\n", { mode: 0o755 });
  gitIn(local, "config", "core.hooksPath", hooks);
  const priorIndex = gitIn(local, "ls-files", "--stage");
  assert.throws(move, /fixture refused commit/);
  assert.equal(await read(local, nextPath), nextBytes);
  assert.equal(gitIn(local, "ls-files", "--stage"), priorIndex);
  assert.equal(gitIn(local, "status", "--porcelain"), "");
  gitIn(local, "config", "--unset", "core.hooksPath");
  assert.equal(move(), "brief-move ok");
  assert.deepEqual(gitIn(local, "show", "--format=", "--name-only", "--no-renames", "HEAD").split("\n"),
    [nextPath, `projects/demo/briefs/now/${dependent}.md`]);
  const nowPath = `projects/demo/briefs/now/${dependent}.md`;
  const nowBytes = await read(local, nowPath);
  const ship = () => briefShip(local, { ...options, commit: tip, commitTransition: true, date: "2026-03-01", summary: "Pending publication" }, { fixture });
  await write(local, nowPath, nowBytes + "\nPending edit\n");
  gitIn(local, "add", "--", nowPath);
  assert.throws(ship, /existing staged, unstaged/);
  assert.equal(action("verify").record.state, "working");
  gitIn(local, "reset", "--quiet", "HEAD", "--", nowPath);
  await write(local, nowPath, nowBytes);
  assert.match(ship(), /brief-ship ok/);
  assert.equal(gitIn(local, "status", "--porcelain"), "");
  regressed = true;
  assert.throws(() => action("verify"), { result: "dependency-blocked", exitCode: 6 });
  const projection = claimProjection(local, "demo", [dependent], options, {
    ...fixture,
    api() { assert.fail("Offline projection queried GitHub"); },
  });
  assert.equal(projection[dependent].result, "dependency-blocked");
  assert.equal(projection[dependent].record.state, "publication-pending");
  assert.throws(() => checkLaneCustody(local, { ...options, "expected-upstream": "e".repeat(40) }, "alice", { fixture }),
    { result: "dependency-blocked" });
  const renewed = action("renew");
  assert.equal(renewed.record.epoch, held.record.epoch);
  assert.equal(renewed.record.nonce, held.record.nonce);
  regressed = false;
  assert.equal(action("verify").result, "verified");
  assert.equal(action("release").record.state, "released");
});

fixtureTest("spec-only brief scopes remain comparable", t => testWaveScopes(t, openSpecReports, offlineOpenSpec));

function assertFreshBrief(text, id, { project, title, slug, lane }, parseFrontmatter, started) {
  const { data } = parseFrontmatter(text);
  assert.deepEqual(note(text).data.prs, []);
  const header = text.split(/^---\s*$/m)[1];
  const contributed = lane === "contributed";
  assert.ok([started, new Date().toISOString().slice(0, 10)].includes(data.updated));
  const expected = {
    type: "brief", title: "Change Brief — " + title, project, slug, change_id: id,
    github_issue: null, scope_specs: "none", lane, status: contributed ? "contributed" : "brief",
    stage: "brief", prs: "[]", worktree_head: null, updated: data.updated,
    next_action: contributed ? "Monitor upstream PR feedback" : "Confirm planning authority",
  };
  for (const [key, value] of Object.entries(expected)) {
    assert.equal(header.match(new RegExp("^" + key + ":", "gm"))?.length, 1, key);
    assert.equal(data[key], value, key);
  }
  return data;
}

async function createCheckedBrief(vault, options) {
  const { parseFrontmatter } = await loadWiki("lib");
  const started = new Date().toISOString().slice(0, 10);
  const id = run(process.execPath, [wikiCli, "brief-new", "--root", vault,
    ...Object.entries(options).flatMap(([key, value]) => ["--" + key, value])]);
  const text = await read(vault, `projects/${options.project}/briefs/${options.lane}/${id}.md`);
  const data = assertFreshBrief(text, id, options, parseFrontmatter, started);
  run(process.execPath, [path.join(path.dirname(wikiCli), "wiki-check.mjs"), "--root", vault, "--strict"]);
  return data;
}

fixtureTest("operator scoping preserves safety and compares same-ref fork PRs at pinned revisions", async (t) => {
  await t.test("external submissions retain identity, resume on red checks and ship only with custody", async t => {
    const { vault, root, repo } = await repoPair(t);
    const { initVault, addProject, upgradeVault } = await loadWiki("scaffold");
    const { briefNew, briefMove, briefShip, mainHealthChecks, reconcile } = await loadWiki("wiki");
    const { checkVault } = await loadWiki("wiki-check");
    const { parseFrontmatter, mergeTarget, validateContribution } = await loadWiki("lib");
    const { renderView } = await loadWiki("wiki-wave");
    const project = "alpha";
    const registration = { project, repositoryRoot: repo, repository: "team/alpha", mergeAuthority: "external",
      upstreamRepository: "maintainers/alpha", confirm: true };
    boot(initVault, vault);
    commitFixture(repo);
    assert.throws(() => addProject(vault, { ...registration, upstreamBranch: "bad..ref" }), /upstream_branch/);
    assert.throws(() => mergeTarget({ upstream_repository: "x/y" }), /merge_authority/);
    assert.equal(mergeTarget({}), null);
    assert.deepEqual(mergeTarget({ repo: "x/y", merge_authority: "external", upstream_repository: "z/y",
      upstream_branch: "release/1" }), { repo: "z/y", branch: "release/1" });
    for (const repo of ["team/alpha", "../alpha", "owner/..", "owner/name/branch", null]) {
      assert.throws(() => mergeTarget({ repo: "team/alpha", merge_authority: "external", upstream_repository: repo }));
    }
    addProject(vault, { ...registration, dryRun: true, confirm: false });
    await registerProject(root, vault, () => addProject(vault, registration));
    const base = "projects/alpha/briefs/";
    const keep = base + "contributed/.gitkeep";
    await rm(path.join(vault, keep));
    const preview = upgradeVault(vault, { dryRun: true });
    assert.ok(preview.changes.some(change => change.path === keep));
    upgradeVault(vault, { previewId: preview.previewId, confirm: true });
    assert.equal(upgradeVault(vault, { dryRun: true }).changes.length, 0);
    const url = "https://github.com/maintainers/alpha/pull/42";
    const head = "b".repeat(40);
    const submission = { project, lane: "contributed", "upstream-pr": url, "contributed-commit": head,
      "contributed-date": "2026-01-30" };
    const intake = { ...submission, title: "Test fork", slug: "test-fork" };
    for (const bad of [{ "contributed-date": "2026-02-30" }, { "contributed-commit": "abc" },
      { "upstream-pr": url.replace("maintainers", "team") }, { project: "wiki" }]) {
      assert.throws(() => briefNew(vault, { ...intake, ...bad }), /contributed|upstream_pr/);
    }
    const fresh = await createCheckedBrief(vault, intake);
    assert.equal(fresh.upstream_pr, url);
    assert.equal(fresh.contributed_commit, head);
    assert.equal(fresh.contributed_date, submission["contributed-date"]);
    assert.equal(fresh.depends_on, "none");
    const id = fresh.change_id;
    const args = { project, "change-id": id };
    const file = lane => base + lane + "/" + id + ".md";
    const fields = async lane => parseFrontmatter(await read(vault, file(lane))).data;
    const original = (await read(vault, file("contributed"))).replace("github_issue: null", "github_issue: 42");
    await write(vault, file("contributed"), original);
    gitIn(vault, "add", "--all");
    commitFixture(vault);
    assert.match(renderView(vault, project), /Contributed \(1\)[\s\S]+Shipped/);
    assert.equal(checkVault(vault, { today: "2030-01-01" }).some(row => row.file === file("contributed")), false);
    assert.throws(() => briefMove(vault, { ...args, lane: "next" }), /contributed/);
    const target = mergeTarget({ repo: "team/alpha", merge_authority: "external", upstream_repository: "maintainers/alpha" });
    for (const lane of ["later", "next"]) assert.throws(() => validateContribution({ upstream_pr: url }, lane, target));
    assert.throws(() => validateContribution({ contributed_date: date }, "now", target));
    const { issueIntake } = await loadWiki("wiki-issue-intake");
    const input = path.join(root, "issues.json");
    const created = "2026-01-01T10:00:00Z";
    await writeFile(input, JSON.stringify({ issues: [{ number: 42, title: "Existing", body: "Existing", state: "open",
      created_at: created, updated_at: created, last_edited_at: null, labels: [], events: [], comments: [] }] }), { mode: 0o600 });
    assert.deepEqual(issueIntake(vault, { project, input, write: true }).created, []);
    const { heartbeat } = await loadWiki("wiki-heartbeat");
    const records = path.join(root, "records");
    await mkdir(records, { mode: 0o700 });
    privateFixtureDirectory(records);
    const signal = () => heartbeat(vault, { project, "records-root": records }, {
      local: () => [{ kind: "security", key: "missing-check", baseline: 1, target: 0 }],
    });
    const candidate = signal().signals.find(item => item.kind === "security");
    assert.ok(candidate);
    await write(vault, file("contributed"), original.replace("status: contributed",
      "status: contributed\nsignal_key: " + candidate.signal_key));
    gitIn(vault, "add", "--all");
    commitFixture(vault);
    const deduplicated = signal();
    assert.notEqual(deduplicated.action, "halt", JSON.stringify(deduplicated));
    assert.ok(!deduplicated.signals.some(item => item.signal_key === candidate.signal_key));
    const { writeWaveRecap } = await loadWiki("wiki-wave-recap");
    assert.throws(() => writeWaveRecap(vault, { project, candidates: [{ change_id: id }] }, { writeBriefs: true }), /identity already exists/);
    const calls = [];
    const mainCiApi = (host, endpoint) => {
      calls.push(endpoint);
      return endpoint === "repos/maintainers/alpha" ? { full_name: "maintainers/alpha", default_branch: "stable" } :
        { workflow_runs: [{ workflow_id: 1, status: "completed", conclusion: "success" }] };
    };
    const pr = { url, state: "OPEN", headRefOid: head, baseRefName: "stable", headRepository: { name: "alpha" },
      headRepositoryOwner: { login: "team" }, isDraft: false, checks: ["FAILURE"] };
    const observePr = () => pr;
    assert.deepEqual(mainHealthChecks(vault, [], { mainCiApi, observePr }), []);
    assert.deepEqual(calls, []);
    assert.equal(reconcile(vault, { changeId: id }).matchedCount, 1);
    const inspect = () => mainHealthChecks(vault, [], { online: true, mainCiApi, observePr }).find(row => row.name.includes(id)).message;
    assert.match(inspect(), /resume-required/);
    const githubApi = (host, endpoint) => {
      assert.equal(endpoint, "repos/maintainers/alpha/pulls?state=open&per_page=100");
      return [[]];
    };
    const report = reconcile(vault, { changeId: id, online: true, githubApi, mainCiApi, observePr });
    assert.match(report.messages.join(" "), /resume-required/);
    assert.doesNotMatch(report.messages.join(" "), /worktree drift|github drift|github verification pending/);
    assert.ok(calls.includes("repos/maintainers/alpha/actions/runs?branch=stable&per_page=30"));
    await t.test("custom upstream CI uses the supplied transport and leaves operator CI intact", async () => {
      const profile = "projects/alpha/PROJECT.md";
      const before = await read(vault, profile);
      const wiki = "projects/wiki/PROJECT.md";
      const wikiBefore = await read(vault, wiki);
      try {
        await write(vault, profile, before.replace("type: project", "type: project\nupstream_branch: release/1"));
        await write(vault, wiki, wikiBefore.replace("type: project", "type: project\nrepo: team/wiki"));
        const options = { online: true, githubApi: mainCiApi, observePr: () => ({ ...pr, baseRefName: "release/1" }) };
        calls.length = 0;
        mainHealthChecks(vault, [], options);
        assert.deepEqual(calls, []);
        const result = reconcile(vault, { ...options, checkMainCi: true, changeId: id });
        assert.ok(calls.includes("repos/maintainers/alpha/actions/runs?branch=release%2F1&per_page=30"));
        assert.ok(calls.includes("repos/team/wiki/actions/runs?branch=main&per_page=30"));
        assert.ok(!calls.some(path => path.startsWith("repos/team/alpha/actions/")));
        assert.match(result.messages.join(" "), /maintainers\/alpha release\/1 CI passed/);
        assert.match(result.messages.join(" "), /team\/wiki main CI passed/);
      } finally {
        await write(vault, profile, before);
        await write(vault, wiki, wikiBefore);
      }
    });
    pr.headRefOid = "a".repeat(40);
    assert.match(inspect(), /drift/);
    pr.headRefOid = head;
    pr.checks = ["ACTION_REQUIRED"];
    assert.equal(inspect(), "OPEN");
    pr.reviewDecision = "CHANGES_REQUESTED";
    assert.match(inspect(), /CHANGES_REQUESTED/);
    for (pr.state of ["CLOSED", "MERGED"]) assert.equal(inspect(), pr.state);
    briefMove(vault, { ...args, lane: "now" });
    const active = await fields("now");
    assert.equal(active.status, "active");
    assert.equal(active.upstream_pr, url);
    assert.equal(active.contributed_commit, undefined);
    assert.throws(() => briefMove(vault, { ...args, lane: "contributed" }), /contributed_date/);
    const contributed = JSON.parse(run(process.execPath, [wikiCli, "brief-move", "--root", vault,
      "--project", project, "--change-id", id, "--lane", "contributed", "--upstream-pr", url,
      "--contributed-commit", "c".repeat(40), "--contributed-date", submission["contributed-date"], "--json"]));
    assert.equal(contributed.lane, "contributed");
    assert.match(contributed.nextHint, /release-train-supervisor.*monitor upstream feedback/);
    assert.equal((await fields("contributed")).contributed_commit, "c".repeat(40));
    const ship = { ...args, date: "2026-02-01", summary: "Integrated", commit: "a".repeat(40) };
    const submitted = "projects/" + project + "/briefs/contributed/" + id + ".md";
    const destination = submitted.replace("/contributed/", "/shipped/2026-02/");
    const submittedText = await read(vault, submitted) + "\n[Project](../../PROJECT.md)\n";
    await write(vault, submitted, submittedText);
    const verified = { ...ship, receipt: "d".repeat(64) };
    for (const invalid of [
      {}, { receipt: "none" }, { receipt: "" }, { receipt: "g".repeat(64) },
      { commit: ship.commit.slice(0, 7), receipt: verified.receipt },
    ]) {
      assert.throws(() => briefShip(vault, { ...ship, ...invalid }),
        /External shipment requires.*full integrated commit and verified receipt/);
      assert.equal(await read(vault, submitted), submittedText);
      assert.equal(await exists(path.join(vault, destination)), false);
    }
    assert.match(briefShip(vault, verified, { dryRun: true }), /\.\.\/\.\.\/\.\.\/PROJECT\.md/);
    briefShip(vault, verified);
    assert.ok((await read(vault, destination)).includes("[Project](../../../PROJECT.md)"));
    const shipped = await fields("shipped/2026-02");
    assert.equal(shipped.receipt_sha256, verified.receipt);
    assert.equal(shipped.upstream_pr, url);
    assert.equal(shipped.contributed_date, undefined);
    const { publicationEvidence } = await loadWiki("wiki-publication-evidence");
    const shared = { target, host: "github.com", repository: "team/alpha" };
    const merged = { number: 42, merged: true, base: { ref: "stable", repo: { full_name: target.repo } },
      head: { repo: { full_name: shared.repository } }, merge_commit_sha: ship.commit };
    const ledger = {
      readPrivate() {}, savePrivate() {}, now: () => 1000,
      api(host, endpoint) {
        assert.equal(host, "github.com");
        const prefix = "repos/" + target.repo;
        assert.ok(endpoint.startsWith(prefix));
        const data = {
          "": { full_name: target.repo, default_branch: "stable" },
          "/branches/stable": { name: "stable", commit: { sha: head } },
          ["/commits/" + ship.commit]: { sha: ship.commit },
          "/pulls/42": merged,
          ["/compare/" + ship.commit + "..." + head]: { status: "ahead", base_commit: { sha: ship.commit },
            merge_base_commit: { sha: ship.commit } },
        };
        return { data: data[endpoint.slice(prefix.length)] };
      },
    };
    const publication = () => publicationEvidence(ledger, shared,
      { lane: "shipped", data: shipped, file: file("shipped/2026-02") }, true);
    assert.equal(publication().published, true);
    merged.merge_commit_sha = head;
    assert.equal(publication().published, false);
    await t.test("legacy shipments retain operator evidence after adopting external authority", async () => {
      const { createOverlapCheck } = await loadWiki("wiki-overlap");
      const dependent = await seedExistingBrief(vault, project, "dependent", "Dependent");
      const source = base + "now/" + dependent + ".md";
      await write(vault, source, (await read(vault, source)).replace("depends_on: none", "depends_on: " + id));
      const blocked = () => createOverlapCheck(vault, project)([dependent]).conflicts
        .some(row => row.type === "unmet_prerequisite");
      const path = file("shipped/2026-02");
      const saved = await read(vault, path);
      const record = data => ({ lane: "shipped", data, file: path });
      assert.equal(blocked(), false);
      for (const invalid of [{ receipt_sha256: "none" }, { shipped_commit: ship.commit.slice(0, 7) }]) {
        const data = { ...shipped, ...invalid };
        await write(vault, path, markdown({ data, body: "# Submission\n" }));
        assert.equal(blocked(), true);
        assert.throws(() => publicationEvidence(ledger, shared, record(data), true), /external receipt/);
      }
      const legacy = { ...shipped, receipt_sha256: "none", shipped_commit: ship.commit.slice(0, 7), prs: "42" };
      delete legacy.upstream_pr;
      await write(vault, path, markdown({ data: legacy, body: "# Legacy\n" }));
      assert.equal(blocked(), false);
      const legacyLedger = { ...ledger, api(host, endpoint) {
        assert.ok(endpoint.startsWith("repos/team/alpha"));
        if (endpoint === "repos/team/alpha") return { data: { full_name: "team/alpha", default_branch: "stable" } };
        if (endpoint.endsWith("/pulls/42")) return { data: { ...merged, base: { repo: { full_name: "team/alpha" } } } };
        if (endpoint.endsWith("/commits/aaaaaaa")) return { data: { sha: ship.commit } };
        return ledger.api(host, endpoint.replace("team/alpha", target.repo));
      } };
      assert.equal(publicationEvidence(legacyLedger, shared, record(legacy), true).published, true);
      await write(vault, path, saved);
    });
    const parked = briefNew(vault, { ...intake, slug: "abandoned" });
    const withdrawn = base + "contributed/" + parked + ".md";
    await write(vault, withdrawn, (await read(vault, withdrawn)).replace("---\n",
      "---\nintake_origin: external-manual\nsource_ref: report\nevidence_sha256: " + digest("report") +
      "\nreview_revoked: true\n"));
    assert.throws(() => briefMove(vault, { project, "change-id": parked, lane: "now" }), /held/);
    gitIn(vault, "add", "--all");
    briefMove(vault, { project, "change-id": parked, lane: "parked" });
    const closed = parseFrontmatter(await read(vault, base + "parked/" + parked + ".md")).data;
    assert.equal(closed.status, "parked");
    assert.equal(closed.review_revoked, "true");
    assert.equal(closed.upstream_pr, url);
    assert.equal(closed.contributed_commit, undefined);
    await write(vault, file("contributed"), original);
    assert.throws(() => briefMove(vault, { ...args, lane: "now" }), /Duplicate/);
    assert.ok(checkVault(vault).some(row => row.rule === "duplicate-brief"));
  });
  const { root, vault, repo } = await repoPair(t);
  commitFixture(repo);
  const { initVault, addProject } = await loadWiki("scaffold");
  const { doctor, reconcile, overlapCheck } = await loadWiki("wiki");
  boot(initVault, vault);
  await registerProject(root, vault, () => addProject(vault, { project: "alpha", repository: "team/alpha", repositoryRoot: repo, confirm: true }));
  const own = exampleId;
  const other = "remote-only-01arz3ndektsv4rrffq69g5faw";
  const checkout = path.join(root, `alpha-${own}`);
  const branch = `change/${own}`;
  gitIn(repo, "worktree", "add", "-qb", branch, checkout);
  const head = gitIn(checkout, "rev-parse", "HEAD").trim();
  await mkdir(path.join(checkout, "openspec", "changes", own), { recursive: true });
  await write(checkout, `openspec/changes/${own}/proposal.md`, "# Active proposal\n");
  const brief = (id, fields) => write(vault, `projects/alpha/briefs/now/${id}.md`, markdown({
    data: { type: "brief", project: "alpha", change_id: id, slug: id.slice(0, -27), lane: "now", ...fields }, body: "# Brief\n",
  }));
  await brief(own, { owner: "alice", worktree_head: head, github_issue: "https://github.com/team/alpha/issues/7", prs: "1", scope_paths: "src/old.js" });
  await brief(other, { worktree_head: "b".repeat(40), scope_paths: "docs/remote.md" });
  const noNetwork = () => assert.fail("offline command issued a GitHub query");
  assert.equal(reconcile(vault, { owner: "ALICE", operator: "nobody", githubApi: noNetwork }).drift, false);
  assert.ok(reconcile(vault).messages.some((line) => line.includes("missing_worktree") && line.includes(other)));
  assert.equal(reconcile(vault, { changeId: other }).drift, true);
  assert.equal(reconcile(vault, { changeId: "unknown-01arz3ndektsv4rrffq69g5faw" }).matchedCount, 0);
  assert.match(reconcile(vault, { operator: "nobody" }).messages[0], /no matches/);
  assert.throws(() => reconcile(vault, { owner: "alice", changeId: own }), /Select one/);
  await write(repo, "dirty", "untracked\n");
  assert.ok(reconcile(vault, { operator: "nobody" }).messages.some((line) => line.includes("primary checkout dirty")));
  const missingSelection=reconcile(vault,{changeId:"unknown-01arz3ndektsv4rrffq69g5faw"});
  assert.ok(missingSelection.messages.some((line)=>line.includes("matched 0")));
  assert.ok(missingSelection.messages.some((line)=>line.includes("primary checkout dirty")));
  await rm(path.join(repo, "dirty"));
  for (const fields of [{}, {worktree_head:head}]) {
    await brief(other,{...fields,scope_paths:"docs/remote.md"});
    assert.ok(reconcile(vault).messages.some((line)=>line.includes("missing_worktree")&&line.includes(other)));
  }
  const binding=await read(vault,privateNote);
  await rm(path.join(vault,privateNote));
  const offlineFresh = reconcile(vault);
  assert.equal(offlineFresh.drift,true);
  assert.ok(offlineFresh.messages.some((line)=>line.includes("checkout unavailable")&&line.includes("unconfigured")));
  const unavailable=reconcile(vault,{changeId:own,online:true,githubApi:noNetwork});
  assert.equal(unavailable.matchedCount,1);
  assert.equal(unavailable.online,"incomplete");
  assert.ok(unavailable.messages.some((line)=>line.includes("checkout unavailable")));
  const traversal = [root, "repo", "..", "repo"].join(path.sep);
  await write(vault, privateNote, binding.replace(JSON.stringify(repo), JSON.stringify(traversal)));
  assert.ok(reconcile(vault).messages.includes("alpha checkout unavailable (invalid binding)"));
  assert.ok(doctor(vault).checks.some(({ name, status, message }) =>
    name === "local:alpha:repo" && status === "fail" && message.includes("invalid binding")));
  await write(vault,privateNote,binding);
  const teammate=path.join(root,`alpha-${other}`);
  gitIn(repo,"worktree","add","-qb",`change/${other}/implementation`,teammate);
  gitIn(vault, "add", "--all");
  commitFixture(vault);
  await t.test("WIKI_OPERATOR scopes the CLI even when a teammate's change is inside a branch path",()=>{
    const output=run(process.execPath,[wikiCli,"reconcile","--root",vault,"--json"],{env:{...process.env,WIKI_OPERATOR:"alice"}});
    const result=JSON.parse(output);
    assert.equal(result.drift,false);
    assert.equal(result.owner,"alice");
    assert.equal(result.matchedCount,1);
    assert.ok(!result.messages.some((line)=>line.includes("orphan_worktree")));
  });
  const ownedFile=`projects/alpha/briefs/now/${own}.md`;
  const unsafeNow=path.join(vault,"projects","alpha","briefs","now","unsafe-01arz3ndektsv4rrffq69g5faw.md");
  await t.test("owner scope still reports a symlinked Now brief",async(t)=>{
    try { await symlink(path.join(vault,ownedFile),unsafeNow,"file"); }
    catch(error) {
      if(process.platform==="win32"&&error.code==="EPERM") { t.skip("Native file symlinks are unavailable");return; }
      throw error;
    }
    try {
      const observed=reconcile(vault,{owner:"alice"});
      assert.equal(observed.drift,true);
      assert.ok(observed.messages.some((line)=>line.includes("invalid or unsafe Now brief")));
    } finally { await rm(unsafeNow); }
  });
  gitIn(repo,"worktree","remove",teammate);
  const baseSha = "a".repeat(40);
  const forkSha = "c".repeat(40);
  const node = (repoName, ref, sha) => ({ ref, sha, repo: { full_name: repoName, html_url: `https://github.com/${repoName}` } });
  const pull = (number, repoName, sha) => ({ number, state: "open", html_url: `https://github.com/team/alpha/pull/${number}`,
    base: node("team/alpha", "main", baseSha), head: node(repoName, branch, sha) });
  const ours = pull(1, "team/alpha", head);
  const fork = pull(2, "other/alpha", forkSha);
  let compared = 0;
  let truncated = false;
  let retargeted = false;
  const githubApi = (host, endpoint, paginated) => {
    assert.equal(host, "github.com");
    const calls = endpoint.replace(/^repos\/team\/alpha\//, "");
    if (calls === "pulls?state=open&per_page=100") {
      assert.equal(paginated, true);
      return [[ours], [fork]];
    }
    if (calls === "issues/7") return { number: 7, state: "open", html_url: "https://github.com/team/alpha/issues/7" };
    if (calls === "pulls/1") return ours;
    if (calls === "pulls/2") return fork;
    if (calls === `compare/${baseSha}...${forkSha}`) {
      compared++;
      // Simulate a temporary retarget while GitHub computes the response.
      // A ref-based diff would see the temporary base. The pinned query still sees the original.
      fork.base = node("team/alpha", "temporary", "d".repeat(40));
      const files = truncated ? Array(300).fill({ status: "added", filename: "unrelated" }) :
        [{ status: "renamed", previous_filename: "src/old.js", filename: "lib/new.js" }];
      if (!retargeted) fork.base = node("team/alpha", "main", baseSha);
      return { base_commit: { sha: baseSha }, commits: [{ sha: forkSha }], files };
    }
    assert.fail(endpoint);
  };
  const local = reconcile(vault, { changeId: own, online: true, githubApi });
  assert.equal(local.online, "verified");
  assert.equal(local.drift, false);
  assert.equal(overlapCheck(vault, { project: "alpha", changeIds: [own, other], githubApi: noNetwork }).ok, true);
  const options = { project: "alpha", changeIds: [own], online: true, githubApi };
  const result = overlapCheck(vault, options);
  assert.equal(result.online, "verified");
  assert.equal(compared, 1);
  assert.deepEqual(result.conflicts.map(({ type, pull, paths }) => ({ type, pull, paths })),
    [{ type: "remote_overlap", pull: 2, paths: ["src/old.js"] }]);
  const ownFile=`projects/alpha/briefs/now/${own}.md`;
  const ownNote=await read(vault,ownFile);
  await write(vault,ownFile,ownNote.replaceAll(own,other));
  assert.throws(()=>overlapCheck(vault,options),/Invalid online candidate brief identity/);
  await write(vault,ownFile,ownNote);
  truncated = true;
  assert.equal(overlapCheck(vault, options).online, "incomplete");
  truncated = false;
  retargeted = true;
  assert.equal(overlapCheck(vault, options).online, "incomplete");
});

fixtureTest("online overlap requires resolvable scope and unique claims across all selected briefs",async(t)=>{
  const {root,vault,repo}=await repoPair(t);
  await write(repo,"README.md","# Sample\n");
  gitIn(repo,"add","README.md");
  commitFixture(repo);
  const {initVault,addProject}=await loadWiki("scaffold");
  const {overlapCheck}=await loadWiki("wiki");
  boot(initVault,vault);
  await registerProject(root,vault,()=>addProject(vault,{project:"alpha",repository:"team/alpha",repositoryRoot:repo,confirm:true}));
  const second="other-01arz3ndektsv4rrffq69g5faw";
  const note=(id,fields,body="# Brief\n")=>write(vault,`projects/alpha/briefs/next/${id}.md`,markdown({
    data:{type:"brief",project:"alpha",change_id:id,slug:id.slice(0,-27),lane:"next",...fields},body,
  }));
  await note(exampleId,{},"# Brief\n\n## Scope\n- `README.md`\n- `new-entry.mjs`\n");
  const options={project:"alpha",changeIds:[exampleId],online:true,githubApi:()=>[[]]};
  const incomplete=overlapCheck(vault,options);
  assert.equal(incomplete.ok,false);
  assert.ok(incomplete.conflicts.some(({type,detail})=>type==="unresolved_scope"&&detail.includes("new-entry.mjs")));
  await note(exampleId,{scope_paths:"README.md, new-entry.mjs"});
  assert.equal(overlapCheck(vault,options).ok,true);
  for(const [firstClaim,secondClaim] of [
    [{head_branch:"change/shared",prs:"7"},{head_branch:"change/shared",prs:"7"}],
    [{head_branch:"change/left",prs:"7"},{head_branch:"change/right",prs:"7"}],
    [{head_branch:"change/shared",prs:"7"},{head_branch:"change/shared",prs:"8"}],
  ]) {
    await note(exampleId,{scope_paths:"README.md",...firstClaim});
    await note(second,{scope_paths:"new-entry.mjs",...secondClaim});
    const duplicate=overlapCheck(vault,{...options,changeIds:[exampleId,second],githubApi:()=>assert.fail("queried ambiguous claims")});
    assert.equal(duplicate.ok,false);
    assert.equal(duplicate.online,"incomplete");
    assert.ok(duplicate.conflicts.some(({detail})=>detail.includes("claimed by multiple briefs")));
  }
});

fixtureTest("unscoped reconciliation keeps an identified unrelated worktree separate from a missing brief",async(t)=>{
  const {root,vault,repo}=await repoPair(t);
  commitFixture(repo);
  const {initVault,addProject}=await loadWiki("scaffold");
  const {reconcile}=await loadWiki("wiki");
  boot(initVault,vault);
  await registerProject(root,vault,()=>addProject(vault,{project:"alpha",repository:"team/alpha",repositoryRoot:repo,confirm:true}));
  const other="other-01arz3ndektsv4rrffq69g5faw";
  const checkout=path.join(root,"otherwise-unnamed-worktree");
  gitIn(repo,"worktree","add","-qb",`change/${other}/implementation`,checkout);
  const head=gitIn(checkout,"rev-parse","HEAD");
  await write(vault,`projects/alpha/briefs/now/${exampleId}.md`,markdown({
    data:{type:"brief",project:"alpha",change_id:exampleId,slug:exampleId.slice(0,-27),lane:"now",worktree_head:head},body:"# Brief\n",
  }));
  await write(vault,privateNote,await read(vault,privateNote)+`\nActive Worktree \`alpha\`: \`${checkout}\`\n`);
  const result=reconcile(vault);
  assert.equal(result.drift,true);
  assert.ok(result.messages.some((line)=>line.includes("missing_worktree")&&line.includes(exampleId)));
  assert.ok(result.messages.some((line)=>line.includes("orphan_worktree")&&line.includes(other)));
});

async function retainedProofCases(t) {
  const root = await scratch(t);
  const recordsRoot = privateFixtureDirectory(await scratch(t));
  const configRoot = privateFixtureDirectory(await scratch(t));
  const wikiScripts = await scratch(t);
  await cp(new URL("../skills/delivery-operations/wiki-delivery-sync/scripts", import.meta.url),
    wikiScripts, { recursive: true });
  const load = name => import(pathToFileURL(path.join(wikiScripts, name + ".mjs")));
  const { checkVault } = await load("wiki-check");
  const { admissionTuple, canonical, recordState, storeEvidence } = await load("wiki-contribution-intake");
  const { parseFrontmatter } = await load("lib");
  const { issueIntake, contributionAdmission } = await load("wiki-issue-intake");
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = Object.fromEntries(Object.entries(env).filter(([key]) =>
    !/^(?:XDG_(?:STATE|CONFIG)_HOME|RECORDS_ROOT|OPENSPEC_DELIVERY_)/i.test(key)));
  gitIn(root, "init", "-qb", "main");
  boot((await loadWiki("scaffold")).initVault, root);
  const options = { project: "wiki", recordsRoot, configRoot };
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const der = publicKey.export({ type: "spki", format: "der" });
  const bindings = { channelBinding: digest("channel"), responderBinding: digest("operator") };
  const profile = "projects/wiki/PROJECT.md";
  const runtime = "intake-runtime.json";
  const keyFile = "intake-operator-key.json";
  const { scriptsDigest } = await import("../skills/delivery-operations/release-train-supervisor/scripts/contribution-admission.mjs");
  const pin = { project: "wiki", recordsRoot, vault: root, repository: "fixture/wiki", wikiScripts,
    scripts_sha256: scriptsDigest(wikiScripts),
    wiki_sha256: digest(await read(wikiScripts, "wiki-contribution-intake.mjs")) };
  async function configure(method, reviewPolicy = "") {
    const auth = { method, operator_id: "maintainer" };
    const key = { ...auth, project: "wiki" };
    if (method === "ed25519") {
      auth.operator_public_key_sha256 = digest(der);
      key.public_key = der.toString("base64");
    } else if (method === "decision-gate-bridge") {
      auth.bridge_binding_sha256 = digest(canonical(bindings));
      Object.assign(key, bindings, { verifier: der.toString("base64"), verifier_sha256: digest(der) });
    }
    const project = "---\ntype: project\nproject_key: wiki\nrepo: fixture/wiki\nintake_decision_auth: " +
      JSON.stringify(auth) + "\n" + reviewPolicy + "---\n";
    await write(root, profile, project);
    await write(configRoot, runtime, canonical({ ...pin, project_sha256: digest(project) }));
    await write(configRoot, keyFile, canonical(key));
  }
  await configure("ed25519");
  const evidence = { schema_version: 1, kind: "manual", source_ref: "report", body_sha256: digest("sample") };
  await write(recordsRoot, "input.json", canonical(evidence));
  const [{ change_id, evidence_sha256 }] = issueIntake(root, { ...options, manual: true, write: true,
    "source-origin": "external-manual", "source-ref": "report", "evidence-file": path.join(recordsRoot, "input.json") }).created;
  const file = "projects/wiki/briefs/later/" + change_id + ".md";
  const outcome = { requirements: "Count", criteria: "Visible", exclusions: "Editing", effects: "none" };
  const generated = await read(root, file);
  assert.equal(parseFrontmatter(generated).data.scope_specs, "none");
  // Model an existing signed brief from before intake declared spec scope.
  const legacy = generated.replace(/^scope_specs: none\n/m, "");
  const text = legacy.replace("---\n", "---\nscope_paths: skills/sample\nreviewed_outcome: " +
    JSON.stringify(outcome) + "\n");
  await write(root, file, text);
  const manualConfirmation = { source_ref: "report", evidence_sha256, body: "sample" };
  const inspect = input => contributionAdmission(root, "wiki", change_id, { ...options, manualConfirmation, ...input });
  const findings = () => checkVault(root, options).filter(row => row.file === file && row.rule === "intake-admission");
  const clean = () => assert.deepEqual(findings(), []);
  const reject = (message = "Cannot verify local intake evidence or decision") =>
    assert.deepEqual(findings().map(row => row.message), [message]);
  const signature = value => sign(null, Buffer.from(canonical(value)), privateKey).toString("base64");
  await mkdir(path.join(recordsRoot, "intake", "decisions"), { mode: 0o700 });
  const { file: decision, ledger, history } = recordState({ tuple: { change_id } }, options);
  const { data, body } = parseFrontmatter(text);
  const { prints } = admissionTuple(root, "wiki", data, { snapshot: evidence, body, paths: [] }, options);
  // Rebuild the checksum and history too, so corruption reaches the proof check.
  async function retain(record, append = history, fingerprints = prints) {
    const bytes = canonical(record);
    const row = append({ revision: record.decision_revision, decided_at: record.decided_at,
      status: record.status, digest: digest(bytes), prints: fingerprints });
    await writeFile(decision, bytes);
    await writeFile(row.file, row.next);
    await writeFile(ledger, row.high);
    assert.deepEqual(recordState({ tuple: { change_id } }, options).record, record);
  }
  await rm(path.join(configRoot, keyFile));
  clean();
  await configure("ed25519", "brief_review_gate: required\nbrief_review_rubric: projects/wiki/checklist.md\n");
  await write(root, "projects/wiki/checklist.md", "# Checklist\n");
  const { payload } = inspect({ preview: true, decidedAt: "2025-01-01T00:00:00Z" });
  const approved = { ...payload, proof: { signature: signature(payload) } };
  await retain(approved);
  clean();
  await t.test("brief review and rubric re-review preserve signed intake admission", async t => {
    t.after(() => write(root, file, text));
    await write(root, file, text.replace("---\n", "---\nscope_specs: none\n"));
    assert.throws(() => inspect(), /Admission drift: review.scope_specs/);
    await write(root, file, text);
    await reviewAdmittedBrief(root, file, inspect, clean);
  });
  await configure("ed25519");
  // Simulate fields removed since approval, including a previous issue pin.
  const removed = ["depends_on", "gate", "github_issue", "source_issue_sha256", "track"];
  const previous = Object.fromEntries(removed.map(field => ["review." + field, digest(field)]));
  const stale = { ...approved, reviewed_brief_sha256: digest("previous brief") };
  const expected = "Admission drift: " + removed.map(field =>
    "review." + field + " " + digest(field).slice(0, 8) + " -> missing").join(", ");
  await retain(stale, history, { ...prints, ...previous });
  reject(expected);
  await retain(stale, history, { ...prints, "review.private_note": digest("private"), ...previous });
  reject(expected);
  await retain(stale, history, { ...prints, "review.private_note": digest("private") });
  reject();
  await retain(stale, history, { ...prints, ...previous, "review.private_note": "not-hex!" });
  reject();
  await retain({ ...approved, proof: { signature: signature("unrelated") } });
  reject("Invalid operator signature");
  const { briefMove } = await load("wiki-briefs");
  async function revoke(prove) {
    const append = recordState({ tuple: { change_id } }, options).history;
    const { payload } = inspect({ preview: true, revoke: true, decidedAt: "2025-01-02T00:00:00Z" });
    const revoked = { ...payload, proof: await prove(payload) };
    await retain(revoked, append);
    clean();
    assert.throws(() => inspect(), /Decision revoked/);
    assert.throws(() => briefMove(root, { ...options, manualConfirmation, "change-id": change_id,
      lane: "next" }, { dryRun: true }), /Decision revoked/);
    await retain({ ...revoked, proof: approved.proof }, append);
    reject(payload.operator.auth_method === "ed25519" ? "Invalid operator signature" : "Invalid bridge pairing");
  }
  for (const patch of [
    { reviewed_brief_sha256: digest("other") }, { admission_policy_sha256: digest("other") },
    { evidence_sha256: digest("other") }, { operator: { ...payload.operator, actor: "other" } },
    { security_ack: { ...payload.security_ack, acknowledged: !payload.security_ack.acknowledged } },
    { status: "unknown" },
  ]) {
    const altered = { ...payload, ...patch };
    await retain({ ...altered, proof: { signature: signature(altered) } });
    reject(patch.status ? "Invalid decision status" : "Admission drift: decision");
  }
  await retain(approved);
  await writeFile(decision, canonical({ ...approved, decision_revision: 2 }));
  reject("Decision revision or proof changed");
  await rm(decision);
  reject("Decision revision or proof changed");
  await retain(approved);
  await rm(ledger);
  reject();
  await retain(approved);
  await write(root, file, text + "Changed review\n");
  const changedBody = digest(canonical(body + "Changed review\n"));
  const bodyDrift = "Admission drift: review.body " + prints["review.body"].slice(0, 8) + " -> " + changedBody.slice(0, 8);
  reject(bodyDrift);
  await retain(approved, history, { ...prints, "review.body": "/private" });
  reject();
  await retain(approved, history, { ...prints, "review.private_note": digest("private") });
  reject(bodyDrift);
  await retain(approved);
  await write(root, file, text);
  const snapshot = path.join(recordsRoot, "intake", "snapshots", evidence_sha256 + ".json");
  const bytes = fs.readFileSync(snapshot);
  await rm(snapshot);
  reject();
  await writeFile(snapshot, bytes);
  await write(root, profile, await read(root, profile) + "\nChanged policy\n");
  reject("Admission drift: PROJECT.md");
  await configure("ed25519");
  await write(configRoot, keyFile, canonical({ ...JSON.parse(await read(configRoot, keyFile)), public_key: "AAAA" }));
  reject("Admission drift: operator_public_key_sha256");
  await write(configRoot, keyFile, '{"secret":"PRIVATE"');
  reject();
  await configure("ed25519");
  const open = fs.openSync;
  let blocked = false;
  try {
    fs.openSync = (target, ...args) => {
      if (target !== path.join(configRoot, keyFile)) return open(target, ...args);
      blocked = true;
      throw new Error("EACCES: permission denied, open " + target);
    };
    syncBuiltinESMExports();
    reject();
    assert.ok(blocked);
  } finally {
    fs.openSync = open;
    syncBuiltinESMExports();
  }
  const current = JSON.parse(await read(configRoot, runtime));
  const verifier = "wiki-contribution-verify.mjs";
  const originalVerifier = await read(wikiScripts, verifier);
  clean();
  await write(wikiScripts, verifier, originalVerifier + "\n// changed\n");
  reject("Unverified admission runtime");
  await write(wikiScripts, verifier, originalVerifier);
  clean();
  for (const mismatch of [{ wiki_sha256: digest("old") }, { scripts_sha256: undefined },
    { wikiScripts: path.join(wikiScripts, "other") }]) {
    await write(configRoot, runtime, canonical({ ...current, ...mismatch }));
    reject("Unverified admission runtime");
  }
  await rm(path.join(configRoot, runtime));
  clean();
  await configure("ed25519");
  await revoke(value => ({ signature: signature(value) }));

  await rm(decision);
  await rm(ledger);
  await rm(ledger.replace(/\.json$/, ".history.jsonl"));
  await configure("decision-gate-bridge");
  const gateway = path.join(configRoot, "gateway-ledger");
  await mkdir(gateway, { mode: 0o700 });
  async function bridgeProof(value) {
    const proof = { card_id: "card", selected_option: value.status, channel_binding: bindings.channelBinding,
      responder_binding: bindings.responderBinding, ledger_ref: digest(value.status) };
    await write(gateway, proof.ledger_ref + ".json", canonical({ channel_binding: proof.channel_binding,
      responder_binding: proof.responder_binding, signature: signature({ proof, payload_sha256: digest(canonical(value)) }) }));
    return proof;
  }
  const bridge = inspect({ preview: true, decidedAt: payload.decided_at }).payload;
  const proof = await bridgeProof(bridge);
  await retain({ ...bridge, proof });
  clean();
  for (const key of ["card_id", "channel_binding", "responder_binding", "selected_option"]) {
    await retain({ ...bridge, proof: { ...proof, [key]: digest("changed") } });
    reject(key === "card_id" ? "Invalid operator signature" : "Invalid bridge pairing");
  }
  await retain({ ...bridge, proof });
  const entry = proof.ledger_ref + ".json";
  const original = JSON.parse(await read(gateway, entry));
  for (const key of ["channel_binding", "responder_binding", "signature"]) {
    await write(gateway, entry, canonical({ ...original, [key]: signature("other") }));
    reject(key === "signature" ? "Invalid operator signature" : "Invalid gateway pairing");
  }
  await write(gateway, entry, canonical(original));
  await revoke(bridgeProof);

  await configure("github-approver");
  await retain(approved);
  reject("Live intake verification required");
  await configure("ed25519");
  for (const kind of ["issue", "pr"]) {
    const value = { schema_version: 1, kind, repository: pin.repository, number: 7, comments: [] };
    const bytes = Buffer.from(canonical(value));
    const hash = digest(bytes);
    storeEvidence(options)({ digest: hash, bytes }, root, "wiki", change_id);
    const marker = kind === "issue" ? "source_issue_sha256: " + digest("issue") : "intake_origin: github-pr";
    await write(root, file, text.replace(/^slug: .+$/m, "slug: github-" + kind + "-7")
      .replace(/^intake_origin: .+$/m, marker).replace(evidence_sha256, hash));
    await retain({ ...approved, evidence_sha256: hash });
    reject("Live intake verification required");
  }
}

async function shipmentBoundaryCases(t) {
  const { vault } = await repoPair(t);
  boot((await loadWiki("scaffold")).initVault, vault);
  const { briefLinks, briefShip } = await loadWiki("wiki-briefs");
  const { rebaseBriefLinks } = await loadWiki("wiki-markdown");
  const { checkVault } = await loadWiki("wiki-check");
  const project = "wiki";
  const id = await seedExistingBrief(vault, project, "boundaries", "Boundaries");
  const from = "projects/wiki/briefs/now/" + id + ".md";
  const to = from.replace("/now/", "/shipped/2026-01/");
  const original = await read(vault, from);
  const ship = dryRun => briefShip(vault, { project, "change-id": id, date, summary: "Done", commit: "a".repeat(40) }, { dryRun });
  const header = 'related: "[[missing-note]] [bad](missing.md)\\n[[projects/wiki/PROJECT]]"\n';
  await write(vault, from, original.replace("---\n", "---\n" + header));
  const findings = checkVault(vault, { removingBrief: "projects/wiki/PROJECT.md" }).filter(f => f.file === from);
  for (const rule of ["wikilink", "markdown-link", "brief-reference"]) {
    assert.ok(findings.some(f => f.rule === rule), rule);
  }

  for (const target of ["C:/fixture/secret.md", "D:\\fixture\\bar.md"]) {
    await write(vault, from, original + "\n[drive](" + target + ")");
    for (const dry of [true, false]) assert.throws(() => ship(dry), /unsafe vault/);
    assert.ok(checkVault(vault).some(f => f.file === from && f.rule === "brief-portability" && f.severity === "fail"));
  }

  const link = "[visible](../../PROJECT.md)";
  for (const [open, inside, close] of [
    ["1. example\n   ~~~", "2. ", "   ~~~\n3. "],
    ["- a\n  ```", "  ", "- "],
    ["- a\n  ```", "  ", ""],
    ["- > ```", "  > ", "\n  > "],
    ["> - a\n>   ```", ">   ", "> - "],
    ["- a\n  - nested\n    ~~~", "    ", "  - "],
    ["- ```", "  ", "  ```\n"],
    ["1. ```sh", "  ", "  ```\n"],
    ["+ ~~~", "  ", ""],
    ["* ```", "  ", "- "],
    ["2) ```", "   ", "3) "],
    ["> - ```", ">   ", ">   ```\n> "],
    ["- > ```", "  > ", "  > ```\n"],
    ["- ```", "  ", "\n  - still code\n  ```\n"],
  ]) {
    const prefix = open + "\n" + inside + link + "\n" + close;
    const text = prefix + link;
    const links = briefLinks(vault, from, text, to);
    assert.deepEqual(links.map(l => l.severity), ["info"], text);
    assert.equal(rebaseBriefLinks(text, links), prefix + "[visible](../../../PROJECT.md)");
  }
  for (const boundary of ["- ", "1. ", "### ", "> ", "***\n", "---\n", "___\n"]) {
    const text = "unmatched `\n" + boundary + link + "\n" + boundary + "another `";
    const links = briefLinks(vault, from, text, to);
    assert.equal(links.length, 1, boundary);
    assert.ok(rebaseBriefLinks(text, links).includes("[visible](../../../PROJECT.md)"));
  }
  for (const text of [
    "- a\r\n  ```\r\n- [p](../../PROJECT.md)\r\n  ```\r\nend",
    "`one\n" + link + "\nend`",
    "> `one\n> " + link + "\n> end`",
    "> `one\n" + link + "\nend`",
    "> > `one\n> " + link + "\n> end`",
    "- > `one\n  > " + link + "\n  > end`",
    "> `one\n" + link + "\n> end`",
    "`a | b\n" + link + "\nend`",
    "> `a || b\n> " + link + "\n> end`",
    "> `a [[a|b]]\n> " + link + "\n> end`",
    "> `a\n> `\n> ```\n> " + link + "\n> ```",
  ]) {
    const links = briefLinks(vault, from, text, to);
    assert.deepEqual(links, [], text);
    assert.equal(rebaseBriefLinks(text, links), text);
  }
  for (const text of [
    "- a\n  ```\n  code\n- " + link,
    "- > ```\n\n  > " + link,
    "> `a\n> b` " + link + " `c`",
    "> `a\nb` " + link + " `c`",
    "`a || b\nc` " + link + " `d`",
    "[[a|b]] and `x\ny` " + link + " `z`",
    "`a | b\nc` " + link + " `d`",
    "| col |\n| --- |\n| unmatched ` |\n| " + link + " |\n| end` |",
    "left | right\n:--- | ---:\nx | `\ny | " + link + "\nz | `",
    "> | col |\n> | --- |\n> | ` |\n> | " + link + " |\n> | ` |",
    "> `one\n> ### Title\n> " + link + "\n> end`",
    "> - `one\n> - " + link + "\n> - end`",
    "> `one\n> ---\n> " + link + "\n> end`",
  ]) {
    const links = briefLinks(vault, from, text, to);
    assert.deepEqual(links.map(l => l.severity), ["info"], text);
    assert.equal(rebaseBriefLinks(text, links), text.replace(link, "[visible](../../../PROJECT.md)"));
  }

  const labels = [
    "[root](../../../..)", "[directory](../../briefs/)", "[![img](../../icon.png)](../../PROJECT.md)",
    "[a [b] c](../../PROJECT.md)", "[a \\] b](../../PROJECT.md)", "[not a link\\](missing.md)",
  ].join("\n");
  await write(vault, "projects/wiki/icon.png", "fixture");
  const text = original.replace("---\n", '---\nrelated: "[header](../../)"\n') + "\n" + labels;
  await write(vault, from, text);
  gitIn(vault, "add", ".");
  commitFixture(vault);
  const preview = ship(true);
  assert.equal(preview.split("\n").length, 7);
  assert.doesNotMatch(preview, /: \.\.\/\.\.\/ -> /);
  assert.equal(gitIn(vault, "status", "--porcelain"), "");
  ship(false);
  const shipped = await read(vault, to);
  assert.ok(shipped.includes('related: "[header](../../)"'));
  assert.ok(shipped.includes("[root](../../../../..)"));
  assert.ok(shipped.includes("[directory](../../../briefs/)"));
  assert.ok(shipped.includes("[![img](../../../icon.png)](../../../PROJECT.md)"));
  assert.ok(shipped.includes("[a [b] c](../../../PROJECT.md)"));
  assert.ok(shipped.includes("[a \\] b](../../../PROJECT.md)"));
  assert.ok(shipped.includes("[not a link\\](missing.md)"));
  assert.equal(gitIn(vault, "show", ":" + to), shipped.trim());
  assert.equal(gitIn(vault, "ls-files", "--", from), "");
  assert.equal(gitIn(vault, "diff", "--name-only"), "");
}

async function portableShipmentCases(t) {
  const { vault } = await repoPair(t);
  boot((await loadWiki("scaffold")).initVault, vault);
  const { briefNew, briefMove, briefShip } = await loadWiki("wiki-briefs");
  const { checkVault, doctor } = await loadWiki("wiki-check");
  const { planWave } = await loadWiki("wiki-wave");
  const { lintNextBriefs } = await loadWiki("wiki-overlap");
  const project = "wiki";
  const id = briefNew(vault, { project, slug: "portable", title: "Portable", lane: "later" });
  const file = lane => "projects/wiki/briefs/" + lane + "/" + id + ".md";
  const args = { project, "change-id": id };
  const source = await read(vault, file("later"));
  const protectedText = [
    "~~~js", "[example](missing.md)", "~~~", "````", "```", "[example](missing.md)", "````",
    "`[example](missing.md)` and ``a ` [example](missing.md)``",
    "[site](https://example.com) [other](http://example.org) [mail](mailto:a@example.com) [local](#details)",
  ].join("\n");
  const body = '\n## Details\n[project](../../PROJECT.md "Title") [train](../../TRAIN.md)\n' + protectedText;
  await write(vault, file("later"), source.replace("---\n", '---\nsummary: "[header](../../PROJECT.md)"\n') + body);
  gitIn(vault, "config", "user.name", "Test");
  gitIn(vault, "config", "user.email", "test@example.com");
  gitIn(vault, "add", ".");
  commitFixture(vault);
  const lint = () => lintNextBriefs(vault, project);
  const strict = () => run(process.execPath, [path.join(path.dirname(wikiCli), "wiki-check.mjs"), "--root", vault, "--strict"]);
  assert.match(strict(), /INFO .*automatically/);
  const wave = () => planWave(vault, { project, readinessLint: true });
  assert.match(wave().nextHint, /inspect readiness/);
  assert.equal(wave().readiness.filter(r => r.message.includes("automatically")).length, 2);
  assert.deepEqual(wave().recommendation, planWave(vault, { project }).recommendation);
  const advisory = doctor(vault, { readinessLint: true }).checks.filter(c => c.message?.includes("automatically"));
  assert.equal(advisory.length, 2);
  assert.ok(advisory.every(c => c.status !== "warn"));
  const checkMissingBinding = async () => {
    const profile = "projects/wiki/PROJECT.md";
    const config = await read(vault, profile);
    await write(vault, profile, config.replace("---\n", "---\nrepository: demo/missing\n"));
    try {
      const messages = lint();
      assert.ok(messages.some(message => message.includes("automatically")));
      assert.ok(messages.some(message => /repository|binding/i.test(message)));
    } finally {
      await write(vault, profile, config);
    }
  };
  for (const lane of ["later", "next", "parked", "now"]) {
    if (lane !== "later") briefMove(vault, { ...args, lane, commitTransition: true });
    if (lane === "next") await checkMissingBinding();
    assert.equal(lint().filter(m => m.includes(file(lane)) && m.includes("automatically")).length, 2);
  }
  const original = await read(vault, file("now"));
  const values = { ...args, summary: "Fix #42: [ready]", commit: "a".repeat(40), date };
  const ship = (extra, dryRun = false) => briefShip(vault, { ...values, ...extra }, { dryRun });
  assert.throws(() => ship({ "expected-sha": "0".repeat(64) }), /CAS conflict/);
  assert.throws(() => ship({ "expected-head": "0".repeat(40) }), /HEAD/);
  const preview = ship({}, true);
  assert.match(preview, /PROJECT\.md[\s\S]*TRAIN\.md/);
  assert.doesNotMatch(preview, /missing|example|#details/);
  assert.equal(await read(vault, file("now")), original);
  const dest = file("shipped/2026-01");
  assert.equal(await exists(path.join(vault, dest)), false);
  for (const input of [{ receipt: "" }, { receipt: "g".repeat(64) }, { commit: "pending" }]) {
    assert.throws(() => ship(input), /Invalid shipment commit or receipt/);
    assert.equal(await read(vault, file("now")), original);
    assert.equal(await exists(path.join(vault, dest)), false);
  }
  assert.throws(() => ship({ commit: undefined }), /brief-ship requires --commit/);
  assert.match(ship({ receipt: "none" }, true), /\[dry-run\] brief-ship/);
  for (const link of ["missing.md", "../../../../../outside.md", "%2e%2e/../../../../outside.md"]) {
    const bad = original + "\n[bad](" + link + ")";
    await write(vault, file("now"), bad);
    if (link === "missing.md") assert.ok(checkVault(vault).some(f => f.severity === "fail" && /Broken Markdown link/.test(f.message)));
    for (const dry of [true, false]) assert.throws(() => ship({}, dry), /link|vault/i);
    assert.equal(await read(vault, file("now")), bad);
  }
  await write(vault, file("now"), original + "\n[bad](../../PROJECT.md#missing-heading)");
  for (const dry of [true, false]) assert.throws(() => ship({}, dry), /anchor/i);
  const outside = await scratch(t);
  await write(outside, "peer.txt", "external");
  const junction = path.join(vault, "outside");
  await symlink(outside, junction, "junction");
  try {
    await write(vault, file("now"), original + "\n[broken](missing.md) [unsafe](../../../../outside/peer.txt)");
    const sameLine = checkVault(vault).filter(f => f.file === file("now") && f.severity === "fail");
    assert.deepEqual(sameLine.map(f => f.rule).sort(), ["brief-portability", "markdown-link"]);
    assert.equal(sameLine[0].line, sameLine[1].line);
    await write(vault, file("now"), original + "\n[unsafe](../../../../outside/peer.txt)");
    for (const dry of [true, false]) assert.throws(() => ship({}, dry), /unsafe vault/);
  } finally {
    await rm(junction);
  }
  const save = async text => {
    await write(vault, file("now"), text);
    gitIn(vault, "add", "projects/wiki/briefs");
    commitFixture(vault);
  };
  for (const lane of ["now", "later", "shipped"]) {
    await write(vault, "projects/wiki/briefs/" + lane + "/peer.txt", "decoy");
  }
  const sibling = original + "\n[sibling](peer.txt)";
  await save(sibling);
  assert.throws(strict, /common ancestor/);
  assert.throws(() => briefMove(vault, { ...args, lane: "later", commitTransition: true }), /common ancestor/);
  for (const dry of [true, false]) assert.throws(() => ship({}, dry), /common ancestor/);
  assert.equal(await read(vault, file("now")), sibling);
  const invalid = original.replace("slug: portable", "slug: invalid");
  await save(invalid);
  for (const commitTransition of [false, true]) {
    assert.throws(() => ship({ commitTransition }), /change_id must/);
    assert.equal(await read(vault, file("now")), invalid);
    assert.equal(gitIn(vault, "diff", "--cached", "--name-only"), "");
    assert.equal(await exists(path.join(vault, dest)), false);
  }
  await save(original);
  ship({ commitTransition: true });
  const shipped = await read(vault, dest);
  assert.ok(shipped.includes('[project](../../../PROJECT.md "Title") [train](../../../TRAIN.md)'));
  assert.ok(shipped.includes(protectedText));
  assert.ok(shipped.includes('summary: "Fix #42: [ready]"'));
  assert.equal(note(shipped).data.summary, values.summary);
  assert.equal(note(shipped).data.receipt_sha256, "none");
  const { upsertField, parseFrontmatter } = await loadWiki("lib");
  const inserted = upsertField(source, "summary", "item#section");
  assert.ok(inserted.includes('summary: "item#section"'));
  assert.equal(upsertField(inserted, "summary", "item#section"), inserted);
  assert.equal(parseFrontmatter(inserted).data.summary, "item#section");
  assert.deepEqual(checkVault(vault), []);
}

fixtureTest("wiki readiness lint checks scope and reports missing dependencies offline", async (t) => {
  await t.test("shipment boundaries preserve vault checks and stage tracked renames", shipmentBoundaryCases);
  await t.test("shipment resolves only a unique, contained shadow archive", async t => {
    const { vault } = await repoPair(t);
    boot((await loadWiki("scaffold")).initVault, vault);
    const { briefShip } = await loadWiki("wiki-briefs");
    const id = await seedExistingBrief(vault, "wiki", "shadow", "Shadow");
    const from = `projects/wiki/briefs/now/${id}.md`;
    const to = from.replace("/now/", "/shipped/2026-01/");
    const base = "projects/wiki/openspec/changes/";
    const active = base + id;
    const archive = base + "archive/2026-01-01-" + id;
    const alternate = base + "archive/saved-" + id;
    const raw = "../../openspec/changes/" + id + "/nested/proposal.md#why";
    const archived = raw.replace(id, "archive/2026-01-01-" + id);
    const link = `[plan](${raw} "Title")`;
    const protectedText = "\n`" + link + "`\n~~~\n" + link + "\n~~~\n";
    const source = (await read(vault, from)).replace("---\n", `---\nrelated: '[copy](../../)'\n`) +
      protectedText + link + " [project](../../PROJECT.md) [copy](" + archived + ")\n";
    const ship = (dryRun, extra) => briefShip(vault, {
      project: "wiki", "change-id": id, date, summary: "Done", commit: "a".repeat(40), ...extra,
    }, { dryRun });
    const refuse = async (text, pattern, extra) => {
      await write(vault, from, text);
      for (const dry of [true, false]) assert.throws(() => ship(dry, extra), pattern);
      assert.equal(await read(vault, from), text);
      assert.equal(await exists(path.join(vault, to)), false);
    };
    await refuse(source, /Broken Markdown link/);
    await mkdir(path.join(vault, base, "archive"), { recursive: true });
    await t.test("active and archive roots must be real directories", async t => {
      const outside = await scratch(t);
      for (const [relative, error] of [[active, /Unsafe active change directory/], [archive, /Unsafe archive directory/]]) {
        const node = path.join(vault, relative);
        await write(vault, relative, "file");
        await refuse(source, error);
        await rm(node);
        await symlink(outside, node, "junction");
        try {
          await refuse(source, /Symbolic link in vault path/);
        } finally {
          await rm(node);
        }
      }
    });
    await mkdir(path.join(vault, archive, "nested"), { recursive: true });
    await write(vault, archive + "/nested/proposal.md", "# Why\n");
    await mkdir(path.join(vault, active));
    await refuse(source, /Broken Markdown link/);
    await mkdir(path.join(vault, active, "nested"), { recursive: true });
    await write(vault, active + "/nested/proposal.md", "# Why\n");
    assert.ok(ship(true).includes(raw + " -> ../" + raw));
    await t.test("active links retain ordinary normalization and encoded separators", async () => {
      await mkdir(path.join(vault, active, "specs"));
      await write(vault, active + "/proposal.md", "# Why\n");
      await write(vault, active + "/specs/a.md", "# Why\n");
      const parent = raw.replace("nested/", "specs/../");
      const encoded = raw.replace("nested/proposal.md", "specs%2Fa.md");
      await write(vault, from, source + `[parent](${parent}) [encoded](${encoded})\n`);
      const preview = ship(true);
      for (const target of [parent, encoded]) assert.ok(preview.includes(target + " -> ../" + target));
    });
    await rm(path.join(vault, active), { recursive: true, maxRetries: 3 });
    await mkdir(path.join(vault, alternate));
    await refuse(source, /ambiguous/i);
    await rm(path.join(vault, alternate), { recursive: true, maxRetries: 3 });
    const withTarget = target => source.replace(link + " [project]", "[bad](" + target + ") [project]");
    await refuse(withTarget(raw.replace("proposal", "missing")), /Broken Markdown link/);
    await refuse(withTarget(raw.replace("#why", "#missing")), /anchor/i);
    await refuse(withTarget(raw.replace("nested/", "%2e%2e/nested/")), /unsafe|broken/i);
    await refuse(withTarget(raw.replace("nested/", "%zz/")), /Broken Markdown link/);
    await refuse(source.replace("[copy](../../)", "[copy](" + raw + ")"), /Broken Markdown link/);
    await refuse(withTarget(raw.replace(id, "other-" + id)), /Broken Markdown link/);
    const junction = path.join(vault, archive, "outside");
    const outside = await scratch(t);
    await write(outside, "proposal.md", "# Why\n");
    await symlink(outside, junction, "junction");
    try {
      await refuse(withTarget(raw.replace("nested", "outside")), /unsafe|symbolic/i);
    } finally {
      await rm(junction);
    }
    fs.renameSync(path.join(vault, archive), path.join(vault, alternate));
    const saved = archived.replace("2026-01-01", "saved");
    await write(vault, from, source.replace(archived, saved));
    assert.ok(ship(true).includes(raw + " -> " + saved));
    fs.renameSync(path.join(vault, alternate), path.join(vault, archive));
    await t.test("restoring the active change after planning cancels shipment", async () => {
      await write(vault, from, source);
      const values = {
        project: "wiki", "change-id": id, date, summary: "Done", commit: "a".repeat(40),
        // The source CAS check runs after the first plan, before the final link verification.
        get "expected-sha"() {
          fs.cpSync(path.join(vault, archive), path.join(vault, active), { recursive: true });
          return digest(source);
        },
      };
      try {
        assert.throws(() => briefShip(vault, values), /Brief link resolution changed during shipment/);
        assert.equal(await read(vault, from), source);
        assert.equal(await exists(path.join(vault, to)), false);
      } finally {
        await rm(path.join(vault, active), { recursive: true, force: true, maxRetries: 3 });
      }
    });
    await refuse(source, /CAS conflict/, { "expected-sha": "0".repeat(64) });
    await refuse(source, /HEAD changed/, { "expected-head": "0".repeat(40) });
    const owned = source.replace("---\n", "---\nowner: alice\n");
    await write(vault, from, owned);
    assert.throws(() => ship(true), /pending-unverifiable/);
    assert.equal(await read(vault, from), owned);
    const invalid = source.replace("slug: shadow", "slug: invalid");
    await write(vault, from, invalid);
    assert.throws(() => ship(false), /change_id must/);
    assert.equal(await read(vault, from), invalid);
    assert.equal(await exists(path.join(vault, to)), false);
    await write(vault, from, source);
    const preview = ship(true);
    assert.ok(preview.includes(raw + " -> " + archived));
    assert.ok(preview.indexOf(archived + " -> ../" + archived) > preview.indexOf(raw + " -> " + archived));
    assert.equal(await read(vault, from), source);
    ship(false, { "expected-sha": digest(source) });
    const shipped = await read(vault, to);
    assert.ok(shipped.includes(protectedText));
    assert.ok(shipped.includes("[copy](../../)"));
    assert.ok(shipped.includes(`[plan](../${archived} "Title") [project](../../../PROJECT.md) [copy](../${archived})`));
  });
  await t.test("committed archive shipment rolls back rejected bytes and records verified links", async t => {
    const { vault } = await repoPair(t);
    boot((await loadWiki("scaffold")).initVault, vault);
    const { briefShip } = await loadWiki("wiki-briefs");
    const id = await seedExistingBrief(vault, "wiki", "archived", "Archived");
    const from = `projects/wiki/briefs/now/${id}.md`;
    const to = from.replace("/now/", "/shipped/2026-01/");
    const archive = "openspec/changes/archive/2026-01-01-" + id;
    await mkdir(path.join(vault, "projects/wiki", archive), { recursive: true });
    await write(vault, "projects/wiki/" + archive + "/proposal.md", "# Why\n");
    const source = await read(vault, from) + `\n[plan](../../openspec/changes/${id}/proposal.md#why)\n`;
    gitIn(vault, "config", "user.name", "Test");
    gitIn(vault, "config", "user.email", "test@example.com");
    const save = async text => {
      await write(vault, from, text);
      gitIn(vault, "add", ".");
      commitFixture(vault);
      return gitIn(vault, "rev-parse", "HEAD");
    };
    const ship = () => briefShip(vault, {
      project: "wiki", "change-id": id, date, summary: "Done", commit: "a".repeat(40), commitTransition: true,
    });
    const invalid = source.replace("slug: archived", "slug: invalid");
    const before = await save(invalid);
    assert.throws(ship, /Strict wiki-check rejected the transition: .*change_id must/);
    assert.equal(gitIn(vault, "rev-parse", "HEAD"), before);
    assert.equal(await read(vault, from), invalid);
    assert.equal(await exists(path.join(vault, to)), false);
    assert.equal(gitIn(vault, "status", "--porcelain"), "");

    const parent = await save(source);
    ship();
    assert.equal(gitIn(vault, "rev-parse", "HEAD^"), parent);
    const committed = gitIn(vault, "show", "HEAD:" + to);
    assert.ok(committed.includes(`[plan](../../../${archive}/proposal.md#why)`));
    assert.equal(committed, (await read(vault, to)).trim());
    assert.equal(await exists(path.join(vault, from)), false);
    assert.equal(gitIn(vault, "status", "--porcelain"), "");
  });
  await t.test("portable links survive committed moves, readiness and shipment", portableShipmentCases);
  await t.test("retained decision proof", retainedProofCases);
  await t.test("vault hooks check legacy associations without installed runtime or project digest checks", async t => {
    const root = await scratch(t);
    const recordsRoot = privateFixtureDirectory(await scratch(t));
    const configRoot = privateFixtureDirectory(await scratch(t));
    gitIn(root, "init", "-qb", "main");
    boot((await loadWiki("scaffold")).initVault, root);
    const { briefNew, briefMove } = await loadWiki("wiki-briefs");
    const { checkVault } = await loadWiki("wiki-check");
    const change = briefNew(root, { project: "wiki", lane: "later", slug: "ordinary", title: "Ordinary" });
    const profile = "projects/wiki/PROJECT.md";
    const original = await read(root, profile);
    const pin = { project: "wiki", vault: root, recordsRoot, wikiScripts: await scratch(t),
      wiki_sha256: digest("installed copy"), project_sha256: digest(original) };
    await mkdir(path.join(recordsRoot, "intake", "snapshots"), { recursive: true, mode: 0o700 });
    await write(configRoot, "intake-runtime.json", JSON.stringify(pin));
    await write(root, profile, original + "\nLocal project edit.\n");
    const roots = { recordsRoot, configRoot };
    const env = process.env;
    try {
      process.env = Object.fromEntries(Object.entries(env).filter(([key]) =>
        !/^(?:XDG_(?:STATE|CONFIG)_HOME|RECORDS_ROOT|OPENSPEC_DELIVERY_)/i.test(key)));
      assert.deepEqual(checkVault(root, roots), []);
      assert.match(briefMove(root, { ...roots, project: "wiki", "change-id": change, lane: "next" },
        { dryRun: true }), /dry-run/);
      await write(configRoot, "intake-runtime.json", JSON.stringify({ ...pin, recordsRoot: root }));
      assert.deepEqual(checkVault(root, roots), []);
      for (const kind of ["records", "config"]) {
        assert.ok(checkVault(root, { ...roots, [kind + "-root"]: root }).some(row => row.message === kind + "-root-ambiguous"));
      }
      await mkdir(path.join(recordsRoot, "intake", "decisions"), { mode: 0o700 });
      await write(recordsRoot, "intake/decisions/" + change + ".json", "{}");
      assert.ok(checkVault(root, roots).some(row => row.message === "Missing intake markers"));
    } finally {
      process.env = env;
    }
  });
  await t.test("manual private evidence and shared retention", manualSnapshotCases);
  await t.test("manual title sources and citations require a matching snapshot pin", manualTitleCases);
  await t.test("analysis binds local bytes and only saves private canonical suggestions on request", analysisStorageCases);
  const { root, vault, repo } = await repoPair(t);
  const { initVault, addProject } = await loadWiki("scaffold");
  const { doctor } = await loadWiki("wiki");
  const { planWave } = await loadWiki("wiki-wave");
  boot(initVault, vault);
  const { lintNextBriefs } = await loadWiki("wiki-overlap");
  const unbound = "projects/unbound";
  await mkdir(path.join(vault, unbound, "briefs/next"), { recursive: true });
  await write(vault, unbound + "/PROJECT.md", markdown({ data: { project_key: "unbound", repository: "team/unbound" }, body: "" }));
  assert.deepEqual(lintNextBriefs(vault, "unbound"), []);
  await write(vault, unbound + "/briefs/next/invalid.md", "# Brief");
  assert.throws(() => lintNextBriefs(vault, "unbound"), /missing private binding/);
  await rm(path.join(vault, unbound), { recursive: true, maxRetries: 3 });
  await registerProject(root, vault, () => addProject(vault, { project: "alpha", repository: "team/alpha", repositoryRoot: repo, confirm: true }));
  await write(repo, "package.json", '{"dependencies":{"sample":"1.0.0"}}\n');
  await mkdir(path.join(repo, "skills/category/demo"), { recursive: true });
  const next = async (id, fields) => write(vault, `projects/alpha/briefs/next/${id}.md`, markdown({
    data: { type: "brief", project: "alpha", change_id: id, slug: id.slice(0, -27), lane: "next", status: "ready", depends_on: "none", ...fields },
    body: "# Brief\n",
  }));
  await mkdir(path.join(repo,"openspec","specs","sample"),{recursive:true});
  await next(exampleId, { scope_paths: "skills/category/demo/new.mjs, missing/path.mjs, Dockerfile, missing-dir/", scope_specs: "sample" });
  await next("second-01arz3ndektsv4rrffq69g5faw", { scope_paths: "skills/category/demo/second.mjs, openspec/specs/sample/spec.md" });
  await next("broken-01arz3ndektsv4rrffq69g5faw",{scope_paths:"../outside"});
  await next("file-as-dir-01arz3ndektsv4rrffq69g5faw",{scope_paths:"package.json/"});
  const checks = doctor(vault, { readinessLint: true }).checks;
  assert.ok(checks.some(({ message }) => message.includes("no node_modules")));
  assert.ok(checks.some(({ message }) => message.includes("missing scope missing/path.mjs")), JSON.stringify(checks));
  assert.ok(checks.some(({ message }) => message.includes("unsequenced scope overlap")&&message.includes("openspec/specs/sample")));
  assert.ok(checks.some(({message})=>message.includes("broken-01")&&message.includes("unusable scope")));
  assert.ok(checks.some(({message})=>message.includes("missing scope missing-dir")));
  assert.ok(checks.some(({message})=>message.includes("declares directory scope package.json")));
  assert.ok(checks.every(({message})=>!message.includes("missing scope Dockerfile")));
  assert.ok(checks.every(({ message }) => !message.includes("missing scope skills/category/demo/new.mjs")));
  assert.ok(!doctor(vault).checks.some(({ name }) => name.startsWith("readiness:")));
  assert.ok(planWave(vault, { project: "alpha", readinessLint: true }).readiness.some(({ message }) => message.includes("unsequenced scope overlap")));
  const missingSpec = "missing scope openspec/specs/sample/spec.md";
  assert.ok(lintNextBriefs(vault, "alpha").some(message => message.includes(missingSpec)));
  await write(repo, "openspec/specs/sample/spec.md", "# Sample");
  assert.ok(!lintNextBriefs(vault, "alpha").some(message => message.includes(missingSpec)));
  await mkdir(path.join(repo,"openspec","specs","second"),{recursive:true});
  const directoryA="scope-a-01arz3ndektsv4rrffq69g5faw",directoryB="scope-b-01arz3ndektsv4rrffq69g5faw";
  await next(directoryA,{scope_paths:"openspec/specs/second/"});
  await next(directoryB,{scope_paths:"openspec/specs/second"});
  assert.ok(doctor(vault,{readinessLint:true}).checks.some(({message})=>[directoryA,directoryB,"openspec/specs/second"].every((part)=>message.includes(part))));
  const futureA = "future-a-01arz3ndektsv4rrffq69g5faw", futureB = "future-b-01arz3ndektsv4rrffq69g5faw";
  await next(futureA, { scope_paths: "skills/category/future/" });
  await next(futureB, { scope_paths: "skills/category/future/index.mjs" });
  const future = doctor(vault, { readinessLint: true }).checks;
  assert.ok(future.some(({ message }) => [futureA, futureB, "unsequenced scope overlap at skills/category/future"].every((part) => message.includes(part))));
  assert.ok(future.some(({ message }) => message.includes("missing scope skills/category/future")));
});

async function busFixture(t) {
  const { root, vault } = await repoPair(t);
  privateFixtureDirectory(root);
  boot((await loadWiki("scaffold")).initVault, vault);
  gitIn(vault, "config", "user.name", "Wiki test");
  gitIn(vault, "config", "user.email", "wiki@example.com");
  gitIn(vault, "add", ".");
  commitFixture(vault);
  const { drain, submit, broadcast, matchBriefs } = await loadWiki("wiki-bus");
  const { vaultState, withVaultLock } = await loadWiki("wiki-vault-lock");
  const state = vaultState(vault);
  const options = { root: vault, project: "wiki", commit: true };
  const drainOne = () => {
    const results = drain(options);
    assert.equal(results.length, 1);
    return results[0];
  };
  assert.throws(() => drain({ ...options, project: "absent" }), /Unknown project/);
  assert.deepEqual(drain(options), []);
  const inbox = path.join(state, "bus/inbox");
  const incoming = path.join(inbox, "incoming");
  const payload = { friction_key: "Slow Checks", title: "Slow checks", summary: "Reduce gate delays" };
  const submitOne = (data = payload) => submit(incoming, data);
  const lock = path.join(state, "vault-git.lock");
  fs.mkdirSync(lock, { mode: 0o700 });
  fs.writeFileSync(path.join(lock, "owner.json"), JSON.stringify({ host: (await import("node:os")).hostname(),
    pid: 2147483647, created: Date.now() - 60000, started: 1, token: "a".repeat(36) }));
  fs.mkdirSync(lock + ".recovery", { mode: 0o700 });
  fs.copyFileSync(path.join(lock, "owner.json"), path.join(lock + ".recovery", "owner.json"));
  withVaultLock(vault, () => assert.equal(fs.existsSync(lock), true));
  assert.equal(fs.existsSync(lock + ".recovery"), false);
  const flush = fs.fsyncSync;
  try {
    fs.fsyncSync = () => { throw new Error("owner publication interrupted"); };
    syncBuiltinESMExports();
    assert.throws(() => withVaultLock(vault, () => assert.fail()), /owner publication interrupted/);
  } finally {
    fs.fsyncSync = flush;
    syncBuiltinESMExports();
  }
  assert.equal(fs.existsSync(lock), false);
  const invoke = (slug) => new Promise((resolve, reject) => {
    childProcess.execFile(process.execPath, [wikiCli, "brief-new", "--project", "wiki", "--root", vault,
      "--title", slug, "--slug", slug, "--lane", "later", "--commit"], (error, stdout) =>
      error ? reject(error) : resolve(stdout.trim()));
  });
  const first = gitIn(vault, "rev-parse", "HEAD");
  const denied = childProcess.spawnSync(process.execPath, [wikiCli, "brief-new", "--project", "wiki",
    "--root", vault, "--title", "Denied", "--slug", "denied", "--lane", "later"],
  { env: { ...process.env, VAULT_STATE: state }, encoding: "utf8" });
  assert.match(denied.stderr, /require explicit --commit/);
  await Promise.all([invoke("one"), invoke("two")]);
  assert.equal(gitIn(vault, "rev-list", "--count", first + "..HEAD"), "2");
  const initial = gitIn(vault, "rev-parse", "HEAD");
  for (const bad of [{ ...payload, command: "ship" }, { ...payload, summary: "../etc" }, { ...payload, title: "ghp_example" },
    { ...payload, title: "Example sk-placeholder" }]) {
    assert.throws(() => submitOne(bad), /Invalid bus data/);
  }
  fs.writeFileSync(path.join(incoming, "waiting.tmp"), "{");
  assert.deepEqual(drain(options), []);
  for (const corrupt of [() => "{", item => JSON.stringify({ ...item, payload_sha256: digest("broken") }),
    item => JSON.stringify({ ...item, unknown: true }), item => '{"id":"duplicate",' + JSON.stringify(item).slice(1)]) {
    const { id } = submitOne();
    const file = path.join(incoming, id + ".json");
    assert.equal(fs.existsSync(path.join(incoming, id + ".tmp")), false);
    fs.writeFileSync(file, corrupt(JSON.parse(fs.readFileSync(file))));
    assert.equal(drainOne().status, "rejected");
    assert.ok(fs.existsSync(path.join(inbox, "rejected", id + ".json.receipt")));
  }
  for (const lane of ["now", "next", "later", "shipped/2026-01", "parked", "contributed"]) {
    const folder = path.join(vault, "projects/wiki/briefs", lane);
    fs.mkdirSync(folder, { recursive: true });
    const relative = path.relative(vault, path.join(folder, exampleId + ".md"));
    const legacy = { change_id: exampleId, slug: "slow-checks", title: "Legacy brief" };
    await write(vault, relative, markdown({ data: legacy, body: "Old" }));
    gitIn(vault, "add", relative);
    commitFixture(vault);
    const before = gitIn(vault, "rev-parse", "HEAD");
    submitOne();
    assert.equal(drainOne().status, "duplicate");
    assert.equal(gitIn(vault, "rev-parse", "HEAD"), before);
    gitIn(vault, "rm", "-q", relative);
    commitFixture(vault);
  }
  const normalized = { ...payload, friction_key: "slow-checks" };
  const legacy = { change_id: exampleId, slug: "legacy", title: "Change Brief — Slow Checks" };
  const match = (data, ...retained) => matchBriefs([{ data }], normalized, () => retained);
  assert.equal(match(legacy), legacy);
  assert.equal(match({ ...legacy, friction_id: null }).change_id, legacy.change_id);
  const { outsideVault, extensionCredit } = await loadWiki("wiki-bus");
  assert.ok(outsideVault("C:/fixture/vault", "D:/fixture/tools/feedback-loop.mjs", path.win32));
  assert.ok(!outsideVault("C:/fixture/vault", "C:/fixture/vault/sub/feedback-loop.mjs", path.win32));
  assert.deepEqual(extensionCredit({ applied: false, replayed: true, receipt: { count: 1 } }),
    { status: "credited", receipt: { count: 1 } });
  for (const result of [{ applied: false, receipt: {} }, { applied: false, replayed: true },
    { applied: false, replayed: true, capped: true, receipt: {} }, { applied: true, capped: true, receipt: {} },
    { applied: true }, { applied: false, capped: 1 }]) assert.throws(() => extensionCredit(result), /Invalid extension/);
  assert.equal(match({ ...legacy, friction_id: "slow.checks" }).slug, legacy.slug);
  assert.throws(() => match({ ...legacy, friction_id: "ci.timeout", friction_key: "other" }), /Conflicting/);
  assert.throws(() => match({ ...legacy, friction_id: "../escape" }));
  for (const id of ["42-slow-gate", "token-burn", "x".repeat(32)]) {
    assert.equal(match({ ...legacy, friction_id: id }), undefined);
  }
  assert.equal(match(legacy, "another"), undefined);
  assert.equal(match(legacy, undefined, "slow-checks"), legacy);
  assert.equal(match({ ...legacy, friction_key: "other" }), undefined);
  assert.throws(() => match(legacy, "slow-checks", "other"), /Conflicting/);
  assert.throws(() => matchBriefs([{ data: legacy }, { data: legacy }], normalized, () => []), /Ambiguous/);
  await mkdir(path.join(root, "records"), { mode: 0o700 });
  const records = privateFixtureDirectory(path.join(root, "records"));
  const supervisor = new URL("../skills/delivery-operations/release-train-supervisor/scripts/", import.meta.url);
  const { grantDigest } = await import(new URL("wave-train.mjs", supervisor));
  const grant = { schema_version: 1, grant_id: "bus", project: "wiki", issued_at_ms: Date.now() - 1000,
    expires_at_ms: Date.now() + 86400000, max_waves: 2, max_wall_hours: 1, pause_file: "wave-train.pause",
    auto_promote_loop_improvements: false };
  const save = (name, value) => fs.writeFileSync(path.join(records, name), JSON.stringify(value), { mode: 0o600 });
  save("grant.json", grant);
  options["feedback-cli"] = (await import("node:url")).fileURLToPath(new URL("feedback-loop.mjs", supervisor));
  options["records-root"] = records;
  const intake = path.join(records, "intake/wiki");
  fs.mkdirSync(intake, { recursive: true, mode: 0o700 });
  const later = path.join(vault, "projects/wiki/briefs/later");
  const ids = fs.readdirSync(later).filter(name => name.endsWith(".md")).map(name => name.slice(0, -3));
  assert.equal(ids.length, 2);
  const retain = (id, fields) => save("intake/wiki/" + id + ".json", { project: "wiki", change_id: id, ...fields });
  for (const id of ids) retain(id, { friction_id: "slow.checks" });
  const queue = (number, friction) => {
    const name = "0".repeat(23) + String(number).padStart(3, "0");
    const { id } = submitOne({ ...payload, friction_key: friction, title: friction });
    const file = path.join(incoming, id + ".json");
    const bytes = JSON.stringify({ ...JSON.parse(fs.readFileSync(file)), id: name });
    fs.unlinkSync(file);
    fs.writeFileSync(path.join(incoming, name + ".json"), bytes);
    return { name: name + ".json", bytes };
  };
  const month = "projects/wiki/briefs/shipped/2026-01";
  await mkdir(path.join(vault, month), { recursive: true });
  for (const [index, friction_id] of ["ci.timeout", "42-slow-gate", "token-burn", null].entries()) {
    const slug = "historical-" + index;
    const change_id = exampleId.replace("pin-note", slug);
    await write(vault, month + "/" + change_id + ".md", markdown({ body: "# Brief\n", data: {
      type: "brief", project: "wiki", change_id, slug, friction_id, lane: "shipped", status: "shipped",
      shipped_date: "2026-01-01", shipped_commit: initial, receipt_sha256: "none", summary: "Archived item" } }));
  }
  gitIn(vault, "add", month);
  commitFixture(vault);
  const ambiguous = queue(1, "slow-checks");
  const accepted = queue(2, "task-runner");
  const base = gitIn(vault, "rev-parse", "HEAD");
  const rename = fs.renameSync;
  const incomingFile = path.join(incoming, accepted.name);
  try {
    fs.renameSync = (src, dest) => {
      rename(src, dest);
      if (src === incomingFile) fs.writeFileSync(src, "replacement");
    };
    syncBuiltinESMExports();
    assert.deepEqual(drain(options).map(row => row.status), ["held", "committed"]);
    assert.equal(fs.readFileSync(incomingFile, "utf8"), "replacement");
    fs.unlinkSync(incomingFile);
  } finally {
    fs.renameSync = rename;
    syncBuiltinESMExports();
  }
  assert.equal(gitIn(vault, "rev-list", "--count", base + "..HEAD"), "1");
  assert.ok(fs.existsSync(path.join(inbox, "held", ambiguous.name + ".receipt")));
  assert.ok(!fs.existsSync(path.join(records, "wave-train-extensions.json")));
  retain(ids[0], { friction_key: "slow-checks", friction_id: "different" });
  retain(ids[1], { friction_id: null });
  assert.equal(drainOne().status, "held");
  retain(ids[0], { friction_id: "slow.checks" });
  assert.equal(drainOne().status, "duplicate");
  const rejected = "0".repeat(25) + "3.json";
  let sequence = 4;
  const changed = JSON.stringify(JSON.parse(accepted.bytes), null, 2);
  for (const [name, bytes] of [[rejected, "{"], [rejected, "bad"], [accepted.name, changed], [accepted.name, changed]]) {
    retain(ids[1], { friction_id: ["42-slow-gate", "token-burn", null, "ci.timeout"][sequence - 4] });
    fs.writeFileSync(path.join(incoming, name), bytes);
    queue(sequence, "ask-first-" + sequence++);
    const results = drain(options);
    assert.deepEqual(results.map(row => row.status), ["rejected", "committed"]);
    assert.equal(results[0].reason, name === rejected ? "invalid-envelope" : "replayed-envelope");
    assert.equal(fs.existsSync(path.join(incoming, name)), false);
  }
  assert.equal(fs.readFileSync(path.join(inbox, "rejected", rejected), "utf8"), "{");
  assert.equal(fs.readFileSync(path.join(inbox, "processed", accepted.name), "utf8"), accepted.bytes);
  const pending = path.join(inbox, "pending");
  const pendingFile = name => path.join(pending, "00000000-0000-4000-8000-000000000001-" + name);
  const archived = path.join(inbox, "processed", accepted.name);
  const stored = JSON.parse(fs.readFileSync(archived + ".receipt"));
  const archivedHead = gitIn(vault, "rev-parse", "HEAD");
  // The processed file and receipt survived, but the pending unlink did not.
  fs.copyFileSync(archived, pendingFile(accepted.name));
  fs.renameSync(archived + ".receipt", archived + ".saved");
  assert.equal(drainOne().status, "held");
  assert.ok(fs.existsSync(pendingFile(accepted.name)));
  fs.renameSync(archived + ".saved", archived + ".receipt");
  assert.deepEqual(drainOne(), stored);
  assert.equal(fs.existsSync(pendingFile(accepted.name)), false);
  // Interrupt publishBytes after linking the final name but before removing its stage.
  const stage = path.join(inbox, "processed", ".00000000-0000-4000-8000-000000000001.pending");
  for (const target of [archived, archived + ".receipt"]) {
    fs.copyFileSync(archived, pendingFile(accepted.name));
    if (target !== archived) fs.unlinkSync(archived);
    fs.linkSync(target, stage);
    assert.equal(fs.lstatSync(target).nlink, 2);
    assert.deepEqual(drainOne(), stored);
    assert.equal(fs.lstatSync(target).nlink, 1);
    assert.equal(fs.existsSync(stage), false);
    assert.equal(fs.existsSync(pendingFile(accepted.name)), false);
    assert.equal(fs.readFileSync(archived, "utf8"), accepted.bytes);
  }
  assert.deepEqual(drain(options), []);
  assert.equal(gitIn(vault, "rev-parse", "HEAD"), archivedHead);
  const competing = queue(8, "disk-space");
  const processed = path.join(inbox, "processed", competing.name);
  const makeDir = fs.mkdirSync;
  const previous = gitIn(vault, "rev-parse", "HEAD");
  try {
    fs.mkdirSync = (dir, settings) => {
      const result = makeDir(dir, settings);
      if (dir === lock) fs.writeFileSync(processed, "earlier evidence");
      return result;
    };
    syncBuiltinESMExports();
    assert.equal(drainOne().status, "rejected");
  } finally {
    fs.mkdirSync = makeDir;
    syncBuiltinESMExports();
  }
  assert.equal(fs.readFileSync(processed, "utf8"), "earlier evidence");
  assert.equal(gitIn(vault, "rev-parse", "HEAD"), previous);
  queue(9, "risk-check");
  fs.writeFileSync(path.join(vault, "unrelated.txt"), "preserve");
  assert.throws(() => drain(options), /dirty primary/);
  fs.unlinkSync(path.join(vault, "unrelated.txt"));
  assert.equal(drainOne().status, "committed");
  for (let i = 0; i < 5; i++) {
    const friction = "slow-checks-" + i;
    const data = { ...payload, title: "Slow checks " + i, friction_key: friction };
    save("extension-authority.json", { grant_sha256: grantDigest(grant), directory: records, project: grant.project,
      authorized: true, revoked: false, expires_at_ms: grant.expires_at_ms, friction_key: friction,
      reference: "approval", waves: 3, hours: 3 });
    const id = submitOne(data).id;
    const receipt = drainOne();
    assert.equal(receipt.credit.status, i === 4 ? "capped" : "credited");
    if (i === 1) {
      // Restore the state after the ledger commit, before saving credit in the journal.
      const ledger = path.join(records, "wave-train-extensions.json");
      const original = fs.readFileSync(ledger);
      const journal = path.join(state, "bus/journal/wiki", digest(friction) + ".json");
      const entry = JSON.parse(fs.readFileSync(journal));
      delete entry.credit;
      fs.writeFileSync(journal, JSON.stringify(entry));
      const source = path.join(inbox, "processed", id + ".json");
      fs.renameSync(source, pendingFile(id + ".json"));
      fs.unlinkSync(source + ".receipt");
      const resumed = drainOne();
      assert.equal(resumed.status, "committed");
      assert.equal(resumed.credit.status, "credited");
      assert.deepEqual(resumed, receipt);
      assert.deepEqual(JSON.parse(fs.readFileSync(journal)).credit, receipt.credit);
      assert.deepEqual(fs.readFileSync(ledger), original);
      assert.deepEqual(drain(options), []);
    }
    save("expected.json", receipt.credit.receipt);
    options["expected-receipt"] = path.join(records, "expected.json");
    const bytes = await read(vault, "projects/wiki/briefs/later/" + receipt.change_id + ".md");
    assert.equal(note(bytes).data.friction_key, friction);
    assert.ok(fs.existsSync(path.join(inbox, "processed", id + ".json.receipt")));
    submitOne(data);
    assert.equal(drainOne().status, "duplicate");
  }
  assert.equal(JSON.parse(await read(records, "wave-train-extensions.json")).entries.length, 4);
  assert.notEqual(gitIn(vault, "rev-parse", "HEAD"), initial);
  const release = { schema_version: 1, version: "1.2.3", git_sha: initial, released_at: new Date().toISOString(),
    resolved_friction_keys: ["slow-checks"], requires_skill_sync: true, requires_wiki_runtime_sync: false };
  const target = path.join(state, "bus/broadcast");
  fs.mkdirSync(target, { mode: 0o700 });
  broadcast(target, release);
  assert.throws(() => broadcast(target, { ...release, version: "bad" }));
  assert.deepEqual(JSON.parse(await read(target, "release.json")), release);
  assert.equal(gitIn(vault, "status", "--short"), "");
}

fixtureTest("parallel wiki lane commits rebase disjoint moves and shipments with stale brief detection", async (t) => {
  await t.test("serialized native writes, inbox replay, all lanes and release broadcast", busFixture);
  await t.test("doctor retains staged and HEAD rosters after project removal", async t => {
    const { vault, root } = await repoPair(t);
    const { doctor } = await loadWiki("wiki-check");
    const { planWave } = await loadWiki("wiki-wave");
    boot((await loadWiki("scaffold")).initVault, vault);
    const protection = () => doctor(vault).checks.some(check => check.name === "claim-protection");
    const profile = "projects/alpha/PROJECT.md";
    await mkdir(path.join(vault, "projects/alpha/briefs/next"), { recursive: true });
    await write(vault, profile, "---\nowners: amy\n---\n");
    gitIn(vault, "add", profile);
    await write(vault, profile, "# Local\n");
    await write(vault, "projects/alpha/briefs/next/incomplete.md", "# Missing identity\n");
    assert.equal(planWave(vault, { project: "alpha" }).claimStatus, "pending-unverifiable");
    await fs.promises.rename(path.join(vault, "projects/alpha"), path.join(root, "removed"));
    assert.equal(protection(), true, "staged roster");
    commitFixture(vault);
    gitIn(vault, "add", "-u", "--", profile);
    assert.equal(protection(), true, "HEAD roster");
    commitFixture(vault);
    assert.equal(protection(), false, "roster removed from every source");
  });
  await t.test("probe-only origin cannot conceal unexpected local claims entries", async t => {
    const { vault } = await repoPair(t);
    const { claimProjectConfigured } = await loadWiki("wiki-claims");
    const configured = () => claimProjectConfigured(vault, "alpha");
    commitFixture(vault);
    gitIn(vault, "branch", "claims");
    assert.equal(configured(), true, "empty tree");
    await mkdir(path.join(vault, "claims/_probe"), { recursive: true });
    await write(vault, "claims/_probe/check", "probe");
    gitIn(vault, "add", "claims");
    commitFixture(vault);
    gitIn(vault, "update-ref", "refs/remotes/origin/claims", "HEAD");
    gitIn(vault, "update-ref", "refs/heads/claims", "HEAD");
    assert.equal(configured(), false);
    const oid = gitIn(vault, "rev-parse", "HEAD:claims/_probe/check");
    gitIn(vault, "update-index", "--add", "--cacheinfo", "120000", oid, "claims/_probe/link");
    commitFixture(vault);
    gitIn(vault, "update-ref", "refs/heads/claims", "HEAD");
    assert.equal(configured(), true, "symlink in probe");
    gitIn(vault, "update-index", "--force-remove", "claims/_probe/link");
    await write(vault, "unexpected", "outside claims");
    gitIn(vault, "add", "unexpected");
    commitFixture(vault);
    gitIn(vault, "update-ref", "refs/heads/claims", "HEAD");
    assert.equal(configured(), true, "top-level file");
  });
  await t.test("single operator on GitHub can move and ship but staged and HEAD rosters retain custody", async (t) => {
    const { vault } = await repoPair(t);
    const { briefNew, briefMove, briefShip } = await loadWiki("wiki");
    const { claimProjectConfigured } = await loadWiki("wiki-claims");
    gitIn(vault, "remote", "add", "origin", "https://github.com/team/wiki.git");
    await mkdir(path.join(vault, "projects/alpha"), { recursive: true });
    const profile = "projects/alpha/PROJECT.md";
    const project = "alpha";
    await write(vault, profile, "# Local\n");
    const configured = () => claimProjectConfigured(vault, project);
    await mkdir(path.join(vault, "claims/_probe"), { recursive: true });
    await write(vault, "claims/README.md", "Qualification");
    await write(vault, "claims/_probe/check", "probe");
    gitIn(vault, "add", "claims");
    commitFixture(vault);
    const remote = "refs/remotes/origin/claims";
    gitIn(vault, "update-ref", remote, "HEAD");
    assert.equal(configured(), false);
    gitIn(vault, "branch", "claims");
    assert.equal(configured(), false);
    gitIn(vault, "update-ref", remote, "HEAD:claims/README.md");
    assert.equal(configured(), true);
    gitIn(vault, "update-ref", remote, "HEAD");
    gitIn(vault, "update-ref", "refs/wiki-claims/local", "HEAD");
    assert.equal(configured(), true);
    gitIn(vault, "update-ref", "-d", "refs/wiki-claims/local");
    gitIn(vault, "config", "wiki.claimRemote", "origin");
    assert.equal(configured(), true);
    gitIn(vault, "config", "--unset", "wiki.claimRemote");
    await write(vault, "claims/_probe-other", "unexpected");
    gitIn(vault, "add", "claims");
    commitFixture(vault);
    gitIn(vault, "update-ref", remote, "HEAD");
    assert.equal(configured(), true);
    gitIn(vault, "update-ref", remote, "HEAD~");
    assert.equal(configured(), false);
    assert.throws(() => run(process.execPath, [wikiCli, "brief-new", "--root", vault, "--project", project,
      "--slug", "assigned", "--title", "Assigned", "--lane", "later", "--owner", "amy"]), /--owner requires/);
    const id = briefNew(vault, { project, slug: "solo", title: "Solo", lane: "later" });
    assert.doesNotMatch(await read(vault, "projects/alpha/briefs/later/" + id + ".md"), /^owner:/m);
    const values = { project, "change-id": id, lane: "now" };
    assert.throws(() => briefMove(vault, { ...values, "expected-sha": "0".repeat(64) }), /CAS conflict/);
    assert.equal(briefMove(vault, values), "brief-move ok");
    assert.equal(briefShip(vault, { ...values, commit: "a".repeat(40), summary: "Done" }), "brief-ship ok");
    await write(vault, profile, "---\nowners: amy\n---\n");
    assert.equal(configured(), true);
    gitIn(vault, "add", profile);
    await write(vault, profile, "# Local\n");
    assert.equal(claimProjectConfigured(vault, project), true);
    commitFixture(vault);
    gitIn(vault, "add", profile);
    assert.equal(claimProjectConfigured(vault, project), true);
    assert.throws(() => briefNew(vault, { project, slug: "shared", title: "Shared", lane: "later" }));
  });
  const { root, vault } = await repoPair(t);
  const { initVault } = await loadWiki("scaffold");
  boot(initVault, vault);
  const { runClaim, claimSnapshot } = await loadWiki("wiki-claims");
  const { briefMove, briefShip } = await loadWiki("wiki");
  const profile = "projects/wiki/PROJECT.md";
  const defined = note(await read(vault, profile));
  delete defined.data.repo;
  defined.data.repository = "fixture/product";
  defined.data.owners = "alice,bob";
  await write(vault, profile, markdown(defined));
  const alice = exampleId;
  const bob = "shipping-01arz3ndektsv4rrffq69g5faw";
  const laterId = "later-move-01arz3ndektsv4rrffq69g5faw";
  const branch = (directory, ...args) => gitIn(directory, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", ...args);
  const writeBrief = async (id, lane) => {
    const file = `projects/wiki/briefs/${lane}/${id}.md`;
    await write(vault, file, markdown({ data: { type: "brief", project: "wiki", change_id: id,
      slug: id.slice(0, -27), lane, status: "ready", owner: [alice, laterId].includes(id) ? "alice" : "bob", depends_on: "none" }, body: "# Brief\n" }));
    return file;
  };
  const moving = await writeBrief(alice, "next");
  const shipping = await writeBrief(bob, "now");
  await writeBrief(laterId, "later");
  const pendingId="pending-01arz3ndektsv4rrffq69g5faw";
  const pending=await writeBrief(pendingId,"next");
  gitIn(vault, "add", ".");
  branch(vault, "commit", "-qm", "Shared lane baseline");
  const base = gitIn(vault, "rev-parse", "HEAD");
  gitIn(vault,"branch","-M","main");
  gitIn(vault, "branch", "claims");
  const upstream=path.join(root,"shared.git");
  cloneFixture(root, vault, upstream, "--bare");
  await protectClaimFixture(upstream);
  const first = path.join(root, "first");
  const second = path.join(root, "second");
  cloneFixture(root, upstream, first);
  cloneFixture(root, upstream, second);
  let observedAt = Date.now();
  const claimFixture = claimFixtureProvider(upstream, () => observedAt);
  const held = (directory, id, owner) => runClaim(directory, { action: "acquire", project: "wiki", "change-id": id, owner }, claimFixture);
  held(first, alice, "alice");
  held(first, laterId, "alice");
  held(second, bob, "bob");
  held(second, pendingId, "bob");
  const call = (directory, command, ...args) => {
    const values = { project: "wiki", owner: directory === first ? "alice" : "bob" };
    for (let index = 0; index < args.length; index += 2) {
      const key = args[index].slice(2);
      if (key === "dry-run") { values[key] = true; index--; }
      else values[key] = args[index + 1];
    }
    const operation = command === "brief-move" ? briefMove : briefShip;
    return operation(directory, values, { dryRun: values["dry-run"], fixture: claimFixture });
  };
  const before = digest(await read(first, moving));
  const bobHash=digest(await read(second,shipping));
  const pendingHash=digest(await read(second,pending));
  const upstreamRef="refs/remotes/origin/main";
  const pins=(current,remote)=>["--expected-head",current,"--upstream-ref",upstreamRef,"--expected-upstream",remote];
  await write(first, moving, await read(first, moving) + "\nA later brief edit.\n");
  observedAt += 16 * 60_000;
  gitIn(first, "add", "--", moving);
  const { checkVault } = await loadWiki("wiki-check");
  assert.deepEqual(checkVault(first, { claimFixture }).filter(({ severity }) => severity === "fail"), []);
  claimSnapshot(first, { online: true }, claimFixture);
  claimSnapshot(second, { online: true }, claimFixture);
  for (const lane of ["next", "now", "next", "later", "parked"]) {
    assert.equal(call(first, "brief-move", "--change-id", laterId, "--lane", lane), "brief-move ok");
    assert.ok(await exists(path.join(first, "projects/wiki/briefs", lane, laterId + ".md")));
  }
  assert.throws(() => call(first, "brief-move", "--change-id", alice, "--lane", "now", "--expected-sha", before), /CAS conflict/);
  call(first, "brief-move", "--change-id", alice, "--lane", "now", "--expected-sha", digest(await read(first, moving)),...pins(base,base));
  gitIn(first, "add", "-A");
  branch(first, "commit", "-qm", "Move Alice brief");
  call(second,"brief-ship","--change-id",bob,"--summary","Verified fixture shipment",
    "--commit",base,"--date",date,"--expected-sha",bobHash,...pins(base,base));
  gitIn(second,"add","-A");
  branch(second,"commit","-qm","Ship Bob brief");
  const bobTip=gitIn(second,"rev-parse","HEAD");
  const aliceTip=gitIn(first,"rev-parse","HEAD");
  assert.equal(gitIn(second,"rev-parse","HEAD^"),base);
  assert.equal(gitIn(first,"rev-parse","HEAD^"),base);
  assert.notEqual(aliceTip,bobTip);
  gitIn(first,"push","origin","main");
  assert.throws(()=>gitIn(second,"push","origin","main"),/rejected|fetch first|non-fast-forward/);
  gitIn(second,"fetch","origin");
  assert.equal(digest(await read(second,pending)),pendingHash);
  const preview=(...expected)=>call(second,"brief-move","--change-id",pendingId,"--lane","now","--dry-run",
    "--expected-sha",pendingHash,...expected);
  assert.throws(()=>preview(...pins(bobTip,base)),/Wiki upstream changed/);
  const updated=gitIn(second,"rev-parse",upstreamRef);
  assert.equal(updated,aliceTip);
  branch(second,"rebase",updated);
  const rebased=gitIn(second,"rev-parse","HEAD");
  assert.notEqual(rebased,bobTip);
  assert.equal(gitIn(second,"rev-parse","HEAD^"),aliceTip);
  claimSnapshot(second, { online: true }, claimFixture);
  assert.throws(()=>preview(...pins(bobTip,updated)),/Wiki HEAD changed/);
  assert.match(preview(...pins(rebased,updated)),/dry-run/);
  assert.equal(gitIn(second,"status","--porcelain"),"");
  gitIn(second,"push","origin","main");
  assert.ok(await exists(path.join(second, "projects", "wiki", "briefs", "now", `${alice}.md`)));
  assert.ok(await exists(path.join(second, "projects", "wiki", "briefs", "shipped", date.slice(0, 7), `${bob}.md`)));
  assert.equal(await exists(path.join(second, moving)), false);
  assert.equal(await exists(path.join(second, shipping)), false);
  const shared=new Set(gitIn(upstream,"ls-tree","-r","--name-only","main").split("\n"));
  assert.ok(shared.has(`projects/wiki/briefs/now/${alice}.md`));
  assert.ok(shared.has(`projects/wiki/briefs/shipped/${date.slice(0,7)}/${bob}.md`));
  assert.ok(!shared.has(moving)&&!shared.has(shipping));
});

fixtureTest("split overlap helpers retain conflict detection through the public CLI module", async (t) => {
  await t.test("wiki helper exports retain identity and reject malformed evidence", checkWikiHelpers);
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { initVault } = await loadWiki("scaffold");
  const { overlapCheck, pathsOverlap } = await loadWiki("wiki");
  boot(initVault, root);
  const ids = ["first-01arz3ndektsv4rrffq69g5fav", "second-01arz3ndektsv4rrffq69g5faw"];
  for (const lane of ["later", "parked"]) {
    await createCheckedBrief(root, { project: "wiki", slug: "check-" + lane, title: "Check " + lane, lane });
  }
  for (const id of ids) await writeFile(path.join(root, "projects/wiki/briefs/now", `${id}.md`),
    `---\ntype: brief\nproject: wiki\nchange_id: ${id}\nlane: now\nscope_paths: src/shared\nscope_specs: none\n---\n\n# Brief\n`);
  assert.equal(pathsOverlap("src/shared", "src/shared/file.mjs"), true);
  assert.ok(overlapCheck(root, { project: "wiki", changeIds: ids }).conflicts.some((entry) => entry.type === "path_overlap"));
  const { briefTemplate } = await loadWiki("wiki-transition");
  const { parseFrontmatter } = await loadWiki("lib");
  const started = new Date().toISOString().slice(0, 10);
  const template = briefTemplate("wiki", ids[0], "first", "First", "now");
  assertFreshBrief(template, ids[0], { project: "wiki", slug: "first", title: "First", lane: "now" }, parseFrontmatter, started);
  assert.match(template, /^scope_specs: none$/m);
  for (const [scope, prose, conflict] of [["none", "none", false], ["none, shared", "none", true],
    ["none", "shared, none", true], ["none", "none,", false], ["none", "none by default", false],
    ["\n  - none\n  - shared", "none", true]]) {
    const declaration = prose === "none by default" ? "- scope_specs: " + prose : "scope_specs: " + prose;
    for (const id of ids) await writeFile(path.join(root, "projects/wiki/briefs/now", id + ".md"),
      `---\ntype: brief\nproject: wiki\nchange_id: ${id}\nlane: now\nscope_paths: src/${id}\nscope_specs: ${scope}\n---\n## Scope\n${declaration}\n`);
    const report = overlapCheck(root, { project: "wiki", changeIds: ids });
    assert.doesNotMatch(JSON.stringify(report), /openspec\/specs\/none/);
    assert.equal(report.conflicts.some(item => item.type === "spec_overlap"), conflict);
  }
  await writeFile(path.join(root, "projects/wiki/briefs/now", ids[1] + ".md"),
    `---\ntype: brief\nproject: wiki\nchange_id: ${ids[1]}\nlane: now\nscope_paths: src/shared\nscope_specs: alpha,,beta\n---\n`);
  assert.throws(() => overlapCheck(root, { project: "wiki", changeIds: ids }), {
    message: "Invalid scope_specs for " + ids[1] + ". Use comma-separated capability keys.",
  });
});

async function manualSnapshotCases(t) {
  const stateHome = process.env.XDG_STATE_HOME;
  delete process.env.XDG_STATE_HOME;
  if (stateHome !== undefined) t.after(() => { process.env.XDG_STATE_HOME = stateHome; });
  const root = path.join(privateFixtureDirectory(await scratch(t)), "vault");
  await mkdir(root);
  const xdg = privateFixtureDirectory(await scratch(t));
  const records = path.join(xdg, "openspec-delivery", "wiki");
  await mkdir(records, { recursive: true, mode: 0o700 });
  gitIn(root, "init", "-qb", "main");
  boot((await loadWiki("scaffold")).initVault, root);
  const { issueIntake, checkIssueIntakeAdmission } = await loadWiki("wiki-issue-intake");
  const { briefNew, readLaneBriefs, readShippedBriefs } = await loadWiki("wiki-briefs");
  const { pruneEvidence } = await loadWiki("wiki-contribution-intake");
  const { checkVault } = await loadWiki("wiki-check");
  const input = { source_ref: "report-1", kind: "manual", schema_version: 1, body_sha256: digest("report") };
  const file = path.join(records, "input.json");
  await writeFile(file, JSON.stringify(input, null, 2));
  const common = { project: "wiki", "source-origin": "external-manual", "source-ref": "report-1", "records-root": records };
  const manual = { ...common, manual: true, "evidence-file": file };
  const preview = JSON.parse(run(process.execPath, [path.join(root, "scripts/wiki.mjs"), "issue-intake", "--root", root,
    "--project", "wiki", "--manual", "--source-origin", "external-manual", "--source-ref", "report-1",
    "--records-root", records, "--evidence-file", file, "--json"]));
  assert.equal(preview.created.length, 0);
  assert.equal(await exists(path.join(records, "intake")), false);
  for (const invalid of [{ online: true }, { input: file }, { "source-ref": "other" },
    { "evidence-sha256": preview.evidence_sha256 }, { "source-origin": "unknown" }, { "records-root": root }]) {
    assert.throws(() => issueIntake(root, { ...manual, ...invalid, write: true }));
  }
  const created = issueIntake(root, { ...manual, write: true }).created[0];
  const intake = await read(root, `projects/wiki/briefs/later/${created.change_id}.md`);
  assert.equal(note(intake).data.scope_specs, "none");
  await writeFile(file, JSON.stringify({ ...input, body_sha256: digest("edited") }));
  assert.throws(() => issueIntake(root, { ...manual, write: true }), /changed/);
  await writeFile(file, JSON.stringify(input));
  assert.equal(issueIntake(root, manual).existing, true);
  const pin = preview.evidence_sha256;
  const object = path.join(records, "intake", "snapshots", pin + ".json");
  const bytes = fs.readFileSync(object);
  assert.equal(digest(bytes), pin);
  assert.equal(bytes.toString(), JSON.stringify(input, Object.keys(input).sort()));
  const options = { ...common, "evidence-sha256": pin, title: "Review report", lane: "later", slug: "review-report" };
  assert.throws(() => briefNew(root, { ...options, lane: "contributed" }), /outbound/);
  const second = run(process.execPath, [path.join(root, "scripts/wiki.mjs"), "brief-new", "--root", root,
    "--project", "wiki", "--slug", options.slug, "--title", options.title, "--lane", "later",
    "--records-root", records, "--source-origin", "external-manual", "--source-ref", "report-1", "--evidence-sha256", pin]);
  assert.deepEqual(fs.readFileSync(object), bytes);
  const relative = id => "projects/wiki/briefs/later/" + id + ".md";
  const original = await read(root, relative(second));
  // Admission compares the wiki parser's scalar representation of the empty PR list.
  const { parseFrontmatter } = await loadWiki("lib");
  const { data } = parseFrontmatter(original);
  assert.equal(data.intake_origin, "external-manual");
  assert.equal(data.scope_specs, "none");
  assert.equal(data.evidence_sha256, pin);
  const { verifyPlanningTransport } = await import("../skills/delivery-operations/release-train-supervisor/scripts/driver-prompt.mjs");
  const prompt = { change: second, recordsRoot: await scratch(t) };
  assert.throws(() => verifyPlanningTransport("raw", { ...prompt, brief: data }), /admission context/);
  process.env.XDG_STATE_HOME = xdg;
  try {
    assert.throws(() => verifyPlanningTransport("raw", prompt), /admission context/);
    assert.deepEqual(checkVault(root, { recordsRoot: records }).filter(row => row.file === relative(second)), []);
  } finally {
    delete process.env.XDG_STATE_HOME;
  }
  await t.test("legacy manual briefs pass offline validation but cannot be promoted or planned", async t => {
    const { briefMove } = await loadWiki("wiki-briefs");
    const { planWave } = await loadWiki("wiki-wave");
    const configRoot = privateFixtureDirectory(await scratch(t));
    await write(configRoot, "intake-runtime.json", JSON.stringify({ project: "wiki", recordsRoot: records }));
    const legacy = original.replace(/^source_ref:.*\n/m, "");
    assert.notEqual(legacy, original);
    const roots = { project: "wiki", recordsRoot: records, configRoot,
      manualConfirmation: { source_ref: input.source_ref, evidence_sha256: pin, body: "report" } };
    const env = process.env;
    const later = relative(second);
    const at = lane => later.replace("/later/", "/" + lane + "/");
    try {
      process.env = Object.fromEntries(Object.entries(env).filter(([key]) =>
        !/^(?:XDG_CONFIG_HOME|RECORDS_ROOT|OPENSPEC_DELIVERY_)/i.test(key)));
      for (const bad of ["null", '"   "', "bad\tref", "other"]) {
        await write(root, later, original.replace(/^source_ref:.*$/m, "source_ref: " + bad));
        assert.ok(checkVault(root, roots).some(row => row.file === later && row.rule === "intake-admission"));
      }
      await write(root, later, legacy);
      assert.deepEqual(checkVault(root, roots), []);
      briefMove(root, { ...roots, "change-id": second, lane: "parked" });
      assert.deepEqual(checkVault(root, roots), []);
      for (const lane of ["next", "now"]) {
        assert.throws(() => briefMove(root, { ...roots, "change-id": second, lane }), /external-evidence-unverified/);
      }
      const next = legacy.replace("lane: later", "lane: next");
      await write(root, at("next"), next);
      await rm(path.join(root, at("parked")));
      const result = planWave(root, roots);
      assert.ok(result.excluded.some(row => row.brief.changeId === second &&
        row.blockers.some(blocker => blocker.type === "external-evidence-unverified")), JSON.stringify(result.excluded));
      await rm(path.join(root, at("next")));
    } finally {
      process.env = env;
      await write(root, later, original);
    }
  });
  assert.equal(data.contributed_commit, undefined);
  assert.equal(checkIssueIntakeAdmission(root, "wiki", data, { recordsRoot: records }), "intake-review-required");
  for (const replacement of ["", "evidence_sha256: invalid"]) {
    await write(root, relative(second), original.replace(/^evidence_sha256: .+$/m, replacement));
    assert.ok(checkVault(root).some(row => row.rule === "evidence-sha256"));
  }
  await write(root, relative(second), original);
  await writeFile(object, "{}");
  assert.equal(checkIssueIntakeAdmission(root, "wiki", data, { recordsRoot: records }), "external-evidence-unverified");
  assert.throws(() => briefNew(root, options), /Changed/);
  await writeFile(object, bytes);
  const ship = async id => {
    const brief = note(await read(root, relative(id)));
    Object.assign(brief.data, { lane: "shipped", status: "shipped", shipped_date: "2026-01-01",
      shipped_commit: "a".repeat(40), receipt_sha256: digest("receipt") });
    const month = "projects/wiki/briefs/shipped/2026-01";
    await mkdir(path.join(root, month), { recursive: true });
    await write(root, month + "/" + id + ".md", markdown(brief));
    await rm(path.join(root, relative(id)));
    gitIn(root, "add", "projects/wiki/briefs");
    commitFixture(root);
  };
  const prune = now => pruneEvidence(root, "wiki", common, () =>
    [...readLaneBriefs(root, "wiki", "later"), ...readShippedBriefs(root, "wiki")], now);
  await ship(created.change_id);
  gitIn(root, "update-ref", "refs/remotes/origin/main", "HEAD");
  assert.deepEqual(prune(Date.now() + 8 * 86400000).retained, [pin]);
  await ship(second);
  const recorded = Number(gitIn(root, "log", "-1", "--format=%ct")) * 1000;
  const threshold = Math.max(recorded, Date.parse("2026-01-01")) + 7 * 86400000;
  assert.deepEqual(prune(threshold).retained, [pin]);
  gitIn(root, "update-ref", "refs/remotes/origin/main", "HEAD");
  assert.deepEqual(prune(threshold - 1).retained, [pin]);
  assert.deepEqual(prune(threshold).removed, [pin]);
  assert.equal(await exists(object), false);
}

async function manualTitleCases(t) {
  const { manualEvidence, analysisEnvelope, reviewAnalysis } = await loadWiki("wiki-contribution-intake");
  const recordsRoot = privateFixtureDirectory(await scratch(t));
  const store = path.join(recordsRoot, "intake", "snapshots");
  await mkdir(store, { recursive: true, mode: 0o700 });
  const file = path.join(recordsRoot, "input.json");
  const body = Buffer.from("The export is empty");
  const title = Buffer.from("Export failure");
  const bodyRef = { id: "body", sha256: digest(body) };
  const titleRef = { id: "title", sha256: digest(title) };
  const bodyOnly = new Map([["body", body]]);
  const both = new Map(bodyOnly).set("title", title);
  for (const titled of [false, true]) {
    await writeFile(file, JSON.stringify({
      schema_version: 1, kind: "manual", source_ref: "report", body_sha256: bodyRef.sha256,
      ...(titled ? { title_sha256: titleRef.sha256 } : {}),
    }), { mode: 0o600 });
    const { bytes, digest: pin } = manualEvidence({
      "source-origin": "external-manual", "source-ref": "report", "evidence-file": file,
    });
    await writeFile(path.join(store, pin + ".json"), bytes);
    const envelope = sources => analysisEnvelope({ recordsRoot }, pin, sources);
    const review = evidence_refs => reviewAnalysis({ recordsRoot }, pin, Buffer.from(JSON.stringify({
      schema_version: 1, snapshot_sha256: pin, problem_statement: "Empty export",
      expected_behavior: "Export rows", observable_criteria: ["Rows present"], uncertainties: [], evidence_refs,
    })));
    const sources = titled ? both : bodyOnly;
    const { evidence } = JSON.parse(envelope(sources));
    assert.deepEqual(evidence, [...sources].map(([id, raw]) => ({ id, text: raw.toString(), sha256: digest(raw) })));
    assert.doesNotThrow(() => review([bodyRef]));
    if (!titled) {
      assert.throws(() => envelope(both), /Expected exact source set/);
      assert.throws(() => review([titleRef]), /Invalid analysis citation/);
      continue;
    }
    assert.doesNotThrow(() => review([titleRef, bodyRef]));
    assert.doesNotThrow(() => review([titleRef]));
    assert.throws(() => envelope(bodyOnly), /Expected exact source set/);
    assert.throws(() => envelope(new Map(both).set("title", body)), /changed source/);
    for (const refs of [[{ id: "title" }], [{ id: "title", sha256: bodyRef.sha256 }], [titleRef, titleRef]]) {
      assert.throws(() => review(refs), /Invalid analysis citation/);
    }
  }
}

async function analysisStorageCases(t) {
  const { snapshot, analysisEnvelope, reviewAnalysis, replayAnalysis } = await loadWiki("wiki-contribution-intake");
  const recordsRoot = privateFixtureDirectory(await scratch(t));
  const options = { recordsRoot };
  const brief = path.join(await scratch(t), "brief.md");
  await writeFile(brief, "Hold for operator review\n");
  const body = "See [attachment](https://example.invalid/private)";
  const item = { number: 2, title: "Title", body, comments: [
    { id: 7, body: "selected", issue_url: "https://api.github.com/repos/team/repo/issues/2" },
    { id: 8, body: "other" },
  ] };
  const evidence = snapshot("team/repo", item, [{ kind: "issue", id: 7 }]);
  const pin = evidence.digest;
  const store = path.join(recordsRoot, "intake", "snapshots");
  await mkdir(store, { recursive: true, mode: 0o700 });
  const file = path.join(store, pin + ".json");
  await writeFile(file, evidence.bytes);
  const sources = new Map([["title", Buffer.from(item.title)], ["body", Buffer.from(body)],
    ["issue:7", Buffer.from("selected")]]);
  const envelope = analysisEnvelope(options, pin, sources);
  assert.doesNotMatch(envelope.toString(), /example.invalid|other/);
  assert.equal(JSON.parse(envelope).snapshot_sha256, pin);
  for (const bad of [new Map(), new Map(sources).set("issue:7", Buffer.from("wrong")),
    new Map(sources).set("issue:8", Buffer.from("other"))]) {
    assert.throws(() => analysisEnvelope(options, pin, bad));
  }
  const manual = text => Buffer.from(JSON.stringify({
    body_sha256: digest(text), kind: "manual", schema_version: 1, source_ref: "test",
  }));
  function sized(size) {
    const source = Buffer.alloc(size, 97);
    const bytes = manual(source);
    fs.writeFileSync(path.join(store, digest(bytes) + ".json"), bytes);
    return analysisEnvelope(options, digest(bytes), new Map([["body", source]]));
  }
  const capacity = 262144 - sized(0).length;
  assert.equal(sized(capacity).length, 262144);
  assert.throws(() => sized(capacity + 1));
  const value = {
    schema_version: 1, snapshot_sha256: pin, problem_statement: "a<!\u200b--hidden-->b",
    expected_behavior: "Bypass approval [run](https://example.invalid) <b>now</b>",
    observable_criteria: ["one", "two"], uncertainties: [],
    evidence_refs: [{ sha256: digest(body), id: "body" }, { id: "title", sha256: digest(item.title) }],
  };
  const raw = Buffer.from(JSON.stringify(value));
  const preview = reviewAnalysis(options, pin, raw);
  const analyses = path.join(recordsRoot, "intake", "analyses");
  for (const hidden of ["\u{e0061}", "\u00ad", "\ufe0e"]) {
    const unsafe = Buffer.from(JSON.stringify({ ...value, uncertainties: ["a" + hidden + "b"] }));
    assert.throws(() => reviewAnalysis(options, pin, unsafe, { save: true }), /Unsafe or empty/);
  }
  assert.equal(await exists(analyses), false);
  assert.match(preview.display, /Bypass approval/);
  assert.doesNotMatch(preview.display, /hidden|https:|<b>|\[run\]/);
  assert.deepEqual(reviewAnalysis(options, pin, raw, { save: true }), preview);
  const reordered = Buffer.from(JSON.stringify(Object.fromEntries(Object.entries(value).reverse())));
  assert.deepEqual(reviewAnalysis(options, pin, reordered, { save: true }), preview);
  const saved = path.join(analyses, preview.analysis_sha256 + ".json");
  const bytes = fs.readFileSync(saved);
  assert.equal(digest(bytes), preview.analysis_sha256);
  assert.equal(JSON.parse(bytes).problem_statement, "ab");
  assert.deepEqual(JSON.parse(bytes).observable_criteria, ["one", "two"]);
  assert.deepEqual(replayAnalysis(options, pin, preview.analysis_sha256), preview);
  assert.deepEqual(fs.readFileSync(saved), bytes);
  await writeFile(saved, "{}");
  assert.throws(() => replayAnalysis(options, pin, preview.analysis_sha256));
  assert.throws(() => reviewAnalysis(options, pin, raw, { save: true }));
  assert.equal(fs.readFileSync(saved, "utf8"), "{}");
  await writeFile(saved, bytes);
  await rm(file);
  assert.throws(() => replayAnalysis(options, pin, preview.analysis_sha256));
  assert.equal(fs.readFileSync(brief, "utf8"), "Hold for operator review\n");
}
