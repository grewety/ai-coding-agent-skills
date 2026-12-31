import { testOssLifecycle } from "./wiki-oss-pr-lifecycle.mjs";
import { fixtureTest } from "./test-shards.mjs";
import "./wiki-brief-grooming.mjs";
import "./wiki-issue-intake.mjs";
import childProcess from "node:child_process";
import fs from "node:fs";
import assert from "node:assert/strict";
import { mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import path from "node:path";
import {
  boot, cloneFixture, commitFixture, date, digest, exampleId, exists, gitIn, loadWiki, markdown, note,
  privateNote, privateFixtureDirectory, read, registerProject, repoPair, run, scratch, seedExistingBrief,
  snapshotFiles, testWaveScopes, wikiCli, write,
} from "./delivery-operations-fixture.mjs";
import { openSpecReports, offlineOpenSpec, protectClaimFixture, claimFixtureProvider } from "./delivery-operations-supervisor-helpers.mjs";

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
  const diagnosis = doctor(vault);
  assert.equal(diagnosis.agyReadiness.status, "ready");
  assert.ok(diagnosis.checks.some(({ name, status, message }) =>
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
  withVaultLock(vault, () => {
    assert.equal(fs.existsSync(lock), true);
    if (process.platform !== "win32") {
      for (const dir of [state, lock]) assert.equal(fs.statSync(dir).mode & 0o777, 0o700);
      for (const file of [path.join(lock, "owner.json"), path.join(state, "vault.json"), path.join(state, "state.json")]) {
        assert.equal(fs.statSync(file).mode & 0o777, 0o600);
      }
    }
  });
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
  await t.test("WSL2 DrvFs allows previews but rejects brief and recap writes before mutation",
    { skip: process.platform === "win32" }, async t => {
      const { root, vault } = await repoPair(t);
      boot((await loadWiki("scaffold")).initVault, vault);
      const id = await seedExistingBrief(vault, "wiki", "sample", "Sample");
      gitIn(vault, "add", "--all");
      commitFixture(vault);
      const evidence = path.join(root, "records");
      await mkdir(evidence, { mode: 0o700 });
      await write(evidence, "record.json", JSON.stringify({
        schema_version: 1, project: "wiki", wave_id: "wave", date, state: "completed",
        friction_log: { source: "log.json", sha256: "a".repeat(64) },
      }));
      // Keep ordinary path validation and Git on the real scratch filesystem.
      const preload = `
        import { realpathSync } from "node:fs";
        const native = realpathSync.native;
        realpathSync.native = (...args) => new Error().stack.includes("at vaultState (")
          ? "/mnt/c/fixture/vault" : native(...args);
      `;
      const env = { ...process.env, WSL_DISTRO_NAME: "fixture" };
      delete env.VAULT_STATE;
      const invoke = (command, ...flags) => childProcess.spawnSync(process.execPath, [
        "--import", "data:text/javascript," + encodeURIComponent(preload), wikiCli, command,
        "--root", vault, "--project", "wiki", ...flags,
      ], { env, encoding: "utf8" });
      const before = await snapshotFiles(root);
      const recap = ["wave-recap", "--evidence-root", evidence, "--wave-record", "record.json"];
      const move = ["brief-move", "--change-id", id, "--lane", "later"];
      const ship = ["brief-ship", "--change-id", id, "--summary", "Done", "--shipped-commit", "a".repeat(40)];
      for (const args of [[...move, "--dry-run"], [...ship, "--dry-run"], recap]) {
        const result = invoke(...args);
        assert.equal(result.status, 0, result.stderr);
      }
      for (const args of [move, ship, ...["--write-recap", "--write-briefs", "--prune-pitfalls"].map(flag => [...recap, flag])]) {
        const result = invoke(...args);
        assert.equal(result.status, 1, args.join(" "));
        assert.match(result.stderr, /WSL2.*DrvFs.*native Windows.*node scripts\/wiki.mjs/);
      }
      assert.deepEqual(await snapshotFiles(root), before);
    });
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
  await t.test("intake rejects reserved review metadata before operator approval even with review disabled", intakeReviewFields);
  await t.test("wiki helper exports retain identity and reject malformed evidence", checkWikiHelpers);
  await t.test("OSS readiness and requested changes", testOssLifecycle);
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

async function intakeReviewFields(t) {
  const { vault } = await repoPair(t);
  const { initVault } = await loadWiki("scaffold");
  const { checkVault } = await loadWiki("wiki-check");
  const { checkIntakeReviews } = await loadWiki("wiki-contribution-intake");
  boot(initVault, vault);
  const file = "projects/wiki/briefs/later/" + exampleId + ".md";
  for (const key of ["brief_review_status", "brief_review_family", "brief_review_2_family", "brief_review_2_sha256"]) {
    const data = { type: "brief", project: "wiki", change_id: exampleId, slug: "pin-note", lane: "later",
      status: "brief", intake_origin: "external-manual", evidence_sha256: "a".repeat(64), [key]: "" };
    assert.throws(() => checkIntakeReviews(data), /prior intake approval/);
    await write(vault, file, markdown({ data, body: "# Example\n" }));
    assert.ok(checkVault(vault).some(row => row.file === file && row.message.includes("prior intake approval")));
  }
}
