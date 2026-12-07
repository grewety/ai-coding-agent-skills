import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { parseVerdict, runReview } from "../scripts/run-readonly-review.mjs";
import { worktreeReviewAdapter }
  from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-adapters.mjs";

const cli = fileURLToPath(new URL("../scripts/run-readonly-review.mjs", import.meta.url));
const target = "a".repeat(40);
const finding = { severity: "medium", path: "scripts/check.mjs", summary: "Handle an empty input" };
const approve = (head) => ({ target: head, verdict: "approve", findings: [], coverage_limitations: [] });
const envelope = (verdict) => ({ type: "result", subtype: "success", is_error: false, result: JSON.stringify(verdict) });
const skill = "---\nname: example\nversion: 1.2.3\n---\n\nExample \u{1f331}\n";

async function fixture(t) {
  const root = await realpath(await mkdtemp(path.join(tmpdir(), "review-runner-test-")));
  t.after(() => rm(root, { force: true, recursive: true }));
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
  return { root, repo, put, base, first, head, args: ["--repo", repo, "--base", "main"] };
}

test("dry run pins exact revisions and prepares deterministic committed inventory", async (t) => {
  const { root, repo, put, args, base, head } = await fixture(t);
  const checkFile = path.join(root, "check.json");
  const promptFile = path.join(root, "prompt.txt");
  const resultFile = path.join(root, "dry-run.json");
  await writeFile(checkFile, '{"ok":true,"checks":{"specs":"pass"}}');
  const dryArgs = [...args, "--dry-run", "--check-candidate", checkFile];
  const failLaunch = { launch: () => assert.fail("Dry run launched a reviewer") };
  const result = await runReview([...dryArgs, "--prompt-out", promptFile, "--out", resultFile], failLaunch);
  assert.deepEqual(result, await runReview(dryArgs, failLaunch));
  assert.equal(await readFile(promptFile, "utf8"), result.prompt);
  assert.deepEqual(JSON.parse(await readFile(resultFile, "utf8")), result);
  const { preDigest } = result;
  assert.equal(preDigest.base, base);
  assert.equal(preDigest.head, head);
  assert.match(preDigest.stat, /scripts\/check\.mjs/);
  assert.equal(preDigest.changedFiles.length, 6);
  assert.deepEqual(preDigest.skills, [{ path: "skills/demo/example", version: "1.2.3", fileCount: 2,
    withinFileLimit: true, skillMdCharacters: [...skill].length }]);
  assert.deepEqual(preDigest.marketplace, [{ name: "test-bundle", version: "2.0.0",
    skills: [{ path: "skills/demo/example", version: "1.2.3" }] }]);
  assert.deepEqual(preDigest.changedScriptSizes, [{ path: "scripts/check.mjs", bytes: 27 }]);
  assert.deepEqual(preDigest.specSizes, [{ path: "openspec/specs/example/spec.md", bytes: 13 }]);
  assert.deepEqual(preDigest.candidateCheck, { ok: true, checks: { specs: "pass" } });
  assert.match(result.prompt, /pre-verified Git inventory/);
  await assert.rejects(runReview([...dryArgs, "--out", path.join(repo, "output.json")], failLaunch), /outside/);
  await put("scripts/check.mjs", "working copy data\n");
  await assert.rejects(runReview(dryArgs, failLaunch), /clean worktree/);
  const dirty = await runReview([...dryArgs, "--allow-dirty"], failLaunch);
  assert.deepEqual(dirty.preDigest, preDigest);
  assert.match(dirty.prompt, /committed Git objects only/);
});

test("delta prompts accept both verdict formats and isolate follow-up changes", async (t) => {
  const { root, args, first, base } = await fixture(t);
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
  await writeFile(priorFile, JSON.stringify(approve(base)));
  await assert.rejects(runReview(options), /target differs/);
  await assert.rejects(runReview([...args, "--dry-run", "--prior-head", first]), /together/);
});

test("verdict parser enforces exact JSON and the narrow verdict schema", () => {
  const vote = approve(target);
  const fenced = ["\x60\x60\x60json", JSON.stringify(vote), "\x60\x60\x60"].join("\n");
  assert.deepEqual(parseVerdict(fenced, target), vote);
  assert.deepEqual(parseVerdict(JSON.stringify({ result: fenced }), target), vote);
  for (const invalid of [
    "Here is the verdict:\n" + fenced, "{", JSON.stringify(vote) + "{}",
    JSON.stringify(vote).replace('"verdict":', '"verdict":"approve","verdict":'),
    JSON.stringify({ ...vote, verdict: "pass" }),
    JSON.stringify({ ...vote, extra: true }),
    JSON.stringify({ ...vote, coverage_limitations: [null] }),
    JSON.stringify({ ...vote, verdict: "changes-requested", findings: [{ ...finding, path: "../outside" }] }),
    JSON.stringify({ ...vote, verdict: "changes-requested", findings: [{ ...finding, summary: "" }] }),
    JSON.stringify({ ...envelope(vote), is_error: true }),
  ]) assert.throws(() => parseVerdict(invalid, target));
  assert.throws(() => parseVerdict(JSON.stringify(vote), "b".repeat(40)), /target differs/);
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
  const { root, head, args, put } = await fixture(t);
  const vote = approve(head);
  const emit = (adapter, response) => {
    const result = spawnSync(process.execPath, ["-e",
      "const fs = require('node:fs'); if (!fs.readFileSync(0,'utf8').includes(process.argv[2])) process.exit(9);" +
      " process.stdout.write(process.argv[1]);", "--", response, head],
    { shell: false, input: adapter.input, windowsHide: true });
    assert.equal(result.status, 0, String(result.stderr));
    return { stdout: result.stdout, format: adapter.format };
  };
  function mock({ settings, session, prompt }) {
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
    return emit(adapter, events[settings.client].map((event) => JSON.stringify(event)).join("\n"));
  }
  for (const [client, model] of [["claude", "claude-opus-5-5"], ["codex", "gpt-5.5"], ["agy", "gemini-3"]]) {
    assert.deepEqual(await runReview([...args, "--client", client, "--model", model], { launch: mock }), vote);
  }
  const output = path.join(root, "verdict.json");
  await assert.rejects(runReview([...args, "--out", output], {
    launch: () => ({ format: "text", stdout: JSON.stringify(approve(target)) }),
  }), /target differs/);
  await assert.rejects(readFile(output), { code: "ENOENT" });
  await assert.rejects(runReview(args, { launch: () => { throw new Error("transport failure"); } }), /transport failure/);
  await assert.rejects(runReview(args, { launch: async (request) => {
    await put("scripts/check.mjs", "mutated during transport\n");
    return mock(request);
  } }), /changed during review/);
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
