import { test } from "node:test";
import childProcess from "node:child_process";
import { createHash, generateKeyPairSync } from "node:crypto";
import fs from "node:fs";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, symlink, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { date, digest, exampleId, exists, gitIn, markdown, note, privateFixtureDirectory, privateNote, read, run, scratch, setupProviderProbe, skills, snapshotFiles, wiki, write } from "./delivery-operations-fixture.mjs";
import "./delivery-operations-workflows.mjs";
import { testWaveTrain } from "./delivery-operations-wave-train.mjs";

const loadWiki = (script) => import(new URL(`wiki-delivery-sync/scripts/${script}.mjs`, skills));
function boot(init, root, hooks) {
  const { previewId } = init(root, { dryRun: true });
  return init(root, { confirm: true, previewId }, hooks);
}
function commitFixture(root) {
  gitIn(root, "-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "--allow-empty", "-qm", "initial");
}
async function seedExistingBrief(root, project, slug, title) {
  const { generateChangeId } = await loadWiki("lib");
  const id = generateChangeId(slug);
  await write(root, `projects/${project}/briefs/now/${id}.md`, markdown({
    data: { type: "brief", project, slug, title, change_id: id, lane: "now", status: "brief", depends_on: "none", updated: date },
    body: "# Brief\n",
  }));
  return id;
}
const wikiCli = fileURLToPath(new URL("wiki-delivery-sync/scripts/wiki.mjs", skills));
const handoverCli = fileURLToPath(new URL("release-train-supervisor/scripts/handover-write.mjs", skills));
const loadSupervisor = (name) => import(new URL(`release-train-supervisor/scripts/${name}.mjs`, skills));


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

test("claim rules require full active GitHub protection and no hidden bypass", async () => {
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

test("protected claim appends handle disjoint and same-path races, lost ack and expiry", async (t) => {
  const root = await scratch(t);
  const source = path.join(root, "seed");
  gitIn(root, "init", "-qb", "main", source);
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
  const unsafe = path.join(root, "unprotected.git");
  gitIn(root, "clone", "--bare", source, remote);
  gitIn(root, "clone", "--bare", source, unsafe);
  const hook = await protectClaimFixture(remote);
  const one = path.join(root, "one");
  const two = path.join(root, "two");
  const control = path.join(root, "control");
  gitIn(root, "clone", remote, one);
  gitIn(root, "clone", remote, two);
  gitIn(root, "clone", unsafe, control);
  const { runClaim, claimProjection, claimSnapshot, validateClaimRecord, checkOwnerEdits, checkLaneCustody } = await loadWiki("wiki-claims");
  let time = Date.parse("2026-03-01T10:00:00.000Z");
  const fixture = claimFixtureProvider(remote, () => time);
  const opts = (action, id, fields = {}) => ({ action, project: "demo", "change-id": id, owner: "alice", ...fields });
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
  let thirdHolder;
  assert.throws(() => runClaim(one, opts("acquire", third), {
    ...fixture, beforePush() { thirdHolder = runClaim(two, opts("acquire", third), fixture); },
  }), { result: "claim-lost", exitCode: 9 });
  assert.throws(() => gitIn(one, "push", "--force", "origin", controlBase + ":refs/heads/claims"), /remote rejected|hook declined/);
  assert.throws(() => gitIn(one, "push", "origin", ":refs/heads/claims"), /remote rejected|hook declined/);
  assert.ok(await exists(hook));
  assert.equal(gitIn(remote, "show", "-s", "--format=%an %cn", acquire.head), "alice alice");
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
  runClaim(two, opts("renew", second), fixture);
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

  const foreign = path.join(root, "foreign");
  gitIn(root, "clone", "--branch", "claims", remote, foreign);
  const forged = { ...thirdHolder.record, seq: thirdHolder.record.seq + 1 };
  const prefix = "claims/" + third;
  await write(foreign, prefix + "/" + forged.epoch + "-" + forged.nonce + "-" + forged.seq + ".json", JSON.stringify(forged) + "\n");
  gitIn(foreign, "add", "--", prefix);
  commitFixture(foreign);
  gitIn(foreign, "push", "origin", "HEAD:refs/heads/claims");
  assert.throws(() => runClaim(two, opts("renew", third), fixture), { result: "claim-lost" });
  assert.throws(() => runClaim(two, opts("settle", third), fixture), { result: "claim-lost" });
  const closed = { ...forged, seq: forged.seq + 1, state: "released", expires_at: forged.renewed_at };
  await write(foreign, prefix + "/" + closed.epoch + "-" + closed.nonce + "-" + closed.seq + ".json", JSON.stringify(closed) + "\n");
  gitIn(foreign, "add", "--", prefix);
  commitFixture(foreign);
  gitIn(foreign, "push", "origin", "HEAD:refs/heads/claims");
  assert.equal(runClaim(two, opts("settle", third), fixture).result, "superseded-checkpoint-retired");
  gitIn(foreign, "rm", "-r", "--", prefix);
  commitFixture(foreign);
  gitIn(foreign, "push", "origin", "HEAD:refs/heads/claims");
  assert.throws(() => runClaim(one, opts("acquire", third), fixture), { result: "claim-lost" });
});

test("first shared roster requires its exact confirmed card with or without a shared profile", async (t) => {
  const root = await scratch(t);
  const source = path.join(root, "seed");
  gitIn(root, "init", "-qb", "main", source);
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
  gitIn(root, "clone", "--bare", source, remote);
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
      gitIn(root, "clone", remote, vault);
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

test("foreground lease monitor renews on its own timer and stops on lost custody", async () => {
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


test("publication-pending custody survives transitive prerequisite regression", async (t) => {
  const root = await scratch(t);
  const local = path.join(root, "vault");
  gitIn(root, "init", "-qb", "main", local);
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
  gitIn(root, "clone", "--bare", local, remote);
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

test("1.10.1 runtime ownership allows only absent paths for newly extracted modules", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-qb", "main");
  const { canonicalBaseline, initVault, upgradeVault } = await loadWiki("scaffold");
  boot(initVault, root);
  const runtimePath = "scripts/runtime-manifest.json";
  const baselinePath = "_meta/baseline/1.json";
  const additions = ["scripts/scaffold-paths.mjs", "scripts/wiki-briefs.mjs", "scripts/wiki-publication-evidence.mjs"];
  const ownership = JSON.parse(await read(root, runtimePath));
  const baseline = JSON.parse(await read(root, baselinePath));
  for (const file of additions) {
    delete ownership[file];
    await rm(path.join(root, file));
  }
  await write(root, runtimePath, JSON.stringify(ownership) + "\n");
  const previous = canonicalBaseline(baseline.manifest.filter(({ path }) => !additions.includes(path)));
  await write(root, baselinePath, JSON.stringify({ ...baseline, skill_version: "1.10.1", ...previous }, null, 2) + "\n");
  const preview = upgradeVault(root, { dryRun: true });
  assert.equal(preview.baseline.recorded.skill_version, "1.10.1");
  assert.deepEqual(preview.changes.filter(({ action }) => action === "create").map(({ path }) => path), additions);
  await write(root, additions[0], "// local content\n");
  assert.throws(() => upgradeVault(root, { dryRun: true }), /Unowned runtime path: scripts\/scaffold-paths\.mjs/);
  assert.equal(await read(root, additions[0]), "// local content\n");
});

test("1.8.1 pre-claims baseline remains upgradeable with local content intact", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-qb", "main");
  const { canonicalBaseline, initVault, starterFiles, upgradeVault } = await loadWiki("scaffold");
  boot(initVault, root);
  const claimPath = "scripts/wiki-claims.mjs";
  const runtimePath = "scripts/runtime-manifest.json";
  const baselinePath = "_meta/baseline/1.json";
  const previous = JSON.parse(await read(root, baselinePath));
  const runtime = JSON.parse(await read(root, runtimePath));
  const additions = new Set([claimPath, "scripts/record-io.mjs", "scripts/wiki-help.mjs", "scripts/wiki-runtime.mjs", "scripts/wiki-transition.mjs",
    "scripts/scaffold-paths.mjs", "scripts/wiki-briefs.mjs", "scripts/wiki-publication-evidence.mjs"]);
  for (const file of additions) {
    delete runtime[file];
    await rm(path.join(root, file));
  }
  await write(root, runtimePath, JSON.stringify(runtime) + "\n");
  const preClaims = canonicalBaseline(previous.manifest.filter((entry) => !additions.has(entry.path)).map((entry) =>
    entry.path === runtimePath ? { ...entry, sha256: digest(JSON.stringify(runtime) + "\n") } : entry));
  await write(root, baselinePath, JSON.stringify({ ...previous, skill_version: "1.8.1", ...preClaims }, null, 2) + "\n");
  await write(root, "private-notes.md", "Keep this adopter note.\n");
  let preview = upgradeVault(root, { dryRun: true });
  assert.ok(preview.changes.some((change) => change.path === claimPath && change.action === "create"));
  assert.equal(preview.baseline.recorded.skill_version, "1.8.1");
  assert.equal(await exists(path.join(root, claimPath)), false);
  // Apply the reviewed existing-file reconciliation before confirming the new baseline.
  const current = starterFiles();
  for (const change of preview.changes) await write(root, change.path, current[change.path]);
  preview = upgradeVault(root, { dryRun: true });
  assert.equal(preview.changes.length, 0);
  const upgraded = upgradeVault(root, { confirm: true, previewId: preview.previewId });
  assert.equal(upgraded.recorded.skill_version, "1.10.2");
  assert.equal(await read(root, "private-notes.md"), "Keep this adopter note.\n");
  assert.ok(JSON.parse(await read(root, runtimePath))[claimPath]);
});

test("serialized publication rebase reconciles a companion and invalidates the prepared head", async t => {
  const repo = await scratch(t);
  gitIn(repo, "init", "-qb", "main");
  gitIn(repo, "config", "user.name", "Test");
  gitIn(repo, "config", "user.email", "test@example.com");
  await write(repo, "versions.md", "First: 1.0\nSecond: 1.0\n");
  gitIn(repo, "add", "versions.md");
  gitIn(repo, "commit", "-qm", "base");
  gitIn(repo, "switch", "-qc", "wave-second");
  await write(repo, "versions.md", "First: 1.0\nSecond: 1.1\n");
  gitIn(repo, "commit", "-qam", "second companion");
  const previouslyReviewed = gitIn(repo, "rev-parse", "HEAD");
  gitIn(repo, "switch", "-q", "main");
  await write(repo, "versions.md", "First: 1.1\nSecond: 1.0\n");
  gitIn(repo, "commit", "-qam", "first companion");
  const integrated = gitIn(repo, "rev-parse", "HEAD");
  gitIn(repo, "switch", "-q", "wave-second");
  assert.throws(() => gitIn(repo, "merge-base", "--is-ancestor", integrated, previouslyReviewed));
  assert.throws(() => gitIn(repo, "rebase", "main"), /could not apply/);
  await write(repo, "versions.md", "First: 1.1\nSecond: 1.1\n");
  gitIn(repo, "add", "versions.md");
  run("git", ["-C", repo, "-c", "core.editor=true", "rebase", "--continue"], {
    env: { ...process.env, GIT_EDITOR: "true", GIT_SEQUENCE_EDITOR: "true" },
  });
  assert.equal(gitIn(repo, "rev-parse", "HEAD^"), integrated);
  assert.notEqual(gitIn(repo, "rev-parse", "HEAD"), previouslyReviewed);
  assert.equal(gitIn(repo, "show", "HEAD:versions.md"), "First: 1.1\nSecond: 1.1");
});

const waveArchiveCli = process.env.OPENSPEC_WAVE_TEST_CLI;

test("native wave archive preserves two members and promotes current specs in scratch", {
  skip: waveArchiveCli ? false : "set OPENSPEC_WAVE_TEST_CLI to the pinned OpenSpec 2.3.0 JavaScript entrypoint",
}, async t => {
  assert.ok(path.isAbsolute(waveArchiveCli), "use an absolute CLI entrypoint");
  const repo = await scratch(t);
  const profile = path.join(repo, "profile");
  await mkdir(profile);
  const cli = (...args) => run(process.execPath, [waveArchiveCli, ...args], {
    cwd: repo,
    env: { ...process.env, HOME: profile, USERPROFILE: profile, XDG_CONFIG_HOME: profile, DO_NOT_TRACK: "1" },
  });
  assert.equal(cli("--version"), "2.3.0");
  const { stampPromotedSpecs, verifyRecordOnlyClosure } = await import(new URL(
    "../skills/software-development/openspec-delivery/scripts/finish-readiness.mjs", import.meta.url));
  gitIn(repo, "init", "-qb", "main");
  gitIn(repo, "config", "user.name", "Test");
  gitIn(repo, "config", "user.email", "test@example.com");
  await mkdir(path.join(repo, "openspec/specs/release-train-supervision"), { recursive: true });
  await write(repo, "openspec/config.yaml", "schema: spec-driven\n");
  const currentPath = "openspec/specs/release-train-supervision/spec.md";
  const current = await readFile(new URL(`../${currentPath}`, import.meta.url), "utf8");
  await write(repo, currentPath, current);
  const members = [
    { change: "wave-existing", capability: "release-train-supervision", delta: current.match(
      /^### Requirement: Operator wave decision\r?\n[\s\S]*?(?=^### Requirement:)/m)?.[0].trimEnd(), operation: "MODIFIED" },
    {
      change: "wave-fresh",
      capability: "published-evidence",
      purpose: "Define how Drivers retain factual integration evidence for a wave.",
      delta: "### Requirement: Record verified evidence\n\nThe Driver SHALL record verified evidence.\n\n"
        + "#### Scenario: Accepted evidence\n\n- **WHEN** a member's evidence is accepted\n- **THEN** the Driver retains the result.\n",
      operation: "ADDED",
    },
  ];
  for (const [index, member] of members.entries()) {
    const active = `openspec/changes/${member.change}`;
    await mkdir(path.join(repo, active, "specs", member.capability), { recursive: true });
    await write(repo, `${active}/.openspec.yaml`, "schema: spec-driven\ncreated: 2026-01-12\n");
    const identity = artifact => `---\nmetadata_version: 1\nartifact: ${artifact}\nchange: ${member.change}\n`;
    await write(repo, `${active}/proposal.md`, identity("proposal")
      + `github_issue: https://github.com/example/project/issues/${index + 1}\n---\n# Wave member\n\n## Why\n\nTest native promotion.\n\n## What Changes\n\nUpdate a capability.\n`);
    await write(repo, `${active}/design.md`, identity("design") + "---\n# Design\n\nArchive with the native CLI.\n");
    await write(repo, `${active}/tasks.md`, identity("tasks") + "---\n# Tasks\n\n- [x] 1.1 Complete fixture.\n");
    assert.ok(member.delta, `missing delta for ${member.change}`);
    const purpose = member.purpose ? `## Purpose\n\n${member.purpose}\n\n` : "";
    await write(repo, `${active}/specs/${member.capability}/spec.md`,
      `${purpose}## ${member.operation} Requirements\n\n${member.delta.trimEnd()}\n`);
    member.before = await snapshotFiles(path.join(repo, active));
  }
  gitIn(repo, "add", "openspec");
  gitIn(repo, "commit", "-qm", "merged wave members");
  const verified = gitIn(repo, "rev-parse", "HEAD");
  for (const member of members) {
    assert.match(cli("archive", member.change, "--yes"), /archived/i);
    stampPromotedSpecs({ repo, change: member.change, base: verified });
    const archives = "openspec/changes/archive";
    const destination = (await readdir(path.join(repo, archives))).filter(name => name.endsWith(`-${member.change}`));
    assert.equal(destination.length, 1);
    assert.match(destination[0], /^\d{4}-\d{2}-\d{2}-/);
    member.archive = `${archives}/${destination[0]}`;
    assert.deepEqual(await snapshotFiles(path.join(repo, member.archive)), member.before);
    assert.equal(await exists(path.join(repo, "openspec/changes", member.change)), false);
    const receipt = JSON.stringify({ change: member.change, verified, gate: "fixture-pass" });
    member.receiptPath = `${member.archive}/evidence/integration.json`;
    member.receiptSha256 = digest(receipt);
    await mkdir(path.join(repo, member.archive, "evidence"));
    await write(repo, member.receiptPath, receipt);
  }
  assert.ok((await lstat(path.join(repo, currentPath))).size <= 45_000);
  const newSpec = await read(repo, "openspec/specs/published-evidence/spec.md");
  assert.match(newSpec, /^---\nmetadata_version: 1\nartifact: spec\ncapability: published-evidence\n---/);
  assert.ok(newSpec.includes(members[1].purpose), "native archive promotes the new capability's Purpose");
  assert.match(newSpec, /### Requirement: Record verified evidence/);
  assert.match(cli("validate", "--all", "--strict"), /0 failed/);
  const metadata = fileURLToPath(new URL("../scripts/validate-openspec-metadata.mjs", import.meta.url));
  assert.equal(JSON.parse(run(process.execPath, [metadata, "--root", repo, "--require-issue"])).ok, true);

  gitIn(repo, "add", "openspec");
  gitIn(repo, "commit", "-qm", "archive wave");
  const head = gitIn(repo, "rev-parse", "HEAD");
  const paths = gitIn(repo, "diff", "--name-only", "--no-renames", verified, head).split(/\r?\n/);
  assert.ok(paths.every(file => file.startsWith("openspec/")));
  for (const { before, ...member } of members) {
    assert.ok(paths.includes(member.receiptPath));
    assert.throws(() => verifyRecordOnlyClosure({ repo, verified, head, ...member }), /Non-archive content changed/);
  }
});

test("the Supervisor CLI playbooks use portable examples and external model selection", async () => {
  const reference = await readFile(new URL("release-train-supervisor/references/cli-efficiency.md", skills), "utf8");
  const modelAlias = /\b(?:claude-(?:opus|sonnet|haiku)|gpt|gemini|grok)[-\w.]*-?\d+(?:[-.][\w]+)*\b|\b(?:opus|sonnet|haiku|o[34](?:-mini)?|(?:gpt|gemini|grok)-latest)\b/i;
  const localIdentity = /\b[a-z]:(?:\\|\/(?!\/))|\\\\\w[\w.-]*\\|\/(?:home|Users)\/[^\s/]+|\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i;
  for (const [pattern, fixtures] of [
    [modelAlias, ["claude-opus-9-9", "gpt-99-preview", "grok-latest", "opus", "sonnet", "haiku", "o3", "o4-mini"]],
    [localIdentity, ["Q:\\Users\\example\\state", "/home/example/state", "example-user@example.test"]],
  ]) {
    for (const fixture of fixtures) assert.match(fixture, pattern);
    assert.doesNotMatch(reference, pattern);
  }
  for (const heading of [/^## Antigravity CLI \(`agy`\)\r?$/m, /^## Codex CLI\r?$/m,
    /^## Claude Code CLI\r?$/m, /^## Grok CLI\r?$/m]) {
    assert.match(reference, heading);
  }
  assert.match(reference, /500 characters or the\s+tighter qualified transport limit/);
});

test("private Driver briefs preserve literal bytes, quote paths and bind retries", async t => {
  const { prepareDriverPrompt } = await loadSupervisor("driver-prompt");
  const root = fs.realpathSync.native(await mkdtemp(path.join(tmpdir(), "brief-$'")));
  privateFixtureDirectory(root);
  t.after(() => rm(root, { recursive: true, force: true }));
  const directory = path.join(root, "changes", exampleId);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const options = { recordsRoot: root, change: exampleId, request: "request-1",
    quoting: "powershell", verifyWindows: candidate => candidate === directory };
  const payload = "Price is $5. 'Retain it.'\r\nNext line.";
  const pointer = prepareDriverPrompt(payload, options);
  assert.match(pointer, /brief-\$''/);
  assert.ok(pointer.length <= 500);
  assert.equal(prepareDriverPrompt(payload, options), pointer);
  const [filename] = await readdir(directory);
  assert.equal(await readFile(path.join(directory, filename), "utf8"), payload);
  assert.throws(() => prepareDriverPrompt(payload + "\nextra", options), /bytes differ/);
  const long = "x".repeat(501);
  assert.match(prepareDriverPrompt(long, { ...options, request: "request-2" }), /^Read and follow/);
  const nested = path.join(root, ...Array.from({ length: 5 }, () => "a".repeat(100)));
  assert.throws(() => prepareDriverPrompt(long, { ...options, recordsRoot: nested,
    verifyWindows: () => { throw new Error("Overflow reached directory verification"); } }), /rendered pointer exceeds/);
  assert.equal(prepareDriverPrompt("literal $5", options), "literal $5");
});

test("descriptor publication preserves destination and rejects hard-linked records", async t => {
  const { publishBytes, readBytes, unlinkPublishedStage } = await loadSupervisor("record-io");
  const directory = fs.realpathSync.native(await mkdtemp(path.join(tmpdir(), "record-")));
  privateFixtureDirectory(directory);
  t.after(() => rm(directory, { recursive: true, force: true }));
  const file = path.join(directory, "record");
  const alias = path.join(directory, "alias");
  publishBytes(file, Buffer.from("original"));
  fs.linkSync(file, alias);
  assert.throws(() => readBytes(file, 64), /remove only its verified same-directory staging link/);
  assert.throws(() => publishBytes(file, Buffer.from("replacement"), { replace: true }), /confined regular file/);
  let attempts = 0;
  unlinkPublishedStage(alias, file, await lstat(file, { bigint: true }), { platform: "win32", wait: () => {},
    remove: stage => {
      if (++attempts === 1) throw Object.assign(new Error("locked"), { code: "EPERM" });
      fs.unlinkSync(stage);
    } });
  assert.equal(attempts, 2);
  assert.throws(() => publishBytes(file, Buffer.from("replacement"), { replace: true,
    beforePublish: () => fs.writeFileSync(file, "other writer") }), /Destination changed/);
  assert.equal((readBytes(file, 64)).toString(), "other writer");
});

test("Wave-Train recovers its interrupted claim and settlement staging links", async t => {
  const { claimWave, settleWave, grantDigest } = await loadSupervisor("wave-train");
  const directory = privateFixtureDirectory(await scratch(t));
  const grant = { schema_version: 1, grant_id: "train-one", project: "alpha", issued_at_ms: 1000,
    expires_at_ms: 7200000, max_waves: 2, max_wall_hours: 1, pause_file: "pause-train-one",
    auto_promote_loop_improvements: false };
  const settlementKey = generateKeyPairSync("ed25519").privateKey;
  const proposal = value => ({ directory, grant, handoverSha256: value, clock: () => 2000, settlementKey,
    readLive: () => ({ grant_sha256: grantDigest(grant), handover_sha256: value,
      phase_authority: true, live_scope_verified: true, adapter: "herdr", adapter_qualified: true,
      revoked: false, goal_drift: false, scope_drift: false, invariant_drift: false,
      ci_failure: false, security_finding: false }) });
  const claim = claimWave(proposal("a".repeat(64)));
  const orphan = path.join(directory, ".00000000-0000-4000-8000-000000000001.pending");
  const claimFile = path.join(directory, "train-one-wave-1.claim.json");
  const settledFile = path.join(directory, "train-one-wave-1.settled.json");
  fs.linkSync(claimFile, orphan);
  const disposition = { directory, grant, wave: 1, settlementKey,
    settlement: { claim_id: claim.claim_id, outcome: "never_launched", evidence_sha256: "c".repeat(64),
      no_pending_launch_verified: true } };
  settleWave(disposition);
  assert.equal((await lstat(claimFile)).nlink, 1);
  fs.linkSync(settledFile, orphan);
  settleWave(disposition);
  assert.equal(await exists(orphan), false);
  assert.equal((await lstat(settledFile)).nlink, 1);
  assert.equal(claimWave(proposal("b".repeat(64))).wave, 2);
});

test("Orca orchestration reuses an exactly settled terminal and routes literal mail by identity", async () => {
  const { commandFor, orchestrationStartFor, orchestrationMailFor } = await loadSupervisor("orca-driver-adapter");
  const requestText = "literal $5 and 'quotes'";
  const bodySha256 = createHash("sha256").update(requestText).digest("hex");
  const binding = { runtime: "runtime", run: "run-id", worktree: path.resolve("fixture-worktree"),
    driver: "driver", change: exampleId, phase: "apply", request: "request", agent: "codex" };
  const reuse = { ...binding, terminal: "term-id", dispatch: "ctx-id", verified: true,
    settled: true, keptOpen: true };
  const input = {
    adapter: "orca", action: "launch", agent: "codex", binding, requestText, reuse,
    current: { ...binding, verified: true, driverState: "absent", reuse },
    authority: { ...binding, verified: true, action: "launch", reuse, requestSha256: bodySha256 },
    journal: { ...binding, verified: true, launchState: "absent", requestSha256: bodySha256, reuse },
    qualification: { ...binding, verified: true, adapter: "orca", shellFree: true, orchestrationStart: true,
      monitor: { verified: true, returnsToSupervisor: true, readback: true, retirement: true,
        readyToArm: true, reference: "fixture" },
      nativeApproval: { verified: true, approval: true, denial: true, sameSessionVerified: true, reference: "fixture" } },
  };
  const { argv, codexStartup } = orchestrationStartFor(input);
  assert.ok(argv.includes("--terminal"));
  assert.ok(argv.includes("--keep-open"));
  assert.ok(["--repo", "--name", "--agent"].every(flag => !argv.includes(flag)));
  assert.equal(argv.at(-2), requestText);
  assert.deepEqual(codexStartup, { nativeArgumentsSupported: false,
    configurationRoutes: ["host Codex configuration", "qualified argv-capable launcher"] });
  assert.ok(!argv.includes("-c"));
  const ordinaryLaunch = commandFor(input);
  assert.equal(ordinaryLaunch.allowed, true);
  assert.deepEqual(ordinaryLaunch.codexStartup, codexStartup);
  assert.ok(!ordinaryLaunch.argv.includes("-c"));
  for (const mismatch of [{ dispatch: "wrong" }, { terminal: "wrong" }, { worktree: path.resolve("elsewhere") },
    { verified: false }, { settled: false }]) {
    assert.throws(() => orchestrationStartFor({ ...input, reuse: { ...reuse, ...mismatch } }), /reuse/);
  }
  const fresh = orchestrationStartFor({ ...input, reuse: undefined }).argv;
  assert.equal(fresh[fresh.indexOf("--agent") + 1], "codex");
  assert.ok(["--repo", "--name", "--terminal"].every(flag => !fresh.includes(flag)));
  const mail = { binding: reuse, current: { ...reuse, message: "msg-id" },
    qualification: { ...reuse, adapter: "orca", shellFree: true } };
  assert.deepEqual(orchestrationMailFor({ ...mail, mail: { action: "reply", body: requestText, message: "msg-id" },
    authority: { ...reuse, action: "reply", message: "msg-id", bodySha256 } }),
  ["orchestration", "reply", "--id", "msg-id", "--run", "run-id", "--body", requestText, "--json"]);
  assert.deepEqual(orchestrationMailFor({ ...mail, mail: { action: "send", body: requestText, subject: "$5" },
    authority: { ...reuse, action: "send", subject: "$5", bodySha256 } }),
  ["orchestration", "send", "--run", "run-id", "--to", "term-id", "--dispatch-id", "ctx-id",
    "--subject", "$5", "--body", requestText, "--json"]);
  for (const action of ["reply", "send"]) {
    assert.throws(() => orchestrationMailFor({ ...mail,
      mail: { action, message: "msg-id", subject: "$5", body: "different" },
      authority: { ...reuse, action, message: "msg-id", subject: "$5", bodySha256 } }), /Unqualified/);
  }
  assert.throws(() => orchestrationMailFor({ ...mail,
    mail: { action: "reply", body: requestText, message: "msg-other" },
    authority: { ...reuse, action: "reply", message: "msg-id", bodySha256 } }), /identity differs/);
});

test("retirement retries after an ambiguous terminal close and never falls back from Orca", async () => {
  const { retireDriver } = await loadSupervisor("driver-retirement");
  const binding = { adapter: "orca", runtime: "runtime", terminal: "term-id", dispatch: "ctx-id",
    worktree: path.resolve("fixture-worktree"), head: "a".repeat(40), branch: "change/fixture", change: exampleId };
  const state = { ...binding, verified: true, ownerVerified: true, linked: true, clean: true,
    git: "present", orca: "present", branchRetention: true, terminalState: "present", worker: "running" };
  const calls = [];
  const options = { binding, authority: { ...binding, verified: true, action: "retire" },
    observe: () => ({ ...state }), run: argv => {
      calls.push(argv);
      if (argv[2] === "worker-stop") state.worker = "settled";
      else if (argv[2] === "close") {
        state.terminalState = "absent";
        throw new Error("transport lost");
      } else {
        state.orca = "absent";
        state.git = "absent";
      }
    } };
  state.clean = false;
  await assert.rejects(() => retireDriver(options), /cleanliness/);
  assert.deepEqual(calls, []);
  state.clean = true;
  await assert.rejects(() => retireDriver(options), /transport lost/);
  assert.equal((await retireDriver(options)).retired, true);
  assert.equal((await retireDriver(options)).retired, true);
  assert.deepEqual(calls.map(argv => argv.slice(0, 3)), [
    ["orca", "orchestration", "worker-stop"], ["orca", "terminal", "close"], ["orca", "worktree", "rm"],
  ]);
});

test("Core retirement removes only the owned terminal and quarantines eligible scratch", async t => {
  const { retireDriver } = await loadSupervisor("driver-retirement");
  const root = await realpath(await mkdtemp(path.join(tmpdir(), "retirement-")));
  t.after(() => rm(root, { recursive: true, force: true }));
  const source = path.join(root, "active", "attempt");
  const destination = path.join(root, "quarantine", "attempt");
  for (const directory of [path.dirname(source), path.dirname(destination), source]) {
    await mkdir(directory, { mode: 0o700 });
  }
  const scratchIdentity = await lstat(source, { bigint: true });
  const binding = { adapter: "herdr-core", runtime: "runtime", terminal: "owned",
    worktree: path.join(root, "linked"), head: "a".repeat(40), branch: "change/fixture", change: exampleId };
  const state = { ...binding, verified: true, ownerVerified: true, linked: true, clean: true,
    git: "present", terminalState: "running" };
  const calls = [];
  const request = { binding, authority: { ...binding, action: "retire", verified: true,
    quarantine: { source, destination, device: String(scratchIdentity.dev), inode: String(scratchIdentity.ino) } },
    quarantine: { source, destination, verifyWindows: () => true }, observe: () => ({ ...state }),
    run: argv => {
      calls.push(argv);
      if (argv[1] === "kill") state.terminalState = "stopped";
      else if (argv[1] === "rm") state.terminalState = "absent";
      else state.git = "absent";
    } };
  await writeFile(path.join(source, "evidence"), "retained");
  state.clean = false;
  await assert.rejects(() => retireDriver(request), /cleanliness/);
  state.clean = true;
  state.ownerVerified = false;
  await assert.rejects(() => retireDriver(request), /custody/);
  state.ownerVerified = true;
  await assert.rejects(() => retireDriver({ ...request, authority: { ...request.authority,
    quarantine: { ...request.authority.quarantine, inode: String(scratchIdentity.ino + 1n) } } }), /Scratch custody/);
  assert.deepEqual(calls, []);
  assert.equal(await readFile(path.join(source, "evidence"), "utf8"), "retained");
  await retireDriver(request);
  await retireDriver(request);
  assert.deepEqual(calls, [["hc", "kill", "owned"], ["hc", "rm", "owned"],
    ["git", "worktree", "remove", "--", binding.worktree]]);
  assert.equal(await readFile(path.join(destination, "evidence"), "utf8"), "retained");
  const gitBinding = { ...binding, adapter: "git-only", terminal: undefined };
  const gitOnly = { binding: gitBinding, authority: { ...gitBinding, action: "retire", verified: true },
    observe: () => ({ ...state, ...gitBinding, nonOrcaHost: false }), run: request.run };
  await assert.rejects(() => retireDriver(gitOnly), /registry is unverified/);
  assert.equal(calls.length, 3);
  state.git = "present";
  await retireDriver({ ...gitOnly, observe: () => ({ ...state, ...gitBinding, nonOrcaHost: true }) });
  assert.deepEqual(calls.at(-1), ["git", "worktree", "remove", "--", binding.worktree]);
});

test("companion preflight retains literal coupling and blocks unresolved plan scope", async t => {
  const { companionPreflight } = await loadSupervisor("companion-preflight");
  const root = await realpath(await mkdtemp(path.join(tmpdir(), "companion-")));
  t.after(() => rm(root, { recursive: true, force: true }));
  const projectFile = path.join(root, "PROJECT.md");
  await writeFile(projectFile, "---\nparallel_companions: README.md\n---\n");
  const repo = fileURLToPath(new URL("../", import.meta.url)).replace(/[\\/]$/, "");
  const trackedPaths = ["AGENTS.md", ".claude-plugin/marketplace.json", "README.md",
    "docs/claude-installation.md", "docs/openspec-installation.md", "docs/delivery-operations.md",
    "docs/openspec-workflow.md", "tests/well-known-skills.test.mjs", "tests/claude-packaging.test.mjs",
    "tests/documentation.test.mjs", "tests/release-notes.test.mjs",
    "skills/delivery-operations/release-train-supervisor/SKILL.md"];
  const input = { repo, projectFile, trackedPaths, scope: trackedPaths.filter(file => file !== "README.md"),
    skill: "skills/delivery-operations/release-train-supervisor", distribution: true,
    parallel: [{ path: "docs/openspec-workflow.md", owner: "parallel-driver" }] };
  const result = companionPreflight(input);
  assert.equal(result.ready, false);
  assert.equal(result.observations.find(item => item.file === "README.md").scoped, false);
  assert.deepEqual(result.observations.find(item => item.file === "docs/openspec-workflow.md").conflicts,
    ["parallel-driver"]);
  assert.equal(result.observations.some(item => item.file === "docs/openspec-installation.md"), false);
  assert.equal(companionPreflight({ ...input, scope: trackedPaths }).ready, false);
  assert.equal(companionPreflight({ ...input, scope: trackedPaths,
    parallel: [{ ...input.parallel[0], resolved: true, reference: "verified union merge" }] }).ready, true);
  const portableSkill = "skills/local/portable";
  await mkdir(path.join(root, portableSkill), { recursive: true });
  await writeFile(path.join(root, portableSkill, "SKILL.md"), "---\nname: portable\nversion: 2.3.4\n---\n");
  await writeFile(path.join(root, "usage.md"), "Install portable 2.3.4.");
  await writeFile(projectFile, "---\nproject: portable\n---\n");
  const portable = companionPreflight({ repo: root, projectFile, skill: portableSkill,
    trackedPaths: [portableSkill + "/SKILL.md", "usage.md"], scope: [portableSkill + "/"],
    testFiles: [], guideFiles: ["usage.md"] });
  assert.equal(portable.ready, false);
  assert.equal(portable.observations[0].file, "usage.md");
  await writeFile(projectFile, "---\nparallel_companions:\n  - usage.md\n---\n");
  assert.throws(() => companionPreflight({ repo: root, projectFile, skill: portableSkill,
    trackedPaths: [portableSkill + "/SKILL.md", "usage.md"], scope: [portableSkill + "/"],
    testFiles: [], guideFiles: ["usage.md"] }), /explicit inline/);
});

test("linked scanning uses only the approved fallback and checkout scope", async () => {
  const { scanLinkedCheckout } = await loadSupervisor("driver-closeout");
  const binding = { worktree: path.resolve("fixture-worktree"), head: "a".repeat(40), files: ["src/main.mjs"] };
  const calls = [];
  const options = {
    binding, grant: { ...binding, verified: true, aikido: true, openGrep: true },
    observe: () => ({ ...binding, verified: true, linked: true, clean: true, confinedFiles: true }),
    scanAikido: () => ({ exitCode: 2, diagnostic: "linked worktree .git is not a directory" }),
    scanOpenGrep: scope => {
      calls.push(scope);
      return { exitCode: 0, findings: [] };
    },
  };
  assert.equal((await scanLinkedCheckout(options)).backend, "opengrep");
  assert.deepEqual(calls, [{ cwd: binding.worktree, head: binding.head, files: binding.files }]);
  assert.equal((await scanLinkedCheckout({ ...options, scanAikido: () => ({ exitCode: 2, diagnostic: "offline" }) })).verdict, "failed");
  assert.equal((await scanLinkedCheckout({ ...options, scanOpenGrep: () =>
    ({ exitCode: 2, findings: [{ file: "src/main.mjs" }] }) })).verdict, "failed");
  await assert.rejects(() => scanLinkedCheckout({ ...options, grant: { ...options.grant, files: ["other.mjs"] } }), /authority/);
  assert.equal(calls.length, 1);
});

test("exact-head watch waits for a late Deep Review and squash refuses drifting verified identities", async () => {
  const { settleExactPullRequest, verifiedSquashArguments } = await loadSupervisor("driver-closeout");
  const binding = { repository: "fixture/project", number: 12, head: "a".repeat(40) };
  const name = "Aikido Security: Deep Review";
  const settled = { ...binding, state: "complete", checks: [{ name, state: "success" }],
    reviewThreads: { totalUnresolved: 0 } };
  let time = 1;
  const options = { binding, deadline: 5000, requiredChecks: [], requireDeepReview: true, now: () => time,
    runtime: { verified: true, entrypoint: path.resolve("delivery.mjs"), sha256: "b".repeat(64) },
    pause: ms => { time += ms; },
    runWatch: ({ args, input }) => {
      assert.deepEqual(args, ["pr-watch", "--settle-all"]);
      assert.deepEqual(input.requiredChecks, [name]);
      return time === 1 ? { ...binding, state: "unverified", detail: "Check missing or ambiguous" } : settled;
    } };
  assert.deepEqual(await settleExactPullRequest(options), settled);
  assert.equal((await settleExactPullRequest({ ...options, runWatch: () => ({ ...binding, state: "changed-head" }) })).state, "changed-head");
  const identity = { ...binding, verified: true, accountId: 7, gitEmail: "fixture@example.com",
    emails: [{ email: "fixture@example.com", verified: true }] };
  const squash = { binding, settlement: settled,
    authority: { ...binding, verified: true, action: "protected-squash", accountId: 7,
      requiredChecks: [], requireDeepReview: true },
    readIdentity: () => identity };
  assert.deepEqual((await verifiedSquashArguments(squash)).slice(-4),
    ["--match-head-commit", binding.head, "--author-email", identity.gitEmail]);
  await assert.rejects(() => verifiedSquashArguments({ ...squash,
    settlement: { ...settled, checks: [{ name: "Build", state: "success" }] } }), /adopted exact-head check inventory/);
  await assert.rejects(() => verifiedSquashArguments({ ...squash,
    readIdentity: () => ({ ...identity, emails: [] }) }), /unverified/);
  for (const change of [{ gitEmail: "other@example.com" }, { accountId: 8 }]) {
    await assert.rejects(() => verifiedSquashArguments({ ...squash,
      readIdentity: () => ({ ...identity, ...change }) }), /unverified/);
  }
  for (const change of [{ state: "pending" }, { head: "c".repeat(40) }]) {
    await assert.rejects(() => verifiedSquashArguments({ ...squash,
      settlement: { ...settled, ...change } }), /settlement is missing/);
  }
  await assert.rejects(() => verifiedSquashArguments({ ...squash, authority: null }), /authority/);
});

test("delivery watch runs from a private copy and rejects a drifted dependency", async t => {
  const { invokeDeliveryWatch } = await loadSupervisor("driver-closeout");
  const root = await realpath(await mkdtemp(path.join(tmpdir(), "watch-copy-")));
  t.after(() => rm(root, { recursive: true, force: true }));
  const pkg = path.join(root, "package");
  const records = path.join(root, "records");
  await mkdir(pkg, { mode: 0o700 });
  await mkdir(records, { mode: 0o700 });
  privateFixtureDirectory(records);
  const entrypoint = path.join(pkg, "entry.mjs");
  const dependency = path.join(pkg, "dependency.mjs");
  const entrySource = 'import { state } from "./dependency.mjs"; import { readFileSync } from "node:fs";' +
    'const input = JSON.parse(readFileSync(process.argv[process.argv.indexOf("--input")+1]));' +
    'console.log(JSON.stringify({repository:input.repository,number:input.number,head:input.head,state,path:import.meta.url}));';
  const dependencySource = 'export const state = "complete";';
  await writeFile(entrypoint, entrySource);
  await writeFile(dependency, dependencySource);
  const digest = bytes => createHash("sha256").update(bytes).digest("hex");
  const runtime = { verified: true, packageRoot: pkg, entrypoint, recordsDirectory: records, sha256: digest(entrySource),
    files: { "entry.mjs": digest(entrySource), "dependency.mjs": digest(dependencySource) } };
  const input = { repository: "fixture/project", number: 12, head: "a".repeat(40), timeoutMs: 10000 };
  const options = { runtime, input, args: ["pr-watch", "--settle-all"] };
  const result = invokeDeliveryWatch(options);
  assert.equal(result.state, "complete");
  assert.match(result.path, /\/records\/pr-watch-/);
  assert.deepEqual(await readdir(records), []);
  await writeFile(dependency, 'export const state = "unverified";');
  assert.throws(() => invokeDeliveryWatch(options), /Pinned delivery package bytes changed/);
  assert.deepEqual(await readdir(records), []);
});

test("the plain Herdr child pipes the copied prompt file to the agent unchanged", async t => {
  const root = await realpath(await mkdtemp(path.join(tmpdir(), "herdr-stdin-")));
  privateFixtureDirectory(root);
  t.after(() => rm(root, { recursive: true, force: true }));
  const runner = fileURLToPath(new URL("release-train-supervisor/scripts/herdr-windows-run.mjs", skills));
  const attempt = "fixture-attempt";
  const promptFile = path.join(root, "instruction.txt");
  const childExit = path.join(root, "exit.json");
  const childPid = path.join(root, "process.json");
  const manifest = path.join(root, "launch.json");
  const prompt = Buffer.from("First line: $USD and 'quotes'\r\n" + "é".repeat(800));
  await mkdir(path.join(root, "changes", exampleId), { recursive: true, mode: 0o700 });
  const { storeDriverBrief } = await loadSupervisor("driver-prompt");
  const brief = storeDriverBrief(prompt.toString(), { recordsRoot: root, change: exampleId,
    request: attempt, quoting: "powershell", verifyWindows: () => true });
  await writeFile(promptFile, await readFile(brief.file));
  await writeFile(manifest, JSON.stringify({
    cwd: root, route: "plain", attempt, readyMarker: "READY", promptFile, childExit, childPid,
    promptTrigger: brief.pointer,
    argv: [process.execPath, "-e", "process.stdin.pipe(process.stdout)"],
  }));
  const result = childProcess.spawnSync(process.execPath, [runner, "--child", manifest], {
    cwd: root, input: brief.pointer + "\n", timeout: 10000,
  });
  assert.equal(result.status, 0, String(result.stderr));
  const newline = result.stdout.indexOf(10);
  assert.equal(result.stdout.subarray(0, newline).toString().trimEnd(), "READY");
  assert.ok(result.stdout.subarray(newline + 1).equals(prompt), "agent stdin must contain the exact file bytes");
  assert.deepEqual(JSON.parse(await readFile(childExit, "utf8")), { attempt, code: 0 });
});

test("Windows handover reporting requires explicit verified Core identity and remains read-only", async () => {
  const { reportHerdr } = await import(new URL("release-train-supervisor/scripts/handover-write.mjs", skills));
  const coreId = "c".repeat(32), routed = [];
  const fixture = {
    platform: "win32", adapter: "core", terminal: "t11", cwd: "C:\\Pilot", coreId, coreVersion: "0.1.23",
    createdMs: 1, pid: 2, directoryId: "1:2",
    directoryIdentity: dir => ["C:\\Pilot", "c:\\Pilot"].includes(dir) ? "1:2" : "1:3",
    env: { HC_SCOPE: "local", HC_TERMINAL_ID: "t11", HC_TERMINAL_SOCKET: "fixture" },
    lookup(command) { assert.equal(command, "hc"); return "C:\\Tools\\hc.exe"; },
    run(bin, args, options) {
      assert.equal(bin, "C:\\Tools\\hc.exe");
      assert.deepEqual(options.stdio, ["ignore", "pipe", "pipe"]);
      routed.push(args);
      if (args[0] === "--version") return "hc 0.1.23\n";
      return JSON.stringify(args[0] === "server" ? { core: { id: coreId }, version: "0.1.23" } :
        { address: "t11", cwd: "c:\\Pilot", state: "live", created_ms: 1, pid: 2 });
    },
  };
  const readOnlyCommands = [["--version"], ["server", "status"], ["get", "t11", "--json"]];
  assert.deepEqual(reportHerdr({}, fixture), { herdr: "observed" });
  assert.deepEqual(routed.splice(0), readOnlyCommands);
  for (const mismatch of [{ cwd: "C:\\Other" }, { cwd: "C:\\pilot" }, { directoryIdentity: () => "1:3" }, { pid: 3 }]) {
    assert.equal(reportHerdr({}, { ...fixture, ...mismatch }).herdr, "unavailable");
    assert.deepEqual(routed.splice(0), readOnlyCommands);
  }
  const upgraded = { ...fixture, coreVersion: "0.1.24", run(bin, args) {
    routed.push(args);
    if (args[0] === "--version") return "hc 0.1.24\n";
    return JSON.stringify({ core: { id: coreId }, version: "0.1.24" });
  } };
  assert.match(reportHerdr({}, upgraded).herdrDiagnostic, /version is unqualified/);
  assert.deepEqual(routed.splice(0), []);
  const noLookup = () => assert.fail("route ambiguity must stop before discovery");
  assert.equal(reportHerdr({}, { ...fixture, adapter: undefined, lookup: noLookup }).herdr, "skipped");
  assert.deepEqual(routed.splice(0), []);
  assert.match(reportHerdr({}, { ...fixture, adapter: "standalone", lookup: noLookup }).herdrDiagnostic, /explicitly select Core/);
  assert.deepEqual(routed.splice(0), []);
  const standalone = { ...fixture, adapter: "standalone",
    env: { HERDR_ENV: "1", HERDR_PANE_ID: "w1:p1", HERDR_BIN_PATH: "C:\\Standalone\\herdr.exe" },
    lookup(command) { assert.equal(command, "C:\\Standalone\\herdr.exe"); return command; },
    run(bin, args) { routed.push(args); throw Object.assign(new Error("profile diagnostic"), {
      stderr: "Starship profile skipped in a dumb terminal", stdout: '{"error":{"code":"server_not_running"}}',
    }); } };
  assert.match(reportHerdr({}, standalone).herdrDiagnostic, /server_not_running.*explicitly select Core/);
  assert.deepEqual(routed.splice(0), [["agent", "get", "w1:p1"]]);
  assert.match(reportHerdr({}, { ...standalone, platform: "linux" }).herdrDiagnostic, /Restore the standalone Herdr attachment\.$/);
  assert.deepEqual(routed.splice(0), [["agent", "get", "w1:p1"]]);
  assert.match(reportHerdr({}, { ...standalone, env: { ...standalone.env, HERDR_BIN_PATH: "\\Tools\\herdr.exe" },
    lookup() { assert.fail("current-drive relative override must not resolve"); } }).herdrDiagnostic, /executable is unavailable/);
  assert.deepEqual(routed.splice(0), []);
  const reused = reportHerdr({}, { ...standalone, run(bin, args) {
    routed.push(args);
    return JSON.stringify({ result: { agent: { pane_id: "w1:p1", terminal_id: "replacement", agent: "codex" } } });
  } });
  assert.equal(reused.herdr, "unavailable");
  assert.match(reused.herdrDiagnostic, /retained Windows Driver worktree binding/);
  assert.deepEqual(routed.splice(0), [["agent", "get", "w1:p1"]]);
});

async function repoPair(t, remote = "https://github.com/team/alpha.git") {
  const root = await scratch(t), vault = path.join(root, "vault"), repo = path.join(root, "repo");
  for (const dir of [vault, repo]) {
    await mkdir(dir);
    gitIn(dir, "init", "-qb", "main");
  }
  gitIn(repo, "remote", "add", "origin", remote);
  return { root, vault, repo };
}

function stagedBinding(error) {
  return String(error.stderr ?? error.message).match(/Merge the proposed binding from "([^\r\n]+)", then rerun/)?.[1];
}

test("doctor skips gh offline and reports requested authentication results", async (t) => {
  const { vault } = await repoPair(t);
  const { initVault } = await loadWiki("scaffold");
  const { doctor } = await loadWiki("wiki");
  boot(initVault, vault);
  const original = childProcess.spawnSync;
  const calls = [];
  let reply = { status: 0 };
  childProcess.spawnSync = (command, args, options) => {
    if (command !== "gh") return original(command, args, options);
    calls.push(args);
    return reply;
  };
  syncBuiltinESMExports();
  try {
    const check = (online) => doctor(vault, { online }).checks.find(({ name }) => name === "gh");
    assert.deepEqual(check(false), { name: "gh", status: "skip", message: "Skipped offline. Use --online to check GitHub authentication." });
    assert.deepEqual(calls, []);
    assert.equal(check(true).status, "ok");
    reply = { status: 1, stderr: "github.com\r\nLogin expired" };
    assert.deepEqual(check(true), { name: "gh", status: "warn",
      message: "gh unavailable or unauthenticated (github.com). Run gh auth status for details." });
    reply = { error: new Error("gh executable missing") };
    assert.match(check(true).message, /gh executable missing/);
    assert.deepEqual(calls, Array.from({ length: 3 }, () => ["auth", "status"]));
  } finally {
    childProcess.spawnSync = original;
    syncBuiltinESMExports();
  }
  for (const command of ["doctor", "reconcile"]) {
    assert.match(run(process.execPath, [wikiCli, command, "--help"]),
      new RegExp(`^  node scripts/wiki\\.mjs ${command} .+\\[--online\\]`, "m"));
  }
});

test("offline doctor does not fetch a missing promised baseline blob", async (t) => {
  const { root, vault } = await repoPair(t);
  const { initVault } = await loadWiki("scaffold");
  const { doctor } = await loadWiki("wiki");
  boot(initVault, vault);
  const baseline = "_meta/baseline/1.json";
  gitIn(vault, "add", "--", baseline);
  commitFixture(vault);
  const oid = gitIn(vault, "rev-parse", `HEAD:${baseline}`);
  gitIn(vault, "config", "extensions.partialClone", "origin");
  gitIn(vault, "config", "remote.origin.promisor", "true");
  gitIn(vault, "config", "remote.origin.url", path.join(root, "unavailable-promisor"));
  await rm(path.join(vault, ".git", "objects", oid.slice(0, 2), oid.slice(2)));
  const controlTrace = path.join(root, "control.trace");
  assert.throws(() => run("git", ["-C", vault, "cat-file", "blob", oid], {
    env: { ...process.env, GIT_NO_LAZY_FETCH: "0", GIT_ALLOW_PROTOCOL: "file", GIT_TRACE: controlTrace },
  }));
  assert.match(await readFile(controlTrace, "utf8"), /git fetch\b/);

  const trace = path.join(root, "doctor.trace");
  const original = childProcess.spawnSync;
  childProcess.spawnSync = (command, args, options) => command === "git" ?
    original(command, args, { ...options, env: { ...options.env, GIT_TRACE: trace } }) : original(command, args, options);
  syncBuiltinESMExports();
  try {
    const result = doctor(vault);
    assert.equal(result.ok, false);
    assert.match(result.checks.find(({ name }) => name === "baseline").message, /Tracked baseline evidence unavailable/);
  } finally {
    childProcess.spawnSync = original;
    syncBuiltinESMExports();
  }
  const observed = await readFile(trace, "utf8");
  assert.match(observed, /git cat-file blob/);
  assert.doesNotMatch(observed, /git fetch\b/);
});

function emulateWindowsAliases(spellings) {
  const native = fs.realpathSync.native, stat = fs.statSync, lstat = fs.lstatSync;
  const mapped = (name) => spellings.get(path.normalize(name)) ?? name;
  fs.realpathSync.native = (name, ...args) => native(mapped(name), ...args);
  fs.statSync = (name, ...args) => stat(mapped(name), ...args);
  fs.lstatSync = (name, ...args) => lstat(mapped(name), ...args);
  syncBuiltinESMExports();
  return () => {
    fs.realpathSync.native = native;
    fs.statSync = stat;
    fs.lstatSync = lstat;
    syncBuiltinESMExports();
  };
}

test("Windows checkout aliases preserve registration and custody", { skip: process.platform !== "win32" }, async (t) => {
  const root = await scratch(t);
  const vault = path.join(root, "Delivery Vault"), repo = path.join(root, "Delivery Repository");
  for (const directory of [vault, repo]) {
    await mkdir(directory);
    gitIn(directory, "init", "-q");
    gitIn(directory, "remote", "add", "origin", "https://github.com/team/alpha.git");
  }
  const shortPath = (directory) => run("cmd.exe", ["/d", "/c", "for %I in (.) do @echo %~sI"], { cwd: directory });
  let shortRepo = shortPath(repo), shortVault = shortPath(vault);
  if ([shortRepo, shortVault].some((directory) => !path.basename(directory).includes("~"))) {
    t.diagnostic("Native 8.3 aliases are unavailable. Exercising both spellings with controlled native realpath results.");
    shortRepo = path.join(root, "DELIXX~1");
    shortVault = path.join(root, "DELIXX~2");
    await mkdir(shortRepo);
    await mkdir(shortVault);
    t.after(emulateWindowsAliases(new Map([[shortRepo, repo], [shortVault, vault]])));
  }
  const { initVault, addProject, boundRepositoryState } = await loadWiki("scaffold");
  boot(initVault, vault);
  assert.equal(boundRepositoryState(shortRepo, "team/alpha"), "verified");
  assert.equal(boundRepositoryState(shortRepo, "team/other"), "repository identity mismatch");
  const nested = path.join(repo, "nested");
  await mkdir(nested);
  assert.equal(boundRepositoryState(nested, "team/alpha"), "checkout identity unavailable");
  const junction = path.join(root, "junction");
  await symlink(repo, junction, "junction");
  assert.equal(boundRepositoryState(junction, "team/alpha"), "unsafe checkout path");

  const original = childProcess.spawnSync;
  let reportedTop = shortRepo;
  childProcess.spawnSync = (command, args, options) => command === "git" && args.includes("--show-toplevel") ?
    { status: 0, stdout: reportedTop + "\n", stderr: "" } : original(command, args, options);
  syncBuiltinESMExports();
  try {
    assert.equal(boundRepositoryState(repo, "team/alpha"), "verified");
    reportedTop = junction;
    assert.equal(boundRepositoryState(repo, "team/alpha"), "unsafe checkout path");
  } finally {
    childProcess.spawnSync = original;
    syncBuiltinESMExports();
  }
  const options = { project: "alpha", repository: "team/alpha", confirm: true };
  assert.throws(() => addProject(vault, { ...options, repositoryRoot: shortVault }), /roots must differ/);
  await registerProject(root, vault, () => addProject(vault, { ...options, repositoryRoot: repo }));
  const originalNote = await readFile(path.join(vault, privateNote));
  assert.equal((await loadWiki("scaffold")).readBindings(originalNote.toString("utf8"))[0].repository_root, repo);
  assert.deepEqual(addProject(vault, { ...options, repositoryRoot: shortRepo }).changes, []);
  assert.deepEqual(await readFile(path.join(vault, privateNote)), originalNote);
  const aliasNote = Buffer.from(originalNote.toString("utf8").replace(JSON.stringify(repo), JSON.stringify(shortRepo)));
  assert.notDeepEqual(aliasNote, originalNote);
  await writeFile(path.join(vault, privateNote), aliasNote);
  assert.deepEqual(addProject(vault, { ...options, repositoryRoot: repo }).changes, []);
  assert.deepEqual(await readFile(path.join(vault, privateNote)), aliasNote);

  const invalidRoot = path.join(root, "bad" + String.fromCharCode(96) + "checkout");
  const invalidAlias = path.join(root, "BADPAT~1");
  await mkdir(invalidRoot);
  await mkdir(invalidAlias);
  gitIn(invalidRoot, "init", "-q");
  gitIn(invalidRoot, "remote", "add", "origin", "https://github.com/team/alpha.git");
  const restore = emulateWindowsAliases(new Map([[invalidAlias, invalidRoot]]));
  try {
    assert.throws(() => addProject(vault, { ...options, repositoryRoot: invalidAlias }), /repository root/i);
    assert.deepEqual(await readFile(path.join(vault, privateNote)), aliasNote);
  } finally {
    restore();
  }
});

test("Windows checkout verification refuses a mounted volume under either path spelling", { skip: process.platform !== "win32" }, async (t) => {
  const { root, repo } = await repoPair(t);
  const mount = path.join(root, "mounted"), checkout = path.join(mount, "checkout");
  await mkdir(checkout, { recursive: true });
  gitIn(checkout, "init", "-q");
  gitIn(checkout, "remote", "add", "origin", "https://github.com/team/alpha.git");
  const { boundRepositoryState } = await loadWiki("scaffold");
  const nativeStat = fs.statSync, spawnSync = childProcess.spawnSync;
  const volume = nativeStat(path.parse(root).root, { bigint: true });
  let newDevice = true;
  fs.statSync = (name, options) => {
    const observed = nativeStat(name, options);
    if (path.normalize(name) === mount && options?.bigint) {
      if (newDevice) observed.dev = volume.dev + 1n;
      else observed.ino = volume.ino;
    }
    return observed;
  };
  syncBuiltinESMExports();
  try {
    assert.equal(fs.lstatSync(mount).isSymbolicLink(), false);
    assert.equal(fs.realpathSync.native(checkout), checkout);
    assert.equal(boundRepositoryState(checkout, "team/alpha"), "unsafe checkout path");
    newDevice = false;
    assert.equal(boundRepositoryState(checkout, "team/alpha"), "unsafe checkout path");
    childProcess.spawnSync = (command, args, options) => command === "git" && args.includes("--show-toplevel") ?
      { status: 0, stdout: checkout + "\n", stderr: "" } : spawnSync(command, args, options);
    syncBuiltinESMExports();
    assert.equal(boundRepositoryState(repo, "team/alpha"), "unsafe checkout path");
  } finally {
    fs.statSync = nativeStat;
    childProcess.spawnSync = spawnSync;
    syncBuiltinESMExports();
  }
});

test("project registration rejects nested verified roots and allows siblings with the same prefix", async (t) => {
  const root = await scratch(t);
  const vault = path.join(root, "vault");
  const elsewhere = path.join(root, "vault-product");
  const nested = path.join(vault, "nested-repository");
  const childVault = path.join(elsewhere, "nested-vault");
  for (const dir of [vault, elsewhere, childVault]) {
    await mkdir(dir);
    gitIn(dir, "init", "-q");
    gitIn(dir, "remote", "add", "origin", "https://github.com/team/alpha.git");
  }
  const { initVault, addProject } = await loadWiki("scaffold");
  boot(initVault, vault);
  boot(initVault, childVault);
  const opts = { project: "alpha", repository: "team/alpha", confirm: true };
  assert.throws(() => addProject(childVault, { ...opts, repositoryRoot: elsewhere }), /cannot be nested/);
  await registerProject(root, vault, () => addProject(vault, { ...opts, repositoryRoot: elsewhere }));
  await mkdir(nested);
  gitIn(nested, "init", "-q");
  gitIn(nested, "remote", "add", "origin", "https://github.com/team/alpha.git");
  assert.throws(() => addProject(vault, { ...opts, repositoryRoot: nested }), /cannot be nested/);
});

async function registerProject(root, vault, apply) {
  const tmp = await realpath(await mkdtemp(path.join(root, "bindings-")));
  const local = path.join(vault, privateNote);
  const original = await readFile(local);
  const env = ["TMPDIR", "TMP", "TEMP"].map((key) => [key, process.env[key]]);
  let proposal;
  try {
    for (const [key] of env) process.env[key] = tmp;
    assert.throws(apply, (error) => Boolean(proposal = stagedBinding(error)));
  } finally {
    for (const [key, value] of env) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  assert.deepEqual(await readFile(local), original);
  assert.ok(path.isAbsolute(proposal));
  const relative = path.relative(tmp, await realpath(proposal));
  assert.ok(relative && !path.isAbsolute(relative) && relative.split(path.sep)[0] !== "..");
  assert.ok((await lstat(proposal)).isFile());
  await writeFile(local, await readFile(proposal));
  return apply();
}

test("starter runtime rejects unsafe inputs and accepts documented bindings", async (t) => {
  const { root, vault, repo } = await repoPair(t, "https://evil.example/team/alpha.git");
  commitFixture(repo);
  const { initVault, addProject, readBindings } = await loadWiki("scaffold");
  boot(initVault, vault);
  const wikiTrain = await read(vault, "projects/wiki/TRAIN.md");
  const { resumeLine } = await loadWiki("lib");
  assert.ok(wikiTrain.split("\n").includes(resumeLine("wiki")));
  assert.match(wikiTrain, /`\/release-train-supervisor wave-train <project>` or `\$release-train-supervisor wave-train <project>` for an eligible non-wiki project\./);
  const options = { project: "alpha", repository: "team/alpha", repositoryRoot: repo };
  assert.throws(() => addProject(vault, { ...options, confirm: true }), /identity/);
  gitIn(repo, "remote", "set-url", "origin", "git@github.com:team/alpha.git");
  await registerProject(root, vault, () => addProject(vault, { ...options, confirm: true }));
  const train = await read(vault, "projects/alpha/TRAIN.md");
  const templateGuidance = (await wiki("templates/release-train.md")).split("\n")
    .find((line) => line.startsWith("For a bounded train,"));
  assert.ok(templateGuidance);
  assert.ok(train.includes(templateGuidance.replaceAll("sample-widget", "alpha")));
  assert.match(train, /`\/release-train-supervisor wave-train alpha` or `\$release-train-supervisor wave-train alpha`/);
  assert.match(train, /Plain Supervisor resume stays manual\. This guidance grants no authority\./);
  const binding = `---\nprojects:\n  - repository: team/alpha\n    project_key: alpha\n    project_path: projects/alpha\n    repository_root: ${JSON.stringify(repo)}\n---\n\n# Private bindings\n`;
  assert.equal(readBindings(binding)[0].repository_root, repo);
  for (const host of ["null", "Null", "NULL", "~"]) {
    assert.throws(() => readBindings(binding.replace("    repository_root:", `    repository_host: ${host}\n    repository_root:`)), /Invalid private binding scalar/);
  }
  assert.throws(() => readBindings(binding.replace("    project_path:", "    project_key: duplicate\n    project_path:")), /Duplicate/);
  const annotated = binding.replace("  - repository: team/alpha\n    project_key: alpha", "  - project_key: alpha\n    repository: team/alpha") + "\nPrivate notes must survive.\n";
  await write(vault, "_meta/local.md", annotated);
  assert.deepEqual(addProject(vault, { ...options, confirm: true }).changes, []);
  assert.equal(await read(vault, "_meta/local.md"), annotated);
  assert.equal(await read(vault, "projects/alpha/TRAIN.md"), train);
  const beta = path.join(root, "beta$$$&");
  await mkdir(beta); run("git", ["init", "-qb", "main", beta]);
  commitFixture(beta);
  gitIn(beta, "remote", "add", "origin", "https://github.com/team/beta.git");
  await registerProject(root, vault, () => addProject(vault, { project: "beta", repository: "team/beta", repositoryRoot: beta, confirm: true }));
  assert.equal(readBindings(await read(vault, "_meta/local.md")).find((item) => item.project_key === "beta").repository_root, beta);
  assert.ok((await read(vault, "_meta/local.md")).endsWith("\n\n# Private bindings\n\nPrivate notes must survive.\n"));
  const invoke = (...args) => run(process.execPath, [wikiCli, ...args, "--root", vault]);
  assert.match(invoke("doctor"), /local:alpha:repo.*valid git checkout/);
  gitIn(vault, "add", "--all");
  commitFixture(vault);
  assert.doesNotThrow(() => invoke("reconcile"));
  assert.throws(() => invoke("brief-new", "--project", "alpha", "--slug", "one", "--title", "One", "--lane", "now"), /Later or Parked/);
  const id = await seedExistingBrief(vault, "alpha", "one", "One");
  const other = await seedExistingBrief(vault, "alpha", "two", "Two");
  const { reconcile } = await loadWiki("wiki");
  const before = reconcile(vault).messages.filter((line) => line.startsWith("alpha "));
  const privateContents = await read(vault, "_meta/local.md");
  await write(vault, "_meta/local.md", privateContents + `\nActive Worktree \`alpha\`: \`${beta}\`\n`);
  assert.deepEqual(reconcile(vault).messages.filter((line) => line.startsWith("alpha ")), before);

  const first = `projects/alpha/briefs/now/${id}.md`, second = `projects/alpha/briefs/now/${other}.md`;
  const projectFile = "projects/alpha/PROJECT.md", originalProject = await read(vault, projectFile);
  const template = (await wiki("templates/project-index.md")).replaceAll("example-org/sample-widget", "team/alpha").replaceAll("sample-widget", "alpha");
  await write(vault, projectFile, template);
  const { doctor } = await loadWiki("wiki");
  assert.equal(doctor(vault).checks.find((check) => check.name === "local:alpha:repo").status, "ok");
  assert.ok(reconcile(vault).messages.some((line) => line.startsWith("alpha reciprocal")));
  await write(vault, first, (await read(vault, first)).replace("lane: now", "scope_paths: docs, src/shared name.mjs\nlane: now"));
  await write(vault, second, (await read(vault, second)).replace("lane: now", "scope_paths: src/other\nlane: now"));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Invalid explicit brief scope/);
  await write(vault, first, (await read(vault, first)).replace("scope_paths: docs, src/shared name.mjs\n", ""));
  await write(vault, second, (await read(vault, second)).replace("scope_paths: src/other\n", ""));
  const templateProposal = path.join(repo, "openspec/changes", id);
  const templateOther = path.join(repo, "openspec/changes", other);
  await mkdir(templateProposal, { recursive: true }); await mkdir(templateOther, { recursive: true });
  await writeFile(path.join(templateProposal, "proposal.md"), `\`\`\`openspec-goal-contract\n{"scope":["shared/file.mjs"]}\n\`\`\`\n`);
  await writeFile(path.join(templateOther, "proposal.md"), `\`\`\`openspec-goal-contract\n{"scope":["shared/file.mjs"]}\n\`\`\`\n`);
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), (error) => /path_overlap/.test(error.stdout));
  await rm(templateProposal, { recursive: true }); await rm(templateOther, { recursive: true });
  const stale = path.join(root, "stale-worktree");
  gitIn(repo, "worktree", "add", "-q", "-b", `change/${id}`, stale);
  await rename(stale, `${stale}-moved`); await mkdir(stale);
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Stale worktree/);
  await rename(stale, `${stale}-replacement`); await rename(`${stale}-moved`, stale);
  gitIn(repo, "worktree", "remove", stale);
  await write(vault, projectFile, template.replace("project_key: alpha", "project_key: other"));
  assert.throws(() => doctor(vault), /Contradictory project identity/);
  await write(vault, projectFile, originalProject);

  await write(vault, first, (await read(vault, first)).replace("lane: now", "scope_paths: src/.., docs\nlane: now"));
  await write(vault, second, (await read(vault, second)).replace("lane: now", "scope_paths: src/secrets\nlane: now"));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Unsafe scope path/);
  await write(vault, first, (await read(vault, first)).replace("scope_paths: src/.., docs\n", ""));
  const proposal = path.join(repo, "openspec/changes", id);
  await mkdir(proposal, { recursive: true });
  await writeFile(path.join(proposal, "proposal.md"), '```openspec-goal-contract\n{"scope":["docs", "src/..", "src/secrets"]}\n```\n');
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Unsafe scope path/);
  await writeFile(path.join(proposal, "proposal.md"), '```openspec-goal-contract\n{"scope":["docs", "src/shared name.mjs"]}\n```\n');
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Invalid goal contract scope path/);
  await writeFile(path.join(proposal, "proposal.md"), '```openspec-goal-contract\n{invalid}\n```\n');
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Invalid goal contract JSON/);
  const contract = '```openspec-goal-contract\n{"scope":["docs"]}\n```\n';
  for (const extra of [contract, '```openspec-goal-contract\n{"scope":["src"]}\n', '```openspec-goal-contract extra\n```\n']) {
    await writeFile(path.join(proposal, "proposal.md"), contract + extra);
    assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /goal contract fence/);
  }
  await writeFile(path.join(proposal, "proposal.md"), '```openspec-goal-contract\n{"scope":["src/./secrets"]}\n```\n');
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other));
  if (process.platform !== "win32") {
    await rename(path.join(proposal, "proposal.md"), path.join(proposal, "proposal-original.md"));
    await symlink(path.join(proposal, "proposal-original.md"), path.join(proposal, "proposal.md"));
    assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Symbolic link/);
    await rm(path.join(proposal, "proposal.md"));
  }
  await writeFile(path.join(proposal, "proposal.md"), '```openspec-goal-contract\n{"scope":["docs"]}\n```\n');
  gitIn(vault, "add", "-f", "_meta/local.md");
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /private|tracked/i);
  gitIn(vault, "rm", "--cached", "-q", "_meta/local.md");
  gitIn(repo, "remote", "set-url", "origin", "https://github.com/team/wrong.git");
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Repository identity/);
  gitIn(repo, "remote", "set-url", "origin", "git@github.com:team/alpha.git");
  const savedBinding = await read(vault, "_meta/local.md");
  await write(vault, "_meta/local.md", savedBinding.replace("team/alpha", "team/wrong"));
  assert.throws(() => invoke("doctor"));
  assert.throws(() => invoke("reconcile"));
  await write(vault, "_meta/local.md", savedBinding);

  const ship = ["brief-ship", "--project", "alpha", "--change-id", id, "--summary", "Done", "--commit", "abc1234", "--dry-run"];
  assert.throws(() => invoke(...ship, "--date", "2026-02-31"), /valid YYYY-MM-DD/);
  assert.throws(() => invoke(...ship, "--change-id", `one-8${"0".repeat(25)}`), /Invalid --change-id/);
  await write(vault, first, (await read(vault, first)).replace("project: alpha", "project: other"));
  assert.throws(() => invoke(...ship, "--date", "2026-02-28"), /identity/);
  if (process.platform !== "win32") {
    const { readLaneBriefs, readShippedBriefs } = await loadWiki("wiki");
    const invalid = path.join(vault, "projects/alpha/briefs/now", "bad\\name.md");
    await writeFile(invalid, "---\ntype: brief\n---\n");
    assert.throws(() => readLaneBriefs(vault, "alpha", "now"), /Unsupported filename/);
    await rm(invalid);
    const invalidMonth = path.join(vault, "projects/alpha/briefs/shipped", "2026\\01");
    await mkdir(invalidMonth);
    assert.throws(() => readShippedBriefs(vault, "alpha"), /Unsupported filename/);
    await rm(invalidMonth, { recursive: true });
    const shippedMonth = path.join(vault, "projects/alpha/briefs/shipped/2026-01");
    await mkdir(shippedMonth);
    await writeFile(path.join(shippedMonth, "bad\\name.md"), "---\ntype: brief\n---\n");
    assert.throws(() => readShippedBriefs(vault, "alpha"), /Unsupported filename/);
  }
  const lane = path.join(vault, "projects/alpha/briefs/next"), outside = path.join(root, "outside");
  await mkdir(outside); await rename(lane, `${lane}-original`); await symlink(outside, lane, "junction");
  assert.throws(() => invoke("view", "--project", "alpha"), /Symbolic link/);
  const { ulidPattern } = await loadWiki("lib");
  assert.equal(ulidPattern.test(`7${"z".repeat(25)}`), true);
  assert.equal(ulidPattern.test(`8${"0".repeat(25)}`), false);
});

