import { fixtureTest } from "./test-shards.mjs";
import { reviewAdmittedBrief } from "./wiki-review-gates.mjs";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import childProcess from "node:child_process";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import assert from "node:assert/strict";
import { cp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import path from "node:path";
import {
  boot, cloneFixture, commitFixture, date, digest, exampleId, exists, gitIn, loadWiki, markdown, note,
  privateNote, privateFixtureDirectory, read, registerProject, repoPair, run, scratch, seedExistingBrief, snapshotFiles, wikiCli, write,
} from "./delivery-operations-fixture.mjs";
import { offlineOpenSpec, protectClaimFixture, claimFixtureProvider } from "./delivery-operations-supervisor-helpers.mjs";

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
  const diagnosis = doctor(vault, { readinessLint: true });
  assert.equal(diagnosis.agyReadiness.status, "ready");
  const advisory = diagnosis.checks.filter(c => c.message?.includes("automatically"));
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

async function promotionCases(t) {
  const { waveFixture } = await import("./delivery-operations-supervisor-helpers.mjs");
  const { vault, put, invoke, cli, plan } = await waveFixture(t);
  const { briefReviewDigest } = await loadWiki("wiki-review-gates");
  const { parseFrontmatter } = await loadWiki("lib");
  const file = "projects/alpha/PROJECT.md";
  const profile = await read(vault, file);
  const configure = fields => write(vault, file, profile.replace("---\n", "---\n" + fields + "\n"));
  const json = (command, ...args) => JSON.parse(invoke(command, "--project", "alpha", "--json", ...args));
  const move = id => json("brief-move", "--change-id", id, "--lane", "next");
  const ship = (id, ...args) => json("brief-ship", "--change-id", id, "--summary", "Done", "--commit", "abcdef0", ...args);
  const now = slug => put(slug, { title: slug }, { lane: "now" });
  const first = await now("first");
  const sibling = await now("sibling");
  const independent = await put("independent", { priority: 10 }, { lane: "later" });
  const dependent = await put("dependent", { depends_on: first }, { lane: "later" });
  const waiting = await put("waiting", { depends_on: sibling }, { lane: "later" });
  const parked = await put("paused", {}, { lane: "parked" });
  const preview = ship(first, "--dry-run");
  assert.equal(preview.nextPromotionPolicy, "concurrent");
  assert.equal(preview.source, "default");
  assert.equal(preview.nextHint, null);
  assert.equal(preview.revisitTrigger, undefined);
  assert.deepEqual(json("brief-audit").nextPromotionCandidates, [independent]);
  await configure("next_promotion_policy: unknown");
  const before = await snapshotFiles(vault);
  for (const attempt of [() => ship(first), () => move(parked), () => json("brief-audit"), () => plan("--project", "alpha")]) {
    assert.throws(attempt, /next_promotion_policy/);
  }
  assert.deepEqual(await snapshotFiles(vault), before);
  await configure("next_promotion_policy: concurrent");
  const shipped = ship(first);
  assert.equal(shipped.revisitTrigger, first);
  assert.equal(shipped.source, "PROJECT.md");
  assert.deepEqual(shipped.nextPromotionCandidates, [independent, dependent]);
  assert.deepEqual(shipped.nextPromotionReviewQueue, []);
  const audit = json("brief-audit");
  assert.deepEqual(audit.promotionCandidates, [dependent]);
  const all = JSON.parse(invoke("brief-audit", "--all-projects", "--json"));
  assert.deepEqual(all.projects.find(p => p.project === "alpha"), audit);
  const laterFile = "projects/alpha/briefs/later/" + independent + ".md";
  const original = await read(vault, laterFile);
  const reviewDigest = briefReviewDigest(parseFrontmatter(original));
  const slot = (prefix, name) => ["status: approved", "by: " + name, "family: " + name, "at: 2026-01-01", "sha256: " + reviewDigest]
    .map(field => prefix + field).join("\n") + "\n";
  const approval = slot("brief_review_", "one");
  await write(vault, laterFile, original.replace("---\n", "---\n" + approval));
  for (const gate of ["required", "dual"]) {
    await configure("brief_review_gate: " + gate);
    const report = json("brief-audit");
    assert.deepEqual(report.nextPromotionReviewQueue, gate === "dual" ? [independent, dependent] : [dependent]);
    assert.deepEqual(report.nextPromotionCandidates, gate === "dual" ? [] : [independent]);
    assert.throws(() => move(dependent), /brief_review_missing/);
    if (gate === "required") {
      const required = ship(await now("required"));
      assert.deepEqual(required.nextPromotionCandidates, [independent]);
      assert.deepEqual(required.nextPromotionReviewQueue, [dependent]);
      await write(vault, laterFile, (await read(vault, laterFile)) + "Changed body\n");
      assert.deepEqual(json("brief-audit").nextPromotionReviewQueue, [independent, dependent]);
      await write(vault, laterFile, original.replace("---\n", "---\n" + approval));
    }
  }
  await write(vault, laterFile, original.replace("---\n", "---\n" + approval + slot("brief_review_2_", "two")));
  const second = await now("second");
  const reviewed = ship(second);
  assert.deepEqual(reviewed.nextPromotionCandidates, [independent]);
  assert.deepEqual(reviewed.nextPromotionReviewQueue, [dependent]);
  assert.equal(move(independent).lane, "next");
  await configure("next_promotion_policy: after-wave");
  assert.equal(move(independent).nextHint, null);
  assert.throws(() => move(parked), error => JSON.parse(error.stdout).reason === "Now is occupied");
  assert.equal(move(await now("rollback")).lane, "next");
  const deferred = ship(await now("third"));
  assert.equal(deferred.revisitStatus, "deferred");
  assert.equal(deferred.nextPromotionCandidates, undefined);
  const last = ship(sibling);
  assert.equal(last.revisitStatus, "available");
  assert.ok(last.nextPromotionCandidates.includes(waiting));
  const bad = "projects/alpha/briefs/now/broken.md";
  await write(vault, bad, "---\ninvalid");
  const refusal = childProcess.spawnSync(process.execPath, [cli, "--root", vault, "brief-move", "--project", "alpha",
    "--change-id", dependent, "--lane", "next", "--json"], { encoding: "utf8" });
  assert.equal(refusal.status, 1);
  assert.match(JSON.parse(refusal.stdout).error, /next_promotion_policy: after-wave.*unreadable/);
  const unavailable = ship(await now("fourth"));
  assert.equal(unavailable.lane, "shipped");
  assert.equal(unavailable.revisitStatus, "unavailable");
  assert.equal(unavailable.nextPromotionCandidates, undefined);
  await rm(path.join(vault, bad));
  assert.equal(move(parked).lane, "next");
  const nowDir = path.join(vault, "projects/alpha/briefs/now");
  await fs.promises.rename(nowDir, path.join(vault, "saved-now"));
  await configure("next_promotion_policy: after-wave\nbrief_review_gate: required");
  const pending = json("brief-audit");
  assert.equal(pending.revisitStatus, "available");
  assert.ok(pending.nextPromotionReviewQueue.includes(dependent));
  const source = await read(vault, "projects/alpha/briefs/later/" + dependent + ".md");
  const recorded = json("brief-review-record", "--change-id", dependent, "--slot", "1",
    "--status", "approved", "--by", "peer", "--at", "2026-01-01",
    "--review-sha", briefReviewDigest(parseFrontmatter(source)), "--expected-sha", digest(source));
  assert.equal(recorded.problem, null);
  assert.ok(json("brief-audit").nextPromotionCandidates.includes(dependent));
  assert.equal(move(dependent).lane, "next");
  assert.equal(fs.existsSync(nowDir), false);
  const { readLaneBriefs } = await loadWiki("wiki-briefs");
  const inspect = () => readLaneBriefs(vault, "alpha", "now", { includeInvalid: true, required: true });
  assert.deepEqual(inspect(), []);
  await writeFile(nowDir, "not a directory");
  assert.throws(inspect);
  await rm(nowDir);
  const parent = path.dirname(nowDir);
  await fs.promises.rename(parent, path.join(vault, "saved-briefs"));
  assert.throws(inspect, { code: "ENOENT" });
}

fixtureTest("wiki readiness lint checks scope and reports missing dependencies offline", async (t) => {
  await t.test("project promotion timing and live shipment advice", promotionCases);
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
