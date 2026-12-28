import { fixtureTest } from "./test-shards.mjs";
import childProcess from "node:child_process";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import path from "node:path";
import {
  boot, cloneFixture, commitFixture, date, digest, exampleId, exists, gitIn, loadWiki, markdown, note,
  privateNote, read, registerProject, repoPair, run, scratch, snapshotFiles, write,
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