test("provider hosts and unborn checkouts are handled through project-add", async (t) => {
  const { root, vault, repo } = await repoPair(t, "https://git.example.test/team/alpha.git");
  const { initVault, readBindings, verifyBoundRepository } = await loadWiki("scaffold");
  boot(initVault, vault);
  const args = [wikiCli, "project-add", "--root", vault, "--project", "alpha", "--repository", "team/alpha", "--repository-root", repo, "--repository-host", "git.example.test", "--confirm"];
  assert.match(await registerProject(root, vault, () => run(process.execPath, args)), /checkout has no commits/);
  assert.match(run(process.execPath, args), /checkout has no commits/);
  assert.equal(readBindings(await read(vault, "_meta/local.md"))[0].repository_host, "git.example.test");
  assert.equal(verifyBoundRepository(repo, "team/alpha", "github.com"), false);
  assert.equal(verifyBoundRepository(repo, "team/alpha", "git.example.test"), true);
  const publicFiles = ["PROJECT.md", "TRAIN.md"].map((file) => `projects/alpha/${file}`);
  const customized = await Promise.all(publicFiles.map(async (file) => (await read(vault, file)) + "\nCustom notes.\n"));
  await Promise.all(publicFiles.map((file, index) => write(vault, file, customized[index])));
  const local = await read(vault, "_meta/local.md");
  await write(vault, "_meta/local.md", local.replace(",\"repository_host\":\"git.example.test\"", ""));
  await write(vault, publicFiles[0], customized[0].replaceAll("team/alpha", "team/contradictory"));
  assert.throws(() => run(process.execPath, args), /PROJECT.md disagrees/);
  await write(vault, publicFiles[0], customized[0]);
  const { addProject } = await loadWiki("scaffold");
  const migration = { project: "alpha", repository: "team/alpha", repositoryRoot: repo,
    repositoryHost: "git.example.test", confirm: true };
  assert.throws(() => addProject(vault, migration, {
    beforeLock: () => writeFileSync(path.join(vault, publicFiles[0]), customized[0].replaceAll("team/alpha", "team/contradictory")),
  }), /Scaffold source changed after read: projects\/alpha\/PROJECT.md/);
  assert.equal(await read(vault, privateNote), local.replace(",\"repository_host\":\"git.example.test\"", ""));
  await write(vault, publicFiles[0], customized[0]);
  assert.throws(() => addProject(vault, migration, {
    beforeReplacement: () => appendFileSync(path.join(vault, privateNote), "Edited during migration\n"),
  }), /Scaffold source changed after read: _meta\/local.md/);
  assert.match(await read(vault, privateNote), /Edited during migration/);
  assert.match(await registerProject(root, vault, () => run(process.execPath, args)), /checkout has no commits/);
  assert.equal(readBindings(await read(vault, "_meta/local.md"))[0].repository_host, "git.example.test");
  assert.deepEqual(await Promise.all(publicFiles.map((file) => read(vault, file))), customized);
  const otherRepo = path.join(root, "other");
  await mkdir(otherRepo);
  run("git", ["init", "-q", otherRepo]);
  gitIn(otherRepo, "remote", "add", "origin", "https://github.com/team/alpha.git");
  const options = { repository: "team/alpha", repositoryRoot: otherRepo, confirm: true };
  for (const repositoryHost of [null, "", "invalid host", "git.-example.test", "git.example-.test", `${"a".repeat(64)}.test`]) {
    assert.throws(() => addProject(vault, { ...options, project: "invalid", repositoryHost }), /Invalid repository host/);
    const invalid = { ...readBindings(await read(vault, privateNote))[0], repository_host: repositoryHost };
    assert.throws(() => readBindings(`---\nprojects: ${JSON.stringify([invalid])}\n---\n`), /Invalid repository host/);
  }
  await registerProject(root, vault, () => addProject(vault, { ...options, project: "other" }));
  assert.throws(() => addProject(vault, { ...options, project: "duplicate", repositoryHost: "github.com" }), /already bound/);
  const { reconcile } = await loadWiki("wiki");
  const queries = [];
  const result = reconcile(vault, { online: true, githubApi: (host, endpoint, paginate) => {
    queries.push([host, endpoint, paginate]);
    return [[]];
  } });
  assert.deepEqual(queries, Array.from({ length: 2 }, () => ["github.com", "repos/team/alpha/pulls?state=open&per_page=100", true]));
  assert.ok(result.messages.includes("alpha github verification pending (unsupported remote provider)"));
  gitIn(repo, "remote", "set-url", "origin", "https://github.com/team/alpha.git");
  assert.equal(verifyBoundRepository(repo, "team/alpha", "git.example.test"), false);
  assert.equal(verifyBoundRepository(repo,"Team/Alpha","github.com"),true);
  gitIn(repo,"remote","set-url","origin","https://git.example.test/Team/Alpha.git");
  assert.equal(verifyBoundRepository(repo,"Team/Alpha","git.example.test"),true);
  assert.equal(verifyBoundRepository(repo,"team/alpha","git.example.test"),false);
});

