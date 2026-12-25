import assert from "node:assert/strict";
import { mkdir, symlink } from "node:fs/promises";
import path from "node:path";
import { fixtureTest } from "./test-shards.mjs";
import {
  boot, commitFixture, digest, exampleId, gitIn, loadWiki, markdown, read, repoPair, run, snapshotFiles, write,
} from "./delivery-operations-fixture.mjs";

const profile = "projects/wiki/PROJECT.md";
const rubric = "projects/wiki/checklist.md";
const filename = lane => "projects/wiki/briefs/" + lane + "/" + exampleId + ".md";
const body = "# Pin café\n\n## Goal\nKeep notes handy.\n";
const approval = hash => ({
  brief_review_status: "approved", brief_review_by: "maintainer",
  brief_review_at: "2024-02-29", brief_review_sha256: hash,
});

async function setup(t) {
  const { vault, root } = await repoPair(t);
  const { initVault } = await loadWiki("scaffold");
  boot(initVault, vault);
  const original = await read(vault, profile);
  const configure = fields => write(vault, profile, original.replace("---\n", "---\n" + fields + "\n"));
  const cli = (...args) => run(process.execPath, [path.join(vault, "scripts/wiki.mjs"),
    ...args, "--root", vault, "--project", "wiki"]);
  const hash = (...args) => cli("brief-review-hash", "--change-id", exampleId, ...args);
  const move = lane => cli("brief-move", "--change-id", exampleId, "--lane", lane);
  const put = (lane, fields = {}, content = body) => write(vault, filename(lane), markdown({
    data: { type: "brief", project: "wiki", lane, slug: "pin-note", change_id: exampleId,
      title: "Pin", status: "brief", updated: "2026-01-12", scope_paths: "notes.md", depends_on: "none", ...fields },
    body: content,
  }));
  return { vault, root, configure, cli, hash, move, put };
}

fixtureTest("brief-review-hash is read-only and binds only stable fields and the entire normalized body", async t => {
  const { vault, put, hash } = await setup(t);
  await put("later");
  const before = await snapshotFiles(vault);
  const expected = digest('{"title":"Pin","scope_paths":"notes.md","scope_specs":null,"depends_on":"none","body":"# Pin café\\n\\n## Goal\\nKeep notes handy."}');
  assert.equal(hash(), expected);
  assert.equal(JSON.parse(hash("--json")).brief_review_sha256, expected);
  assert.throws(() => hash("--commit"), /Usage/);
  assert.throws(() => hash("--change-id", exampleId), /Usage/);
  assert.deepEqual(await snapshotFiles(vault), before);
  await put("later", { status: "ready", stage: "planning", updated: "2026-03-20", prs: "12",
    worktree_head: "a".repeat(40), next_action: "resume", github_issue: "12", owner: "team", priority: 3,
    ...approval(expected) });
  const file = filename("later");
  await write(vault, file, (await read(vault, file)).replaceAll("\n", "\r\n"));
  assert.equal(hash(), expected);
  for (const fields of [{ title: "Other" }, { scope_paths: "other.md" }, { depends_on: "another" }]) {
    await put("later", fields);
    assert.notEqual(hash(), expected);
  }
  await put("later", {}, body + "\n## Hard Invariants\nDo not drop notes.\n");
  assert.notEqual(hash(), expected);
});

fixtureTest("adding or widening scope_specs requires a new review", async t => {
  const { put, hash, move, configure } = await setup(t);
  await configure("brief_review_gate: required");
  await put("later");
  for (const scope_specs of ["notes", "notes, search"]) {
    const previous = hash();
    await put("later", { scope_specs, ...approval(previous) });
    assert.notEqual(hash(), previous);
    assert.throws(() => move("next"), /brief_review_stale/);
  }
  await put("later", { scope_specs: "notes, search", ...approval(hash()) });
  move("next");
});

