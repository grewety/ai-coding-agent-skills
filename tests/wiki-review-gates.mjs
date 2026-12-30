import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { cp, mkdir, readdir, rename, symlink, unlink, writeFile } from "node:fs/promises";
import { stringify } from "yaml";
import path from "node:path";
import { fixtureTest, testChildEnvironment } from "./test-shards.mjs";
import {
  boot, commitFixture, digest, exampleId, gitIn, loadWiki, markdown, privateFixtureDirectory, read, repoPair, run, scratch, snapshotFiles, write,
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
  const env = testChildEnvironment({ ...process.env });
  delete env.RECORDS_ROOT;
  const cli = (...args) => run(process.execPath, [path.join(vault, "scripts/wiki.mjs"),
    ...args, "--root", vault, "--project", "wiki"], { env });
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
  const fields = ["brief_review_", "brief_review_2_"].flatMap(prefix =>
    ["status", "by", "family", "at", "sha256"].map(key => prefix + key));
  await put("later", Object.fromEntries(fields.map(key => [key, ["value"]])));
  const failures = checkVault(vault).filter(item => item.file === filename("later") &&
    item.rule === "brief-scalar" && item.severity === "fail");
  assert.deepEqual(failures.map(item => item.message).sort(), fields.map(key => key + " must be a scalar").sort());
});

