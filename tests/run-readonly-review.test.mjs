import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import limits from "../scripts/limits.json" with { type: "json" };
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import { lstat, mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fixtureTest as test } from "./test-shards.mjs";
import { buildPreDigest, parseVerdict, refreshHostOAuth, runReview } from "../scripts/run-readonly-review.mjs";
import { worktreeReviewAdapter }
  from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-adapters.mjs";
import { resolveInstalledExecutable }
  from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-discovery.mjs";

const cli = fileURLToPath(new URL("../scripts/run-readonly-review.mjs", import.meta.url));
const target = "a".repeat(40);
const finding = { severity: "medium", path: "scripts/check.mjs", summary: "Handle an empty input" };
const approve = (head) => ({ target: head, verdict: "approve", findings: [], coverage_limitations: [] });
const envelope = (verdict) => ({ type: "result", subtype: "success", is_error: false, result: JSON.stringify(verdict) });
const claudeTranscript = (verdict, session_id) => [
  { type: "system", subtype: "init", session_id },
  { type: "assistant", message: { content: [{ type: "text", text: "Review complete." }] }, session_id },
  { type: "rate_limit_event", rate_limit_info: { status: "allowed" }, session_id },
  { ...envelope(verdict), session_id },
];
const skill = "---\nname: example\nversion: 1.2.3\n---\n\nExample \u{1f331}\n";

async function fixture(t) {
  const root = await realpath(await mkdtemp(path.join(tmpdir(), "review-runner-test-")));
  t.after(() => rm(root, { force: true, recursive: true, maxRetries: 6, retryDelay: 50 }));
  const repo = path.join(root, "repo");
  await mkdir(repo);
  const git = (...args) => execFileSync("git", [
    "-c", "core.autocrlf=false", "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgsign=false", ...args,
  ], { cwd: repo, encoding: "utf8", windowsHide: true }).trim();
  const put = async (file, value) => {
    const destination = path.join(repo, file);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, value);
  };
  const commit = (subject) => {
    git("add", ".");
    git("commit", "-qm", subject);
    return git("rev-parse", "HEAD");
  };
  git("init", "--initial-branch=main");
  configureFixtureGit(repo);
  await put("README.md", "Baseline\n");
  const base = commit("Base");
  git("switch", "--quiet", "-c", "review");
  await put("skills/demo/example/SKILL.md", skill);
  await put("skills/demo/example/references/guide.md", "Guide\n");
  await put("skills/demo/example/AGENTS.md", "Contributor guide\n");
  await put(".claude-plugin/marketplace.json", JSON.stringify({
    plugins: [{ name: "test-bundle", version: "2.0.0", skills: ["./skills/demo/example"] }],
  }));
  await put("openspec/specs/example/spec.md", "Current spec\n");
  await put("scripts/check.mjs", "export const example = 1;\n");
  const first = commit("First pass");
  await put("scripts/check.mjs", "export const example = 20;\n");
  const head = commit("Fix finding");
  return { root, repo, put, git, base, first, head, args: ["--repo", repo, "--base", "main"] };
}

