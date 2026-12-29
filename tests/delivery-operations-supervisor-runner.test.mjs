import { testPolicyMigration, testPolicyRecovery } from "./delivery-operations-pipeline-policy.mjs";
import { fixtureTest } from "./test-shards.mjs";
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { date, exists, gitIn, loadWiki, note, read, run, skills, write } from "./delivery-operations-fixture.mjs";
import { loadSupervisor, waveFixture, recommendedIds, blockersFor, loadBootstrappedWiki } from "./delivery-operations-supervisor-helpers.mjs";
import {
  testWaveReadiness, testRunnerExit, testTerminalRecap, testPipelineDeadlines, testDiscovery,
  testEffectReconciliation, testBoundedRecovery, testBeforeClaim, testRejectionDrains,
} from "./delivery-operations-wave-train.mjs";

async function checkBriefHints({ invoke, vault }) {
  gitIn(vault, "config", "user.name", "Wiki Fixture");
  gitIn(vault, "config", "user.email", "wiki@example.com");
  const create = ["brief-new", "--project", "alpha", "--slug", "layout", "--title", "Layout", "--lane", "later"];
  const created = JSON.parse(invoke(...create, "--json"));
  assert.match(created.change_id, /^layout-[a-z0-9]{26}$/);
  assert.match(created.nextHint, /capability-wireframes.*wiki-delivery-sync.*brief-move --lane next/);
  const target = ["--project", "alpha", "--change-id", created.change_id];
  const move = (...args) => JSON.parse(invoke("brief-move", ...target, ...args, "--json"));
  assert.equal(move("--lane", "later").nextHint, null);
  assert.equal(move("--lane", "next", "--dry-run").nextHint, null);
  for (const [lane, expected] of [
    ["next", /wiki-delivery-sync.*wave-plan/],
    ["now", /openspec-delivery.*layout-/],
    ["parked", /wiki-delivery-sync.*parked/],
    ["later", /capability-wireframes.*brief-move --lane next/],
  ]) {
    const result = move("--lane", lane);
    assert.equal(result.change_id, created.change_id);
    assert.equal(result.lane, lane);
    assert.match(result.nextHint, expected);
    assert.doesNotMatch(result.nextHint, /[\r\n]/);
  }
  const ship = ["brief-ship", ...target, "--summary", "Done", "--commit", "abc1234"];
  assert.equal(JSON.parse(invoke(...ship, "--dry-run", "--json")).nextHint, null);
  assert.match(JSON.parse(invoke(...ship, "--json")).nextHint, /wiki-delivery-sync.*wiki.mjs wave-plan/);

  const plainId = invoke(...create);
  assert.match(plainId, /^layout-[a-z0-9]{26}$/);
  const plain = ["--project", "alpha", "--change-id", plainId];
  assert.equal(invoke("brief-move", ...plain, "--lane", "next"), "brief-move ok");
  assert.equal(invoke("brief-ship", ...plain, "--summary", "Done", "--commit", "abc1234"), "brief-ship ok");

  const committed = JSON.parse(invoke(...create, "--commit", "--json"));
  const moved = JSON.parse(invoke("brief-move", "--project", "alpha", "--change-id", committed.change_id,
    "--lane", "next", "--commit", "--json"));
  assert.equal(moved.change_id, committed.change_id);
  assert.match(moved.nextHint, /wiki-delivery-sync.*wave-plan/);
  const saved = gitIn(vault, "show", `HEAD:projects/alpha/briefs/next/${committed.change_id}.md`);
  assert.equal(note(saved).data.lane, "next");
}

