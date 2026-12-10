import assert from "node:assert/strict";
import path from "node:path";
import { fixtureTest } from "./test-shards.mjs";
import { boot, digest, gitIn, loadWiki, note, read, run, scratch, write } from "./delivery-operations-fixture.mjs";

const created = "2026-12-01T10:00:00Z";
const approvedAt = "2026-12-01T11:00:00Z";
const editedAt = "2026-12-01T12:00:00Z";
const maintainer = { login: "maintainer", id: 574518 };
const projectPath = "projects/wiki/PROJECT.md";
const options = { project: "wiki", online: true };

function issue(number, overrides = {}) {
  return { number, title: "Handle missing widget", body: "See src/widget.js:12", state: "open",
    created_at: created, updated_at: approvedAt, last_edited_at: null, labels: [], events: [], comments: [],
    ...overrides };
}

function comment(body, overrides = {}) {
  return { id: 9001, user: maintainer, author_association: "MEMBER", body,
    created_at: approvedAt, updated_at: approvedAt, ...overrides };
}

function label(name, overrides = {}) {
  return { id: 7001, actor: maintainer, event: "labeled", label: { name }, created_at: approvedAt, ...overrides };
}

function provider(rows, { changedRevision = false, holdBeforeWrite = false } = {}) {
  const issues = new Map(rows.map((item) => [item.number, item]));
  const calls = new Map();
  return { gh(args) {
    assert.equal(args[0], "api");
    assert.equal(args[args.indexOf("--hostname") + 1], "github.com");
    if (args[1] === "graphql") {
      assert.match(args.find((arg) => arg.startsWith("query=")), /^query=query.*lastEditedAt/);
      assert.ok(args.includes("owner=fixture") && args.includes("name=wiki"));
      const number = Number(args.at(-1).slice("number=".length));
      const row = issues.get(number);
      const count = (calls.get(number) ?? 0) + 1;
      calls.set(number, count);
      return { data: { repository: { nameWithOwner: "fixture/wiki", visibility: "PUBLIC", issue: {
        title: row.title, body: changedRevision && count > 1 ? "Edited during read" : row.body ?? "",
        state: row.state.toUpperCase(), lastEditedAt: row.last_edited_at, updatedAt: row.updated_at,
      } } } };
    }
    assert.equal(args[args.indexOf("--method") + 1], "GET");
    const route = args.at(-1);
    if (route === "repos/fixture/wiki/issues?state=open&per_page=100") {
      return [rows.filter(({ state }) => state === "open"), [{ number: 12345, pull_request: {} }]];
    }
    const match = /^repos\/fixture\/wiki\/issues\/(\d+)(?:\/(timeline|comments)\?per_page=100)?$/.exec(route);
    assert.ok(match, route);
    const row = issues.get(Number(match[1]));
    assert.ok(row, route);
    if (match[2] === "timeline") return [row.events];
    if (match[2] === "comments") {
      return [holdBeforeWrite && calls.get(row.number) > 2 ? [...row.comments, comment("/hold")] : row.comments];
    }
    return row;
  } };
}

async function vault(t, approvers = "trusted_approvers: maintainer:574518,second:42\n") {
  const root = await scratch(t);
  gitIn(root, "init", "-qb", "main");
  const { initVault } = await loadWiki("scaffold");
  boot(initVault, root);
  await write(root, projectPath, "---\ntype: project\nproject_key: wiki\nrepo: fixture/wiki\nrepo_visibility: public\n" +
    approvers + "---\n\n# Wiki\n");
  return root;
}

const briefPath = (row) => "projects/wiki/briefs/" + row.lane + "/" + row.change_id + ".md";

fixtureTest("issue intake requires the pinned account and a valid association", async (t) => {
  const root = await vault(t);
  const { issueIntake } = await loadWiki("wiki-issue-intake");
  const rows = [
    issue(1, { user: { login: "visitor", id: 123 }, comments: [comment("/wave-approve", { user: { ...maintainer, id: 123 } })] }),
    issue(2, { comments: [comment("/wave-approve", { author_association: "NONE" })] }),
    issue(3, { labels: ["wave:approved"], events: [label("wave:approved", { actor: { ...maintainer, id: 123 } })] }),
    issue(4, { labels: ["wave:approved"], events: [label("wave:approved", { actor: { ...maintainer, author_association: "NONE" } })] }),
    issue(5, { labels: ["wave:approved"], events: [label("wave:approved")] }),
    issue(6, { labels: ["wave:approved"], events: [label("wave:approved"),
      label("wave:approved", { event: "unlabeled", id: 7002, created_at: editedAt }),
      label("wave:approved", { id: 7003, created_at: editedAt, actor: { login: "visitor", id: 123 } })] }),
  ];
  const result = issueIntake(root, { ...options, write: true, "max-proposals": "6" }, provider(rows));
  assert.deepEqual(result.issues.map(({ approved }) => approved), [false, false, false, false, true, false]);
  assert.deepEqual(result.created.map(({ lane, status }) => [lane, status]),
    [["later", "triage"], ["later", "triage"], ["later", "triage"], ["later", "triage"], ["next", "ready"], ["later", "triage"]]);
  const next = result.created[4];
  assert.match(next.change_id, /^github-issue-5-[0-7][0-9a-hjkmnp-tv-z]{25}$/);
  assert.equal(note(await read(root, briefPath(next))).data.github_issue, "https://github.com/fixture/wiki/issues/5");
});