test("spec-only brief scopes remain comparable", async (t) => {
  const { root, vault, repo } = await repoPair(t);
  const { initVault, addProject } = await loadWiki("scaffold"); boot(initVault, vault);
  await registerProject(root, vault, () => addProject(vault, {project: "alpha", repository: "team/alpha", repositoryRoot: repo, confirm: true}));
  const invoke = (...args) => run(process.execPath, [wikiCli, ...args, "--root", vault]);
  const a = await seedExistingBrief(vault, "alpha", "one", "One");
  const b = await seedExistingBrief(vault, "alpha", "two", "Two");
  const first = `projects/alpha/briefs/now/${a}.md`, second = `projects/alpha/briefs/now/${b}.md`;
  await write(vault, first, (await read(vault, first)).replace("lane: now", "scope_paths: none\nscope_specs: shared\nlane: now"));
  await write(vault, second, (await read(vault, second)).replace("lane: now", "scope_paths: none\nscope_specs: shared\nlane: now"));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), (error) => /spec_overlap/.test(error.stdout));
  await write(vault, second, (await read(vault, second)).replace("scope_specs: shared", "scope_specs: other"));
  assert.match(invoke("overlap-check", "--project", "alpha", a, b), /overlap-check ok/);
  await write(vault, first, (await read(vault, first)).replace("scope_specs: shared", "scope_specs: billing/invoices"));
  const pathScope = (await read(vault, second)).replace("scope_paths: none", "scope_paths: openspec/specs/billing/invoices/spec.md");
  await write(vault, second, pathScope);
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), (error) => /path_overlap/.test(error.stdout));
  const withPunctuation = note(pathScope.replace("scope_paths: openspec/specs/billing/invoices/spec.md", "scope_paths: docs"));
  const { overlapCheck } = await loadWiki("wiki");
  for (const reference of ["openspec/specs/billing/invoices.", "openspec/specs/billing/invoices/",
    "[Requirements](openspec/specs/billing/invoices/spec.md#requirements)"]) {
    withPunctuation.body = `# Brief\n\n## Scope\n\nUpdate ${reference} and **openspec/specs/billing/taxes/spec.md**.\n`;
    await write(vault, second, markdown(withPunctuation));
    const compared = overlapCheck(vault, { project: "alpha", changeIds: [a, b] });
    assert.deepEqual(compared.briefs[1].specs, ["billing/invoices", "billing/taxes", "other"]);
    assert.ok(compared.conflicts.some(({ type }) => type === "spec_overlap"));
  }
  const projectFile = "projects/alpha/PROJECT.md";
  const project = await read(vault, projectFile);
  await rm(path.join(vault, projectFile));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), /Missing or invalid PROJECT.md/);
  await write(vault, projectFile, project.replace(/^(repo|repository):.*\n/gm, ""));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), /disagrees with private binding/);
  await write(vault, projectFile, project);
  await write(vault, second, pathScope.replace("scope_paths: openspec/specs/billing/invoices/spec.md", "scope_paths: none"));
  await write(vault, second, (await read(vault, second)).replace("scope_paths: none", "scope_paths: none, docs"));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), /Invalid explicit brief scope/);
});