fixtureTest("review is opt-in and only current approval permits required Next and Now moves", async t => {
  await t.test("reviewed intake revocations stay verifiable and permit parking", revokedReview);
  await t.test("review recording refuses unsafe sources without writing", recordingRefusals);
  await t.test("dual recording isolates slots, compares both hashes and guards promotion", dualRecording);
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
    const header = Object.entries({ ...fields, brief_review_by: reviewer, brief_review_family: "alpha",
      brief_review_2_by: "peer", brief_review_2_at: "2026-01-12", brief_review_2_family: "beta",
      brief_review_2_status: "approved", brief_review_2_sha256: fields.brief_review_sha256 })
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
  await mkdir(path.join(vault, directory), { recursive: true });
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
  await t.test("dual review rejects stale, conflicting and equivalent attestations across readers", dualReaders);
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

const gate = { id: "visual-check", phase: "pre_finish", trigger: "always", mode: "evidence_only", required: true };
const definition = (...gates) => stringify({ custom_review_gates: gates }).trimEnd();
const head = "b".repeat(40);
const pass = {
  gate_id: gate.id, phase: gate.phase, head_sha: head, status: "pass", reviewed_by: "maintainer",
  reviewed_at: "2024-02-29", evidence_ref: "reports/ui", findings_count: 0, findings_summary: "",
};
const waived = { ...pass, status: "waived", waiver_reason: "Operator approved a documented exception" };
const failure = { ...pass, status: "fail", findings_count: 2, findings_summary: "Layout | mismatch" };

async function evidenceStore(root, id = exampleId) {
  const relative = "changes/" + id;
  await mkdir(path.join(root, relative), { recursive: true });
  const file = relative + "/review-gates.json";
  return { file, record: attempts => write(root, file, JSON.stringify(attempts)) };
}

fixtureTest("custom review gates default off, count rubric links and validate YAML policy without running descriptors", async t => {
  const { root, vault, configure } = await setup(t);
  const { checkVault } = await loadWiki("wiki-check");
  const { customReviewPolicy } = await loadWiki("wiki-review-gates");
  const policy = () => customReviewPolicy(vault, "wiki");
  const clean = () => assert.deepEqual(checkVault(vault), []);
  clean();
  assert.deepEqual(policy(), []);
  await configure("custom_review_gates: []");
  clean();
  await write(vault, rubric, "# Local checklist\n");
  const command = { ...gate, id: "api", mode: "command", command: "exit 1", trusted_sha256: "a".repeat(64) };
  await configure(definition({ ...gate, rubric }, command));
  clean();
  assert.equal(policy()[1].command, "exit 1");
  assert.equal(run(process.execPath, [path.join(vault, "scripts/wiki-check.mjs"), "--root", vault, "--strict"]),
    "wiki-check ok");
  await configure("custom_review_gates: " + JSON.stringify([{ ...gate, rubric }]));
  clean();
  const external = path.join(root, "external");
  await mkdir(external);
  await write(external, "item.md", "# Secret\n");
  await symlink(external, path.join(vault, "redirect"), process.platform === "win32" ? "junction" : "dir");
  await write(vault, "unsafe\u200b.md", "# Hidden\n");
  const unsafe = ["not-found.md", "redirect/item.md", "../external/item.md", "projects/../" + rubric,
    "projects\\wiki\\checklist.md", ".git/config.md", "projects/.Git/readme.md", "_meta/local.md",
    "unsafe\u200b.md", "README.txt", path.join(vault, rubric)];
  const invalid = [{ id: "Bad" }, { id: "bad--id" }, { required: "true" }, { required: 1 }, { extra: true },
    { phase: "early" }, { mode: "other" }, { trigger: "sometimes" }, { trigger: "paths:../src" },
    { trigger: "paths:" }, { trigger: "brief_tag:foo," }, { mode: "skill" }, { mode: "skill", skill: "../foo" },
    { mode: "command", command: "untrusted" }, { ...command, trusted_sha256: "bad" }, { ...command, command: "" },
    { ...command, trusted_sha256: "A".repeat(64) }, { command: "unexpected" }, ...unsafe.map(rubric => ({ rubric }))];
  for (const fields of [definition(gate, { ...gate }), definition(gate) + "\n    id: another",
    "custom_review_gates: always", ...invalid.map(fields => definition({ ...gate, ...fields }))]) {
    await configure(fields);
    assert.throws(policy, undefined, fields);
    assert.ok(checkVault(vault).some(item => item.severity === "fail" && item.file === profile), fields);
  }
});

fixtureTest("wave-plan publishes the union of automatic and opt-in gates and blocks unknown IDs", async t => {
  await t.test("brief_tag distinguishes quoted scalars from flow lists", async () => {
    const { parseFrontmatter, gateTags } = await loadWiki("wiki-markdown");
    const { resolveReviewGates } = await loadWiki("wiki-review-gates");
    const gates = [{ ...gate, trigger: "brief_tag:wip" }];
    for (const key of ["tags", "labels"]) {
      for (const tag of ["[wip]", "[wip] fix [api]"]) {
        const { data } = parseFrontmatter(`---\n${key}: "${tag}"\n---\n`);
        assert.deepEqual(gateTags(data[key]), [tag]);
        assert.deepEqual(resolveReviewGates(gates, data), []);
      }
      const list = parseFrontmatter(`---\n${key}: [wip]\n---\n`);
      assert.deepEqual(resolveReviewGates(gates, list.data), gates);
    }
  });
  const { vault, configure, cli, put } = await setup(t);
  const { checkVault } = await loadWiki("wiki-check");
  const plan = () => {
    gitIn(vault, "add", ".");
    commitFixture(vault);
    return JSON.parse(cli("wave-plan", "--json"));
  };
  await put("next");
  assert.equal(plan().topSingle.customReviewGates, undefined);
  const gates = [
    { ...gate, rubric },
    { ...gate, id: "ui", trigger: "paths:docs/**,src/**/*.mjs" },
    { ...gate, id: "audit", trigger: "brief_tag:public,design", phase: "pre_plan" },
    { ...gate, id: "api", trigger: "brief_tag:api", mode: "skill", skill: "api-contract" },
    { ...gate, id: "perf", trigger: "opt_in", required: false, phase: "post_merge" },
  ];
  await write(vault, rubric, "# Checklist\n");
  await configure(definition(...gates));
  await put("next", { scope_paths: "src/one/two/file.mjs", tags: ["public"], labels: "api, other", review_gates: "perf" });
  const result = plan();
  assert.deepEqual(result.topSingle.customReviewGates, gates);
  assert.deepEqual(result.recommendation.briefs[0].customReviewGates, gates);
  await put("next", { scope_paths: "src/file.mjs" });
  assert.deepEqual(plan().topSingle.customReviewGates, gates.slice(0, 2));
  await put("next", { review_gates: "perf, api" });
  assert.deepEqual(plan().topSingle.customReviewGates, [gates[0], gates[3], gates[4]]);
  await put("next", { scope_paths: "src/" });
  assert.deepEqual(plan().topSingle.customReviewGates, gates.slice(0, 2));
  await mkdir(path.join(vault, "src"));
  await write(vault, "src/app.ts", "export {};\n");
  await put("next", { scope_paths: "src" });
  assert.equal(plan().excluded[0].blockers[0].detail,
    "Append '/' to directory scope 'src' when path review gates are configured");
  await put("next", { scope_paths: "src/app.ts", review_gates: null, tags: "[wip] note", labels: "" });
  assert.deepEqual(plan().topSingle.customReviewGates, [gates[0]]);
  await put("next", { scope_paths: "None", tags: "", labels: "   " });
  assert.deepEqual(plan().topSingle.customReviewGates, [gates[0]]);
  await put("next", { scope_paths: undefined });
  assert.match(plan().excluded[0].blockers[0].detail, /scope_paths/);
  await put("next", { review_gates: "missing" });
  const blocked = plan();
  assert.equal(blocked.topSingle, null);
  assert.match(blocked.excluded[0].blockers[0].detail, /review_gates/);
  assert.ok(checkVault(vault).some(item => item.rule === "custom-review-gates"));
  await put("next", { review_gates: ["perf"] });
  assert.ok(checkVault(vault).some(item => item.rule === "brief-scalar"));
  await configure(definition(gate, { ...gate }));
  assert.equal(plan().topSingle, null);
});

fixtureTest("path review gates validate the entire scope and match literal prefixes without recursive wildcards", async () => {
  const { resolveReviewGates } = await loadWiki("wiki-review-gates");
  const match = (scope_paths, pattern = "src/**/*.mjs", fields) =>
    resolveReviewGates([{ ...gate, trigger: "paths:" + pattern }], { lane: "next", scope_paths, ...fields }).length;
  assert.equal(match("src"), 1);
  assert.equal(match("src", "src/**"), 1);
  assert.equal(match("src/app.ts", "src/**/*.tsx"), 0);
  assert.equal(match("src/app.ts/", "src/**/*.tsx"), 1);
  assert.equal(match("src/.a.mjs", "src/??.mjs"), 1);
  assert.equal(match("src/.a.mjs", "src/**/a*.mjs"), 0);
  assert.equal(match("a.xyz.b", "a*?y?*.b"), 1);
  assert.equal(match("a.xyz.b", "a*?x?*.b"), 1);
  assert.equal(match("a.xyz.b", "a*?z?*.b"), 0);
  assert.equal(match("aa", "a*a?"), 0);
  assert.equal(match("None", "**"), 0);
  assert.equal(match("src/a.mjs", undefined, { review_gates: null }), 1);
  for (const invalid of ["src/a.mjs, ../escape", "/src/a.mjs", path.posix.join("C:", "src/a.mjs"), "src/a.mjs, ",
    "src/a.mjs,,src/b", "none, src/a.mjs", "src/a.mjs, None", "src\\..\\file"]) {
    assert.throws(() => match(invalid), /scope_paths/, invalid);
    assert.throws(() => match(invalid, undefined, { review_gates: gate.id }), /scope_paths/, invalid);
  }
  const start = performance.now();
  assert.equal(match("a".repeat(60), "*a".repeat(12) + "*b"), 0);
  assert.equal(match("a".repeat(8000), "*" + "a".repeat(4000) + "b*"), 0);
  assert.ok(performance.now() - start < 50);
});

fixtureTest("only the latest well-formed review for the exact gate, phase and revision qualifies", async () => {
  const { verifyReviewGates } = await loadWiki("wiki-review-gates");
  const verify = (...records) => verifyReviewGates([gate], records, head);
  verify(failure, pass);
  verify(waived);
  verify({ ...failure, findings_count: 0 }, pass);
  for (const invalid of [{ status: "waived" }, { status: "unknown" }, { reviewed_at: "2026-02-29" },
    { head_sha: head.toUpperCase() }, { status: "fail", findings_summary: "" },
    { reviewed_by: "\u200b" }, { head_sha: "abcdef0" }, { phase: "bad" }, { findings_count: -1 },
    { findings_count: 0.1 }, { findings_summary: "unsafe\n" }, { evidence_ref: " " }, { evidence_ref: "a\u202eb" },
    { duration_ms: -1 }, { rework_rounds: 1.5 }, { unknown: true }]) {
    assert.throws(() => verify({ ...pass, ...invalid }, pass), /schema/);
  }
  for (const record of [failure, { ...pass, status: "skipped" }, { ...waived, head_sha: "c".repeat(40) }]) {
    assert.throws(() => verify(pass, record), /did not pass|Stale/);
  }
  assert.throws(() => verify({ ...pass, phase: "pre_plan" }), /Missing/);
  assert.throws(() => verifyReviewGates([gate], [pass], "a".repeat(40)), /Stale/);
});

fixtureTest("shipment refuses missing, linked, malformed or stale records and audits post-merge gates separately", async t => {
  const { root, vault, configure, cli, put } = await setup(t);
  const { checkVault } = await loadWiki("wiki-check");
  const { file, record } = await evidenceStore(root);
  const after = { ...gate, id: "smoke", phase: "post_merge" };
  const before = { ...gate, id: "plan", phase: "pre_plan" };
  await configure(definition(gate, before, after, { ...gate, id: "extra", trigger: "opt_in", required: false }));
  await put("now", { review_gates: "extra" });
  const ship = (...args) => cli("brief-ship", "--change-id", exampleId, "--summary", "Done",
    "--shipped-commit", head, "--date", "2026-01-12", ...args);
  const flags = ["--records-root", root];
  assert.throws(() => ship(), /records-root/);
  assert.throws(() => ship(...flags), /Missing required/);
  await write(root, file, "invalid");
  assert.throws(() => ship(...flags), /malformed/);
  await record([{ ...pass, head_sha: "a".repeat(40) }]);
  assert.throws(() => ship(...flags), /Stale/);
  await record([pass]);
  assert.throws(() => ship(...flags), /plan/);
  const valid = [pass, { ...waived, gate_id: before.id, phase: before.phase }];
  await record(valid);
  if (process.platform !== "win32") {
    await rename(path.join(root, file), path.join(root, "linked.json"));
    await symlink(path.join(root, "linked.json"), path.join(root, file));
    assert.throws(() => ship(...flags), /Unsafe/);
    await rename(path.join(root, "linked.json"), path.join(root, file));
  }
  assert.match(ship(...flags, "--dry-run"), /dry-run/);
  gitIn(vault, "config", "user.name", "Test");
  gitIn(vault, "config", "user.email", "test@example.com");
  gitIn(vault, "config", "core.hooksPath", ".githooks");
  gitIn(vault, "add", ".");
  commitFixture(vault);
  assert.equal(ship(...flags, "--commit"), "brief-ship ok");
  const { vaultState } = await loadWiki("wiki-vault-lock");
  assert.ok(!(await readdir(vaultState(vault))).includes("vault-git.lock"));
  assert.equal(gitIn(vault, "status", "--short"), "");
  assert.deepEqual(checkVault(vault), []);
  const strict = [path.join(vault, "scripts/wiki-check.mjs"), "--root", vault, "--strict"];
  assert.equal(run(process.execPath, strict), "wiki-check ok");
  assert.equal(run(process.execPath, strict, { env: { ...process.env, RECORDS_ROOT: root } }), "wiki-check ok");
  assert.throws(() => run(process.execPath, [...strict, ...flags]), /smoke/);
  const check = () => checkVault(vault, { recordsRoot: root }).filter(item => item.rule === "custom-review-gates");
  assert.match(check()[0].message, /smoke/);
  await record([...valid, { ...pass, gate_id: after.id, phase: after.phase }]);
  assert.deepEqual(check(), []);
  assert.equal(run(process.execPath, [...strict, ...flags]), "wiki-check ok");
  const shipped = filename("shipped/2026-01");
  const text = await read(vault, shipped);
  const stamp = "visual-check:pre_finish, plan:pre_plan, smoke:post_merge";
  assert.ok(text.includes(stamp));
  const legacy = shipped.replace(exampleId, await shippedPrerequisite(vault));
  await write(vault, legacy, (await read(vault, legacy)).replace("---\n", "---\nreview_gates: extra\n"));
  await configure(definition({ ...gate, id: "new" }, { ...gate, id: "files", trigger: "paths:**" }));
  assert.deepEqual(checkVault(vault), []);
  assert.deepEqual(checkVault(vault, { recordsRoot: root }), []);
  for (const invalid of ["bad--id:pre_plan", "plan", "plan:other", "plan:pre_plan:more",
    "plan:pre_plan,", "plan:pre_plan, plan:pre_plan", "none, plan:pre_plan"]) {
    await write(vault, shipped, text.replace(stamp, invalid));
    assert.ok(checkVault(vault).some(item => item.message.includes("review_gates_required")), invalid);
  }
  await write(vault, shipped, text);
  await record([{ ...pass, head_sha: "c".repeat(40) }]);
  assert.match(check()[0].message, /Stale/);
});

fixtureTest("wave-recap aggregates attempts, writes only on request and stops after clean reviews", async t => {
  const { root, vault, configure, cli, put } = await setup(t);
  const { record } = await evidenceStore(root);
  await configure(definition(gate));
  await put("now", { scope_specs: "none" });
  await record([pass]);
  cli("brief-ship", "--change-id", exampleId, "--summary", "Done", "--date", "2026-01-12",
    "--shipped-commit", head, "--records-root", root);
  const wave = async (wave_id, shipped_change_ids = [exampleId]) => {
    const friction = JSON.stringify({ schema_version: 1, project: "wiki", wave_id, complete: true, events: [] });
    await write(root, "events.json", friction);
    await write(root, "wave.json", JSON.stringify({
      schema_version: 1, project: "wiki", wave_id, date: "2026-01-12", state: "completed",
      shipped_change_ids, friction_log: { source: "events.json", sha256: digest(friction) },
    }));
  };
  const recap = (...args) => cli("wave-recap", "--wave-record", "wave.json", "--evidence-root", root,
    "--records-root", root, ...args);
  const drafts = async () => (await readdir(path.join(vault, "projects/wiki/briefs/later"))).filter(f => f.endsWith(".md"));
  await wave("one");
  const initial = await snapshotFiles(vault);
  for (const findings_summary of ["/home/bob/x", "ghp_" + "x".repeat(36), "$HOME/file", "username=example"]) {
    await record([{ ...failure, findings_summary }, pass]);
    assert.throws(() => recap("--write-recap", "--write-briefs"), /Unsafe findings_summary/);
    assert.deepEqual(await snapshotFiles(vault), initial);
  }
  await record([failure, pass]);
  assert.deepEqual(JSON.parse(recap()).candidates, []);
  await record([{ ...failure, rework_rounds: 2, duration_ms: 10 }, { ...pass, status: "skipped" },
    { ...pass, findings_count: 1, findings_summary: "Small defect", duration_ms: 1.5 }, waived, pass]);
  const before = await snapshotFiles(vault);
  const preview = JSON.parse(recap("--json"));
  const md = recap("--markdown");
  assert.deepEqual(await snapshotFiles(vault), before);
  const [row] = preview.review_gates;
  assert.deepEqual({ ...row, evidence: undefined }, {
    gate_id: gate.id, runs: 5, pass: 2, fail: 1, skipped: 1, waived: 1, actionable_runs: 2,
    findings_count: 3, failure_reasons: [failure.findings_summary], duration_ms: 11.5, rework_rounds: 2, evidence: undefined,
  });
  assert.match(md, /visual-check \| 5 \| 2 \| 1 \| 1 \| 1 \| Layout &#124; mismatch/);
  assert.equal(preview.candidates.length, 1);
  assert.equal(preview.candidates[0].gate_id, gate.id);
  recap("--write-recap");
  assert.deepEqual(await drafts(), []);
  assert.equal(await read(vault, "logs/wave-recaps/wiki/one.md"), md + "\n");
  assert.deepEqual(JSON.parse(await read(vault, "logs/wave-recaps/wiki/one.json")), preview);
  recap("--write-recap", "--write-briefs");
  const draft = preview.candidates[0].change_id + ".md";
  assert.deepEqual(await drafts(), [draft]);
  const draftPath = lane => "projects/wiki/briefs/" + lane + "/" + draft;
  assert.match(await read(vault, draftPath("later")), /^review_gate_key: visual-check$/m);
  const nextId = exampleId.replace("pin-note", "new-feature");
  const second = await evidenceStore(root, nextId);
  const shipped = filename("shipped/2026-01");
  await write(vault, shipped.replace(exampleId, nextId), (await read(vault, shipped)).replaceAll("pin-note", "new-feature"));
  await wave("two", [nextId]);
  await second.record([failure, pass]);
  assert.equal(JSON.parse(recap()).candidates[0].gate_id, gate.id);
  recap("--write-briefs");
  assert.deepEqual(await drafts(), [draft]);
  for (const lane of ["next", "now"]) {
    cli("brief-move", "--change-id", preview.candidates[0].change_id, "--lane", lane);
    recap("--write-briefs");
    assert.deepEqual(await drafts(), []);
    assert.match(await read(vault, draftPath(lane)), /review_gate_key: visual-check/);
  }
  await wave("both", [exampleId, nextId]);
  assert.equal(JSON.parse(recap()).review_gates[0].runs, 7);
  await wave("clean", [nextId]);
  await second.record([pass]);
  assert.deepEqual(JSON.parse(recap("--write-briefs")).candidates, []);
  assert.deepEqual(await drafts(), []);
});

async function dualRecording(t) {
  const { vault, configure, put, hash, cli, move } = await setup(t);
  await configure("brief_review_gate: dual");
  await put("later");
  const file = filename("later");
  const text = (await read(vault, file)).replaceAll("\n", "\r\n").trimEnd();
  await write(vault, file, text);
  const pin = hash();
  const record = (slot, sha, ...extra) => JSON.parse(cli("brief-review-record", "--change-id", exampleId,
    "--slot", slot, "--status", "approved", "--by", "peer " + slot, "--family", "family-" + slot,
    "--at", "2024-02-29", "--review-sha", pin, "--expected-sha", sha, "--json", ...extra));
  const before = await snapshotFiles(vault);
  assert.equal(record("1", digest(text), "--dry-run").problem, "brief_review_missing");
  assert.deepEqual(await snapshotFiles(vault), before);
  const first = record("1", digest(text));
  assert.equal(first.sourceSha256, digest(await read(vault, file)));
  assert.throws(() => move("next"), /brief_review_missing/);
  assert.throws(() => record("2", digest(text)), /CAS conflict/);
  assert.throws(() => record("2", first.sourceSha256, "--slot", "1"), /duplicate/);
  assert.equal(record("2", first.sourceSha256).problem, null);
  const both = await read(vault, file);
  assert.equal(both.replace(/^brief_review_.*\r\n/gm, ""), text);
  assert.equal(hash(), pin);
  const revoked = JSON.parse(cli("brief-review-record", "--change-id", exampleId, "--slot", "2",
    "--status", "revoked", "--by", "peer 2", "--family", "family-2", "--at", "2024-02-29",
    "--review-sha", pin, "--expected-sha", digest(both)));
  assert.equal(revoked.problem, "brief_review_missing");
  assert.throws(() => move("next"), /brief_review_missing/);
  await write(vault, file, both + " edit");
  assert.throws(() => record("2", digest(both + " edit")), /stale/);
  await write(vault, file, both);
  move("next");
}

async function dualReaders(t) {
  const { vault, configure, put, cli, hash, move } = await setup(t);
  const { checkVault } = await loadWiki("wiki-check");
  const { briefReviewProblem } = await loadWiki("wiki-review-gates");
  await configure("brief_review_gate: dual");
  await put("next");
  const pin = hash();
  const pair = { ...approval(pin), brief_review_family: "alpha", brief_review_2_by: "peer",
    brief_review_2_status: "approved", brief_review_2_at: "2024-02-29",
    brief_review_2_sha256: pin, brief_review_2_family: "beta" };
  for (const bad of [{ brief_review_family: "" }, { brief_review_2_family: "ＡLPHA" },
    { brief_review_2_by: " Maintainer " }, { brief_review_by: "a + b" }, { brief_review_2_at: "2025-02-29" },
    { brief_review_family: "bad/name" }, { brief_review_2_family: undefined },
    ...["changes_requested", "rejected", "revoked", "invalid"].map(brief_review_status => ({ brief_review_status }))]) {
    assert.equal(briefReviewProblem({ required: true, dual: true }, { data: { ...pair, ...bad }, body }),
      "brief_review_missing");
  }
  for (const [bad, code] of [[{ brief_review_2_family: " " }, "brief_review_missing"],
    [{ brief_review_2_sha256: "f".repeat(64) }, "brief_review_stale"]]) {
    await put("next", { ...pair, ...bad });
    gitIn(vault, "add", ".");
    commitFixture(vault);
    assert.equal(JSON.parse(cli("wave-plan", "--json")).excluded[0].blockers[0].type, code);
    assert.match(cli("brief-audit"), new RegExp(code));
    assert.throws(() => move("now"), new RegExp(code));
    assert.ok(checkVault(vault).some(row => row.rule === "brief-review" && row.message.includes(code)));
  }
  await put("next", pair);
  assert.ok(!checkVault(vault).some(row => row.rule === "brief-review"));
  move("now");
}

async function revokedReview(t) {
  const { vault } = await setup(t);
  const recordsRoot = privateFixtureDirectory(await scratch(t));
  const configRoot = privateFixtureDirectory(await scratch(t));
  const wikiScripts = await scratch(t);
  await cp(path.join(vault, "scripts"), wikiScripts, { recursive: true });
  const load = name => import(pathToFileURL(path.join(wikiScripts, name + ".mjs")));
  const { checkVault } = await load("wiki-check");
  const { briefMove } = await load("wiki-briefs");
  const { issueIntake, contributionAdmission } = await load("wiki-issue-intake");
  const { canonical, recordState, checkIntakeReviews } = await load("wiki-contribution-intake");
  const { scriptsDigest } = await import("../skills/delivery-operations/release-train-supervisor/scripts/contribution-admission.mjs");
  const prior = process.env;
  t.after(() => { process.env = prior; });
  process.env = Object.fromEntries(Object.entries(prior).filter(([key]) =>
    !/^(?:XDG_(?:STATE|CONFIG)_HOME|RECORDS_ROOT|OPENSPEC_DELIVERY_)/i.test(key)));
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const der = publicKey.export({ type: "spki", format: "der" });
  const auth = { operator_id: "maintainer", method: "ed25519", operator_public_key_sha256: digest(der) };
  const options = { project: "wiki", recordsRoot, configRoot };
  const project = "---\ntype: project\nproject_key: wiki\nrepo: fixture/wiki\nbrief_review_gate: required\n" +
    "intake_decision_auth: " + JSON.stringify(auth) + "\n---\n";
  await write(vault, profile, project);
  await write(configRoot, "intake-runtime.json", canonical({ ...options, vault, wikiScripts, repository: "fixture/wiki",
    scripts_sha256: scriptsDigest(wikiScripts), project_sha256: digest(project),
    wiki_sha256: digest(await read(wikiScripts, "wiki-contribution-intake.mjs")) }));
  await write(configRoot, "intake-operator-key.json", canonical({ ...auth, project: "wiki", public_key: der.toString("base64") }));
  const evidence = { schema_version: 1, kind: "manual", source_ref: "report", body_sha256: digest("sample") };
  await write(recordsRoot, "input.json", canonical(evidence));
  const [{ change_id, evidence_sha256 }] = issueIntake(vault, { ...options, manual: true, write: true,
    "source-origin": "external-manual", "source-ref": "report", "evidence-file": path.join(recordsRoot, "input.json") }).created;
  const file = "projects/wiki/briefs/later/" + change_id + ".md";
  const outcome = { criteria: "Visible", requirements: "Count", exclusions: "Editing", effects: "none" };
  const original = (await read(vault, file)).replace("---\n", "---\nscope_paths: sample.md\nreviewed_outcome: " +
    JSON.stringify(outcome) + "\n");
  await write(vault, file, original);
  const manualConfirmation = { source_ref: "report", evidence_sha256, body: "sample" };
  const inspect = input => contributionAdmission(vault, "wiki", change_id, { ...options, manualConfirmation, ...input });
  await mkdir(path.join(recordsRoot, "intake", "decisions"), { mode: 0o700 });
  async function retain(revoke) {
    const { payload } = inspect({ preview: true, revoke, decidedAt: revoke ? "2025-01-02T00:00:00Z" : "2025-01-01T00:00:00Z" });
    const signature = sign(null, Buffer.from(canonical(payload)), privateKey).toString("base64");
    const bytes = canonical({ ...payload, proof: { signature } });
    const state = recordState({ tuple: { change_id } }, options);
    const row = state.history({ revision: payload.decision_revision, decided_at: payload.decided_at,
      status: payload.status, digest: digest(bytes), prints: {} });
    await writeFile(state.file, bytes);
    await writeFile(row.file, row.next);
    await writeFile(state.ledger, row.high);
  }
  const { parseFrontmatter } = await load("lib");
  const { briefReviewDigest } = await load("wiki-review-gates");
  const reviewed = original.replace("---\n", "---\n" + stringify(approval(briefReviewDigest(parseFrontmatter(original)))));
  await write(vault, file, reviewed);
  assert.throws(() => inspect({ preview: true }), /prior intake approval/);
  assert.ok(checkVault(vault, options).some(row => row.file === file && row.message.includes("prior intake approval")));
  await write(vault, file, original);
  await retain(false);
  await write(vault, file, reviewed);
  const findings = opts => checkVault(vault, opts).filter(row => row.file === file);
  const offline = { configRoot: path.join(configRoot, "offline"), recordsRoot: path.join(recordsRoot, "offline") };
  assert.deepEqual(findings(offline), []);
  assert.deepEqual(findings(options), []);
  await retain(true);
  assert.deepEqual(findings(offline), []);
  assert.deepEqual(findings(options), []);
  assert.throws(() => checkIntakeReviews(parseFrontmatter(reviewed).data, options, true), /prior intake approval/);
  assert.throws(() => inspect(), /Decision revoked/);
  const move = { ...options, manualConfirmation, "change-id": change_id };
  assert.throws(() => briefMove(vault, { ...move, lane: "next" }, { dryRun: true }), /Decision revoked/);
  assert.equal(inspect({ preview: true }).payload.status, "approved");
  process.env.OPENSPEC_DELIVERY_CONFIG_ROOT = configRoot;
  process.env.RECORDS_ROOT = recordsRoot;
  gitIn(vault, "config", "user.name", "Fixture");
  gitIn(vault, "config", "user.email", "fixture@example.com");
  gitIn(vault, "add", ".");
  commitFixture(vault);
  briefMove(vault, { ...move, lane: "parked", commit: true, commitTransition: true });
  assert.match(gitIn(vault, "show", "HEAD:" + file.replace("/later/", "/parked/")), /^lane: parked$/m);
}

async function recordingRefusals(t) {
  const { root, vault, configure, put, hash } = await setup(t);
  await configure("brief_review_gate: required");
  await put("later");
  const file = filename("later");
  const text = await read(vault, file);
  const pin = hash();
  const args = ["--root", vault, "brief-review-record", "--project", "wiki", "--change-id", exampleId,
    "--slot", "1", "--by", "peer", "--at", "2024-02-29", "--status", "approved", "--review-sha", pin];
  const cli = (extra, env = {}) => run(process.execPath, [path.join(vault, "scripts/wiki.mjs"), ...args, ...extra],
    { env: testChildEnvironment({ ...process.env, ...env }) });
  async function refuse(extra, error, env) {
    const before = await snapshotFiles(vault);
    assert.throws(() => cli(extra, env), error);
    assert.deepEqual(await snapshotFiles(vault), before);
  }
  await refuse([], /--expected-sha/);
  await refuse(["--expected-sha", "invalid"], /--expected-sha/);
  const expected = ["--expected-sha", digest(text)];
  assert.match(cli(["--help"]), /VAULT_STATE supports --dry-run only/);
  const shared = { VAULT_STATE: path.join(root, "uncreated") };
  await refuse(expected, /brief-review-record.*VAULT_STATE.*--dry-run only/, shared);
  assert.equal(JSON.parse(cli([...expected, "--dry-run"], shared)).dryRun, true);
  assert.ok(!(await readdir(root)).includes("uncreated"));
  for (const [field, replacement] of [["project", "other"], ["lane", "now"],
    ["change_id", exampleId.replace("pin-note", "other")], ["slug", "other"]]) {
    const source = text.replace(new RegExp("^" + field + ": .*", "m"), field + ": " + replacement);
    await write(vault, file, source);
    await refuse(["--expected-sha", digest(source)], /invalid brief/i);
  }
  const duplicate = text.replace("---\n", "---\nbrief_review_by: one\nbrief_review_by: two\n");
  await write(vault, file, duplicate);
  await refuse(["--expected-sha", digest(duplicate)], /invalid brief/i);
  await put("later", { brief_review_family: "old-family", brief_review_by: "first" });
  await refuse(["--expected-sha", digest(await read(vault, file))], /--family/);
  await write(vault, file, text);
  const source = path.join(vault, file);
  const alias = path.join(vault, "projects/wiki/briefs/later/wrong.md");
  await rename(source, alias);
  await refuse(expected, /invalid brief/i);
  await rename(alias, source);
  for (const target of [path.dirname(source), ...(process.platform === "win32" ? [] : [source])]) {
    const external = path.join(root, "external");
    await rename(target, external);
    await symlink(external, target, target === source ? "file" : process.platform === "win32" ? "junction" : "dir");
    await refuse(expected, /symbolic link|symlink|invalid brief/i);
    assert.equal(await read(root, target === source ? "external" : "external/" + path.basename(file)), text);
    await unlink(target);
    await rename(external, target);
  }
  const { recordBriefReview } = await loadWiki("wiki-review-gates");
  const { resolveReviewBrief } = await loadWiki("wiki-brief-grooming");
  const { withBriefLock } = await loadWiki("wiki-vault-lock");
  const { parseWikiArgs } = await loadWiki("wiki-help");
  const parsed = parseWikiArgs([...args, ...expected]);
  const names = parsed.tokens.filter(token => token.kind === "option").map(token => token.name);
  const changed = text + "Concurrent edit\n";
  await write(vault, file, changed);
  const concurrent = await snapshotFiles(vault);
  await write(vault, file, text);
  let lookups = 0;
  function racingLookup(...inputs) {
    const resolved = resolveReviewBrief(...inputs);
    // The third lookup runs inside atomicWrite's beforeAttempt, after staging.
    if (++lookups === 3) writeFileSync(source, changed);
    return resolved;
  }
  assert.throws(() => recordBriefReview(vault, parsed, names, racingLookup, withBriefLock), /identity or content changed/);
  assert.equal(lookups, 3);
  assert.deepEqual(await snapshotFiles(vault), concurrent);
}