fixtureTest("a standalone rubric linked only from PROJECT.md passes strict wiki-check", async t => {
  const { vault, configure } = await setup(t);
  const { checkVault } = await loadWiki("wiki-check");
  await write(vault, rubric, "# Checklist\n");
  await configure("brief_review_gate: required\nbrief_review_rubric: " + rubric);
  assert.deepEqual(checkVault(vault), []);
  assert.equal(run(process.execPath, [path.join(vault, "scripts/wiki-check.mjs"), "--root", vault, "--strict"]),
    "wiki-check ok");
});

fixtureTest("review policy rejects invalid modes and unsafe or missing rubrics even with the gate off", async t => {
  const { root, vault, configure, put, move } = await setup(t);
  const { checkVault } = await loadWiki("wiki-check");
  const { briefMove } = await loadWiki("wiki-briefs");
  await put("later");
  const preview = () => briefMove(vault, { project: "wiki", "change-id": exampleId, lane: "next" }, { dryRun: true });
  for (const value of ["optional", "null", "false", "42", "[required]", "\n  - required"]) {
    await configure("brief_review_gate: " + value);
    assert.throws(preview, /brief_review_gate/);
    assert.ok(checkVault(vault).some(item => item.file === profile && item.message.includes("brief_review_gate")));
  }
  await write(root, "outside.md", "# Private\n");
  await write(vault, rubric, "# Checklist\n");
  const external = path.join(root, "external");
  await mkdir(external);
  await write(external, "outside.md", "# Private\n");
  await symlink(external, path.join(vault, "redirect"), process.platform === "win32" ? "junction" : "dir");
  const hidden = ["projects/wiki/check\u200blist.md", "projects/wiki/check\u202elist.md"];
  for (const file of hidden) await write(vault, file, "# Hidden\n");
  await mkdir(path.join(vault, "projects/wiki/.GiT"));
  await write(vault, "projects/wiki/.GiT/HEAD", "private\n");
  const invalid = ["null", "[]", "projects/wiki", "missing.md", "redirect/outside.md",
    "projects\\wiki\\checklist.md", ".git/HEAD", "projects/wiki/.GiT/HEAD", "_meta/local.md", ...hidden,
    "../outside.md", "projects/../" + rubric, path.join(vault, rubric), path.win32.format({ dir: "C:", base: "outside.md" })];
  if (process.platform !== "win32") {
    await symlink(path.join(vault, rubric), path.join(vault, "link.md"));
    invalid.push("link.md");
  }
  for (const value of invalid) {
    await configure("brief_review_gate: none\nbrief_review_rubric: " + value);
    assert.throws(preview, /brief_review_rubric/, value);
    assert.ok(checkVault(vault).some(item => item.file === profile && item.message.includes("brief_review_rubric")), value);
  }
  await configure("brief_review_gate: required\nbrief_review_rubric: " + rubric);
  assert.throws(() => move("next"), /brief-review-hash.*projects\/wiki\/checklist\.md/);
});

fixtureTest("wiki-check requires scalar review fields in Later even with the gate off", async t => {
  const { vault, put, configure } = await setup(t);
  const { checkVault } = await loadWiki("wiki-check");
  await configure("brief_review_gate: none");
  const fields = Object.keys(approval("a".repeat(64)));
  await put("later", Object.fromEntries(fields.map(key => [key, ["value"]])));
  const failures = checkVault(vault).filter(item => item.file === filename("later") &&
    item.rule === "brief-scalar" && item.severity === "fail");
  assert.deepEqual(failures.map(item => item.message).sort(), fields.map(key => key + " must be a scalar").sort());
});