test("operator scoping preserves safety and compares same-ref fork PRs at pinned revisions", async (t) => {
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

test("online overlap requires resolvable scope and unique claims across all selected briefs",async(t)=>{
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

test("unscoped reconciliation keeps an identified unrelated worktree separate from a missing brief",async(t)=>{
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

test("wiki readiness lint checks scope and reports missing dependencies offline", async (t) => {
  const { root, vault, repo } = await repoPair(t);
  const { initVault, addProject } = await loadWiki("scaffold");
  const { doctor } = await loadWiki("wiki");
  const { planWave } = await loadWiki("wiki-wave");
  boot(initVault, vault);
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

test("portable wiki paths, hygiene and move retry preserve custody", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { assertUnlinkedPath, sameNativePath, moveFile } = await loadWiki("lib");
  const { checkVault } = await loadWiki("wiki-check");
  assert.equal(sameNativePath("C:/Workspace/checkout", "c:\\Workspace\\checkout", path.win32), true);
  assert.equal(sameNativePath("C:/Workspace/checkout", "D:/Workspace/checkout", path.win32), false);
  assert.equal(sameNativePath("C:/Workspace/checkout", "c:/workspace/checkout", path.win32), false);
  const inspected=[];
  assert.throws(()=>assertUnlinkedPath("c:/Sibling/checkout",path.win32,(file)=>{
    inspected.push(file);return {isSymbolicLink:()=>file.endsWith("Sibling")};
  }),{code:"WIKI_SYMLINK"});
  assert.equal(inspected.length,2);
  assert.match(inspected[1],/Sibling$/);
  const source = path.join(root, "source.md");
  const destination = path.join(root, "destination.md");
  await writeFile(source,"Original source\n");
  await write(root,"prose.md","client/home/settings client/Users/settings client/mnt/c/settings\n");
  await write(root,"absolute.md","/home/example /Users/example /mnt/c/example\n");
  const pathRules=new Set(["home-path","users-path","mount-path"]);
  const findings=checkVault(root).filter(({rule})=>pathRules.has(rule));
  assert.equal(findings.filter(({file})=>file==="prose.md").length,0);
  assert.deepEqual(new Set(findings.filter(({file})=>file==="absolute.md").map(({rule})=>rule)),pathRules);
  const denied = Object.assign(new Error("locked"), { code: "EPERM" });
  let attempts = 0;
  assert.throws(() => moveFile(root, source, destination, { platform: "win32", sleepImpl() {},
    renameImpl() { attempts++; throw denied; } }), { code: "EPERM" });
  assert.equal(attempts, 6);
  assert.equal(await exists(source), true);
  assert.equal(await exists(destination), false);
  moveFile(root, source, destination, { platform: "win32", sleepImpl() {},
    renameImpl(from, to) { if (attempts++ === 6) throw denied; fs.renameSync(from, to); } });
  assert.equal(await exists(source), false);
  assert.equal(await exists(destination), true);

  await writeFile(source,"Original source\n");
  await rm(destination);
  const replacement=path.join(root,"replacement.md");
  await writeFile(replacement,"Replacement content\n");
  assert.throws(()=>moveFile(root,source,destination,{
    platform:"win32",
    renameImpl(){throw denied;},
    sleepImpl(){fs.renameSync(replacement,source);},
  }),/Brief source identity or content changed/);
  assert.equal(await readFile(source,"utf8"),"Replacement content\n");
  assert.equal(await exists(destination),false);
});

test("parallel wiki lane commits rebase disjoint moves and shipments with stale brief detection", async (t) => {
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
  gitIn(root,"clone","--bare",vault,upstream);
  await protectClaimFixture(upstream);
  const first = path.join(root, "first");
  const second = path.join(root, "second");
  gitIn(root,"clone",upstream,first);
  gitIn(root,"clone",upstream,second);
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

async function waveFixture(t) {
  const { root, vault: primary, repo } = await repoPair(t);
  gitIn(repo, "symbolic-ref", "HEAD", "refs/heads/main");
  gitIn(primary, "symbolic-ref", "HEAD", "refs/heads/main");
  commitFixture(repo);
  const { initVault, addProject } = await loadWiki("scaffold");
  boot(initVault, primary);
  await registerProject(root, primary, () => addProject(primary, {
    project: "alpha", repository: "team/alpha", repositoryRoot: repo, confirm: true,
  }));
  gitIn(primary, "add", "--all");
  commitFixture(primary);
  const vault = path.join(root, "linked-wiki");
  gitIn(primary, "worktree", "add", "-qb", "wave-fixture", vault);
  const cli = path.join(vault, "scripts/wiki.mjs");
  const invoke = (...args) => run(process.execPath, [cli, "--root", vault, ...args]);
  const id = (slug) => `${slug}-01arz3ndektsv4rrffq69g5fav`;
  const put = async (slug, props = {}, placement = {}) => {
    const { project = "alpha", lane = "next", body = "# Test brief\n" } = placement;
    const changeId = id(slug);
    const file = `projects/${project}/briefs/${lane}/${changeId}.md`;
    await mkdir(path.dirname(path.join(vault, file)), { recursive: true });
    await write(vault, file, markdown({
      data: { type: "brief", project, slug, change_id: changeId, lane, status: "ready",
        updated: date, depends_on: "none", scope_paths: `src/${slug}.mjs`, ...props },
      body,
    }));
    return changeId;
  };
  const plan = (...args) => JSON.parse(invoke("wave-plan", "--json", ...args));
  return { root, vault, primary, repo, cli, invoke, put, plan, id };
}

const recommendedIds = (plan) => plan.recommendation.briefs.map(({ changeId }) => changeId);
const blockersFor = (plan, changeId) => plan.excluded.find(({ brief }) => brief.changeId === changeId)?.blockers ?? [];

test("wiki and Supervisor ship identical private record I/O", async () => {
  const scripts = ["wiki-delivery-sync", "release-train-supervisor"].map((name) =>
    readFile(new URL(`${name}/scripts/record-io.mjs`, skills)));
  const [wikiBytes, supervisorBytes] = await Promise.all(scripts);
  assert.deepEqual(wikiBytes, supervisorBytes);
});

test("wiki CLI recognizes both shipment SHA forms with a scoped commit", async (t) => {
  const { vault, invoke, put } = await waveFixture(t);
  const id = await put("shipment", {}, { lane: "now" });
  const args = ["brief-ship", "--project", "alpha", "--change-id", id, "--summary", "Ship fixture"];
  for (const shaFlag of ["--shipped-commit", "--commit"]) {
    assert.throws(() => invoke(...args, shaFlag, "a".repeat(40), "--commit"), /existing staged, unstaged, untracked/);
  }
  assert.throws(() => invoke("log-new", "--project", "alpha", "--slug", "fixture", "--title", "brief-ship",
    "--summary", "Record fixture", "--commit=abc1234"), /does not take an argument/);
  assert.match(gitIn(vault, "status", "--porcelain"), /shipment/);
});

test("wiki log commits stay path-scoped and roll back strict validation failures", async (t) => {
  const { vault, primary, invoke } = await waveFixture(t);
  gitIn(vault, "config", "user.name", "Wiki Fixture");
  gitIn(vault, "config", "user.email", "wiki@example.com");
  await write(vault, "unrelated.md", "Already staged\n");
  gitIn(vault, "add", "--", "unrelated.md");
  await write(vault, "unrelated.md", "Unstaged follow-up\n");
  const pending = gitIn(vault, "status", "--porcelain");
  const staged = gitIn(vault, "show", ":unrelated.md");
  invoke("log-new", "--project", "wiki", "--slug", "checked", "--summary", "Completed a check", "--date", date, "--commit", "--message", "docs: record a check");
  assert.equal(gitIn(vault, "log", "-1", "--format=%s"), "docs: record a check");
  assert.equal(gitIn(vault, "show", "--format=", "--name-only", "HEAD"), "logs/2026-01/2026-01-12-checked.md");
  const last = gitIn(vault, "rev-parse", "HEAD");
  assert.throws(() => invoke("log-new", "--project", "wiki", "--slug", "bad",
    "--summary", "local path /home/example/file", "--date", date, "--commit"), /Strict wiki-check rejected/);
  assert.equal(gitIn(vault, "rev-parse", "HEAD"), last);
  assert.equal(await exists(path.join(vault, "logs/2026-01/2026-01-12-bad.md")), false);
  assert.equal(gitIn(vault, "status", "--porcelain"), pending);
  assert.equal(gitIn(vault, "show", ":unrelated.md"), staged);
  assert.equal(await read(vault, "unrelated.md"), "Unstaged follow-up\n");
  assert.equal(gitIn(primary, "status", "--porcelain"), "");
});

test("linked wiki surfaces private runtime state and gates on both primary checkouts", async (t) => {
  const { root, vault, primary, repo, invoke, put, plan } = await waveFixture(t);
  gitIn(primary, "config", "extensions.worktreeConfig", "true");
  const id = await put("runtime", {}, { lane: "now" });
  const linkedProduct = path.join(root, "linked-product");
  gitIn(repo, "worktree", "add", "-qb", `change/${id}`, linkedProduct);
  const records = path.join(root, "records");
  await mkdir(records, { mode: 0o700 });
  privateFixtureDirectory(records);
  const args = ["--project", "alpha", "--change-id", id, "--records-root", records];
  const liveHead = gitIn(linkedProduct, "rev-parse", "HEAD");
  const state = { worktree_head: liveHead, prs: "7", checks: "verify running", next_action: "Read original check result" };
  const snapshot = gitIn(vault, "status", "--porcelain");
  const cli = path.join(vault, "scripts/wiki.mjs");
  run(process.execPath, [cli, "--root", vault, "runtime-state", ...args], {
    input: JSON.stringify(state), stdio: ["pipe", "pipe", "pipe"],
    env: { ...process.env, LANG: "de_DE.UTF-8", LC_ALL: "de_DE.UTF-8" },
  });
  assert.throws(() => invoke("view", "--project", "alpha", "--records-root", "records"), /must be an absolute path/);
  assert.deepEqual(JSON.parse(await read(records, `changes/${id}/runtime-state.json`)).state, state);
  assert.match(invoke("view", "--project", "alpha", "--records-root", records), /verify running/);
  const report = JSON.parse(invoke("reconcile", "--change-id", id, "--records-root", records, "--json"));
  assert.deepEqual(report.runtime[id], state);
  assert.equal(report.drift, false);
  const { reconcile } = await loadWiki("wiki");
  const repository = { full_name: "team/alpha", html_url: "https://github.com/team/alpha" };
  const pull = { number: 7, state: "open", html_url: `${repository.html_url}/pull/7`,
    head: { ref: `change/${id}`, sha: liveHead, repo: repository }, base: { ref: "main", sha: liveHead, repo: repository } };
  const remote = reconcile(vault, { changeId: id, recordsRoot: records, online: true, githubApi(host, endpoint) {
    assert.equal(host, "github.com");
    if (endpoint === "repos/team/alpha/pulls?state=open&per_page=100") return [[pull]];
    if (endpoint === "repos/team/alpha/pulls/7") return pull;
    assert.fail(endpoint);
  } });
  assert.equal(remote.online, "verified");
  assert.equal(remote.drift, false);
  assert.ok(remote.messages.some((message) => message.includes(`live PR #7 ${id}: ${liveHead}`)));
  assert.equal(gitIn(vault, "status", "--porcelain"), snapshot);
  const doctor = JSON.parse(invoke("doctor", "--json"));
  assert.ok(doctor.checks.some(({ name, status }) => name === "local:alpha:repo" && status === "ok"));
  const alias = path.join(root, "workspace-alias");
  await symlink(root, alias, process.platform === "win32" ? "junction" : "dir");
  const aliasedVault = path.join(alias, path.basename(vault));
  const aliasReport = JSON.parse(run(process.execPath, [cli, "--root", aliasedVault, "reconcile", "--change-id", id, "--json"]));
  assert.equal(aliasReport.drift, false);
  assert.throws(() => invoke("view", "--project", "alpha", "--records-root", path.join(alias, "records")), /must use its canonical path/);
  gitIn(repo, "branch", "-m", "trunk");
  gitIn(repo, "update-ref", "refs/remotes/origin/trunk", liveHead);
  gitIn(repo, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/trunk");
  assert.doesNotThrow(() => plan("--project", "alpha"));
  assert.match(invoke("reconcile", "--change-id", id), /reconcile ok \(alpha trunk /);
  await write(primary, "dirty.md", "dirty wiki primary");
  assert.throws(() => plan("--project", "alpha"), /Wiki primary checkout dirty/);
  assert.throws(() => invoke("reconcile", "--change-id", id), (error) => /Wiki primary checkout dirty/.test(error.stdout));
  await rm(path.join(primary, "dirty.md"));
  await write(repo, "dirty.md", "dirty product primary");
  assert.throws(() => plan("--project", "alpha"), /alpha primary checkout dirty/);
  await rm(path.join(repo, "dirty.md"));
  await rename(linkedProduct, path.join(root, "unregistered-product"));
  assert.throws(() => plan("--project", "alpha"), /alpha stale or orphaned worktree registration/);
});

testWaveTrain({
  async loadWiki(script) {
    const module = await loadWiki(script);
    return script === "scaffold" ? { ...module, initVault: (root) => boot(module.initVault, root) } : module;
  },
  waveFixture, recommendedIds, blockersFor,
});

test("wave-plan keeps a maximal safe wave alongside excluded overlap, with companions and limits", async (t) => {
  const { vault, invoke, put, plan } = await waveFixture(t);
  const a = await put("a", { priority: 8, scope_paths: "src/one, README.md" });
  const b = await put("b", { priority: 4, scope_paths: "src/two, README.md", updated: "2026-03-02" });
  const c = await put("c", { priority: 5, scope_paths: "src/one/sub.mjs" });
  const d = await put("d", { priority: 4, scope_paths: "src/three", updated: "2026-03-01" });
  const projectFile = "projects/alpha/PROJECT.md";
  const project = note(await read(vault, projectFile));
  project.data.parallel_companions = "README.md";
  project.body += "\n## Parallelism & Conflict Playbook\n\nReconcile README.md on rebase.\n";
  await write(vault, projectFile, markdown(project));
  const observation = await put("wiki-note", {}, { project: "wiki", lane: "later" });
  const alreadyShipped = await put("already-shipped", {}, { project: "wiki", lane: "later" });
  await put("already-shipped", { lane: "shipped", status: "shipped" }, { project: "wiki", lane: "shipped/2026-01" });
  await put("wiki-draft", { status: "brief" }, { project: "wiki", lane: "later" });
  await put("product-later", { priority: 20 }, { lane: "later" });
  const result = plan("--project", "alpha", "--emit-prompt");
  assert.deepEqual(result, plan("--project", "alpha", "--emit-prompt"));
  assert.deepEqual(recommendedIds(result), [a, b, d]);
  assert.equal(result.recommendation.mode, "parallel");
  assert.deepEqual(result.recommendation.sharedCompanions, ["README.md"]);
  assert.equal(result.topSingle.changeId, a);
  assert.ok(blockersFor(result, c).some(({ type }) => type === "path_overlap"));
  assert.deepEqual(result.observations.map(({ changeId }) => changeId), [observation]);
  assert.ok(result.observationDiagnostics.some(({ brief, detail }) => brief.changeId === alreadyShipped && /Duplicate.*shipped/.test(detail)));
  assert.match(result.prompt, /^1\. Recommended parallel wave — .*\/a-.*\/b-.*\/d-/m);
  assert.match(result.prompt, /^2\. Top single brief — alpha\/a-/m);
  assert.match(result.prompt, /^3\. Inspect or adjust the plan\./m);
  assert.match(result.prompt, /explicit confirmation.*phase grant/);
  const playbook = /Shared companions — README\.md.*Parallelism & Conflict Playbook in projects\/alpha\/PROJECT\.md/;
  assert.match(result.prompt, playbook);
  assert.equal(invoke("wave-plan", "--project", "alpha", "--emit-prompt"), result.prompt);
  assert.match(invoke("wave-plan"), playbook);
  assert.match(invoke("overlap-check", "--project", "alpha", a, b), /overlap-check ok/);

  const limited = plan("--max-drivers", "2");
  assert.deepEqual(recommendedIds(limited), [a, b]);
  assert.equal(blockersFor(limited, d)[0].type, "driver_limit");
  assert.deepEqual(recommendedIds(plan("--max-drivers", "1")), [a]);
  project.body = project.body.replace("Reconcile README.md", "Reconcile the shared file");
  await write(vault, projectFile, markdown(project));
  assert.match(blockersFor(plan(), a)[0].detail, /Missing playbook entries for: README.md/);
});

test("wave-plan finds a safe pair when the top single overlaps all other candidates", async (t) => {
  const { plan, put } = await waveFixture(t);
  const top = await put("top", { priority: 2, scope_paths: "src" });
  const b = await put("b", { priority: "unranked", updated: null });
  const a = await put("a", { updated: null });
  const result = plan();
  assert.equal(result.topSingle.changeId, top);
  assert.deepEqual(recommendedIds(result), [a, b]);
  assert.equal(blockersFor(result, top).length, 2);
});

test("wave-plan verifies prerequisites, rejects cycles and ambiguous identities, and reports empty targets", async (t) => {
  const { vault, plan, put, id } = await waveFixture(t);
  const empty = plan("--emit-prompt");
  assert.equal(empty.recommendation.mode, "empty");
  assert.match(empty.recommendation.reason, /next lane is empty/i);
  assert.equal(empty.topSingle, null);
  assert.match(empty.prompt, /^3\. Inspect/m);
  assert.doesNotMatch(empty.prompt, /^[12]\./m);
  const first = await put("first", { depends_on: id("second") });
  const second = await put("second", { depends_on: id("first") });
  const self = await put("self", { depends_on: id("self") });
  const unknown = await put("unknown", { depends_on: id("missing") });
  const linkBody = (project) => `## Dependencies\n- [[projects/${project}/briefs/shipped/2026-01/${id("missing")}.md]]\n`;
  const linked = await put("linked", {}, { body: linkBody("alpha") });
  const foreign = await put("foreign", { depends_on: id("missing") }, { body: linkBody("other") });
  const mistyped = await put("mistyped", {}, { body: `## Prerequisites\n\n- [[${id("missing")}i|Typo]]\n` });
  const suffixed = await put("suffixed", {}, { body: `## Dependencies\n\n- [[path/${id("missing")}-draft.md#Scope]]\n` });
  const bad = await put("bad", { depends_on: "not-an-id" });
  const invalid = await put("invalid", { scope_paths: "../private" });
  const closed = await put("closed", { status: "blocked" });
  const duplicate = await put("duplicate");
  await put("duplicate", {}, { lane: "parked" });
  const identity = await put("moved", { project: "different" });
  const wrongType = await put("an-activity", { type: "log-entry" });
  const allBlocked = plan("--emit-prompt");
  assert.deepEqual(recommendedIds(allBlocked), []);
  assert.match(allBlocked.recommendation.reason, /all next briefs are blocked/i);
  assert.doesNotMatch(allBlocked.prompt, /^[12]\./m);
  assert.match(blockersFor(allBlocked, first)[0].detail, new RegExp(second));
  assert.match(blockersFor(allBlocked, second)[0].detail, new RegExp(first));
  assert.equal(blockersFor(allBlocked, self)[0].type, "self_dependency");
  assert.match(blockersFor(allBlocked, unknown)[0].detail, /no verified shipped brief/);
  assert.match(blockersFor(allBlocked, linked)[0].detail, /section "dependencies"/);
  assert.match(blockersFor(allBlocked, bad)[0].detail, /Invalid depends_on/);
  assert.match(blockersFor(allBlocked, invalid)[0].detail, /Unsafe scope path/);
  assert.equal(blockersFor(allBlocked, closed)[0].type, "brief_status");
  assert.match(blockersFor(allBlocked, duplicate)[0].detail, /Duplicate active brief/);
  assert.equal(blockersFor(allBlocked, identity)[0].type, "brief_identity");
  assert.match(blockersFor(allBlocked, wrongType)[0].detail, /type: brief/);
  assert.equal(blockersFor(allBlocked, mistyped)[0].type, "unresolved_prerequisite");
  assert.match(blockersFor(allBlocked, suffixed)[0].detail, /-draft\.md/);

  const shipped = { status: "shipped", lane: "shipped", shipped_date: date, shipped_commit: "a".repeat(40),
    receipt_sha256: "b".repeat(64), summary: "Shipped fixture prerequisite" };
  for (const [field, value] of [
    ["shipped_date", "2026-02-31"], ["shipped_commit", "pending"], ["receipt_sha256", "pending"],
    ["shipped_commit", null], ["receipt_sha256", null], ["type", "log-entry"],
  ]) {
    const lane = field === "shipped_date" ? "shipped/2026-02" : "shipped/2026-01";
    await put("missing", { ...shipped, [field]: value }, { lane });
    const invalidEvidence = plan();
    for (const dependent of [linked, unknown]) {
      assert.match(blockersFor(invalidEvidence, dependent)[0].detail, /no verified shipped brief/, field);
    }
    await rm(path.join(vault, "projects/alpha/briefs", lane, `${id("missing")}.md`));
  }
  await put("missing", { ...shipped, receipt_sha256: "none", shipped_commit: "abc1234" }, { lane: "shipped/2026-01" });
  assert.deepEqual(recommendedIds(plan()), [linked, unknown]);
  const shippedId = await put("missing", shipped, { lane: "shipped/2026-01" });
  const verified = plan();
  assert.deepEqual(recommendedIds(verified), [linked, unknown]);
  assert.equal(blockersFor(verified, suffixed)[0].type, "unresolved_prerequisite");
  assert.match(blockersFor(verified, foreign)[0].detail, /unresolved prerequisite link "projects\/other\//);
  await put("missing", { ...shipped, shipped_date: "2026-02-01" }, { lane: "shipped/2026-02" });
  assert.deepEqual(recommendedIds(plan()), []);
  await rm(path.join(vault, "projects/alpha/briefs/shipped/2026-02", `${shippedId}.md`));
  await put("missing", {}, { lane: "now" });
  assert.deepEqual(recommendedIds(plan()), []);
});

test("wave-plan explains incomplete metadata and overlap-only sequential fallback", async (t) => {
  const { plan, put, vault } = await waveFixture(t);
  const a = await put("a", { priority: 2 });
  const b = await put("b", { depends_on: null });
  const c = await put("c", { scope_paths: null });
  const result = plan("--emit-prompt");
  assert.deepEqual(recommendedIds(result), [a]);
  assert.equal(result.recommendation.mode, "sequential");
  assert.match(result.prompt, /missing depends_on/);
  assert.match(result.prompt, /no extractable scope/);
  assert.equal(blockersFor(result, b)[0].type, "missing_dependencies");
  assert.equal(blockersFor(result, c)[0].type, "unknown_scope");
  await put("b", { scope_paths: "src/a.mjs" });
  await rm(path.join(vault, "projects/alpha/briefs/next", `${c}.md`));
  const overlap = plan("--emit-prompt");
  assert.deepEqual(recommendedIds(overlap), [a]);
  assert.match(overlap.recommendation.reason, /No pair passed overlap-check/);
  assert.match(overlap.prompt, /src\/a.mjs.*overlaps/);
  const scope = "## Scope\n- `src/a.mjs`\n- `src/shared/*.mjs`\n";
  await put("b", { scope_paths: "src/shared/b.mjs" });
  await put("a", { priority: 2, scope_paths: null }, { body: scope });
  const unresolved = plan("--emit-prompt");
  assert.deepEqual(recommendedIds(unresolved), [a]);
  assert.equal(unresolved.recommendation.mode, "sequential");
  assert.match(unresolved.prompt, /unresolved scope token "src\/shared\/\*\.mjs"/);
  await put("a", { priority: 2, scope_paths: "src/a.mjs" }, { body: scope });
  assert.equal(plan().recommendation.mode, "parallel");
  await put("a", { priority: 2, scope_paths: "src/spec.md", scope_specs: "delivery-wiki" }, {
    body: "## Scope\n- `./src/spec.md`\n- `openspec/specs/delivery-wiki/spec.md#Purpose`\n",
  });
  assert.equal(plan().recommendation.mode, "parallel");
});

test("wave-plan is read-only across both roots in all output and error modes", async (t) => {
  const { root, vault, repo, cli, put } = await waveFixture(t);
  const a = await put("a", { github_issue: "https://github.com/team/alpha/issues/7" });
  const { preload, calls } = await setupProviderProbe(root);
  const invoke = (...args) => run(process.execPath, [...preload, cli, "--root", vault, ...args]);
  gitIn(vault, "add", "projects");
  const before = await Promise.all([snapshotFiles(vault), snapshotFiles(repo)]);
  assert.match(invoke("wave-plan"), new RegExp(a));
  assert.match(invoke("wave-plan", "--json"), new RegExp(a));
  assert.match(invoke("wave-plan", "--emit-prompt"), /Zero-Prompt Wave Decision Card/);
  assert.match(invoke("wave-plan", "--help"), /--max-drivers.*--json.*--emit-prompt/);
  assert.match(invoke("--help"), /wave-plan/);
  for (const limit of ["0", "-1", "2.5", "bad", "9007199254740992"]) {
    assert.throws(() => invoke("wave-plan", `--max-drivers=${limit}`), /positive safe integer/);
  }
  assert.throws(() => invoke("wave-plan", "--project", "missing"), /Unknown project/);
  assert.doesNotThrow(() => invoke("wave-plan", "--online"));
  assert.throws(() => invoke("wave-plan", "extra"), /takes no positional arguments/);
  for (const option of ["--emit-prompt", "--max-drivers=2"]) {
    assert.throws(() => invoke("brief-ship", "--project", "alpha", "--change-id", a, "--summary", "Fixture",
      "--commit", "abc1234", option), /is only supported by wave-plan/);
  }
  assert.deepEqual(await Promise.all([snapshotFiles(vault), snapshotFiles(repo)]), before);
  gitIn(repo, "remote", "set-url", "origin", "https://github.com/team/wrong.git");
  assert.throws(() => invoke("wave-plan", "--project", "alpha", "--json"), /primary checkout binding is missing or unverified/);
  assert.equal(await exists(calls), false, "planning makes no provider CLI calls");
});

test("Supervisor wave selection preserves the recommendation and gates all launches", async () => {
  const skill = await readFile(new URL("release-train-supervisor/SKILL.md", skills), "utf8");
  const [wave] = skill.split("## 2. Present a Zero-Prompt Wave Decision Card")[1].split("## 3.");
  assert.match(wave, /operator asks to plan the next wave, or when resuming with an empty[\s\S]*?wave-plan --project <name> --json/);
  assert.match(wave, /Keep a safe wave of A\s+and B when excluded C overlaps A/);
  assert.match(wave, /sequential recommendation and its\s+blocker when the planner reports sequential mode/);
  assert.match(wave, /next lane is empty or all entries are blocked[\s\S]*?only option 3 with no selectable dispatch\s+target/);
  assert.match(wave, /single digit selects an available option on the current card/);
  assert.match(wave, /read back the current lanes[\s\S]*?Obtain explicit confirmation and verify each\s+applicable phase grant before launch/);
  assert.match(wave, /either dispatch option, compare each selected brief with every active Driver's\s+`briefs\/now\/` brief in the same project using `overlap-check`/);
  assert.match(wave, /active scope cannot be verified,[\s\S]*?show the blockers and present a refreshed card/);
  assert.match(wave, /carry no dispatch or promotion authority/);
});

test("project registration rejects concurrent changes and releases its lock", async (t) => {
  const { root, vault, repo } = await repoPair(t, "https://github.com/team/race.git");
  const { initVault, addProject } = await loadWiki("scaffold");
  boot(initVault, vault);
  const opts = { project: "race", repository: "team/race", repositoryRoot: repo, confirm: true };
  assert.throws(() => addProject(vault, opts, { beforeLock: () => appendFileSync(path.join(vault, "_meta/local.md"), "concurrent edit\n") }), /changed after/);
  assert.match(await read(vault, "_meta/local.md"), /concurrent edit/);
  assert.ok(!await exists(path.join(vault, "projects/race/PROJECT.md")));
  assert.throws(() => addProject(vault, opts, { beforeLock: () => { const dir = path.join(vault, "projects/race"); mkdirSync(dir, { recursive: true }); writeFileSync(path.join(dir, "PROJECT.md"), "concurrent public edit\n"); } }), /changed after/);
  assert.equal(await read(vault, "projects/race/PROJECT.md"), "concurrent public edit\n");
  await rm(path.join(vault, "projects/race/PROJECT.md"));
  assert.throws(() => addProject(vault, opts, {
    beforeReplacement: () => appendFileSync(path.join(vault, privateNote), "Edited at replacement boundary\n"),
  }), /Scaffold source changed after read: _meta\/local.md/);
  assert.match(await read(vault, privateNote), /Edited at replacement boundary/);
  assert.equal(await exists(path.join(vault, "projects/race/PROJECT.md")), false);
  const ignores = await read(vault, ".gitignore");
  assert.throws(() => addProject(vault, opts, {
    beforeCreate: (name) => {
      if (name === "private-binding") writeFileSync(path.join(vault, ".gitignore"), "");
    },
  }), /Private note must be ignored and untracked/);
  assert.deepEqual(await readdir(path.join(vault, "_meta")), ["baseline", "local.md", "voice.md"]);
  await write(vault, ".gitignore", ignores);
  await registerProject(root, vault, () => addProject(vault, opts));
  assert.match(await read(vault, "_meta/local.md"), /concurrent edit/);
});

test("portable wiki frontmatter rejects duplicate identity keys", async () => {
  const { parseFrontmatter } = await loadWiki("lib");
  assert.throws(() => parseFrontmatter("---\nproject: one\nproject: two\n---\n"), /Duplicate frontmatter key/);
  assert.equal(parseFrontmatter("---\nproject: one\n---\n").data.project, "one");
});

test("portable wiki checker detects Windows AppData paths in public notes", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  await writeFile(path.join(root, "README.md"), "# Example\n\nAppData/Roaming/private-note\n");
  const { checkVault } = await loadWiki("wiki-check");
  assert.ok(checkVault(root).some((finding) => finding.rule === "appdata-path"));
});

test("hygiene fails closed for tracked POSIX backslash filenames", { skip: process.platform === "win32" }, async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  await writeFile(path.join(root, "private\\note.md"), "secret text\n");
  gitIn(root, "add", "--", "private\\note.md");
  const { checkVault } = await loadWiki("wiki-check");
  assert.ok(checkVault(root).some((item) => item.rule === "unsupported-filename"));
});

test("starter initialization previews without writes and preserves conflicting files", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { initVault } = await loadWiki("scaffold");
  const preview = initVault(root, { dryRun: true });
  assert.ok(preview.changes.some((item) => item.path === "README.md"));
  assert.ok(!await exists(path.join(root, "README.md")));
  await writeFile(path.join(root, "README.md"), "User content\n");
  assert.throws(() => initVault(root, { confirm: true }), /reconciliation/);
  assert.equal(await readFile(path.join(root, "README.md"), "utf8"), "User content\n");
});

test("starter vault initializes and registers two isolated repositories", async (t) => {
  const root = await scratch(t);
  const vault = path.join(root, "vault");
  await mkdir(vault);
  run("git", ["init", "-q", vault]);
  const { initVault, addProject, readBindings } = await loadWiki("scaffold");
  boot(initVault, vault);
  for (const project of ["alpha", "beta"]) {
    const repo = path.join(root, project);
    await mkdir(repo);
    run("git", ["init", "-q", repo]);
    gitIn(repo, "remote", "add", "origin", `https://github.com/team/${project}.git`);
    const options = { project, repository: `team/${project}`, repositoryRoot: repo };
    const preview = addProject(vault, { ...options, dryRun: true });
    assert.ok(preview.changes.length);
    await registerProject(root, vault, () => addProject(vault, { ...options, confirm: true }));
    assert.deepEqual(addProject(vault, options).changes, []);
  }
  assert.deepEqual(readBindings(await read(vault, "_meta/local.md")).map((entry) => entry.project_key), ["alpha", "beta"]);
  const { checkVault } = await loadWiki("wiki-check");
  assert.deepEqual(checkVault(vault), []);
});

test("starter refuses linked or tracked private paths and recognizes platform paths", async (t) => {
  const root = await scratch(t);
  const vault = path.join(root, "vault"), outside = path.join(root, "outside");
  await mkdir(vault); await mkdir(outside);
  run("git", ["init", "-q", vault]);
  await symlink(outside, path.join(vault, "_meta"), "junction");
  const { initVault, portableAbsolute } = await loadWiki("scaffold");
  assert.throws(() => boot(initVault, vault), /Unsafe path/);
  assert.ok(!await exists(path.join(outside, "local.md")));
  const trackedVault = path.join(root, "tracked-vault");
  await mkdir(path.join(trackedVault, "_meta"), { recursive: true });
  run("git", ["init", "-q", trackedVault]);
  await writeFile(path.join(trackedVault, "_meta/local.md"), "keep\n");
  gitIn(trackedVault, "add", "--", "_meta/local.md");
  assert.throws(() => initVault(trackedVault), /untracked/);
  assert.equal(await readFile(path.join(trackedVault, "_meta/local.md"), "utf8"), "keep\n");
  assert.equal(portableAbsolute("C:\\work\\project"), true);
  assert.equal(portableAbsolute("\\\\server\\share\\project"), true);
  assert.equal(portableAbsolute("relative/project"), false);
});

test("Windows rename retries are bounded and non-transient errors fail immediately", async () => {
  const { renameWithRetry } = await loadWiki("lib");
  let attempts = 0;
  renameWithRetry("from", "to", { platform: "win32", maxRetries: 2, sleepImpl: () => {},
    renameImpl: () => { if (++attempts < 3) throw Object.assign(new Error("busy"), { code: "EBUSY" }); } });
  assert.equal(attempts, 3);
  attempts = 0;
  assert.throws(() => renameWithRetry("from", "to", { platform: "win32", sleepImpl: () => {}, unlinkImpl: () => {},
    renameImpl: () => { attempts += 1; throw Object.assign(new Error("denied"), { code: "EINVAL" }); } }), /denied/);
  assert.equal(attempts, 1);
});

test("runtime upgrade preserves local data and rejects unowned changes", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { initVault, upgradeVault } = await loadWiki("scaffold");
  boot(initVault, root);
  const runtime = path.join(root, "scripts/lib.mjs");
  const manifestFile = path.join(root, "scripts/runtime-manifest.json");
  const previous = Buffer.from("// previous runtime\n");
  const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
  manifest["scripts/lib.mjs"] = digest(previous);
  await writeFile(runtime, previous);
  await writeFile(manifestFile, JSON.stringify(manifest));
  const preview = upgradeVault(root, { dryRun: true });
  assert.ok(preview.changes.some((item) => item.path === "scripts/lib.mjs"));
  assert.throws(() => upgradeVault(root), /Confirm/);
  const approval = { confirm: true, previewId: preview.previewId };
  const privateBefore = await read(root, "_meta/local.md");
  assert.throws(() => upgradeVault(root, approval, {
    beforeLock: () => appendFileSync(manifestFile, "\n"),
  }), /Scaffold source changed after read: scripts\/runtime-manifest.json/);
  assert.throws(() => upgradeVault(root, approval), /changed after preview/);
  await writeFile(manifestFile, JSON.stringify(manifest));
  assert.throws(() => upgradeVault(root, approval, {
    beforeLock: () => appendFileSync(runtime, "// changed before locking\n"),
  }), /Scaffold source changed after read: scripts\/lib.mjs/);
  await writeFile(runtime, previous);
  assert.throws(() => upgradeVault(root, approval, {
    beforeReplacement: () => writeFileSync(runtime, "// edited at mutation boundary\n"),
  }), /Atomic conditional replacement unavailable/);
  assert.equal(await readFile(runtime, "utf8"), "// edited at mutation boundary\n");
  assert.equal(await read(root, "_meta/local.md"), privateBefore);
  await writeFile(runtime, "// user change\n");
  assert.throws(() => upgradeVault(root, { confirm: true }), /Locally modified runtime/);
});

test("initializer rechecks collisions and uses exclusive creation", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { initVault } = await loadWiki("scaffold");
  const readme = path.join(root, "README.md");
  assert.throws(() => boot(initVault, root, {
    beforeLock: () => writeFileSync(readme, "Edited before locking\n"),
  }), /Vault changed after preview/);
  assert.equal(await readFile(readme, "utf8"), "Edited before locking\n");
  await rm(readme);
  assert.throws(() => boot(initVault, root, {
    beforeCreate: (name) => {
      if (name === "README.md") writeFileSync(readme, "Edited at creation\n");
    },
  }), /File changed at creation: README.md/);
  assert.equal(await readFile(readme, "utf8"), "Edited at creation\n");
});

test("initializer leaves Git configuration pending and rejects drift", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { initVault } = await loadWiki("scaffold");
  const preview = initVault(root, { dryRun: true });
  assert.match(preview.gitConfig, /pending/);
  assert.throws(() => initVault(root, { confirm: true, previewId: preview.previewId }, {
    beforeLock: () => gitIn(root, "config", "--local", "core.hooksPath", "custom-hooks"),
  }), /changed after preview/);
  assert.ok(!await exists(path.join(root, "README.md")));
  assert.equal(gitIn(root, "config", "--local", "core.hooksPath"), "custom-hooks");
});

test("scaffold lock release writes only through the original owner's descriptor", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { initVault } = await loadWiki("scaffold");
  const successor = path.join(root, ".git", "wiki-scaffold-generation-1");
  const owner = path.join(root, ".git", "original-owner-fixture");
  const { openSync } = fs;
  const open = t.mock.method(fs, "openSync", (file, ...args) => {
    if (file !== successor) return openSync(file, ...args);
    const fd = openSync(owner, ...args);
    fs.closeSync(openSync(successor, "wx"));
    return fd;
  });
  syncBuiltinESMExports();
  try {
    assert.throws(() => boot(initVault, root), /Scaffold lock ownership changed/);
  } finally {
    open.mock.restore();
    syncBuiltinESMExports();
  }
  assert.equal(await readFile(owner, "utf8"), "released\n");
  assert.equal(await readFile(successor, "utf8"), "");
  assert.throws(() => boot(initVault, root), /Scaffold lock is held/);
  assert.equal(await exists(path.join(root, "README.md")), false);
});

test("reconciliation and overlap inspect linked worktrees with an unborn primary", async (t) => {
  const { root, vault, repo } = await repoPair(t);
  const change = exampleId;
  const checkout = path.join(root, `alpha-${change}${process.platform === "win32" ? "" : " "}`);
  commitFixture(repo);
  gitIn(repo, "worktree", "add", "-qb", `change/${change}`, checkout);
  gitIn(repo, "symbolic-ref", "HEAD", "refs/heads/unborn");
  const { initVault, addProject } = await loadWiki("scaffold");
  const { overlapCheck, reconcile, gitAbsolutePath } = await loadWiki("wiki");
  boot(initVault, vault);
  await registerProject(root, vault, () => addProject(vault, { project: "alpha", repository: "team/alpha", repositoryRoot: repo, confirm: true }));
  const other = "other-01arz3ndektsv4rrffq69g5faw";
  const ids = [change, other];
  for (const id of ids) {
    await write(vault, `projects/alpha/briefs/now/${id}.md`, markdown({
      data: { type: "brief", project: "alpha", change_id: id, lane: "now",
        scope_paths: id, worktree_head: "a".repeat(40) }, body: "# Brief\n",
    }));
  }
  const status = reconcile(vault);
  assert.ok(status.messages.every((line) => !line.includes("stale linked worktree")));
  assert.ok(status.messages.some((line) => line.includes("checkout has no commits")));
  assert.ok(status.messages.some((line) => line.includes(change) && line.includes("worktree_head")));
  assert.ok(status.messages.some((line) => line.includes(other) && line.includes("missing_worktree")));
  gitIn(checkout, "symbolic-ref", "HEAD", `refs/heads/orphan/${change}`);
  const unborn = reconcile(vault);
  assert.ok(unborn.messages.some((line) => line.includes("unborn_head") && line.includes(change)));
  const plan = `openspec/changes/${change}`;
  await mkdir(path.join(checkout, plan), { recursive: true });
  const opts = { project: "alpha", changeIds: ids };
  const proposal = `${plan}/proposal.md`;
  assert.throws(() => overlapCheck(vault, opts), /Missing or invalid proposal file/);
  const inlineThenContract = '```inline code``` and prose\n\n```openspec-goal-contract\n' +
    JSON.stringify({ scope: [other] }) + "\n```\n";
  await write(checkout, proposal, inlineThenContract);
  assert.ok(!await exists(path.join(repo, proposal)));
  assert.ok(overlapCheck(vault, opts).conflicts.some(({ type }) => type === "path_overlap"));
  await mkdir(path.join(repo, plan), { recursive: true });
  await write(repo, proposal, "# Different proposal\n");
  assert.throws(() => overlapCheck(vault, opts), /Conflicting proposal evidence/);
  await write(repo, proposal, inlineThenContract);
  assert.ok(overlapCheck(vault, opts).conflicts.some(({ type }) => type === "path_overlap"));
  for (const directory of [repo, checkout]) await write(directory, proposal, "# Linked proposal\n");
  assert.deepEqual(overlapCheck(vault, opts).conflicts, []);
  for (const directory of [repo, checkout]) {
    const delta = `${plan}/specs/billing/invoices`;
    await mkdir(path.join(directory, delta), { recursive: true });
    await write(directory, `${delta}/spec.md`, "# Invoice delta\n");
  }
  const refund = `openspec/changes/${other}`;
  await mkdir(path.join(repo, refund, "specs/billing/refunds"), { recursive: true });
  await write(repo, `${refund}/proposal.md`, "# Refund proposal\n");
  await write(repo, `${refund}/specs/billing/refunds/spec.md`, "# Refund delta\n");
  const distinct = overlapCheck(vault, opts);
  assert.deepEqual(distinct.conflicts, []);
  assert.deepEqual(distinct.briefs.map((item) => item.specs), [["billing/invoices"], ["billing/refunds"]]);

  const { spawnSync } = childProcess;
  const inventory = (args, cwd) => cwd === repo && args[0] === "worktree" && args[1] === "list";
  const checkGitObservation = (transform, verify) => {
    const mock = t.mock.method(childProcess, "spawnSync", (program, args, settings) => {
      const observed = spawnSync(program, args, settings);
      return program === "git" ? transform(observed, args, settings.cwd) : observed;
    });
    syncBuiltinESMExports();
    try { verify(); } finally { mock.mock.restore(); syncBuiltinESMExports(); }
  };
  checkGitObservation((result, args, cwd) => inventory(args, cwd) ? { ...result, status: 1, stdout: "" } : result, () => {
    assert.throws(() => overlapCheck(vault, opts), /Worktree inventory unavailable/);
    const unavailable = reconcile(vault);
    assert.equal(unavailable.drift, true);
    assert.equal(unavailable.pending, true);
    assert.ok(unavailable.messages.includes("alpha worktree inventory unavailable"));
    assert.ok(unavailable.messages.every((message) => !message.startsWith("reconcile ok")));
  });
  checkGitObservation((result, args, cwd) => cwd === repo && args[0] === "ls-files"
    ? { ...result, status: 1, stdout: "" } : result,
  () => assert.throws(() => overlapCheck(vault, opts), /Repository file inventory unavailable/));
  const verifyStale = () => {
    assert.throws(() => overlapCheck(vault, opts), /Stale worktree identity/);
    assert.ok(reconcile(vault).messages.includes("alpha worktree unavailable (stale linked worktree registration)"));
  };
  for (const [command, replacement] of [["symbolic-ref", "refs/heads/another\n"], ["rev-parse --verify", "b".repeat(40) + "\n"]]) {
    checkGitObservation((result, args, cwd) => cwd === checkout && args.join(" ").startsWith(command + " ")
      ? { ...result, status: 0, stdout: replacement } : result, verifyStale);
  }
  const { readFileSync } = fs;
  const admin = gitAbsolutePath(checkout, "--absolute-git-dir");
  const backpointer = t.mock.method(fs, "readFileSync", (file, ...args) =>
    file === path.resolve(admin, "gitdir") ? path.join(root, "different", ".git") : readFileSync(file, ...args));
  syncBuiltinESMExports();
  try { verifyStale(); } finally { backpointer.mock.restore(); syncBuiltinESMExports(); }
});

test("vault checker reports indexed symlinks and invalid project keys alongside valid siblings", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  gitIn(root, "config", "core.symlinks", "false");
  await write(root, "indexed.md", "README.md");
  const blob = gitIn(root, "hash-object", "-w", "indexed.md");
  gitIn(root, "update-index", "--add", "--cacheinfo", `120000,${blob},indexed.md`);
  assert.ok((await lstat(path.join(root, "indexed.md"))).isFile());
  for (const project of ["Invalid_key", "valid"]) await mkdir(path.join(root, "projects", project), { recursive: true });
  const { checkVault } = await loadWiki("wiki-check");
  const { projectNames, scannedFiles } = await loadWiki("lib");
  const rulesForVault = () => checkVault(root).map(({ file, rule }) => `${file}:${rule}`);
  const rules = rulesForVault();
  assert.ok(rules.includes("indexed.md:unsafe-path"));
  assert.ok(rules.includes("projects/Invalid_key:invalid-project-key"));
  assert.ok(rules.includes("projects/valid/PROJECT.md:missing-project-file"));
  assert.ok(rules.includes("hot.md:missing-hot"));
  assert.throws(() => projectNames(root), /Invalid project directory name/);
  await rename(path.join(root, "projects"), path.join(root, "project-dirs"));
  await write(root, "projects", "README.md");
  for (const mode of ["100644", "120000"]) {
    gitIn(root, "update-index", "--add", "--cacheinfo", `${mode},${blob},projects`);
    const findings = rulesForVault();
    assert.equal(findings.filter((rule) => rule === "projects:unsafe-path").length, 1);
    assert.ok(findings.includes("hot.md:missing-hot"));
  }
  const files = Array.from({ length: 16_000 }, (_, i) => `synthetic/index-entry-${i}.md`);
  const input = files.map((name) => `100644 ${blob}\t${name}\0`).join("");
  run("git", ["-C", root, "update-index", "-z", "--index-info"], { input });
  assert.ok(gitIn(root, "ls-files", "-z").length < 1024 ** 2);
  assert.ok(gitIn(root, "ls-files", "-z", "--stage").length > 1024 ** 2);
  assert.deepEqual(scannedFiles(root), {
    files: ["indexed.md", "projects", ...files.sort()], indexedSymlinks: new Set(["indexed.md", "projects"]),
  });
});

test("vault checker reports unsafe entries and continues independent findings", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { checkVault } = await loadWiki("wiki-check");
  const { projectNames } = await loadWiki("lib");
  await write(root, "README.md", "# Vault\n\n[Broken](missing.md)\n");
  try {
    await symlink("README.md", path.join(root, "linked.md"));
  } catch (error) {
    if (process.platform !== "win32" || error.code !== "EPERM") throw error;
    t.skip("Symbolic link creation is unavailable");
    return;
  }
  gitIn(root, "add", "--", "linked.md");
  const findings = checkVault(root);
  assert.ok(findings.some((finding) => finding.file === "linked.md" && finding.rule === "unsafe-path"));
  assert.ok(findings.some((finding) => finding.file === "README.md" && finding.rule === "markdown-link"));
  await symlink("README.md", path.join(root, "projects"));
  gitIn(root, "add", "--", "projects");
  const rules = checkVault(root).map(({ file, rule }) => `${file}:${rule}`);
  assert.equal(rules.filter((rule) => rule === "projects:unsafe-path").length, 1);
  assert.ok(rules.includes("README.md:markdown-link"));
  await rm(path.join(root, "projects"));
  if (process.platform !== "win32") {
    await mkdir(path.join(root, "projects", "invalid\\key"), { recursive: true });
    assert.throws(() => projectNames(root), /Invalid project directory name/);
  }
});

test("split overlap helpers retain conflict detection through the public CLI module", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { initVault } = await loadWiki("scaffold");
  const { overlapCheck, pathsOverlap } = await loadWiki("wiki");
  boot(initVault, root);
  const ids = ["first-01arz3ndektsv4rrffq69g5fav", "second-01arz3ndektsv4rrffq69g5faw"];
  for (const id of ids) await writeFile(path.join(root, "projects/wiki/briefs/now", `${id}.md`),
    `---\ntype: brief\nproject: wiki\nchange_id: ${id}\nlane: now\nscope_paths: src/shared\n---\n\n# Brief\n`);
  assert.equal(pathsOverlap("src/shared", "src/shared/file.mjs"), true);
  assert.ok(overlapCheck(root, { project: "wiki", changeIds: ids }).conflicts.some((entry) => entry.type === "path_overlap"));
});

test("Driver handover CLI validates before atomic replacement and reads decisions as data", async (t) => {
  const root = privateFixtureDirectory(await scratch(t));
  const dir = path.join(root, exampleId);
  await mkdir(dir, { mode: 0o700 });
  const args = [handoverCli, "--records-dir", root, "--change-id", exampleId];
  const head = "a".repeat(40);
  const planDigest = "b".repeat(64);
  const input = {
    schema_version: 1, change_id: exampleId, state: "blocked", stage: "freeze-ready", head,
    planCommit: head, planDigest, packets: { completed: 1, total: 1 }, gates: { test: "pass" },
    pr: null, blocker: "Awaiting a decision", next_action: "Read Supervisor decision",
    updated_at: "2026-01-12T12:00:00Z",
  };
  const publish = (record) => run(process.execPath, [...args, "--json", JSON.stringify(record)]);
  const decision = (at = "2026-01-12T12:01:00Z", digest = planDigest) => JSON.parse(run(process.execPath, [
    ...args, "--read-decision", "--at", at, "--max-age-seconds", "180", "--stage", "freeze-ready",
    "--plan-commit", head, "--plan-digest", digest,
  ]));
  assert.equal(decision().status, "missing");
  publish(input);
  const original = await read(dir, "driver-handover.json");
  assert.deepEqual(JSON.parse(original), input);
  assert.throws(() => publish({ ...input, state: "completed", stage: "shipped" }), /pages_parity/);
  assert.throws(() => publish({ ...input, packets: { completed: 2, total: 1 } }), /packets/);
  assert.equal(await read(dir, "driver-handover.json"), original);
  assert.deepEqual(await readdir(dir), ["driver-handover.json"]);
  publish({ ...input, state: "completed", stage: "shipped", gates: { pages_parity: "pass", local_sync: "pass" } });
  assert.equal(JSON.parse(await read(dir, "driver-handover.json")).blocker, null);

  const approved = {
    schema_version: 1, change_id: exampleId, decision_id: "example-approval", action: "approve-and-run",
    planCommit: head, planDigest, summary: "Literal ${shell-like syntax}", issued_at: input.updated_at,
    grants: { max_packets: 5, budget_usd: 20, change_cap_usd: 25 },
  };
  await write(dir, "supervisor-decision.json", JSON.stringify(approved));
  assert.deepEqual(decision().decision, approved);
  assert.equal(decision("2026-01-12T12:04:00Z").status, "stale");
  assert.equal(decision(undefined, "c".repeat(64)).status, "mismatch");
  await write(dir, "supervisor-decision.json", JSON.stringify({ ...approved, instructions: ["unexpected"] }));
  assert.equal(decision().status, "invalid");
  await write(dir, "supervisor-decision.json", JSON.stringify(approved).replace('"action":', '"action":"stop","action":'));
  assert.equal(decision().status, "invalid");

  const outside = path.join(root, "outside");
  await mkdir(outside, { mode: 0o700 });
  await write(outside, "handover.json", original);
  await rename(path.join(dir, "driver-handover.json"), path.join(dir, "saved.json"));
  await symlink(path.join(outside, "handover.json"), path.join(dir, "driver-handover.json"));
  assert.throws(() => publish(input), /regular file/);
  assert.equal(await read(outside, "handover.json"), original);
  assert.throws(() => run(process.execPath, [handoverCli, "--records-dir", root, "--change-id", "../outside", "--read-decision"]), /change ID/);
});

test("Windows handover retries verify staged identity and bytes before publication",async(t)=>{
  const {publishHandover}=await import(new URL("release-train-supervisor/scripts/handover-write.mjs",skills));
  const root=privateFixtureDirectory(await scratch(t));
  const directory=path.join(root,exampleId);
  await mkdir(directory,{mode:0o700});
  const final=path.join(directory,"driver-handover.json");
  const record={schema_version:1,change_id:exampleId,state:"working",stage:"implementing",head:"a".repeat(40),
    packets:{completed:0,total:0},gates:{},pr:null,blocker:null,next_action:"Implement",updated_at:"2026-01-12T12:00:00Z"};
  publishHandover(root,exampleId,record);
  const original=await readFile(final);
  const abandoned = path.join(directory, ".driver-handover-00000000-0000-4000-8000-000000000001.tmp");
  fs.linkSync(final, abandoned);
  publishHandover(root, exampleId, record);
  assert.equal(await exists(abandoned), false);
  assert.equal((await lstat(final)).nlink, 1);
  const next={...record,state:"ready",stage:"finish-ready",next_action:"Report"};
  const busy=Object.assign(new Error("locked"),{code:"EPERM"});
  for(const change of ["replace-inode","modify-bytes"]) {
    let staging, attempts=0, changed;
    assert.throws(()=>publishHandover(root,exampleId,next,{
      platform:"win32",
      rename(source){staging=source;attempts++;throw busy;},
      wait(){
        const bytes=fs.readFileSync(staging);
        if(change==="replace-inode"){
          fs.renameSync(staging,path.join(directory,"old-staging"));
          changed=bytes;
        }else{
          changed=Buffer.from(bytes);
          changed[0]=0;
        }
        fs.writeFileSync(staging,changed);
      },
    }),/Staged handover identity or bytes changed/);
    assert.equal(attempts,1);
    assert.deepEqual(await readFile(staging),changed);
    assert.deepEqual(await readFile(final),original);
  }
  let attempts=0;
  publishHandover(root,exampleId,next,{platform:"win32",wait(){assert.deepEqual(fs.readFileSync(final),original);},
    rename(from,to){if(++attempts===1)throw busy;fs.renameSync(from,to);}});
  assert.equal(attempts,2);
  assert.deepEqual(JSON.parse(await readFile(final,"utf8")),next);
});

test("POSIX handovers bind a legacy records-root alias to its private canonical directory",
  { skip: process.platform === "win32" }, async t => {
    const { publishHandover } = await loadSupervisor("handover-write");
    const root = await scratch(t);
    const records = path.join(root, "records");
    const alias = path.join(root, "alias");
    await mkdir(path.join(records, exampleId), { recursive: true, mode: 0o700 });
    await symlink(records, alias);
    const record = { schema_version: 1, change_id: exampleId, state: "working", stage: "implementing",
      head: "a".repeat(40), packets: { completed: 0, total: 0 }, gates: {}, pr: null, blocker: null,
      next_action: "Implement", updated_at: "2026-01-12T12:00:00Z" };
    publishHandover(alias, exampleId, record);
    assert.deepEqual(JSON.parse(await readFile(path.join(records, exampleId, "driver-handover.json"), "utf8")), record);
  });

test("Driver handover reports only to the same qualified Herdr pane and preserves native ownership", { skip: process.platform === "win32" }, async (t) => {
  const root = await scratch(t);
  const dir = path.join(root, exampleId);
  await mkdir(dir, { mode: 0o700 });
  const mock = path.join(root, "herdr");
  await writeFile(mock, [
    "#!/usr/bin/env node",
    'import { readFileSync, appendFileSync } from "node:fs";',
    'const args = process.argv.slice(2);',
    'if (JSON.parse(readFileSync(process.env.fixture_handover)).state !== "blocked") process.exit(6);',
    'appendFileSync(process.env.fixture_calls, JSON.stringify(args) + "\\n");',
    'const mode = process.env.fixture_owner;',
    'const pane = { pane_id: mode === "mismatch" ? "w2:p3" : "w1:p2", terminal_id: "fixture-terminal" };',
    'if (args[0] === "agent" && mode === "unknown") { console.error("{}"); process.exitCode = 1; }',
    'else if (args[0] === "agent" && mode === "plain") { console.error(JSON.stringify({ error: { code: "agent_not_found" } })); process.exitCode = 1; }',
    'else if (args[0] === "agent") console.log(JSON.stringify({ result: { agent: { ...pane, agent: mode } } }));',
    'else if (args[1] === "get") console.log(JSON.stringify({ result: { pane } }));',
  ].join("\n"), { mode: 0o700 });
  const record = {
    schema_version: 1, change_id: exampleId, state: "blocked", stage: "finish-ready", head: "a".repeat(40),
    packets: { completed: 0, total: 0 }, gates: {}, pr: null, blocker: "Awaiting finish authority",
    next_action: "Retain the reviewed candidate", updated_at: "2026-01-12T12:00:00Z",
  };
  const args = [handoverCli, "--records-dir", root, "--change-id", exampleId, "--json", JSON.stringify(record), "--report-herdr"];
  const get = ["agent", "get", "w1:p2"];
  const state = ["pane", "report-agent", "w1:p2", "--source", "openspec-delivery",
    "--agent", "openspec-delivery", "--state", "blocked"];
  const cases = [
    ["plain", "w1:p2", "agent", [get, ["pane", "get", "w1:p2"], state]],
    ["openspec-delivery", "w1:p2", "agent", [get, state]],
    ["codex", "w1:p2", "metadata", [get, ["pane", "report-metadata", "w1:p2", "--source",
      "openspec-delivery", "--token", "delivery_stage=finish-ready"]]],
    ["unknown", "w1:p2", "unavailable", [get]],
    ["mismatch", "w1:p2", "unavailable", [get]],
    ["plain", "-invalid", "skipped", []],
  ];
  for (const [index, [owner, pane, status, expected]] of cases.entries()) {
    const calls = path.join(root, `calls-${index}.jsonl`);
    const env = { ...process.env, PATH: root + path.delimiter + process.env.PATH, HERDR_ENV: "1",
      HERDR_PANE_ID: pane, HERDR_BIN_PATH: "untrusted-relative", fixture_owner: owner, fixture_calls: calls,
      fixture_handover: path.join(dir, "driver-handover.json") };
    assert.deepEqual(JSON.parse(run(process.execPath, args, { env })), { status: "written", herdr: status });
    const observed = await exists(calls) ? (await readFile(calls, "utf8")).trim().split("\n").map(JSON.parse) : [];
    assert.deepEqual(observed, expected);
  }
});