fixtureTest("Supervisor heartbeat wiring preserves authority and requires comparable ROI evidence", async t => {
  await t.test("only trusted read-only GitHub observations can wake the runner", async () => {
    const { observations } = await loadSupervisor("wave-train-watchdog");
    const target = { repository: "team/demo", number: 12, trusted_approvers: [{ login: "owner", id: 8 }] };
    const watch = { issues: [target], admission: () => false };
    const sha = "a".repeat(64);
    const directive = (verb, rev) => "/" + verb + " evidence=" + sha + " brief=" + sha + " policy=" + sha + " rev=" + rev;
    const comment = { id: 4, body: directive("wave-admit", 1), user: { login: "owner", id: 9 }, author_association: "OWNER",
      created_at: date, updated_at: date };
    const comments = [comment];
    const transport = { gh(args) {
      assert.ok(args.includes("GET"));
      return args.at(-1).includes("comments") ? comments :
        { state: "open", number: 12, comments: comments.length, updated_at: date };
    } };
    assert.deepEqual(await observations({ watch }, transport), []);
    comment.user.id = 8;
    await assert.rejects(observations({ watch }, transport), /admission/);
    watch.admission = () => true;
    assert.equal((await observations({ watch }, transport))[0].action, "resume");
    const calls = [];
    watch.admission = (_, id) => { calls.push(id); return true; };
    const later = "2026-01-13";
    comments.unshift({ ...comment, id: 5, body: directive("wave-admit", 2), created_at: later, updated_at: later });
    assert.equal((await observations({ watch }, transport))[0].comment, 5);
    comment.body = directive("hold", 1);
    assert.equal((await observations({ watch }, transport))[0].comment, 5);
    comment.body = directive("hold", 2);
    await assert.rejects(observations({ watch }, transport), /admission/);
    comment.body = directive("hold", 1);
    comment.created_at = comment.updated_at = later;
    await assert.rejects(observations({ watch }, transport), /admission/);
    assert.deepEqual(calls, [5, 5]);
    comment.body = " /hold";
    await assert.rejects(observations({ watch }, transport), /admission/);
    const head = "b".repeat(40);
    for (const merged of [true, false]) {
      const pulls = [{ repository: target.repository, number: 12, head }];
      const gh = () => ({ number: 12, base: { repo: { full_name: target.repository } },
        head: { sha: head }, state: "closed", merged });
      assert.equal((await observations({ watch: { pulls } }, { gh }))[0].action, merged ? "ship" : "park");
    }
  });
  const reference = (name) => readFile(new URL(`release-train-supervisor/references/${name}.md`, skills), "utf8");
  const [loop, train] = await Promise.all([reference("self-improvement-loop"), reference("wave-train")]);
  const section = (source, heading) => {
    const body = source.split(`## ${heading}\n`)[1];
    assert.ok(body, heading);
    return body.split(/\n## (?!Upstream Framework Feedback Binding)/)[0].replace(/\s+/g, " ");
  };
  const skill = await readFile(new URL("release-train-supervisor/SKILL.md", skills), "utf8");
  for (const route of ["wave-train.md#upstream-framework-feedback",
    "self-improvement-loop.md#relay-framework-findings", "herdr.md#framework-feedback-handoff"]) {
    assert.ok(skill.includes(`](references/${route})`), route);
  }
  const report = section(train, "Capability report");
  assert.match(report, /continuous: on.*held \(missing notification grant\).*intake: on.*notification: held/);
  assert.match(report, /continuous: off \(empty queue.*auto_recap: on.*upstream_feedback_relay: on.*1 duplicate.*1 pointer sent/);
  assert.match(report, /missing `skills_project_key`.*missing Later intake grant.*ambiguous hub Supervisor/);
  const closeout = section(train, "Wave closeout gate");
  assert.match(closeout, /Reaching `max_waves` blocks only the successor claim\. Complete the closing wave's mandatory `wave-recap` and any eligible relay/);
  assert.match(closeout, /active pause, revocation, expiry or governance stop halts further external actions/);
  assert.match(closeout, /every wave.*final wave.*wave-recap.*shipped_change_ids.*seven answers.*drift status/);
  assert.match(closeout, /incomplete.*halt.*relay disposition.*wave-plan.*empty.*claim.*dispatch/);
  assert.match(closeout, /without another invocation.*fresh Supervisor/);
  const step = section(skill, "6. Close and continue a wave");
  assert.match(step, /wave-train.md#wave-closeout-gate.*wave-recap.*spec drift audit.*relaying findings.*wave-plan.*claiming and dispatching a successor/);
  assert.match(step, /empty queue.*halt report/);
  const binding = section(train, "Upstream framework feedback");
  for (const rule of ["automatically relay", "gitignored and untracked `_meta/local.md`",
    "## Upstream Framework Feedback Binding (Private)", "skills_wiki_root:", "skills_project_key:",
    "skills_herdr_match:", "skills_lane: later", "linked vault worktree"]) {
    assert.ok(binding.includes(rule), rule);
  }
  assert.match(binding, /explicit Wave-Train grants separately for external Later intake and pane notification/);
  assert.match(binding, /missing, incomplete, tracked, ambiguous or mismatched binding keeps the recap local/);
  assert.match(binding, /Local wiki authority covers neither action/);
  assert.match(binding, /set `skills_wiki_root` to an upstream-approved \[linked vault worktree\]/);
  assert.match(binding, /Never override `dirty-or-unverified-wiki-checkout`/);
  assert.match(binding, /write permission alone, leave new paths unnotified/);
  assert.match(binding, /upstream Supervisor owns review, promotion and execution under its own grants/);

  const relay = section(loop, "Relay framework findings");
  assert.match(relay, /every train recap.*no eligible findings.*duplicates.*held/);
  assert.match(relay, /Keep project-local .*local\. A generic framework defect .*mixed recap/);
  assert.match(relay, /Strip machine-local paths, usernames, secrets and private identifiers/);
  assert.ok(relay.includes("briefs/{now,next,later,shipped}/` recursively and the current batch before each mint"));
  assert.match(relay, /Compare slugs .*normalized friction IDs or hashes .*Skip on any matching key/);
  assert.ok(relay.includes("wiki.mjs brief-new --project <skills_project_key> --lane later --root <skills_wiki_root>"));
  assert.match(relay, /Never commit or push the external vault or edit upstream product code/);
  assert.ok(relay.includes("node <skills_wiki_root>/scripts/wiki-check.mjs --strict --root <skills_wiki_root>"));
  assert.match(relay, /intake or strict-check failure, withhold the handoff\. Record the failure.*unnotified .*local wave record.*Continue the local Wave-Train subject to existing local gates/);

  const handoff = section(await reference("herdr"), "Framework feedback handoff");
  assert.match(handoff, /hc ls --json.*skills_herdr_match.*Exclude finished panes.*unique live `sup-\*` Supervisor over Drivers/);
  assert.match(handoff, /single live Driver explicitly covered by the grant.*Never hardcode/);
  assert.match(handoff, /linked vault worktree, the handoff and the unnotified record may include a non-private worktree label or branch name/);
  assert.match(handoff, /Never include machine-local absolute paths or usernames/);
  assert.match(handoff, /hc get <handle> --json.*one concise `hc send`.*newly created vault-relative brief paths.*wiki-check --strict.*uncommitted, awaiting upstream custody/);
  assert.match(handoff, /without polling.*unauthorized, offline, rotating, ambiguous or uncertain.*record unnotified paths, the reason and the same uncommitted custody status in the wave record.*Continue locally without retrying/);

  assert.match(loop, /\(baseline - target\) \/ baseline/);
  assert.match(loop, /meets the declared target and introduces no regressions/);
  assert.match(loop, /revert or close the candidate under\s+applicable authority/);
  assert.match(train, /heartbeat --root "\$vault" --records-root "\$records" --all-projects --json/);
  assert.match(train, /recheck the held grant[\s\S]*exclusive dispatch claim/);
  for (const snippet of ["--precheck", "OnCalendar=*", "Windows Task Scheduler", "--no-agent", "--period weekly"]) {
    assert.ok(train.includes(snippet), snippet);
  }
});

fixtureTest("wiki and Supervisor ship identical private record I/O", async () => {
  const scripts = ["wiki-delivery-sync", "release-train-supervisor"].map((name) =>
    readFile(new URL(`${name}/scripts/record-io.mjs`, skills)));
  const [wikiBytes, supervisorBytes] = await Promise.all(scripts);
  assert.deepEqual(wikiBytes, supervisorBytes);
});

fixtureTest("wiki CLI recognizes both shipment SHA forms with a scoped commit", async (t) => {
  const { vault, invoke, put } = await waveFixture(t);
  await t.test("brief transitions preserve plain output and offer JSON hints only after a milestone", async t => {
    await checkBriefHints(await waveFixture(t));
  });
  const id = await put("shipment", {}, { lane: "now" });
  const args = ["brief-ship", "--project", "alpha", "--change-id", id, "--summary", "Ship fixture"];
  for (const shaFlag of ["--shipped-commit", "--commit"]) {
    assert.throws(() => invoke(...args, shaFlag, "a".repeat(40), "--commit"), /existing staged, unstaged, untracked/);
  }
  assert.throws(() => invoke("log-new", "--project", "alpha", "--slug", "fixture", "--title", "brief-ship",
    "--summary", "Record fixture", "--commit=abc1234"), /does not take an argument/);
  assert.match(gitIn(vault, "status", "--porcelain"), /shipment/);
});

fixtureTest("wiki log commits stay path-scoped and roll back strict validation failures", async (t) => {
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

fixtureTest("wiki primary status requires complete records and quotes unsafe terminal characters", async t => {
  const { primary } = await waveFixture(t);
  const { checkoutInventory, primaryCheckoutProblems } = await loadWiki("wiki-runtime");
  const inventory = checkoutInventory(primary);
  const fast = checkoutInventory(primary, { verifySelected: false });
  const original = childProcess.spawnSync;
  const wave = { project: "alpha", warnings: [] };
  let reply;
  const check = (stdout, overrides = {}, checkout = inventory) => {
    reply = { status: 0, stdout, stderr: "", ...overrides };
    return primaryCheckoutProblems(checkout, "Wiki", { wave });
  };
  const sibling = "projects/wiki/source.md";
  const controls = "\n\u001b\u007f\u0080\u009b\u009f\u2028\u2029\u202a\u202e\u2066\u2069";
  const escaped = "\\n\\u001b\\u007f\\u0080\\u009b\\u009f\\u2028\\u2029\\u202a\\u202e\\u2066\\u2069";
  const dest = "projects/wiki/" + controls + ".md";
  await write(primary, "tracked-status-probe.md", "dirty");
  try {
    childProcess.spawnSync = (command, args, options) =>
      command === "git" && args.includes("--porcelain=v1") ? reply : original(command, args, options);
    syncBuiltinESMExports();
    const unavailable = ["Wiki primary checkout status unavailable"];
    assert.deepEqual(check("", { status: 1 }), unavailable);
    assert.deepEqual(check("", { stderr: "incomplete status" }), unavailable);
    assert.deepEqual(check("", {}, fast), unavailable);
    for (const malformed of ["?? file", "R  dest\0", "C  dest\0\0", "   file\0", "XX file\0", "?? \0"]) {
      assert.deepEqual(check(malformed), unavailable);
    }
    assert.deepEqual(check("C  " + dest + "\0" + sibling + "\0"), []);
    assert.deepEqual(wave.warnings[0].paths, [dest, sibling].sort());
    assert.ok(wave.warnings[0].message.includes(escaped));
    const [blocked] = check("C  " + dest + "\0projects/alpha/source.md\0");
    assert.ok(blocked.includes(escaped) && blocked.includes("projects/alpha/source.md"));
    assert.equal(wave.warnings.length, 1);
  } finally {
    childProcess.spawnSync = original;
    syncBuiltinESMExports();
  }
});

testWaveReadiness({
  loadWiki: loadBootstrappedWiki,
  waveFixture, recommendedIds, blockersFor,
});

testRunnerExit();

testTerminalRecap();

testPipelineDeadlines();
testDiscovery();
testEffectReconciliation("execution");
testBoundedRecovery([["stop", "forbidden"]]);
testBeforeClaim([["unknown", "offline"]]);
testRejectionDrains(["nonzero"]);

fixtureTest("pipeline policy: migration and composite approvals", testPolicyMigration);
fixtureTest("pipeline policy: patrol and runner evidence", testPolicyRecovery);
