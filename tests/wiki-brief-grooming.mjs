import assert from "node:assert/strict";
import { mkdir, rename } from "node:fs/promises";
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
  async function put(slug, lane, fields = {}) {
    const shipped = lane === "shipped";
    const file = location(slug, shipped ? lane + "/" + today.slice(0, 7) : lane);
    await mkdir(path.dirname(path.join(vault, file)), { recursive: true });
    const data = { type: "brief", project: "alpha", title: slug, lane, slug, change_id: id(slug),
      status: shipped ? "shipped" : "brief", updated: today, depends_on: "none", scope_paths: "none",
      ...(shipped && { shipped_date: today, shipped_commit: "abcdef0", receipt_sha256: "none", summary: "Done" }),
      ...fields };
    await write(vault, file, markdown({ data, body: "# Brief\n\npriority: untouched\n" }));
    return file;
  }
  return { vault, repo, cli, git, save, put, today };
}

fixtureTest("backlog audit checks local main, dependencies, age and supersession with no writes", async t => {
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