fixtureTest("review is opt-in and only current approval permits required Next and Now moves", async t => {
  const { configure, hash, put, move, vault } = await setup(t);
  await put("later");
  const current = hash();
  move("next");
  await configure("brief_review_gate: none");
  move("now");
  await configure("brief_review_gate: required");
  move("parked");
  move("later");
  for (const lane of ["next", "now"]) assert.throws(() => move(lane), /brief_review_missing.*brief-review-hash/);
  const { briefMove } = await loadWiki("wiki-briefs");
  for (const invalid of [{ brief_review_status: "pending" }, { brief_review_by: undefined },
    { brief_review_by: "  " }, { brief_review_by: ["team"] }, { brief_review_by: "team\tadmin" },
    { brief_review_by: "team\u200badmin" }, { brief_review_by: "team\u202eadmin" },
    { brief_review_at: "2025-02-29" }, { brief_review_at: "2024-2-29" },
    { brief_review_sha256: current.toUpperCase() }, { brief_review_sha256: "a".repeat(63) }]) {
    await put("later", { ...approval(current), ...invalid });
    assert.throws(() => briefMove(vault, { project: "wiki", lane: "next", "change-id": exampleId }), /brief_review_missing/);
  }
  await put("later", approval(current));
  move("next");
  assert.equal(hash(), current);
  await put("next", approval(current), body + "Changed\n");
  assert.throws(() => move("now"), /brief_review_stale.*brief-review-hash/);
  await put("next", approval(current));
  move("now");
  assert.equal(hash(), current);
});

fixtureTest("required review protects Contributed returns to Now without blocking shipment", async t => {
  const { configure, put, move, hash, cli, vault } = await setup(t);
  await configure("repo: team/fork\nmerge_authority: external\nupstream_repository: team/source\nbrief_review_gate: required");
  const submission = {
    status: "contributed", upstream_pr: "https://github.com/team/source/pull/42",
    contributed_date: "2026-01-12", contributed_commit: "a".repeat(40),
  };
  await put("contributed", submission);
  assert.throws(() => move("now"), /brief_review_missing/);
  await put("contributed", { ...submission, ...approval(hash()) }, body + "Edited\n");
  assert.throws(() => move("now"), /brief_review_stale/);
  assert.equal(cli("brief-ship", "--change-id", exampleId, "--summary", "Integrated upstream",
    "--shipped-commit", "b".repeat(40), "--receipt", "c".repeat(64), "--date", "2026-01-13"), "brief-ship ok");
  assert.match(await read(vault, filename("shipped/2026-01")), /lane: shipped/);
});

export async function reviewAdmittedBrief(vault, file, inspect, clean) {
  const { parseFrontmatter } = await loadWiki("lib");
  const { briefReviewDigest } = await loadWiki("wiki-review-gates");
  const original = await read(vault, file);
  const admitted = inspect();
  const fields = approval(briefReviewDigest(parseFrontmatter(original)));
  for (const reviewer of ["maintainer", "second-reviewer"]) {
    if (reviewer === "second-reviewer") await write(vault, rubric, "# Updated checklist\n");
    const header = Object.entries({ ...fields, brief_review_by: reviewer })
      .map(([key, value]) => key + ": " + value).join("\n");
    await write(vault, file, original.replace("---\n", "---\n" + header + "\n"));
    clean();
    assert.deepEqual(inspect(), admitted);
    assert.equal(inspect({ preview: true }).payload.reviewed_brief_sha256, admitted.reviewed_brief_sha256);
  }
  await write(vault, file, original.replace("---\n", "---\nscope_specs: expanded\n"));
  assert.throws(() => inspect(), /Admission drift: review.scope_specs/);
}

async function shippedPrerequisite(vault) {
  const dependency = exampleId.replace("pin-note", "done");
  const directory = "projects/wiki/briefs/shipped/2026-01";
  await mkdir(path.join(vault, directory));
  await write(vault, directory + "/" + dependency + ".md", markdown({ data: {
    type: "brief", project: "wiki", slug: "done", change_id: dependency, title: "Done", lane: "shipped",
    status: "shipped", shipped_date: "2026-01-12", shipped_commit: "abcdef0", receipt_sha256: "none", summary: "Done",
  }, body: "# Done\n" }));
  return dependency;
}

