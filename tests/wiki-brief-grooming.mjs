import assert from "node:assert/strict";
import { chmod, mkdir, rename } from "node:fs/promises";
import path from "node:path";
import { fixtureTest } from "./test-shards.mjs";
import {
  boot, commitFixture, digest, exists, gitIn, loadWiki, markdown, privateNote, read,
  registerProject, repoPair, run, snapshotFiles, write,
} from "./delivery-operations-fixture.mjs";

const id = slug => slug + "-01arz3ndektsv4rrffq69g5fav";
const location = (slug, lane) => "projects/alpha/briefs/" + lane + "/" + id(slug) + ".md";

async function setup(t) {
  const { root, vault, repo } = await repoPair(t);
  const { initVault, addProject } = await loadWiki("scaffold");
  const { todayUtc } = await loadWiki("lib");
  const today = todayUtc();
  const git = (...args) => gitIn(vault, ...args);
  git("config", "user.name", "Operator");
  git("config", "user.email", "operator@example.com");
  git("config", "core.autocrlf", "false");
  await write(repo, "current.js", "export {};\n");
  gitIn(repo, "add", ".");
  commitFixture(repo);
  boot(initVault, vault);
  await registerProject(root, vault, () => addProject(vault, {
    project: "alpha", repository: "team/alpha", repositoryRoot: repo, confirm: true,
  }));
  const cli = (...args) => JSON.parse(run(process.execPath, [path.join(vault, "scripts/wiki.mjs"),
    ...args, "--root", vault, "--project", "alpha", "--json"]));
  const save = () => {
    git("add", ".");
    commitFixture(vault);
  };
  async function put(slug, lane, fields = {}, body = "# Brief\n\npriority: untouched\n") {
    const shipped = lane === "shipped";
    const file = location(slug, shipped ? lane + "/" + today.slice(0, 7) : lane);
    await mkdir(path.dirname(path.join(vault, file)), { recursive: true });
    const data = { type: "brief", project: "alpha", title: slug, lane, slug, change_id: id(slug),
      status: shipped ? "shipped" : "brief", updated: today, depends_on: "none", scope_paths: "none",
      ...(shipped && { shipped_date: today, shipped_commit: "abcdef0", receipt_sha256: "none", summary: "Done" }),
      ...fields };
    await write(vault, file, markdown({ data, body }));
    return file;
  }
  return { vault, repo, cli, git, save, put, today };
}