test("dry run pins exact revisions and prepares deterministic committed inventory", async (t) => {
  const { root, repo, put, git, args, base, first, head } = await fixture(t);
  const calls = [];
  const observeAncestry = {
    onAncestryCheck(gitArgs) {
      calls.push(gitArgs.slice());
      gitArgs.pop();
      return Buffer.from("ok");
    },
    launch: () => assert.fail("Dry run launched a reviewer"),
  };
  await t.test("rejects the review when the ancestry observer throws", async (st) => {
    const failure = new Error("Ancestry observer failed");
    const observeAncestryArgs = st.mock.fn(() => { throw failure; });
    const launch = st.mock.fn();
    await assert.rejects(runReview(args, { onAncestryCheck: observeAncestryArgs, launch }),
      error => error === failure);
    assert.equal(observeAncestryArgs.mock.callCount(), 1);
    assert.equal(launch.mock.callCount(), 0);
  });
  await t.test("terminates the ancestry range before Git can interpret it as a long path", async () => {
    const range = base + ".." + head;
    const revList = (range) => ["rev-list", "--max-count=1", "--ancestry-path", range, "--"];
    const priorFile = path.join(root, "ancestry-prior.json");
    await writeFile(priorFile, JSON.stringify(approve(first)));
    await runReview([...args, "--dry-run"], observeAncestry);
    assert.deepEqual(calls.splice(0), [revList(range)]);
    await runReview([...args, "--dry-run", "--prior-head", first, "--prior-review", priorFile], observeAncestry);
    assert.deepEqual(calls.splice(0), [revList(range), revList(first + ".." + head), revList(base + ".." + first)]);

    // Real Git exercises native Windows MAX_PATH when resolving the range.
    const worktree = path.join(root, "w".repeat(Math.max(1, 190 - root.length - 1)));
    assert.ok(worktree.length + 1 + range.length > 260);
    git("worktree", "add", "--detach", "--quiet", worktree, head);
    const result = await runReview(["--repo", worktree, "--base", base, "--dry-run"], observeAncestry);
    assert.equal(result.preDigest.base, base);
    assert.equal(result.preDigest.head, head);
  });
  await t.test("pre-digest reports instruction symlinks without measuring link targets", async st => {
    const { git, args } = await fixture(st);
    git("config", "core.symlinks", "false");
    const oid = git("rev-parse", "HEAD:README.md");
    for (const file of ["AGENTS.md", "skills/demo/example/GEMINI.md", "unrelated.md"]) {
      git("update-index", "--add", "--cacheinfo", "120000", oid, file);
      git("checkout-index", file);
    }
    git("commit", "-qm", "Linked instructions");
    const { preDigest } = await runReview([...args, "--dry-run"]);
    assert.deepEqual(preDigest.instructionSymlinks, [
      { path: "AGENTS.md", mode: "120000" },
      { path: "skills/demo/example/GEMINI.md", mode: "120000" },
    ]);
    assert.equal(preDigest.agentsChains.length, 1);
    assert.equal(preDigest.agentsChains[0].chainBytes, Buffer.byteLength("Contributor guide\n"));
  });
  await t.test("reports the expanded and default package file boundaries", async (st) => {
    const inventory = await fixture(st);
    await inventory.put("AGENTS.md", "é");
    await inventory.put("skills/AGENTS.md", "Parent");
    await inventory.put("skills/demo/example/CLAUDE.md", "x".repeat(513));
    await inventory.put("skills/demo/example/GEMINI.md", "Contributor guide\n");
    for (const [name, maximum] of [["openspec-delivery", limits.packageFileMax], ["openspec-next", limits.packageFileMax]]) {
      const directory = `skills/demo/${name}`;
      await inventory.put(`${directory}/SKILL.md`, skill.replace("example", name));
      // SKILL.md is the first file.
      for (let count = 1; count < maximum; count++) {
        await inventory.put(`${directory}/references/${count}.md`, "Guide\n");
      }
      for (const count of [maximum, maximum + 1]) {
        if (count > maximum) await inventory.put(`${directory}/references/extra.md`, "Extra\n");
        inventory.git("add", ".");
        inventory.git("commit", "-qm", `${name} with ${count} files`);
        const { preDigest } = await runReview([...inventory.args, "--dry-run"]);
        const entry = preDigest.skills.find(item => item.path === directory);
        assert.equal(preDigest.agentsChainMaxBytes, limits.agentsChainMaxBytes);
        const chain = preDigest.agentsChains.find(item => item.path === "skills/demo/example/AGENTS.md");
        assert.equal(chain.chainBytes, 8 + Buffer.byteLength("Contributor guide\n"));
        assert.equal(chain.siblings[0].withinLimit, false);
        assert.equal(chain.siblings[1].duplicate, true);
        assert.equal(entry.fileCount, count);
        assert.equal(entry.withinFileLimit, count === maximum);
      }
    }
  });
  const checkFile = path.join(root, "check.json");
  const promptFile = path.join(root, "prompt.txt");
  const resultFile = path.join(root, "dry-run.json");
  const dryArgs = [...args, "--dry-run", "--check-candidate", checkFile];
  const failLaunch = { launch: () => assert.fail("Dry run launched a reviewer") };
  await t.test("binds a candidate report's repository base to the resolved review base", async () => {
    assert.notEqual(base.toUpperCase(), base);
    for (const repository of [
      { name: "repository", status: "passed", base },
      { name: "repository", status: "passed", base: base.toUpperCase() },
      { name: "repository", status: "passed", base: "" },
      { name: "repository", status: "passed" },
    ]) {
      const report = { ok: true, checks: [repository] };
      await writeFile(checkFile, JSON.stringify(report));
      const review = await runReview(dryArgs, failLaunch);
      assert.deepEqual(review.preDigest.candidateCheck, report);
    }

    for (const invalid of [first, `${first}0`, `${base}0`, first.slice(0, 12), base.slice(0, 12), "origin/main", " \n"]) {
      await writeFile(checkFile, JSON.stringify({
        ok: true, checks: [{ name: "repository", status: "passed", base: invalid }],
      }));
      await assert.rejects(runReview(dryArgs, failLaunch), {
        message: `--check-candidate repository base ${JSON.stringify(invalid)} does not match resolved --base ${base}.`,
      });
    }
  });
  await writeFile(checkFile, '{"ok":true,"checks":{"specs":"pass"}}');
  const result = await runReview([...dryArgs, "--prompt-out", promptFile, "--out", resultFile], failLaunch);
  await writeFile(checkFile, '\uFEFF{"ok":true,"checks":{"specs":"pass"}}');
  assert.deepEqual(result, await runReview(dryArgs, failLaunch));
  await writeFile(checkFile, '\uFEFF```json\n{"ok":true,"checks":{"specs":"pass"}}\n```');
  assert.deepEqual(result, await runReview(dryArgs, failLaunch));
  assert.equal(await readFile(promptFile, "utf8"), result.prompt);
  assert.deepEqual(JSON.parse(await readFile(resultFile, "utf8")), result);
  const { preDigest } = result;
  assert.equal(preDigest.base, base);
  const siblingBase = git("commit-tree", git("rev-parse", "HEAD^{tree}"), "-p", base, "-m", "Sibling merge");
  git("update-ref", "refs/remotes/origin/main", siblingBase);
  await assert.rejects(runReview(["--repo", repo, "--base", "origin/main", "--dry-run"], observeAncestry),
    /--base is not an ancestor of --head/);
  const diverged = spawnSync(process.execPath, [cli, "--repo", repo, "--base", "origin/main",
    "--head", head, "--dry-run"], { encoding: "utf8" });
  assert.equal(diverged.status, 1);
  assert.equal(diverged.stdout, "");
  assert.match(diverged.stderr, /--base is not an ancestor of --head.*pass the worktree's base SHA or rebase/i);
  assert.equal(preDigest.head, head);
  assert.match(preDigest.stat, /scripts\/check\.mjs/);
  assert.equal(preDigest.changedFiles.length, 6);
  assert.deepEqual(preDigest.skills, [{ path: "skills/demo/example", version: "1.2.3", fileCount: 2,
    withinFileLimit: true, skillMdCharacters: [...skill].length, skillMdBytes: Buffer.byteLength(skill),
    skillMdLines: skill.trimEnd().split("\n").length, skillMdMaxBytes: limits.skillMdMaxBytes,
    skillMdMaxLines: limits.skillMdMaxLines, skillMdStatus: "clear", skillMdWarnings: [] }]);
  assert.deepEqual(preDigest.marketplace, [{ name: "test-bundle", version: "2.0.0",
    skills: [{ path: "skills/demo/example", version: "1.2.3" }] }]);
  assert.deepEqual(preDigest.changedScriptSizes, [{ path: "scripts/check.mjs", bytes: 27 }]);
  assert.deepEqual(preDigest.specSizes, [{ path: "openspec/specs/example/spec.md", bytes: 13 }]);
  assert.deepEqual(preDigest.candidateCheck, { ok: true, checks: { specs: "pass" } });
  await writeFile(checkFile, '{"ok":true,"checks":{"specs":"before\\uFEFFafter"}}');
  const escaped = await runReview(dryArgs, failLaunch);
  assert.deepEqual(escaped.preDigest.candidateCheck, { ok: true, checks: { specs: "before\uFEFFafter" } });
  for (const invalid of [
    '\uFEFF\uFEFF{"ok":true}', ' \uFEFF{"ok":true}', '{"ok":\uFEFFtrue}',
    '{"ok":true,"checks":{"specs":"before\uFEFFafter"}}', '```json\n\uFEFF{"ok":true}\n```',
  ]) {
    await writeFile(checkFile, invalid);
    await assert.rejects(runReview(dryArgs, failLaunch), {
      message: "Unexpected UTF-8 BOM in --check-candidate JSON",
    });
  }
  await writeFile(checkFile, '\uFEFF```json\n{"ok":true,"checks":{"specs":"pass"}}\n```');
  assert.match(result.prompt, /pre-verified Git inventory/);
  await assert.rejects(runReview([...dryArgs, "--out", path.join(repo, "output.json")], failLaunch), /outside/);
  await put("scripts/check.mjs", "working copy data\n");
  await assert.rejects(runReview(dryArgs, failLaunch), /clean worktree/);
  const dirty = await runReview([...dryArgs, "--allow-dirty"], failLaunch);
  assert.deepEqual(dirty.preDigest, preDigest);
  assert.match(dirty.prompt, /committed Git objects only/);
  for (const invalid of [
    '\uFEFF{"ok":false,"ok":true}',
    '\uFEFF```json\n{"ok":false,"ok":true}\n```',
  ]) {
    await writeFile(checkFile, invalid);
    await assert.rejects(runReview([...dryArgs, "--allow-dirty"], failLaunch), /Invalid or duplicate JSON fields/);
  }
  await t.test("pre-digest records over-limit skills and broad changed scripts without throwing", async t => {
    const { repo, put, git, base } = await fixture(t);
    await put("skills/demo/example/SKILL.md", "x".repeat(limits.skillMdMaxBytes + 1));
    await put("scripts/notes.data", "x".repeat(limits.scriptMaxBytes + 1));
    await put("scripts/oversize.mjs", "x".repeat(limits.scriptMaxBytes + 1));
    git("add", ".");
    git("commit", "-qm", "Over-limit fixture");
    const head = git("rev-parse", "HEAD");
    const read = (...args) => execFileSync("git", args, { cwd: repo });
    const digest = buildPreDigest(read, { base, head });
    const skillResult = digest.skills.find(row => row.path === "skills/demo/example");
    assert.equal(skillResult.skillMdStatus, "over-limit");
    assert.equal(digest.scriptSizeChecks.find(row => row.path === "scripts/oversize.mjs").status, "over-limit");
    assert.ok(digest.changedScriptSizes.some(row => row.path === "scripts/notes.data" && row.bytes === limits.scriptMaxBytes + 1));
    assert.ok(digest.changedScriptSizes.some(row => row.path === "scripts/oversize.mjs" && row.bytes === limits.scriptMaxBytes + 1));
    assert.equal(digest.scriptSizeChecks.find(row => row.path === "scripts/oversize.mjs").status, "over-limit");
  });
});

async function candidateReportFixture(t) {
  const { root, args } = await fixture(t);
  const checkFile = path.join(root, "candidate.json");
  const options = [...args, "--dry-run", "--check-candidate", checkFile];
  const label = `--check-candidate ${JSON.stringify(checkFile)}`;
  return { checkFile, options, label };
}

const candidateReport = '{"ok":true,"checks":{}}';

test("candidate report rejects empty JSON input", async (t) => {
  const { checkFile, options, label } = await candidateReportFixture(t);
  for (const empty of ["", " \t\r\n", "\uFEFF \r\n", "```json\n \n```"]) {
    await writeFile(checkFile, empty);
    await assert.rejects(runReview(options), { message: `JSON input in ${label} is empty.` });
  }
});

test("candidate report rejects non-object JSON values", async (t) => {
  const { checkFile, options, label } = await candidateReportFixture(t);
  for (const value of [
    "[]", '[{"ok":true}]', "123", '"text"', "true", "false", "null", "\uFEFF```json\n[]\n```",
  ]) {
    await writeFile(checkFile, value);
    await assert.rejects(runReview(options), { message: `${label} must contain a JSON object.` });
  }
});

test("candidate report rejects leading output before a JSON object", async (t) => {
  const { checkFile, options, label } = await candidateReportFixture(t);
  const report = candidateReport;
  for (const invalid of [
    `\n> ai-coding-agent-skills@1.0.0 check:candidate\n> node scripts/check-candidate.mjs --json\n\n${report}\n`,
    `candidate check complete\n${report}`,
    `\`\`\`json\ncandidate check complete\n${report}\n\`\`\``,
    `1 check passed\n${report}`,
    `- note\n${report}`,
    `"banner"\n${report}`,
    `[info] ok\n${report}`,
    `[1] checks done,\n${report}`,
    `[1] checks done [\n${report}`,
    `[1] checks done {\n${report}`,
    `[1/3] checks done,\n${report}`,
    `true story\n${report}`,
    `false alarm\n${report}`,
    `null result ${report}`,
    `{metadata} check complete\r\n${report}`,
    `{"level":"info"}\n${report}`,
    `{"level":"info"}\n{"level":"debug"}\n${report}`,
    `{"level":"info"} banner complete\n${report}`,
    `{"level":"info"}\nlogger finished\n${report}`,
    `{\nstatus: done}\r\n${report}`,
    `{\n  "level": "info"\n}\n{status: done}\n${report}`,
    `{}\n${report}`,
    `{"log":{"level":"info","message":"brace }"}}\r\n${report}`,
    `{status: done}\n${report}`,
    `note {"check":"passed"}\n${report}`,
    `note\n${JSON.stringify({ checks: { example: 'escaped quote " and braces { } and backslash \\' } }, null, 2)}`,
  ]) {
    await writeFile(checkFile, invalid);
    await assert.rejects(runReview(options), {
      message: `Expected a JSON object in ${label}. ` +
        "Remove any leading output, such as an npm run banner, by generating the report with " +
        "node scripts/check-candidate.mjs --json or --out <path>, or use npm run --silent check:candidate -- --json.",
    });
  }
});

test("candidate report rejects invalid or duplicate JSON fields", async (t) => {
  const { checkFile, options } = await candidateReportFixture(t);
  const report = candidateReport;
  for (const invalid of [
    '{"ok":false,"ok":true}', '[{"ok":false,"ok":true}]',
    '{"ok":true,}', "[true,]", "tru", "candidate check complete", "candidate {unfinished",
    `[\n${report}`, `[[\n${report}`, `[true,\n${report}`, `{"report":\n${report}`,
    '[1, {"ok": true}', `[1,\n${report}`,
    `[[1],\n${report}`,
    `["] checks done,\n${report}`,
    `[1] done\n[2, 3,\n${report}`,
    `[1] done\n[\n${report}`,
    `[1] done\n[false,\n${report}`,
    '{"ok": true', '{"a": 1, "b": {"c": 2}', `{status: \n${report}`,
    `{"level":"info","level":"debug"}\n${report}`,
    `{"level":"info"}\n{"level":"debug","level":"trace"}\n${report}`,
    `{"level":"info"}\n{"unfinished":\n${report}`,
    '{"level":"info"}\n{"ok":false,"ok":true}',
    'candidate check complete\n{"ok":true,}', 'candidate check complete\n{"ok":false,"ok":true}',
    `${report}\nunexpected output`,
  ]) {
    await writeFile(checkFile, invalid);
    await assert.rejects(runReview(options), /Invalid or duplicate JSON fields/);
  }
});

test("delta prompts accept both verdict formats and isolate follow-up changes", async (t) => {
  const { root, repo, args, git, first, base, head } = await fixture(t);
  const priorFile = path.join(root, "prior.json");
  const verdict = { ...approve(first), verdict: "changes-requested", findings: [finding] };
  const options = [...args, "--dry-run", "--prior-head", first, "--prior-review", priorFile];
  await writeFile(priorFile, JSON.stringify(verdict));
  const { prompt } = await runReview(options);
  assert.match(prompt, /Delta Follow-Up/);
  assert.match(prompt, /1\. .*Handle an empty input/);
  assert.match(prompt, /Incremental diff\n\{"changedFiles":\["scripts\/check\.mjs"\]/);
  assert.match(prompt, /regressions/);
  await writeFile(priorFile, JSON.stringify(envelope(verdict)));
  assert.equal((await runReview(options)).prompt, prompt);
  const advisory = { ...approve(first), findings: [{ ...finding, severity: "low" }] };
  for (const format of [advisory, envelope(advisory), claudeTranscript(advisory, "prior-session")]) {
    await writeFile(priorFile, JSON.stringify(format));
    assert.match((await runReview(options)).prompt, /1\. .*"severity":"low".*Handle an empty input/);
  }
  await writeFile(priorFile, JSON.stringify(approve(base)));
  await assert.rejects(runReview(options), /target differs/);
  await assert.rejects(runReview([...args, "--dry-run", "--prior-head", first]), /together/);
  const unrelated = git("commit-tree", git("rev-parse", "HEAD^{tree}"), "-p", base, "-m", "Divergent candidate");
  for (const outside of [base, head]) {
    await writeFile(priorFile, JSON.stringify(approve(outside)));
    await assert.rejects(runReview([...args, "--dry-run", "--prior-head", outside, "--prior-review", priorFile]),
      /fall between the base and candidate HEAD/);
  }
  await assert.rejects(runReview([...args, "--dry-run", "--prior-head", unrelated, "--prior-review", priorFile]),
    /--prior-head is not an ancestor of --head.*pass the SHA of an ancestor/i);
  await assert.rejects(runReview(["--repo", repo, "--base", first, "--dry-run",
    "--prior-head", base, "--prior-review", priorFile]), /--base is not an ancestor of --prior-head/);
});

test("verdict parser enforces exact JSON and the narrow verdict schema", () => {
  const vote = approve(target);
  const fenced = ["\x60\x60\x60json", JSON.stringify(vote), "\x60\x60\x60"].join("\n");
  assert.deepEqual(parseVerdict(fenced, target), vote);
  const wrapped = JSON.stringify({ result: fenced });
  assert.deepEqual(parseVerdict(wrapped, target, { format: "prior-review" }), vote);
  assert.deepEqual(parseVerdict(wrapped, target, { format: "claude-json" }), vote);
  const withProse = `I checked the candidate.\r\n\r\n${fenced.replaceAll("\n", "\r\n")}\r\n\r\nReview complete.`;
  assert.deepEqual(parseVerdict(withProse, target), vote);
  for (const format of ["claude-json", "prior-review"]) {
    assert.deepEqual(parseVerdict(JSON.stringify({ result: withProse }), target, { format }), vote);
    assert.throws(() => parseVerdict(JSON.stringify({ result: `${withProse}\n${fenced}` }), target, { format }));
  }
  for (const format of ["text", "codex-json", "agy-json"]) {
    assert.throws(() => parseVerdict(wrapped, target, { format }), /Invalid verdict schema/);
  }
  for (const invalid of [
    `${withProse}\n${fenced}`, withProse.replace(JSON.stringify(vote), "[]"),
    withProse.replace(JSON.stringify(vote), "{"), withProse.replace('"approve"', '"pass"'),
    "{", JSON.stringify(vote) + "{}",
    JSON.stringify(vote).replace('"verdict":', '"verdict":"approve","verdict":'),
    JSON.stringify({ ...vote, verdict: "pass" }),
    JSON.stringify({ ...vote, extra: true }),
    JSON.stringify({ ...vote, coverage_limitations: [null] }),
    JSON.stringify({ ...vote, verdict: "changes-requested", findings: [{ ...finding, path: "../outside" }] }),
    JSON.stringify({ ...vote, verdict: "changes-requested", findings: [{ ...finding, summary: "" }] }),
  ]) assert.throws(() => parseVerdict(invalid, target));
  assert.throws(() => parseVerdict(JSON.stringify({ ...envelope(vote), is_error: true }), target,
    { format: "claude-json" }), /unsuccessful result/);
  assert.throws(() => parseVerdict(JSON.stringify(vote), "b".repeat(40)), /target differs/);
  const low = { ...finding, severity: "low" };
  for (const [format, wrap] of [["text", value => value], ["claude-json", envelope], ["prior-review", envelope]]) {
    const parse = (findings) => parseVerdict(JSON.stringify(wrap({ ...vote, findings })), target, { format });
    assert.deepEqual(parse([]), vote);
    assert.deepEqual(parse([low, low]).findings, [low, low]);
    for (const severity of ["medium", "high", "critical", "unknown"]) {
      assert.throws(() => parse([low, { ...finding, severity }]), /Invalid verdict disposition|Invalid finding/);
    }
  }
});

test("Claude verbose JSON requires a single successful terminal result", () => {
  const session = "review-session";
  const vote = { ...approve(target), findings: [{ ...finding, severity: "low" }] };
  const transcript = claudeTranscript(vote, session);
  const [init, assistant, rateLimit, result] = transcript;
  for (const format of ["claude-json", "prior-review"]) {
    const parse = (report) => parseVerdict(JSON.stringify(report), target, { format, session });
    assert.deepEqual(parse(result), vote);
    assert.deepEqual(parse(transcript), vote);
    for (const invalid of [
      [],
      transcript.slice(0, -1),
      [...transcript, rateLimit],
      [...transcript, result],
      [init, null, result],
      [init, {}, result],
      [init, { type: "assistant", message: { content: false } }, result],
      [init, { type: "rate_limit_event", rate_limit_info: {} }, result],
      [init, { type: "unknown" }, result],
      [init, { type: "error" }, result],
      [init, { ...assistant, error: "server_error" }, result],
      [init, { ...assistant, aborted: true }, result],
      [init, { ...rateLimit, rate_limit_info: { status: "rejected" } }, result],
      [init, { ...assistant, session_id: "other-session" }, result],
      [init, { ...result, session_id: "other-session" }],
      [init, { ...result, is_error: true }],
      [init, { ...result, subtype: "error_during_execution" }],
      [init, { ...result, permission_denials: [{ tool_name: "Write" }] }],
      [init, { ...result, result: null }],
      claudeTranscript({ ...vote, target: "b".repeat(40) }, session),
      claudeTranscript({ ...vote, findings: [finding] }, session),
    ]) assert.throws(() => parse(invalid), undefined, JSON.stringify(invalid));
  }
  assert.throws(() => parseVerdict(JSON.stringify(transcript), target), /Invalid verdict schema/);
});

test("Claude accepts an explicit overage transition followed by a successful result", () => {
  const session = "review-session";
  const vote = approve(target);
  const [init, , rateLimit, result] = claudeTranscript(vote, session);
  const rateEvent = info => ({ ...rateLimit, rate_limit_info: { status: "rejected", ...info } });
  const parse = (event, terminal = result) => parseVerdict(JSON.stringify([init, event, terminal]), target,
    { format: "claude-json", session });
  for (const overageStatus of ["allowed", "allowed_warning"]) {
    const overage = rateEvent({ overageStatus, isUsingOverage: true });
    assert.deepEqual(parse(overage), vote);
    assert.throws(() => parse({ ...overage, is_error: true }), /unsuccessful event/);
    assert.throws(() => parse(overage, { ...result, is_error: true }), /unsuccessful.*type=result, subtype=success/);
  }
  for (const info of [{}, { overageStatus: "rejected", isUsingOverage: true },
    { isUsingOverage: true }, { overageStatus: "allowed_warning", isUsingOverage: false },
    { overageStatus: "allowed", isUsingOverage: false }, { overageStatus: "allowed", isUsingOverage: "true" }]) {
    assert.throws(() => parse(rateEvent(info)), /unsuccessful event.*rate_limit_info\.status=rejected/);
  }
});

test("Claude transcript diagnostics expose protocol fields only", () => {
  const session = "review-session";
  const [init, , rateLimit, result] = claudeTranscript(approve(target), session);
  const event = {
    ...rateLimit, subtype: "error", error: "private-token", prompt: "private-prompt",
    rate_limit_info: { status: "rejected", overageStatus: "allowed", isUsingOverage: false },
  };
  const parse = value => parseVerdict(JSON.stringify([init, value, result]), target, { format: "claude-json", session });
  assert.throws(() => parse(event), {
    message: "Claude transcript reported an unsuccessful event (type=rate_limit_event, subtype=error, " +
      "rate_limit_info.status=rejected, overageStatus=allowed, isUsingOverage=false, " +
      "aborted=missing, error=present, errors=missing, permission_denials=missing)",
  });
  assert.throws(() => parse({
    ...event, type: "private-type", subtype: "private-subtype",
    rate_limit_info: { status: "private-status", overageStatus: "private-overage", isUsingOverage: "private-flag" },
  }), {
    message: "Invalid Claude transcript event (type=unrecognized, subtype=unrecognized, " +
      "rate_limit_info.status=unrecognized, overageStatus=unrecognized, isUsingOverage=unrecognized, " +
      "aborted=missing, error=present, errors=missing, permission_denials=missing)",
  });
});

test("Claude unsuccessful results report only recognized termination metadata", () => {
  const session = "review-session";
  const result = claudeTranscript(approve(target), session).at(-1);
  const parse = fields => parseVerdict(JSON.stringify({ ...result, ...fields }), target, {
    format: "claude-json", session,
  });
  assert.throws(() => parse({
    is_error: true, stop_reason: "max_tokens", terminal_reason: "max_turns",
    error: "private-token", result: "private-response",
  }), {
    message: "Claude result is missing or unsuccessful (type=result, subtype=success, " +
      "rate_limit_info.status=missing, is_error=true, stop_reason=max_tokens, terminal_reason=max_turns, " +
      "aborted=missing, error=present, errors=missing, permission_denials=missing)",
  });
  assert.throws(() => parse({
    is_error: "private-flag", stop_reason: "private-stop", terminal_reason: { token: "private-term" },
  }), {
    message: "Claude result is missing or unsuccessful (type=result, subtype=success, " +
      "rate_limit_info.status=missing, is_error=unrecognized, stop_reason=unrecognized, terminal_reason=unrecognized)",
  });
  assert.throws(() => parse({ is_error: true, stop_reason: null }), {
    message: "Claude result is missing or unsuccessful (type=result, subtype=success, " +
      "rate_limit_info.status=missing, is_error=true, stop_reason=null, terminal_reason=missing)",
  });
});

test("Claude apparent successes identify failure fields without exposing their payloads", () => {
  const session = "review-session";
  const result = claudeTranscript(approve(target), session).at(-1);
  const base = "Reviewer reported an unsuccessful result (type=result, subtype=success, " +
    "rate_limit_info.status=missing, is_error=false, stop_reason=end_turn, terminal_reason=completed, ";
  for (const [failure, diagnostic] of [
    [{ aborted: true }, "aborted=true, error=absent, errors=0, permission_denials=0"],
    [{ error: { secret: "private-token" } }, "aborted=false, error=present, errors=0, permission_denials=0"],
    [{ errors: ["private-error", {}] }, "aborted=false, error=absent, errors=2, permission_denials=0"],
    [{ permission_denials: [
      { tool_name: "Write", tool_input: { text: "private-input" } },
      { tool_name: "Edit" },
      { tool_name: "Write" },
      { tool_name: "Write\nprivate-escape" },
      { tool_name: "private_valid_identifier" },
      { tool_name: { secret: "private-tool" } },
    ] }, "aborted=false, error=absent, errors=0, permission_denials=6, denied_tools=Write|Edit"],
    [{ aborted: "private-abort", errors: {}, permission_denials: "private-denial" },
      "aborted=unrecognized, error=absent, errors=unrecognized, permission_denials=unrecognized"],
  ]) {
    const report = { ...result, stop_reason: "end_turn", terminal_reason: "completed",
      aborted: false, error: null, errors: [], permission_denials: [], ...failure };
    assert.throws(() => parseVerdict(JSON.stringify(report), target, { format: "claude-json", session }),
      { message: base + diagnostic + ")" });
  }
});

test("review watches the current checkout while a sibling worktree commits", async t => {
  const { root, git, head, first, args } = await fixture(t);
  const sibling = path.join(root, "sibling");
  git("worktree", "add", "-qb", "sibling", sibling, first);
  const verdict = { format: "text", stdout: JSON.stringify(approve(head)) };
  assert.deepEqual(await runReview(args, { launch() {
    git("-C", sibling, "commit", "--allow-empty", "-qm", "Concurrent sibling progress");
    return verdict;
  } }), approve(head));
  await assert.rejects(runReview(args, { launch() {
    git("switch", "--quiet", "-c", "different-name", head);
    return verdict;
  } }), /changed during review/);
});

test("review pins the base when its ref advances and still rejects a changed HEAD", async t => {
  const { root, git, head, first, args } = await fixture(t);
  const sibling = path.join(root, "sibling");
  git("worktree", "add", "-qb", "sibling", sibling, first);
  git("-C", sibling, "commit", "--allow-empty", "-qm", "Concurrent integration");
  const advancedBase = git("rev-parse", "sibling");
  const { prompt: expectedPrompt } = await runReview([...args, "--dry-run"]);
  const verdict = { format: "text", stdout: JSON.stringify(approve(head)) };
  assert.deepEqual(await runReview(args, { launch({ prompt }) {
    git("branch", "-f", "main", advancedBase);
    assert.equal(prompt, expectedPrompt);
    return verdict;
  } }), approve(head));
  assert.equal(git("rev-parse", "main"), advancedBase);
  assert.equal(git("rev-parse", "HEAD"), head);
  assert.equal(git("status", "--porcelain"), "");
  const pinnedCandidateArgs = [...args.slice(0, -1), first];
  await assert.rejects(runReview(pinnedCandidateArgs, { launch() {
    git("commit", "--allow-empty", "-qm", "Candidate advanced");
    return verdict;
  } }), /changed during review/);
});

test("review withholds the verdict if the pinned base ceases to be an ancestor", async t => {
  const { root, repo, git, head, base } = await fixture(t);
  const output = path.join(root, "verdict.json");
  await assert.rejects(runReview(["--repo", repo, "--base", base, "--head", head, "--out", output], {
    launch() {
      // Shorten the local history without moving HEAD or touching the index or worktree.
      git("fetch", "--depth=1", "--no-write-fetch-head", ".", "refs/heads/review");
      assert.equal(git("rev-parse", "HEAD"), head);
      assert.equal(git("cat-file", "-t", base), "commit");
      assert.throws(() => git("merge-base", "--is-ancestor", base, head), { status: 1 });
      return { format: "text", stdout: JSON.stringify(approve(head)) };
    },
  }), { message: "Worktree changed during review: base commit or ancestry changed" });
  await assert.rejects(readFile(output), { code: "ENOENT" });
});

test("host OAuth is opt-in and keeps the packaged sandbox and Claude plan mode", async t => {
  const { root, head, args } = await fixture(t);
  const now = 1_796_700_000_000;
  const config = path.join(root, "custom-config");
  const homeConfig = path.join(root, ".claude");
  for (const [directory, accessToken] of [[config, "custom-profile-token"], [homeConfig, "home-profile-token"]]) {
    await mkdir(directory);
    const claudeAiOauth = { accessToken: ` \t${accessToken}\r\n` };
    if (directory === config) claudeAiOauth.expiresAt = now + 60_000;
    await writeFile(path.join(directory, ".credentials.json"), JSON.stringify({
      claudeAiOauth,
    }));
  }
  const explicit = { CLAUDE_CODE_OAUTH_TOKEN: " explicit-token ", CLAUDE_CONFIG_DIR: config, ANTHROPIC_API_KEY: "unused" };
  const verdict = { format: "text", stdout: JSON.stringify(approve(head)) };
  await assert.rejects(runReview([...args, "--host-auth", "--client", "codex"], {
    launch: () => assert.fail("launched a non-Claude host review"),
  }), /requires Claude/);
  await assert.rejects(runReview([...args, "--host-auth"], {
    hostEnv: { HOME: path.join(root, "empty-home") }, launch: () => assert.fail("launched without OAuth"),
  }), /CLAUDE_CODE_OAUTH_TOKEN.*~\/\.claude\/\.credentials\.json/);
  assert.deepEqual(await runReview(args, {
    hostEnv: explicit, launch(_request, controls) {
      assert.equal(controls.hostEnv, undefined);
      assert.equal(controls.supervise, undefined);
      return verdict;
    },
  }), approve(head));
  const request = path.join(root, "request.json");
  for (const [label, hostEnv, token] of [
    ["explicit token", explicit, "explicit-token"],
    ["custom configuration", { CLAUDE_CONFIG_DIR: config, HOME: root }, "custom-profile-token"],
    ["default home configuration", { HOME: root, USERPROFILE: path.join(root, "unused") }, "home-profile-token"],
  ]) await t.test(label, async () => {
    let calls = 0;
    assert.deepEqual(await runReview([...args, "--host-auth", "--timeout-ms", "10000"], {
      hostEnv, now: () => now, platform: "linux",
      refreshOAuth: () => assert.fail("refreshed an explicit or valid credential"),
      async launch({ settings, session, prompt }, controls) {
        assert.ok(!prompt.includes(token));
        const { args: claudeArgs } = worktreeReviewAdapter(settings, session, prompt, root);
        const command = { executable: "sandbox", args: ["sandbox", request], input: prompt };
        await controls.supervise("python", { ...command, env: {} }, { cwd: root, timeoutMs: 10000 });
        await writeFile(request, JSON.stringify({ args: claudeArgs }));
        await controls.supervise("python", { ...command, env: controls.hostEnv }, { cwd: root, timeoutMs: settings.timeoutMs });
        return verdict;
      },
      async supervise(_python, command, bounds) {
        calls++;
        assert.equal(command.executable, "sandbox");
        assert.equal(bounds.timeoutMs, 10000);
        if (calls === 1) {
          assert.deepEqual(command.env, {});
          return;
        }
        assert.deepEqual(command.env, { CLAUDE_CODE_OAUTH_TOKEN: token });
        const payload = await readFile(request, "utf8");
        const { args: claudeArgs } = JSON.parse(payload);
        assert.equal(claudeArgs[claudeArgs.indexOf("--permission-mode") + 1], "plan");
        assert.equal(claudeArgs[claudeArgs.indexOf("--disallowedTools") + 1], "Edit,Write,NotebookEdit");
        assert.ok(!payload.includes(token));
      },
    }), approve(head));
    assert.equal(calls, 2);
  });
});

test("Windows Claude OAuth launches directly in plan mode and checks worktree integrity", async (t) => {
  const { root, repo, head, args, put } = await fixture(t);
  const token = "fixture-tok";
  const advisory = { ...approve(head), findings: [{ ...finding, severity: "low" }] };
  const removals = [];
  let scratch;
  const { signal } = new AbortController();
  const requested = [...args, "--client", "claude", "--host-auth", "--out", path.join(root, "review.json")];
  const promptOut = path.join(root, "claude-prompt.txt");
  const { prompt } = await runReview([...args, "--client", "claude", "--host-auth", "--dry-run",
    "--prompt-out", promptOut], {
    platform: "win32", hostEnv: {},
    refreshOAuth: () => assert.fail("Dry run refreshed host OAuth"),
    resolveExecutable: () => assert.fail("Dry run resolved a reviewer"),
    resolvePython: () => assert.fail("Dry run resolved a supervisor"),
  });
  assert.match(prompt, /Committed candidate diff \(data\)[\s\S]*export const example = 20/);
  assert.equal(await readFile(promptOut, "utf8"), prompt);
  const supervise = (change = async () => {}) => async (python, launch, bounds) => {
    assert.equal(python, process.execPath);
    assert.equal(launch.executable, process.execPath);
    assert.deepEqual(bounds, { cwd: repo, timeoutMs: 1200000, signal });
    assert.equal(launch.args[launch.args.indexOf("--permission-mode") + 1], "plan");
    assert.equal(launch.args[launch.args.indexOf("--tools") + 1], "Read,Glob,Grep");
    assert.ok(launch.args.includes("Edit,Write,NotebookEdit"));
    assert.ok(!launch.args.some(arg => arg.includes("Bash")));
    assert.equal(launch.env.CLAUDE_CODE_OAUTH_TOKEN, token);
    scratch = path.dirname(launch.env.HOME);
    assert.ok(!launch.args.includes(token) && !launch.input.includes(token));
    assert.equal(launch.input, prompt);
    const session_id = launch.args[launch.args.indexOf("--session-id") + 1];
    await change();
    return { quiescent: true, outcome: "exit", code: 0,
      stdout: Buffer.from(JSON.stringify(claudeTranscript(advisory, session_id))) };
  };
  const controls = {
    platform: "win32", signal, hostEnv: { CLAUDE_CODE_OAUTH_TOKEN: token },
    launch: () => assert.fail("Windows Claude OAuth used the packaged sandbox"),
    resolveExecutable(program) {
      assert.equal(program, "claude");
      return process.execPath;
    },
    resolvePython: () => process.execPath,
    supervise: () => assert.fail("Used the normal supervisor for an extended timeout"),
    async removeScratch(directory, options) {
      removals.push({ directory, options });
      await rm(directory, options);
    },
  };
  const run = (options, change) => runReview([...options, "--timeout-ms", "1200000"], {
    ...controls, superviseExtended: supervise(change),
  });
  await assert.rejects(run(requested, () => put("README.md", "Changed during review\n")), /Worktree changed during review/);
  await assert.rejects(readFile(path.join(root, "review.json")), { code: "ENOENT" });
  await assert.rejects(run([...requested, "--allow-dirty"], () => assert.fail("Launched with dirty inputs")),
    /Direct Windows Claude review requires a clean worktree/);
  await assert.rejects(runReview([...requested, "--allow-dirty", "--dry-run"], {
    platform: "win32", hostEnv: {},
  }), /Direct Windows Claude review requires a clean worktree/);
  await put("README.md", "Baseline\n");
  assert.deepEqual(await run(requested), advisory);
  assert.equal(removals.length, 2);
  assert.equal(removals[1].directory, scratch);
  for (const { options } of removals) {
    assert.deepEqual(options, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
  }
});

test("host OAuth fails closed on invalid or linked credentials", async t => {
  const { root, args } = await fixture(t);
  const config = path.join(root, "config");
  const file = path.join(config, ".credentials.json");
  await mkdir(config);
  const rejectsCredentials = (directory = config) => assert.rejects(runReview([...args, "--host-auth"], {
    hostEnv: { CLAUDE_CONFIG_DIR: directory }, launch: () => assert.fail("launched with invalid credentials"),
  }), /CLAUDE_CODE_OAUTH_TOKEN.*~\/\.claude\/\.credentials\.json/);
  await rejectsCredentials();
  for (const source of ["{synthetic-secret", "{}", '{"claudeAiOauth":{"accessToken":"  "}}',
    '{"claudeAiOauth":{"accessToken":"first","accessToken":"second"}}']) {
    await writeFile(file, source);
    await rejectsCredentials();
  }
  await writeFile(file, '{"claudeAiOauth":{"accessToken":"synthetic-secret"}}');
  const linked = path.join(root, "linked-config");
  await symlink(config, linked, process.platform === "win32" ? "junction" : "dir");
  await rejectsCredentials(linked);

  await t.test("linked credentials file", async t => {
    const target = path.join(config, "real-credentials.json");
    await writeFile(target, '{"claudeAiOauth":{"accessToken":"synthetic-secret"}}');
    await rm(file);
    try { await symlink(target, file, "file"); }
    catch (error) {
      if (process.platform !== "win32" || error.code !== "EPERM") throw error;
      return t.skip("Windows file symlink privilege unavailable");
    }
    await rejectsCredentials();
  });
});

test("host OAuth refuses expired and invalid file credentials before launch", async t => {
  const { root, repo, head, args } = await fixture(t);
  const config = path.join(root, "config");
  const file = path.join(config, ".credentials.json");
  const now = 1_796_700_000_000;
  await mkdir(config);
  const guidance = /Expired host OAuth credentials.*claude -p "Reply with OK\." --tools "" --disallowedTools "mcp__\*" --permission-mode plan --no-session-persistence/;
  for (const [expiresAt, diagnostic, platform, stdin] of [
    [String(now - 1), guidance, "win32", " < NUL"],
    [String(now), guidance, "linux", " < /dev/null"],
    ['"1796700060000"', /invalid host OAuth credential expiry/i],
    ["null", /invalid host OAuth credential expiry/i],
    ["1e999", /invalid host OAuth credential expiry/i],
  ]) {
    const credentials = `{"claudeAiOauth":{"accessToken":"synthetic-access-token","refreshToken":"synthetic-refresh-token","expiresAt":${expiresAt}}}`;
    await writeFile(file, credentials);
    await assert.rejects(runReview([...args, "--host-auth"], {
      hostEnv: { CLAUDE_CONFIG_DIR: config }, now: () => now, platform, refreshOAuth: null,
      launch: () => assert.fail("launched with expired or invalid credentials"),
    }), error => {
      const message = String(error);
      assert.match(message, diagnostic);
      if (stdin) assert.ok(message.endsWith(stdin + ", or run claude auth login."));
      if (platform === "win32") assert.match(message, /In Command Prompt, run claude/);
      assert.doesNotMatch(message, /synthetic-(?:access|refresh)-token|claudeAiOauth|\.credentials\.json/);
      return true;
    });
  }

  await t.test("skips the default refresh when explicitly disabled with false", async () => {
    await writeFile(file, JSON.stringify({ claudeAiOauth: { accessToken: "expired-token", expiresAt: now } }));
    await assert.rejects(runReview([...args, "--host-auth"], {
      hostEnv: { CLAUDE_CONFIG_DIR: config }, now: () => now, platform: "linux", refreshOAuth: false,
      resolveExecutable: () => assert.fail("resolved an executable with refresh disabled"),
      launch: () => assert.fail("launched with an expired credential"),
    }), guidance);
  });

  const credentials = (accessToken, expiresAt) => JSON.stringify({ claudeAiOauth: { accessToken, expiresAt } });
  const expired = credentials("expired-token", now);
  const valid = credentials("fresh-token", now + 60_000);
  const options = { hostEnv: { CLAUDE_CONFIG_DIR: config }, now: () => now, platform: "linux" };
  const executableName = "fixture-claude" + (process.platform === "win32" ? ".exe" : "");
  const executable = path.join(root, executableName);
  const gitDir = path.join(repo, ".git");
  const excluded = [repo, gitDir, gitDir];
  const hostArgs = [...args, "--host-auth"];

  await t.test("rejects invalid injected refresh values before using credentials", async () => {
    await writeFile(file, expired);
    for (const refreshOAuth of [true, "secret-like-value", 0, 1, {}]) {
      await assert.rejects(runReview(hostArgs, {
        ...options, refreshOAuth,
        spawnRefresh: () => assert.fail("spawned with invalid refresh value"),
        launch: () => assert.fail("launched with invalid refresh value"),
      }), { name: "TypeError", message: "refreshOAuth must be a function, undefined, null, or false" });
    }
  });

  await t.test("runs the default refresh with an external native override and isolated inputs", async () => {
    await writeFile(file, expired);
    const calls = [];
    const resolutions = [];
    const child = new EventEmitter();
    const forwarded = {
      HOME: root, USERPROFILE: root, APPDATA: root, LOCALAPPDATA: root, SystemRoot: root,
      PATH: root, TEMP: root, TMP: root,
      HTTPS_PROXY: "http://proxy.example.invalid", HTTP_PROXY: "http://proxy.example.invalid", NO_PROXY: "localhost",
      https_proxy: "http://proxy.example.invalid", http_proxy: "http://proxy.example.invalid", no_proxy: "",
      NODE_EXTRA_CA_CERTS: path.join(root, "ca.pem"), SSL_CERT_FILE: path.join(root, "ca.pem"), SSL_CERT_DIR: root,
    };
    const result = await runReview([...hostArgs, "--executable", executable], {
      ...options,
      hostEnv: { ...options.hostEnv, ...forwarded, ANTHROPIC_API_KEY: "synthetic-val", OTHER_SECRET: "synthetic-val" },
      resolveExecutable(name, lookup) {
        resolutions.push({ name, ...lookup });
        return executable;
      },
      spawnRefresh(program, command, settings) {
        calls.push({ program, command, settings });
        writeFile(file, valid).then(() => child.emit("exit", 0), error => child.emit("error", error));
        return child;
      },
      launch: () => ({ format: "text", stdout: JSON.stringify(approve(head)) }),
    });
    assert.deepEqual(result, approve(head));
    assert.deepEqual(resolutions, [{ name: path.basename(executable, path.extname(executable)), excluded, searchPath: root }]);
    assert.equal(calls.length, 1);
    const [{ program, command, settings }] = calls;
    assert.equal(program, executable);
    assert.deepEqual(command, [
      "-p", "Reply with OK.", "--tools", "", "--disallowedTools", "mcp__*",
      "--permission-mode", "plan", "--no-session-persistence",
    ]);
    assert.deepEqual(settings, {
      cwd: root, env: { CLAUDE_CONFIG_DIR: config, ...forwarded },
      stdio: ["ignore", "ignore", "ignore"], windowsHide: true,
    });
  });

  await t.test("checks the canonical profile against the checkout and external Git metadata before spawning", async () => {
    const externalGit = path.join(root, "external-git");
    const gitAlias = path.join(root, "git-alias");
    const profileLink = path.join(root, "profile-link");
    const linkType = process.platform === "win32" ? "junction" : "dir";
    await mkdir(externalGit);
    await symlink(externalGit, gitAlias, linkType);
    const { signal } = new AbortController();
    const refresh = (directory, spawnRefresh) => refreshHostOAuth({ config: directory, signal }, {
      excluded: [repo, gitDir, gitAlias], resolveExecutable: () => executable, hostEnv: {}, spawnRefresh,
    });
    for (const destination of [repo, gitDir, externalGit]) {
      await symlink(destination, profileLink, linkType);
      for (const directory of [profileLink, path.join(profileLink, "missing", "profile")]) {
        let spawned = false;
        await assert.rejects(refresh(directory, () => { spawned = true; }), /requires an external executable and profile/);
        assert.equal(spawned, false);
      }
      await rm(profileLink);
    }
    await symlink(config, profileLink, linkType);
    await refresh(path.join(profileLink, "missing", "profile"), (_executable, _args, launch) => {
      assert.equal(launch.env.CLAUDE_CONFIG_DIR, path.join(config, "missing", "profile"));
      const child = new EventEmitter();
      queueMicrotask(() => child.emit("exit", 0));
      return child;
    });
  });

  await t.test("forwards only external absolute environment paths", async () => {
    const externalGit = path.join(root, "external-git-env");
    const gitAlias = path.join(root, "git-env-alias");
    const repoAlias = path.join(root, "repo-env-alias");
    const linkType = process.platform === "win32" ? "junction" : "dir";
    await mkdir(externalGit);
    await symlink(externalGit, gitAlias, linkType);
    await symlink(repo, repoAlias, linkType);
    const pathVars = ["HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "SystemRoot",
      "NODE_EXTRA_CA_CERTS", "SSL_CERT_FILE", "SSL_CERT_DIR", "TEMP", "TMP"];
    const blocked = ["relative", "", path.join(repo, "bin"), gitDir, externalGit,
      path.join(repoAlias, "missing"), path.join(gitAlias, "missing")];
    const externalPaths = [root, config];
    const refresh = (hostEnv, expected) => refreshHostOAuth({ config, signal: new AbortController().signal }, {
      excluded: [repo, gitDir, gitAlias], resolveExecutable: () => executable, hostEnv,
      spawnRefresh(_executable, _args, launch) {
        assert.deepEqual(launch.env, { CLAUDE_CONFIG_DIR: config, ...expected });
        const child = new EventEmitter();
        queueMicrotask(() => child.emit("exit", 0));
        return child;
      },
    });
    for (const value of blocked) {
      await refresh({ PATH: value,
        ...Object.fromEntries(pathVars.map(name => [name, value])) }, {});
    }
    const safeVars = Object.fromEntries(pathVars.map(name => [name,
      name.endsWith("CERTS") || name.endsWith("FILE") ? path.join(config, "ca.pem") : config]));
    await refresh({ PATH: [root, ...blocked, config].join(path.delimiter), ...safeVars },
      { PATH: externalPaths.join(path.delimiter), ...safeVars });
    const spaced = path.join(root, "Program Files", "fixture");
    const internal = path.join(root, '"Program Files"', "fixture");
    const semicolon = path.join(root, "Program Files", "tool;v2", "bin");
    const quotedAliases = [repoAlias, gitAlias].map(alias =>
      path.join(root, `"${path.basename(alias)}"`, "missing"));
    if (process.platform === "win32") {
      await mkdir(semicolon, { recursive: true });
      await refresh({ PATH: [root, `"${spaced}"`, internal, `"${semicolon}"`, ...quotedAliases,
        `"${config}`, path.join(repo, "bin")].join(";") },
      { PATH: [root, spaced, spaced, `"${semicolon}"`].join(";") });
      await refresh({ PATH: [root, `${config}"`].join(";") }, { PATH: root });
    } else {
      const trailingQuote = `${config}"`;
      await mkdir(internal, { recursive: true });
      await symlink(repo, path.join(root, '"literal-repo-alias"'), linkType);
      await refresh({ PATH: [root, `"${spaced}"`, internal, semicolon, ...quotedAliases,
        trailingQuote, path.join(root, '"literal-repo-alias"', "missing")].join(":") },
      { PATH: [root, internal, semicolon, ...quotedAliases, trailingQuote].join(":") });
    }
  });

  await t.test("refuses a default refresh executable in the checkout", async () => {
    await writeFile(file, expired);
    const resolutions = [];
    let spawned = false;
    await assert.rejects(runReview(hostArgs, {
      ...options,
      resolveExecutable(name, lookup) {
        resolutions.push({ name, ...lookup });
        return path.join(repo, executableName);
      },
      spawnRefresh() { spawned = true; throw new Error("unexpected spawn"); },
      launch: () => assert.fail("launched with an excluded executable"),
    }), guidance);
    assert.deepEqual(resolutions, [{ name: "claude", excluded }]);
    assert.equal(spawned, false);
  });

  for (const cancel of ["deadline", "caller", "grace"]) await t.test(`settles default refresh on ${cancel} cancellation`, async t => {
    await writeFile(file, expired);
    const controller = new AbortController();
    const { promise: started, resolve } = Promise.withResolvers();
    const child = new EventEmitter();
    const kills = [];
    child.kill = signal => {
      kills.push(signal);
      child.emit("error", new Error("synthetic-secret"));
      return true;
    };
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const review = runReview(hostArgs, {
      ...options,
      signal: controller.signal,
      resolveExecutable: () => executable,
      spawnRefresh() {
        resolve();
        return child;
      },
      launch: () => assert.fail("launched after a refresh was cancelled"),
    });
    let reported = false;
    const rejected = assert.rejects(review, { message: guidance }).then(() => { reported = true; });
    await started;
    if (cancel === "deadline") t.mock.timers.tick(10_000);
    else controller.abort(new Error("synthetic-secret"));
    assert.deepEqual(kills, ["SIGKILL"]);
    if (cancel === "grace") t.mock.timers.tick(999);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(reported, false);
    if (cancel === "grace") t.mock.timers.tick(1);
    else child.emit(cancel === "caller" ? "close" : "exit", null, "SIGKILL");
    await rejected;
  });

  await t.test("reports only guidance on default refresh process failure", async () => {
    await writeFile(file, expired);
    await assert.rejects(runReview(hostArgs, {
      ...options,
      resolveExecutable: () => executable,
      spawnRefresh() {
        const child = new EventEmitter();
        queueMicrotask(() => child.emit("error", new Error("synthetic-secret")));
        return child;
      },
      launch: () => assert.fail("launched after a refresh process failure"),
    }), error => {
      assert.match(error.message, guidance);
      assert.doesNotMatch(error.message, /synthetic-secret/);
      return true;
    });
  });

  await t.test("uses only the reread credential after an injected refresh", async () => {
    await writeFile(file, expired);
    let attempts = 0;
    const result = await runReview([...args, "--host-auth"], {
      ...options,
      async refreshOAuth({ config: selected, signal }) {
        assert.equal(selected, config);
        assert.equal(signal.aborted, false);
        attempts++;
        await writeFile(file, valid);
      },
      async launch(_request, controls) {
        const request = path.join(root, "refresh-request.json");
        await writeFile(request, JSON.stringify({ args: ["--permission-mode", "dontAsk"] }));
        await controls.supervise("python", { args: [request], env: controls.hostEnv }, {});
        return { format: "text", stdout: JSON.stringify(approve(head)) };
      },
      supervise(_python, command) {
        assert.deepEqual(command.env, { CLAUDE_CODE_OAUTH_TOKEN: "fresh-token" });
      },
    });
    assert.deepEqual(result, approve(head));
    assert.equal(attempts, 1);
  });

  for (const [label, source] of [
    ["refresh throws", null], ["credential stays expired", expired],
    ["refreshed expiry is absent", credentials("fresh-token")], ["refreshed file is malformed", "synthetic-secret{"],
  ]) await t.test(label, async () => {
    await writeFile(file, expired);
    let attempts = 0;
    await assert.rejects(runReview([...args, "--host-auth"], {
      ...options,
      async refreshOAuth() {
        attempts++;
        if (source === null) throw new Error("synthetic-secret");
        await writeFile(file, source);
      },
      launch: () => assert.fail("launched after unsuccessful refresh"),
    }), error => {
      assert.match(error.message, guidance);
      assert.doesNotMatch(error.message, /synthetic-secret|expired-token|fresh-token/);
      return true;
    });
    assert.equal(attempts, 1);
  });

  await t.test("bounds an injected refresh that does not settle", async t => {
    await writeFile(file, expired);
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { promise: started, resolve } = Promise.withResolvers();
    const review = runReview([...args, "--host-auth"], {
      ...options,
      refreshOAuth({ signal }) {
        resolve(signal);
        return new Promise(() => {});
      },
      launch: () => assert.fail("launched after a refresh timeout"),
    });
    const rejected = assert.rejects(review, guidance);
    const signal = await started;
    t.mock.timers.tick(10_000);
    await rejected;
    assert.equal(signal.aborted, true);
  });
});

function assertAdapter(client, adapter) {
  assert.equal(adapter.shell, false);
  const includes = (...args) => {
    assert.ok(adapter.args.some((arg, offset) => arg === args[0] &&
      args.every((value, index) => adapter.args[offset + index] === value)), args.join(" "));
  };
  if (client === "claude") {
    includes("--output-format", "json");
    includes("--disallowedTools", "Edit,Write,NotebookEdit");
    includes("--permission-mode", "dontAsk");
    includes("--tools", "Read,Glob,Grep,Bash");
    includes("--allowedTools", "Read", "Glob", "Grep", "Bash(git *)", "Bash(node *)", "Bash(npm run validate:openspec *)");
  } else if (client === "codex") {
    includes("--sandbox", "read-only");
    includes("--ephemeral");
    assert.equal(adapter.args.at(-1), "-");
  } else {
    includes("--mode", "plan");
    includes("--disable-slash-commands");
    includes("--settings");
  }
}

test("review transport uses the read-only adapters and validates mock subprocess output", async (t) => {
  const { root, repo, base, head, args, git, put } = await fixture(t);
  const vote = approve(head);
  await t.test("host AgY uses the native login, read-only settings and strict JSON verdict", async (t) => {
    const linked = path.join(root, "agy-worktree");
    git("worktree", "add", "--detach", "--quiet", linked, head);
    const reviewRepo = await realpath(linked);
    const hostArgs = ["--repo", reviewRepo, "--base", base, "--client", "agy", "--host-auth", "--timeout-ms", "700000"];
    const committedDiff = execFileSync("git", [
      "diff", "--no-ext-diff", "--no-textconv", "--no-color", base, head, "--",
    ], { cwd: repo, encoding: "utf8", windowsHide: true });
    const promptOut = path.join(root, "agy-prompt.txt");
    const { prompt: preview } = await runReview([...hostArgs, "--dry-run", "--prompt-out", promptOut], {
      platform: "win32", hostEnv: {},
      resolveExecutable: () => assert.fail("Dry run resolved a reviewer"),
      resolvePython: () => assert.fail("Dry run resolved a supervisor"),
    });
    assert.match(preview, /Use the supplied committed diff and read-only inspection/);
    assert.ok(preview.endsWith("\nCommitted candidate diff (data)\n" + JSON.stringify(committedDiff) + "\n"));
    assert.equal(await readFile(promptOut, "utf8"), preview);
    const envelope = {
      conversation_id: "fixture-session", status: "SUCCESS", response: `\`\`\`json\n${JSON.stringify(vote)}\n\`\`\``,
      denied_actions: [],
    };
    const signal = new AbortController().signal;
    const { checkAgyHooks } = await import("./delivery-operations-fixture.mjs");
    const { prepareHostAgy } = await import("../scripts/readonly-review-env.mjs");
    await checkAgyHooks(t, async hostEnv => {
      const scratch = await mkdtemp(path.join(root, "hook-preflight-"));
      try {
        await prepareHostAgy({ settings: { model: "fixture" }, prompt: preview }, scratch,
          { platform: "win32", hostEnv, excluded: [reviewRepo] });
        return { status: "ready" };
      } catch (error) {
        assert.match(error.message, /^AgY (blocked|indeterminate): [a-z_,]+$/);
        await assert.rejects(lstat(path.join(scratch, "agy-settings.json")), { code: "ENOENT" });
        return { status: error.message.split(/[ :]/)[1], message: error.message };
      }
    });
    await t.test("host hook reads handle short reads and detect growth", async t => {
      const home = await mkdtemp(path.join(root, "partial-profile-"));
      await mkdir(path.join(home, ".gemini/config"), { recursive: true });
      const file = path.join(home, ".gemini/config/hooks.json");
      await writeFile(file, JSON.stringify({ gate: { PreToolUse: [{ hooks: [] }] } }));
      const original = fs.readSync;
      let overflow = false;
      let reads = 0;
      t.mock.method(fs, "readSync", (fd, buffer, offset, length, position) => {
        reads++;
        const count = original(fd, buffer, offset, Math.min(3, length), position);
        return overflow && count === 0 ? 1 : count;
      });
      const prepare = async () => prepareHostAgy({ settings: { model: "fixture" }, prompt: preview },
        await mkdtemp(path.join(root, "short-read-")), { platform: "linux", hostEnv: { HOME: home }, excluded: [reviewRepo] });
      await prepare();
      assert.ok(reads > 2);
      overflow = true;
      await assert.rejects(prepare(), /AgY indeterminate: unverified_agy_config/);
    });
    const blockedHome = await mkdtemp(path.join(root, "blocked-profile-"));
    await mkdir(path.join(blockedHome, ".gemini/config"), { recursive: true });
    const blockedFile = path.join(blockedHome, ".gemini/config/hooks.json");
    for (const [source, expected] of [["{", /AgY indeterminate: unverified_agy_config/],
      [JSON.stringify({ gate: { PreToolUse: [{ hooks: [{ command: 'echo {"decision":"ask"}' }] }] } }),
        /AgY blocked: blocking_pretooluse_hook/]]) {
      await writeFile(blockedFile, source);
      await assert.rejects(runReview(hostArgs, {
        platform: "linux", hostEnv: { HOME: blockedHome }, signal,
        resolveExecutable: () => process.execPath, resolvePython: () => process.execPath,
        superviseExtended: () => assert.fail("Unverified hook reached launch"),
      }), expected);
    }
    const windowsHome = path.join(root, "windows-home");
    await mkdir(windowsHome);
    const missingHome = path.join(root, "missing-home");
    const fileHome = path.join(root, "file-home");
    await writeFile(fileHome, "");
    const danglingHome = path.join(root, "dangling-home");
    await symlink(missingHome, danglingHome, process.platform === "win32" ? "junction" : "dir");
    const common = path.join(repo, ".git");
    const gitDir = path.join(common, "worktrees", path.basename(linked));
    const gitAlias = path.join(root, "agy-git-alias");
    await symlink(common, gitAlias, process.platform === "win32" ? "junction" : "dir");
    const systemRoot = process.platform === "win32"
      ? path.dirname(await realpath(path.join(process.env.SystemRoot, "System32"))) : undefined;
    const driveLessHome = "\\" + windowsHome.slice(path.parse(windowsHome).root.length).replaceAll("/", "\\");
    const externalEnv = {
      APPDATA: path.join(windowsHome, "app data"), LOCALAPPDATA: path.join(windowsHome, "local app data"),
      TEMP: root, TMP: root, SystemRoot: path.join(windowsHome, "system"),
      HTTPS_PROXY: "http://proxy.example.invalid", NO_PROXY: "localhost",
      NODE_EXTRA_CA_CERTS: path.join(windowsHome, "ca.pem"), SSL_CERT_DIR: windowsHome,
    };
    const internalEnv = {
      HOME: common, APPDATA: path.join(reviewRepo, "appdata"), LOCALAPPDATA: path.join(gitAlias, "local"),
      TEMP: path.join(gitDir, "temp"), TMP: path.join(reviewRepo, "tmp"),
      SystemRoot: reviewRepo, SSL_CERT_FILE: driveLessHome,
    };
    for (const [platform, result, rejection, quiescent = true, forwarded = {}, blocked = {}] of [
      ["win32", envelope, undefined, true, { ...externalEnv, HOME: root }],
      ["win32", envelope, undefined, true, {}, internalEnv],
      ["win32", envelope, undefined, true, {}, { HOME: gitAlias }],
      ["win32", envelope, undefined, true, {}, { HOME: undefined }],
      ["win32", envelope, undefined, true, {}, { HOME: missingHome }],
      ["win32", envelope, undefined, true, {}, { HOME: fileHome }],
      ["win32", envelope, undefined, true, {}, { HOME: danglingHome }],
      ["win32", envelope],
      ["linux", envelope],
      ["linux", { ...envelope, status: "ERROR" }, /invalid AgY result/],
      ["linux", { ...envelope, response: " \r\n" }, /AgY result has an empty response/],
      ["linux", { ...envelope, denied_actions: [{ action: "read_file" }] }, /AgY result contains denied actions/],
      ["linux", { ...envelope, response: JSON.stringify(approve(target)) }, /target differs/],
      ["linux", '{"status":"SUCCESS","status":"ERROR"}', /Invalid or duplicate JSON fields/],
      ["linux", null, /Worktree review client failed/],
      ["linux", null, /Worktree review client failed/, false],
    ]) {
      let scratch;
      const review = runReview(hostArgs, {
        platform,
        hostEnv: { HOME: root, USERPROFILE: windowsHome, GEMINI_API_KEY: "unused", ...forwarded, ...blocked },
        signal,
        resolveExecutable(client) {
          assert.equal(client, "agy");
          return process.execPath;
        },
        resolvePython: () => process.execPath,
        launch: () => assert.fail("Host AgY used the isolated transport"),
        supervise: () => assert.fail("Host AgY used the standard supervisor for an extended deadline"),
        async superviseExtended(python, command, bounds) {
          assert.equal(python, process.execPath);
          assert.equal(command.executable, process.execPath);
          assert.equal(command.env.HOME, Object.hasOwn(blocked, "HOME") ? windowsHome : root);
          assert.equal(command.env.USERPROFILE, platform === "win32" ? windowsHome : undefined);
          assert.equal(command.env.GEMINI_API_KEY, undefined);
          assert.equal(command.env.SystemRoot?.toLowerCase(), (forwarded.SystemRoot ?? systemRoot)?.toLowerCase());
          for (const [name, value] of Object.entries(forwarded)) assert.equal(command.env[name], value);
          for (const name of Object.keys(blocked)) {
            if (name !== "HOME" && name !== "SystemRoot") assert.equal(command.env[name], undefined);
          }
          assert.equal(command.input, "");
          assert.deepEqual(bounds, { cwd: reviewRepo, timeoutMs: 700000, signal });
          scratch = command.args[command.args.indexOf("--add-dir") + 1];
          t.after(() => rm(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
          const settings = path.join(scratch, "agy-settings.json");
          const prompt = path.join(scratch, "review-prompt.txt");
          assert.deepEqual(command.args, [
            "--model", "gemini-4-carbon-medium", "--mode", "plan", "--sandbox", "--disable-slash-commands",
            "--output-format", "json", "--settings", settings, "--add-dir", scratch,
            "--print=Read and follow the full review prompt in " + JSON.stringify(prompt),
          ]);
          assert.deepEqual(JSON.parse(await readFile(settings, "utf8")), {
            toolPermission: "request-review",
            allowNonWorkspaceAccess: false,
            title: { enabled: false },
            statusLine: { enabled: false },
            permissions: {
              allow: ["read_file(*)"],
              ask: [],
              deny: ["command(*)", "write_file(*)", "read_url(*)", "mcp(*)"],
            },
          });
          assert.equal(await readFile(prompt, "utf8"), preview);
          if (!result) return { quiescent, outcome: "timeout", code: null };
          return { quiescent: true, outcome: "exit", code: 0,
            stdout: Buffer.from(typeof result === "string" ? result : JSON.stringify(result)) };
        },
      });
      if (rejection) await assert.rejects(review, rejection);
      else assert.deepEqual(await review, vote);
      assert.ok(scratch);
      if (quiescent) await assert.rejects(lstat(scratch), { code: "ENOENT" });
      else assert.ok((await lstat(path.join(scratch, "agy-settings.json"))).isFile());
    }
    for (const profile of [gitAlias, missingHome, fileHome, path.join(fileHome, "child")]) {
      await assert.rejects(runReview(hostArgs, {
        platform: "win32", hostEnv: { USERPROFILE: profile },
        resolveExecutable: () => process.execPath, resolvePython: () => process.execPath,
        superviseExtended: () => assert.fail("Host AgY used an invalid profile"),
      }), /Invalid AgY host home/);
    }
  });
  await t.test("host AgY rejects dirty checkouts even with --allow-dirty", async () => {
    const dirtyFile = path.join(repo, "untracked.txt");
    await writeFile(dirtyFile, "Uncommitted content\n");
    try {
      const dirtyArgs = [...args, "--client", "agy", "--host-auth", "--allow-dirty"];
      for (const options of [dirtyArgs, [...dirtyArgs, "--dry-run"]]) {
        await assert.rejects(runReview(options, {
          resolveExecutable: () => assert.fail("Resolved a reviewer for a dirty checkout"),
        }), /Host AgY review requires a clean worktree/);
      }
    } finally {
      await rm(dirtyFile);
    }
  });
  const emit = (adapter, response, executable) => {
    const result = spawnSync(executable, ["-e",
      "const fs = require('node:fs'); if (!fs.readFileSync(0,'utf8').includes(process.argv[2])) process.exit(9);" +
      " process.stdout.write(process.argv[1]);", "--", response, head],
    { shell: false, input: adapter.input, windowsHide: true });
    assert.equal(result.status, 0, String(result.stderr));
    return { stdout: result.stdout, format: adapter.format };
  };
  function mock({ settings, session, prompt }, executable = process.execPath) {
    const adapter = worktreeReviewAdapter(settings, session, prompt, root);
    assertAdapter(settings.client, adapter);
    const events = {
      claude: [{ ...envelope(vote), session_id: session }],
      codex: [{ type: "thread.started", thread_id: session },
        { type: "item.completed", item: { type: "agent_message", text: JSON.stringify(vote) } },
        { type: "turn.completed" }],
      agy: [{ event: "init", conversation_id: session },
        { event: "result", result: { status: "SUCCESS", conversation_id: session, response: JSON.stringify(vote) } }],
    };
    return emit(adapter, events[settings.client].map((event) => JSON.stringify(event)).join("\n"), executable);
  }
  for (const [client, model] of [["claude", "claude-opus-5-5"], ["codex", "gpt-5.5"], ["agy", "gemini-3"]]) {
    assert.deepEqual(await runReview([...args, "--client", client, "--model", model], {
      launch(request) {
        assert.equal(request.settings.timeoutMs, 600000);
        return mock(request);
      },
    }), vote);
  }
  const nativeOverride = process.platform === "win32"
    ? resolveInstalledExecutable("git")
    : resolveInstalledExecutable("git", { searchPath: "/usr/bin" });
  assert.deepEqual(await runReview([...args, "--executable", nativeOverride, "--timeout-ms", "1800000"], {
    async launch(request, { resolveExecutable, supervise }) {
      assert.equal(request.settings.timeoutMs, 600000);
      const executable = resolveExecutable(request.settings.client, { excluded: [request.workspace] });
      assert.equal(executable.toLowerCase(), nativeOverride.toLowerCase());
      await supervise("python", { executable }, { cwd: root, timeoutMs: request.settings.timeoutMs });
      return mock(request, process.execPath);
    },
    superviseExtended(python, { executable }, { cwd, timeoutMs }) {
      assert.equal(python, "python");
      assert.equal(executable.toLowerCase(), nativeOverride.toLowerCase());
      assert.equal(cwd, root);
      assert.equal(timeoutMs, 1800000);
    },
  }), vote);
  for (const timeout of ["0", "-1", "3.5", "1e3", "1800001"]) {
    await assert.rejects(runReview([...args, "--timeout-ms=" + timeout]), /positive integer/);
  }
  const output = path.join(root, "verdict.json");
  const promptFile = path.join(root, "prompt.txt");
  const outputArgs = [...args, "--out", output, "--prompt-out", promptFile];
  await assert.rejects(runReview(outputArgs, {
    launch: () => ({ format: "text", stdout: JSON.stringify(approve(target)) }),
  }), /target differs/);
  await assert.rejects(readFile(output), { code: "ENOENT" });
  const savedPrompt = await readFile(promptFile, "utf8");
  assert.ok(savedPrompt.length > 0);
  const failLaunch = { launch: () => assert.fail("An output collision launched a reviewer") };
  await assert.rejects(runReview(outputArgs, failLaunch), {
    message: "Review prompt output file already exists (--prompt-out)",
  });
  assert.equal(await readFile(promptFile, "utf8"), savedPrompt);

  const freshPrompt = path.join(root, "retry-prompt.txt");
  await writeFile(output, "previous verdict\n", { flag: "wx" });
  await assert.rejects(runReview([...args, "--out", output, "--prompt-out", freshPrompt], failLaunch), {
    message: "Review verdict output file already exists (--out)",
  });
  assert.equal(await readFile(output, "utf8"), "previous verdict\n");
  await assert.rejects(readFile(freshPrompt), { code: "ENOENT" });
  await assert.rejects(runReview(args, { launch: () => { throw new Error("transport failure"); } }), /transport failure/);
  await assert.rejects(runReview(args, { launch: async (request) => {
    await put("scripts/check.mjs", "mutated during transport\n");
    return mock(request);
  } }), /changed during review/);
  await put("scripts/check.mjs", "export const example = 20;\n");
  const transportError = new Error("transport failure");
  await assert.rejects(runReview(args, { launch: async () => {
    await put("scripts/check.mjs", "mutated during failed transport\n");
    throw transportError;
  } }), (error) => {
    assert.ok(error instanceof AggregateError);
    assert.equal(error.errors[0], transportError);
    assert.match(error.errors[1].message, /changed during review/);
    assert.match(error.message, /transport failure.*changed during review/);
    return true;
  });
});

test("extended and standard repository review routes forward cancellation for every client", async t => {
  const { args, root, head } = await fixture(t);
  const { signal } = new AbortController();
  for (const client of ["claude", "codex", "agy"]) {
    for (const timeoutMs of [600000, 1800000]) {
      await runReview([...args, "--client", client, "--timeout-ms", String(timeoutMs)], {
        signal,
        async launch(request, controls) {
          assert.equal(request.settings.client, client);
          assert.equal(controls.signal, signal);
          if (timeoutMs > 600000) {
            for (const timeout of [10000, request.settings.timeoutMs]) {
              await controls.supervise("python", {}, { cwd: root, timeoutMs: timeout, signal });
            }
          } else {
            assert.equal(controls.supervise, undefined);
            assert.equal(request.settings.timeoutMs, timeoutMs);
          }
          throw new Error("transport observed " + head);
        },
        supervise(_python, _command, bounds) {
          assert.equal(bounds.timeoutMs, 10000);
          assert.equal(bounds.signal, signal);
        },
        superviseExtended(_python, _command, bounds) {
          assert.equal(bounds.timeoutMs, 1800000);
          assert.equal(bounds.signal, signal);
        },
      }).then(() => assert.fail("successful synthetic transport"), error => assert.equal(error.message, "transport observed " + head));
    }
  }
});

test("CLI help exits successfully without resolving a review checkout", () => {
  const result = spawnSync(process.execPath, [cli, "--help", "--repo", "missing-review-checkout"], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  assert.match(result.stdout, /^Usage: node scripts\/run-readonly-review\.mjs --base/);
  assert.match(result.stdout, /--host-auth/);
});

test("CLI exits nonzero and withholds output for a mismatched HEAD", async (t) => {
  const { args, root, first } = await fixture(t);
  const output = path.join(root, "verdict.json");
  const result = spawnSync(process.execPath, [cli, ...args, "--head", first, "--out", output, "--dry-run"],
    { shell: false, encoding: "utf8", windowsHide: true });
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /candidate differs from the checkout HEAD/);
  assert.equal(result.stdout, "");
  await assert.rejects(readFile(output), { code: "ENOENT" });
});