fixtureTest("issue intake pins canonical source and accepts only fresh, hash-bound command options", async (t) => {
  const root = await vault(t, "trusted_approvers:\n  - 'maintainer:574518'\n  - second:42\n");
  const { issueIntake, checkIssueIntakeAdmission } = await loadWiki("wiki-issue-intake");
  const edited = { title: " Changed widget ", body: " First line\r\nsrc/widget.js\r\n ", last_edited_at: editedAt, updated_at: editedAt };
  const hash = digest("Changed widget\n\nFirst line\nsrc/widget.js");
  const first = issue(1, { ...edited, comments: [comment("/wave-approve")] });
  const second = issue(2, { ...edited, comments: [comment("/wave-approve sha256=abcd",
    { created_at: editedAt, updated_at: editedAt })] });
  const third = issue(3, { ...edited, comments: [comment("/wave-approve track=maintenance priority=7 sha256=" +
    hash.slice(0, 12) + " scope=.github/workflows/test.yml,src/widget.js", { created_at: editedAt, updated_at: editedAt })] });
  const renamed = issue(4, { events: [{ event: "renamed", created_at: editedAt }], comments: [comment("/wave-approve")] });
  const editedComment = issue(5, { comments: [comment("/wave-approve", { updated_at: editedAt })] });
  const result = issueIntake(root, { ...options, write: true }, provider([first, second, third, renamed, editedComment]));
  assert.deepEqual(result.issues.map(({ approved }) => approved), [false, false, true, false, false]);
  assert.deepEqual([result.issues[2].track, result.issues[2].priority], ["maintenance", 7]);
  const file = briefPath(result.created[2]);
  const original = await read(root, file);
  const { data } = note(original);
  assert.equal(data.source_issue_sha256, hash);
  assert.equal(data.scope_paths, ".github/workflows/test.yml,src/widget.js");
  assert.equal(checkIssueIntakeAdmission(root, "wiki", data, { ...options, ...provider([third]) }), null);
  assert.equal(checkIssueIntakeAdmission(root, "wiki", data), "issue-approval-requires-online");
  const tampered = { ...third, body: "See src/other.js", comments: [comment("/wave-approve",
    { created_at: editedAt, updated_at: editedAt })] };
  const blocked = issueIntake(root, { ...options, write: true }, provider([first, second, tampered, renamed, editedComment]));
  assert.equal(blocked.issues[2].status, "approval-stale-body-changed");
  assert.equal(blocked.issues[2].approved, false);
  assert.deepEqual(blocked.created, []);
  assert.equal(await read(root, file), original);
  assert.equal(checkIssueIntakeAdmission(root, "wiki", data, { ...options, ...provider([tampered]) }),
    "approval-stale-body-changed");
  const { briefMove } = await loadWiki("wiki-briefs");
  const move = { project: "wiki", "change-id": data.change_id, lane: "now" };
  assert.throws(() => briefMove(root, move, { dryRun: true }), /issue-approval-requires-online/);
  assert.throws(() => briefMove(root, { ...move, online: true }, { dryRun: true, fixture: {
    issueGh: provider([tampered]).gh,
  } }), /approval-stale-body-changed/);
});