fixtureTest("backlog audit checks the default branch, dependencies, age and supersession with no writes", async t => {
  await t.test("dual Later audit keeps real conflicts and reports possible duplicate goals offline", dualAudit);
  const { vault, repo, cli, save, put } = await setup(t);
  await put("done", "shipped", { scope_paths: "current.js" });
  await put("waiting", "later", { scope_paths: "current.js", depends_on: id("done"), superseded_by: id("done") });
  await put("blocked", "next", { depends_on: id("waiting") + ", " + id("missing"), scope_paths: "current.js, gone.js" });
  await put("other", "next", { priority: 8, depends_on: "broken" });
  await put("paused", "parked", { updated: "2020-01-01", superseded_by: id("done") });
  save();
  const before = await snapshotFiles(vault);
  const product = await snapshotFiles(repo);
  const audit = cli("brief-audit");
  const report = run(process.execPath, [path.join(vault, "scripts/wiki.mjs"), "brief-audit", "--root", vault, "--project", "alpha"]);
  for (const term of ["wave-plan", "gone.js", "possible supersede", id("waiting")]) assert.ok(report.includes(term));
  assert.deepEqual(await snapshotFiles(vault), before);
  assert.deepEqual(await snapshotFiles(repo), product);
  assert.equal(audit.checkout.status, "verified");
  assert.ok(report.includes("verified main " + audit.checkout.head));
  gitIn(repo, "branch", "-m", "develop");
  gitIn(repo, "update-ref", "refs/remotes/origin/develop", "HEAD");
  gitIn(repo, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/develop");
  const develop = cli("brief-audit");
  assert.equal(develop.checkout.status, "verified");
  assert.equal(develop.checkout.branch, "develop");
  assert.deepEqual(develop.staleScopePaths, [{ changeId: id("blocked"), path: "gone.js" }]);
  assert.match(report, /Missing on verified default branch .*gone\.js/);
  assert.doesNotMatch(report, /Missing on main|Product main /);
  assert.deepEqual(audit.laneCounts, { next: 2, later: 1, parked: 1 });
  assert.deepEqual(audit.staleScopePaths, [{ changeId: id("blocked"), path: "gone.js" }]);
  assert.deepEqual(audit.promotionCandidates, [id("waiting")]);
  assert.deepEqual(audit.blockedNext[1].unmet, [id("waiting"), id("missing")]);
  assert.deepEqual(audit.blockedNext[0].problems, ["Invalid depends_on"]);
  assert.equal(audit.wavePlan[0].changeId, id("other"));
  assert.equal(audit.overlaps.length, 1);
  assert.deepEqual(audit.sharedSupersededBy[0].briefs.sort(), [id("paused"), id("waiting")]);
  assert.equal(audit.possibleSupersedes.length, 2);
  assert.match(audit.possibleSupersedes[0].signal, /human verify/);
  assert.ok(audit.briefs.find(row => row.lane === "parked").ageDays > 0);
  await write(repo, "gone.js", "untracked\n");
  assert.equal(cli("brief-audit").checkout.status, "dirty");
  await rename(path.join(vault, privateNote), path.join(vault, "_meta/private-backup"));
  const offline = cli("brief-audit");
  assert.equal(offline.checkout.status, "unbound");
  assert.equal(offline.staleScopePaths, null);
  assert.deepEqual(offline.promotionCandidates, audit.promotionCandidates);
  assert.throws(() => cli("brief-audit", "--commit"), /Unexpected/);
});

fixtureTest("backlog audit distinguishes a stale dirty-named worktree from a dirty checkout", async t => {
  const { repo, cli } = await setup(t);
  const linked = path.join(path.dirname(repo), "dirty-name");
  gitIn(repo, "worktree", "add", "--detach", linked);
  await rename(linked, linked + "-moved");
  const audit = cli("brief-audit");
  assert.equal(audit.checkout.status, "unavailable");
  assert.equal(audit.staleScopePaths, null);
});

fixtureTest("backlog audit compares self-hosted wiki scope with the clean wiki primary", async t => {
  const { vault, git, save } = await setup(t);
  const file = "projects/wiki/briefs/next/" + id("local") + ".md";
  await write(vault, file, markdown({ data: {
    type: "brief", project: "wiki", title: "Local", lane: "next", slug: "local", change_id: id("local"),
    status: "brief", depends_on: "none", scope_paths: "projects/wiki/PROJECT.md, lost.md",
  }, body: "# Local\n" }));
  save();
  git("update-ref", "refs/remotes/origin/develop", "HEAD");
  git("symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/develop");
  const audit = () => JSON.parse(run(process.execPath, [path.join(vault, "scripts/wiki.mjs"),
    "brief-audit", "--root", vault, "--project", "wiki", "--json"]));
  const clean = audit();
  assert.deepEqual(clean.checkout, { status: "verified", branch: "main", head: git("rev-parse", "HEAD") });
  assert.deepEqual(clean.staleScopePaths, [{ changeId: id("local"), path: "lost.md" }]);
  await write(vault, "lost.md", "untracked\n");
  const dirty = audit();
  assert.equal(dirty.checkout.status, "dirty");
  assert.equal(dirty.staleScopePaths, null);
});

fixtureTest("backlog audit rejects YAML block lists for scope paths", async t => {
  const { cli, put } = await setup(t);
  await put("list", "next", { scope_paths: ["current.js", "missing.js"] });
  await put("empty", "later", { scope_paths: null });
  const audit = cli("brief-audit");
  assert.deepEqual(audit.briefs.find(row => row.lane === "next").problems, ["Invalid scope_paths"]);
  assert.deepEqual(audit.briefs.find(row => row.lane === "later").problems, []);
  assert.deepEqual(audit.staleScopePaths, []);
});

fixtureTest("backlog audit identifies misnamed briefs in ranking and scope signals", async t => {
  const { vault, cli, put } = await setup(t);
  const scope_paths = "gone.js";
  await put("done", "shipped", { scope_paths });
  const names = ["later.md", "next.md", "parked.md"];
  for (const lane of ["later", "next", "parked"]) {
    const file = await put(lane, lane, { scope_paths, superseded_by: id("done") });
    await rename(path.join(vault, file), path.join(vault, path.dirname(file), lane + ".md"));
  }
  const audit = cli("brief-audit");
  assert.equal(audit.wavePlan[0].changeId, "next.md");
  assert.deepEqual(audit.blockedNext, audit.wavePlan);
  assert.deepEqual(audit.staleScopePaths.map(row => row.changeId), names);
  assert.deepEqual(audit.sharedSupersededBy[0].briefs, names);
  assert.deepEqual(audit.overlaps[0].briefs, ["later.md", "next.md"]);
  assert.deepEqual(audit.possibleSupersedes.map(row => row.changeId), names);
  const report = run(process.execPath, [path.join(vault, "scripts/wiki.mjs"), "brief-audit", "--root", vault, "--project", "alpha"]);
  assert.match(report, /^1\. next\.md .*Invalid or ambiguous brief identity/m);
  assert.doesNotMatch(report, /\bnull\b/);
});

fixtureTest("grooming merges linked prerequisites for promotion, blockers, cycles and removal", async t => {
  const { cli, git, save, put } = await setup(t);
  await put("done", "shipped");
  await put("pending", "later");
  const shipped = { depends_on: id("done") };
  const links = "## Prerequisites\n[[" + id("done") + "]]\n[[" + id("pending") + "|pending]]\n";
  await put("future", "later", shipped, links);
  await put("soon", "next", shipped, links);
  await put("unclear", "later", shipped, "## Dependencies\n[[PROJECT]]\n");
  await put("self", "later", shipped, "## Prerequisites\n[[" + id("self") + "|start here]]\n");
  save();
  const audit = cli("brief-audit");
  assert.deepEqual(audit.promotionCandidates, []);
  const future = audit.briefs.find(row => row.changeId === id("future"));
  assert.deepEqual(future.dependsOn, [id("done"), id("pending")]);
  assert.deepEqual(future.unmet, [id("pending")]);
  assert.deepEqual(audit.blockedNext.map(row => [row.changeId, row.unmet]), [[id("soon"), [id("pending")]]]);
  const change = slug => cli("brief-reprioritize", "--change-id", id(slug), "--priority", "2");
  const unresolved = /Unresolved prerequisite.*PROJECT.*section "dependencies"/;
  assert.match(audit.briefs.find(row => row.changeId === id("unclear")).problems.join(), unresolved);
  assert.throws(() => change("unclear"), unresolved);
  assert.throws(() => change("self"), /Self-reference in prerequisites: self-/);
  assert.throws(() => cli("brief-reprioritize", "--change-id", id("pending"), "--depends-on", id("soon")), /cycle/);
  assert.throws(() => cli("brief-drop", "--change-id", id("pending"), "--dry-run"),
    error => [id("future"), id("soon")].every(key => error.stderr.includes("alpha/" + key)));
  assert.equal(git("status", "--short"), "");
});

fixtureTest("grooming rejects malformed frontmatter without losing body prerequisites", async t => {
  const { cli, put } = await setup(t);
  const body = "## Dependencies\n[[" + id("soon") + "]]\n";
  await put("repeated", "later", { depends_on: id("done") + ", " + id("done") }, body);
  await put("malformed", "later", { depends_on: id("done") + ",," + id("pending") }, body);
  const audit = cli("brief-audit");
  for (const slug of ["repeated", "malformed"]) {
    const invalid = audit.briefs.find(row => row.changeId === id(slug));
    assert.deepEqual(invalid.problems, ["Invalid depends_on"]);
    assert.deepEqual(invalid.dependsOn, [id("soon")]);
    assert.throws(() => cli("brief-reprioritize", "--change-id", id(slug), "--priority", "2"), /Invalid depends_on/);
  }
});

fixtureTest("brief-drop refuses active, duplicate, linked and depended-on briefs and stages only a deletion", async t => {
  const { vault, cli, git, save, put } = await setup(t);
  const file = await put("old", "later");
  await put("done", "shipped");
  await put("active", "now", { depends_on: id("old") });
  await put("paused", "parked", { depends_on: id("old") });
  save();
  const sha = digest(await read(vault, file));
  await put("invalid", "shipped", { receipt_sha256: "bad" });
  const drop = (...args) => cli("brief-drop", "--change-id", id("old"), ...args);
  assert.throws(() => cli("brief-drop"), /Invalid --change-id/);
  assert.throws(() => cli("brief-drop", "--change-id", "../unsafe"), /Invalid --change-id/);
  assert.throws(() => cli("brief-drop", "--change-id", id("active")), /briefs\/now/);
  assert.throws(() => drop(), error => [id("active"), id("paused")].every(key => error.stderr.includes(key)));
  await put("active", "now");
  await put("paused", "parked");
  await put("old", "next");
  assert.throws(() => drop(), /Duplicate/);
  await rename(path.join(vault, location("old", "next")), path.join(vault, "duplicate.txt"));
  await write(vault, "link.md", "[[" + id("old") + "|previous]]\n");
  assert.throws(() => drop(), /link.md brief-reference/);
  await write(vault, "link.md", "Reviewed\n");
  save();
  assert.throws(() => drop("--superseded-by", id("invalid")), /Missing or invalid/);
  assert.throws(() => drop("--superseded-by", id("gone")), /Missing or invalid/);
  assert.throws(() => drop("--superseded-by", id("old")), /Invalid --superseded-by/);
  assert.throws(() => drop("--expected-sha", "0".repeat(64)), /CAS conflict/);
  assert.throws(() => drop("--dry-run", "--commit"), /Select one/);
  assert.throws(() => drop("--expected-sha="), /Invalid --expected-sha/);
  await write(vault, "link.md", "[[missing-note]]\n");
  assert.throws(() => drop(), /wiki-check failed/);
  await write(vault, "link.md", "Reviewed\n");
  git("config", "user.name", "");
  assert.throws(() => drop("--commit"), /empty ident|empty name|ident name/i);
  git("config", "user.name", "Operator");
  assert.equal(git("status", "--short"), "");
  assert.equal(digest(await read(vault, file)), sha);
  const before = await snapshotFiles(vault);
  assert.equal(drop("--dry-run", "--superseded-by", id("paused")).dryRun, true);
  assert.deepEqual(await snapshotFiles(vault), before);
  drop("--superseded-by", id("done"), "--expected-sha", sha, "--reason", "Redundant");
  assert.equal(await exists(path.join(vault, file)), false);
  assert.equal(git("diff", "--cached", "--name-status"), "D\t" + file);
  assert.equal(git("ls-files", "*shipped*/" + id("old") + ".md"), "");
  cli("brief-drop", "--change-id", id("paused"), "--commit");
  assert.equal(git("show", "--format=", "--name-only", "HEAD"), location("paused", "parked"));
  assert.equal(git("diff", "--cached", "--name-only"), file);
});

fixtureTest("wiki-check detects plain and aliased self-dependencies without treating aliases as IDs", async t => {
  const { vault, put } = await setup(t);
  const { checkVault } = await loadWiki("wiki-check");
  await put("other", "later");
  const plain = await put("plain", "later", { depends_on: id("plain") });
  const linked = await put("linked", "next", { depends_on: "[[" + id("linked") + "]]" });
  const aliased = await put("aliased", "parked", { depends_on: "[[" + id("aliased") + "|start here]]" });
  const mixed = await put("mixed", "next");
  await write(vault, mixed, (await read(vault, mixed)).replace("depends_on: none",
    "depends_on: " + id("other") + ", [[" + id("mixed") + "|alias]]"));
  const label = await put("label", "later");
  await write(vault, label, (await read(vault, label)).replace("depends_on: none",
    "depends_on: [[" + id("other") + "|see " + id("label") + " first]]"));
  const findings = checkVault(vault).filter(row => row.rule === "brief-self-dependency");
  assert.deepEqual(findings.map(row => row.file).sort(), [plain, linked, aliased, mixed].sort());
});

fixtureTest("brief-drop tolerates failures confined to the removed brief", async t => {
  const { vault, cli, git, save, put } = await setup(t);
  const file = await put("stale", "later", { depends_on: id("stale") }, "[[missing-note]]\n");
  await write(vault, "link.md", "[[" + id("stale") + "]]\n");
  save();
  const drop = flag => cli("brief-drop", "--change-id", id("stale"), flag);
  assert.throws(() => drop("--dry-run"), /link.md brief-reference/);
  await write(vault, "link.md", "Reviewed\n");
  save();
  assert.equal(drop("--dry-run").dryRun, true);
  assert.equal(git("status", "--short"), "");
  assert.equal(drop("--commit").committed, true);
  assert.equal(await exists(path.join(vault, file)), false);
  assert.equal(git("show", "--format=", "--name-status", "HEAD"), "D\t" + file);
  assert.equal(git("status", "--short"), "");
});

fixtureTest("brief-drop restores original bytes and index after post-write wiki-check failure", async t => {
  const { vault, cli, git, save, put } = await setup(t);
  const file = await put("restore", "later");
  save();
  const original = await read(vault, file);
  const index = git("ls-files", "--stage");
  const head = git("rev-parse", "HEAD");
  // Simulate a new reference arriving after git rm has staged the deletion.
  git("config", "core.hooksPath", ".git/hooks");
  const hook = ".git/hooks/post-index-change";
  await mkdir(path.dirname(path.join(vault, hook)), { recursive: true });
  await write(vault, hook, [
    "#!/bin/sh",
    "if [ ! -f " + file + " ]; then",
    "  echo '[[" + id("restore") + "]]' > late.md",
    "fi",
    "",
  ].join("\n"));
  await chmod(path.join(vault, hook), 0o755);
  assert.throws(() => cli("brief-drop", "--change-id", id("restore"), "--commit"),
    /wiki-check failed: late.md wikilink Broken wikilink/);
  assert.equal(await read(vault, file), original);
  assert.equal(git("ls-files", "--stage"), index);
  assert.equal(git("rev-parse", "HEAD"), head);
  assert.equal(git("status", "--short"), "?? late.md");
});

fixtureTest("grooming refuses owned briefs, contributed briefs and shared projects", async t => {
  const { vault, cli, git, save, put } = await setup(t);
  await put("owned", "later", { owner: "alice" });
  await put("submitted", "contributed", { status: "contributed" });
  await put("shared", "parked");
  save();
  function refused(slug, reason) {
    assert.throws(() => cli("brief-drop", "--change-id", id(slug)), reason);
    assert.throws(() => cli("brief-reprioritize", "--change-id", id(slug), "--priority", "2"), reason);
    assert.equal(git("status", "--short"), "");
  }
  const ownerless = /requires an ownerless brief without shared claims/;
  refused("owned", ownerless);
  refused("submitted", /Cannot groom briefs\/contributed\//);
  const profile = "projects/alpha/PROJECT.md";
  await write(vault, profile, (await read(vault, profile)).replace("\n---\n", "\nowners: alice,bob\n---\n"));
  save();
  refused("shared", ownerless);
});

fixtureTest("brief-reprioritize inserts missing fields before the closing header of a new brief", async t => {
  const { vault, cli, save, git } = await setup(t);
  save();
  const { change_id } = cli("brief-new", "--slug", "fresh", "--title", "Fresh", "--lane", "later", "--commit");
  assert.equal(git("status", "--short"), "");
  const file = "projects/alpha/briefs/later/" + change_id + ".md";
  const original = await read(vault, file);
  assert.doesNotMatch(original, /^(priority|depends_on):/m);
  cli("brief-reprioritize", "--change-id", change_id, "--priority", "3", "--depends-on", "none");
  assert.equal(await read(vault, file), original.replace("\n---\n", "\npriority: 3\ndepends_on: none\n---\n"));
});

fixtureTest("brief-reprioritize validates the graph and preserves bytes while refreshing wave order", async t => {
  const { vault, cli, git, save, put, today } = await setup(t);
  const file = await put("one", "next", { updated: "2020-01-01", priority: 1 });
  const original = (await read(vault, file)).trimEnd().replaceAll("\n", "\r\n");
  await write(vault, file, original);
  await put("two", "next", { priority: 2, depends_on: id("three") });
  await put("three", "later", { depends_on: id("one") });
  await put("done", "shipped");
  save();
  const change = (...args) => cli("brief-reprioritize", "--change-id", id("one"), ...args);
  const sha = digest(original);
  for (const invalid of ["-1", "2.5", "no", "9007199254740992"]) {
    assert.throws(() => change("--priority=" + invalid), /nonnegative/);
  }
  assert.throws(() => change(), /Supply/);
  assert.throws(() => change("--priority", "1", "--priority", "2"), /duplicate argument/);
  assert.throws(() => change("--depends-on", id("two") + "," + id("two")), /distinct/);
  git("config", "user.name", "");
  assert.throws(() => change("--priority", "0", "--commit"), /empty ident|empty name|ident name/i);
  git("config", "user.name", "Operator");
  assert.equal(await read(vault, file), original);
  assert.equal(git("status", "--short"), "");
  assert.throws(() => change("--depends-on", id("one")), /Self-reference/);
  assert.throws(() => change("--depends-on", id("two")), /cycle/);
  assert.throws(() => change("--depends-on", id("missing")), /Missing or invalid/);
  assert.throws(() => change("--depends-on", "short"), /full change IDs/);
  assert.throws(() => change("--priority", "2", "--expected-sha", "a".repeat(64)), /CAS conflict/);
  const args = ["--priority", "9", "--depends-on", id("done"), "--expected-sha", sha];
  const rendered = run(process.execPath, [path.join(vault, "scripts/wiki.mjs"), "brief-reprioritize",
    "--root", vault, "--project", "alpha", "--change-id", id("one"), "--dry-run", ...args]);
  assert.match(rendered, /dry-run.*brief-reprioritize[\s\S]*wave-plan/);
  const before = await snapshotFiles(vault);
  const preview = change(...args, "--dry-run");
  assert.deepEqual(await snapshotFiles(vault), before);
  assert.equal(preview.wavePlan[0].changeId, id("one"));
  assert.deepEqual(change(...args, "--commit").wavePlan, preview.wavePlan);
  assert.equal(await read(vault, file), original.replace("priority: 1", "priority: 9")
    .replace("depends_on: none", "depends_on: " + id("done")).replace("2020-01-01", today));
  assert.equal(git("status", "--short"), "");
  assert.equal(change("--priority", "0", "--depends-on", "none").wavePlan[0].changeId, id("two"));
  assert.match(await read(vault, file), /depends_on: none/);
  await put("one", "next", { depends_on: id("one") });
  change("--depends-on", "none", "--priority", "5");
  assert.match(await read(vault, file), /priority: 5/);
});

async function dualAudit(t) {
  const { vault, put, cli, save } = await setup(t);
  const profile = "projects/alpha/PROJECT.md";
  await write(vault, profile, (await read(vault, profile)).replace("---\n",
    "---\nbrief_review_gate: dual\nparallel_companions: README.md\n") +
    "\n## Parallelism & Conflict Playbook\n\nREADME.md merge both entries.\n");
  const goal = "## Goal\nRecover interrupted backup jobs safely.\n";
  await put("one", "later", { scope_paths: "src/, README.md", scope_specs: "backup" }, goal);
  await put("two", "later", { scope_paths: "src/run.js, README.md", scope_specs: "backup" }, goal.replace("Goal", "Outcome"));
  for (const slug of ["four", "five"]) {
    await put(slug, "later", { title: undefined }, "## Goal\nShared words\n");
  }
  await put("three", "next", {}, goal);
  save();
  const before = await snapshotFiles(vault);
  const result = cli("brief-audit");
  assert.deepEqual(result, cli("brief-audit"));
  assert.deepEqual(result.overlaps[0].paths, [["src", "src/run.js"], ["README.md", "README.md"]]);
  assert.deepEqual(result.reviewSignals.overlaps[0].companions, ["README.md"]);
  assert.deepEqual(result.reviewSignals.overlaps[0].specs, ["backup"]);
  assert.equal(result.reviewSignals.broadScopes.length, 1);
  assert.equal(result.reviewSignals.possibleDuplicates.length, 1);
  assert.ok(result.reviewSignals.possibleDuplicates[0].terms.includes("backup"));
  assert.deepEqual(await snapshotFiles(vault), before);
}