fixtureTest("required review allows Later dependencies and Next priority but routes Next dependency edits through Later", async t => {
  const { vault, configure, cli, put, hash, move } = await setup(t);
  const dependency = await shippedPrerequisite(vault);
  const revise = (...args) => cli("brief-reprioritize", "--change-id", exampleId, ...args);
  await configure("brief_review_gate: required");
  await put("later");
  revise("--depends-on", dependency);
  assert.ok((await read(vault, filename("later"))).includes("depends_on: " + dependency));
  const reviewed = hash();
  await put("later", { depends_on: dependency, ...approval(reviewed) });
  move("next");
  revise("--priority", "2");
  assert.equal(hash(), reviewed);
  const before = await read(vault, filename("next"));
  assert.match(before, /priority: 2/);
  assert.throws(() => revise("--depends-on", "none"),
    /brief_review_stale.*later.*brief-reprioritize --depends-on.*re-review.*brief-review-hash.*next/);
  assert.equal(await read(vault, filename("next")), before);
  move("later");
  revise("--depends-on", "none");
  assert.throws(() => move("next"), /brief_review_stale/);
  await put("later", { priority: 2, ...approval(hash()) });
  move("next");
});

fixtureTest("audit withholds unreviewed Later candidates even with a shipped prerequisite", async t => {
  const { vault, configure, cli, put, hash } = await setup(t);
  const dependency = await shippedPrerequisite(vault);
  const audit = () => JSON.parse(cli("brief-audit", "--json"));
  const fields = { depends_on: dependency };
  await put("later", fields);
  assert.deepEqual(audit().promotionCandidates, [exampleId]);
  await configure("brief_review_gate: required");
  assert.deepEqual(audit().promotionCandidates, []);
  assert.match(cli("brief-audit"), /brief_review_missing/);
  const approved = { ...fields, ...approval(hash()) };
  await put("later", approved);
  assert.deepEqual(audit().promotionCandidates, [exampleId]);
  await put("later", { ...approved, title: "Edited" });
  assert.deepEqual(audit().promotionCandidates, []);
  assert.ok(audit().briefs[0].problems.includes("brief_review_stale"));
});

fixtureTest("wave planning, audit and wiki-check agree on Next review and check Now after edits", async t => {
  const { vault, configure, cli, put, hash, move } = await setup(t);
  const { checkVault } = await loadWiki("wiki-check");
  const findings = () => checkVault(vault).filter(item => item.rule === "brief-review");
  const plan = () => {
    gitIn(vault, "add", ".");
    commitFixture(vault);
    return JSON.parse(cli("wave-plan", "--json"));
  };
  await configure("brief_review_gate: required");
  await put("next");
  const approved = approval(hash());
  for (const [reason, fields] of [["brief_review_missing", {}], ["brief_review_stale", { ...approved, title: "Edited" }]]) {
    await put("next", fields);
    const result = plan();
    assert.equal(result.topSingle, null);
    assert.equal(result.excluded[0].blockers[0].type, reason);
    assert.ok(JSON.parse(cli("brief-audit", "--json")).blockedNext[0].problems.includes(reason));
    assert.ok(findings().some(item => item.file === filename("next") && item.message.includes(reason)));
  }
  await put("next", approved);
  const { createOverlapCheck } = await loadWiki("wiki-overlap");
  const compare = createOverlapCheck(vault, "wiki", { wave: true });
  assert.equal(compare([exampleId]).conflicts.some(item => item.type === "brief_review_stale"), false);
  await put("next", approved, body + "Changed during planning");
  assert.ok(compare([exampleId]).conflicts.some(item => item.type === "brief_review_stale"));
  await put("next", approved);
  await configure("brief_review_gate: unknown");
  const invalid = plan();
  assert.equal(invalid.topSingle, null);
  assert.match(invalid.excluded[0].blockers[0].detail, /brief_review_gate/);
  await configure("brief_review_gate: required");
  assert.equal(plan().topSingle.changeId, exampleId);
  assert.deepEqual(findings(), []);
  move("now");
  await put("now", approved, body + "Edit");
  assert.ok(findings().some(item => item.file === filename("now") && item.message.includes("brief_review_stale")));
  await put("now");
  assert.ok(findings().some(item => item.message.includes("brief_review_missing")));
  await configure("brief_review_gate: none");
  assert.deepEqual(findings(), []);
});