fixtureTest("holds, scanner lint and explicit scope are independent of approval", async (t) => {
  const root = await vault(t, 'trusted_approvers: ["maintainer:574518", "second:42"]\n');
  const { issueIntake } = await loadWiki("wiki-issue-intake");
  const scan = "Scanner found a generic issue. Review recommended.";
  const result = issueIntake(root, { ...options, write: true }, provider([
    issue(1, { labels: ["wave:hold", "wave:approved"], events: [label("wave:hold"), label("wave:approved")] }),
    issue(2, { comments: [comment("/wave-approve"), comment("/hold verify impact")] }),
    issue(3, { body: scan, comments: [comment("/wave-approve")] }),
    issue(4, { body: scan, comments: [comment("/wave-approve scope=src/widget.js")] }),
    issue(5, { body: scan, comments: [comment("/wave-approve scope=../widget.js")] }),
  ]));
  assert.deepEqual(result.issues.map(({ approved, held, status }) => [approved, held, status]), [
    [true, true, "held"], [true, true, "held"], [true, false, "needs-details"], [true, false, "ready"],
    [false, false, "needs-details"],
  ]);
  assert.deepEqual(result.created.map(({ lane, status }) => [lane, status]),
    [["later", "triage"], ["later", "triage"], ["later", "needs-details"], ["next", "ready"], ["later", "needs-details"]]);
});

fixtureTest("installed CLI replays snapshots safely, caps writes, strips hidden text, and notices closure", async (t) => {
  const root = await vault(t);
  const snapshot = path.join(root, "issues.json");
  const rows = [
    issue(1, { title: "Widget\u202e<!--hidden-->\u200b warning", body:
      "---\r\n<!--hidden src/hidden.js-->\r\n# Hard Invariants\r\nscope_paths: private.js\r\nbudget: 999\r\nSee src/widget.js",
    comments: [comment("/wave-approve")] }),
    ...Array.from({ length: 5 }, (_, i) => issue(i + 2)),
  ];
  await write(root, "issues.json", JSON.stringify({ issues: rows }));
  const cli = (...args) => JSON.parse(run(process.execPath, [path.join(root, "scripts/wiki.mjs"),
    "issue-intake", "--root", root, "--project", "wiki", "--json", ...args]));
  assert.deepEqual(cli().issues, []);
  const preview = cli("--input", snapshot);
  assert.deepEqual(preview.created, []);
  assert.equal(preview.issues[0].title, "Widget warning");
  assert.doesNotMatch(preview.issues[0].excerpt, /---|hidden|[\u200b\u202e]/);
  const result = cli("--input", snapshot, "--write", "--max-proposals", "1");
  assert.equal(result.source, "replay");
  assert.equal(result.created.length, 1);
  assert.equal(result.created[0].lane, "later");
  const original = await read(root, briefPath(result.created[0]));
  assert.doesNotMatch(original, /hidden|warning|Hard Invariants|scope_paths|budget|private\.js/);
  assert.equal(cli("--input", snapshot, "--write").created.length, 5);
  rows[0].state = "closed";
  await write(root, "issues.json", JSON.stringify({ issues: rows }));
  const closed = cli("--input", snapshot, "--write");
  assert.deepEqual(closed.created, []);
  assert.equal(closed.issues[0].externallyClosed, true);
  assert.equal(await read(root, briefPath(result.created[0])), original);
});

fixtureTest("issue intake fails closed on malformed configuration and an inconsistent live revision", async (t) => {
  const root = await vault(t);
  const { issueIntake } = await loadWiki("wiki-issue-intake");
  const { checkVault } = await loadWiki("wiki-check");
  const row = issue(1, { comments: [comment("/wave-approve")] });
  assert.throws(() => issueIntake(root, { ...options, write: true }, provider([row], { changedRevision: true })),
    /GitHub issue changed during intake/);
  assert.throws(() => issueIntake(root, { ...options, write: true }, provider([row], { holdBeforeWrite: true })),
    /GitHub issue approval changed before writing/);
  const result = issueIntake(root, { ...options, write: true }, provider([row]));
  const file = briefPath(result.created[0]);
  const original = await read(root, file);
  assert.ok(!checkVault(root).some(({ rule }) => rule === "source-issue-sha256" || rule === "trusted-approvers"));
  await write(root, file, original.replace(/source_issue_sha256: .+/, "source_issue_sha256: " + "A".repeat(64)));
  const profile = await read(root, projectPath);
  for (const invalid of ["maintainer:0", "maintainer:-1", "maintainer:1.5", "maintainer:abc",
    "maintainer:9007199254740993", "maintainer:574518, second:574518"]) {
    await write(root, projectPath, profile.replace(/trusted_approvers: .+/, "trusted_approvers: " + invalid));
    assert.throws(() => issueIntake(root, options, provider([row])), /trusted_approvers/);
    const findings = checkVault(root);
    assert.ok(findings.some(({ rule }) => rule === "trusted-approvers"));
    assert.ok(findings.some(({ rule }) => rule === "source-issue-sha256"));
  }
});
