import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, readFile, readdir, stat, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { scratch, wikiCli } from "./delivery-operations-fixture.mjs";

export async function testSkillDoctor(t) {
  const root = await scratch(t);
  const project = "synthetic";
  const skill = "ghp_private_value";
  const secret = String.raw`/home/synthetic /Users/synthetic C:\Users\synthetic /mnt/c/Users/synthetic
github_pat_hidden sk-private Bearer hidden xoxb-hidden AIzaHidden password=hidden`;
  const unsafe = /synthetic|ghp_|github_pat_|sk-private|Bearer|xoxb-|AIza|hidden|password|\/home\/|Users/i;
  const [repo, claude, codex, agy, skills, out] =
    ["repo", "claude", "codex", "agy", "skills", "scratch"].map(name => path.join(root, name));
  for (const dir of [repo, claude, codex, agy, skills]) await mkdir(dir);
  const args = ["--repo", repo, "--project", project, "--claude-dir", claude, "--codex-dir", codex,
    "--agy-dir", agy, "--skills-dir", skills];
  function invoke(flags = [], success = true, base = args) {
    const { stdout, stderr, status } = spawnSync(process.execPath, [wikiCli, "skill-doctor", ...base, ...flags],
      { encoding: "utf8", env: { ...process.env, HOME: root, USERPROFILE: root } });
    assert.doesNotMatch(stdout + stderr, unsafe);
    assert.ok(!(stdout + stderr).includes(root));
    assert.equal(status, success ? 0 : 1, stderr);
    if (!success) assert.equal(stdout, "");
    return stdout;
  }
  assert.match(invoke(["--help"], true, []), /--since/);
  const protectedFiles = [path.join(repo, "AGENTS.md"), path.join(repo, "runbooks/pitfalls.md"),
    path.join(skills, "one/SKILL.md"), path.join(skills, "two/SKILL.md")];
  const bodies = [secret, secret, "---\nname: " + skill + "\n---\n# Title\n" + secret, "# Other 🐈\n"];
  for (const [index, file] of protectedFiles.entries()) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, bodies[index]);
  }
  await mkdir(path.join(repo, "scripts"));
  await writeFile(path.join(repo, "scripts/limits.json"), '{"skillMdMaxLines":4}');
  const timestamp = new Date(Date.now() - 60000).toISOString();
  const base = { project, timestamp, skill };
  const lines = rows => rows.map(row => JSON.stringify(row)).join("\n");
  await writeFile(path.join(claude, "events.jsonl"), lines([
    { project, timestamp, type: "assistant", message: { content: [{ type: "tool_use", name: "Skill", input: { skill } }] } },
    { ...base, type: "assistant", message: { content: [{ type: "text", text: secret + " retry" }] } },
    { ...base, type: "command", status: "failed" },
    { ...base, type: "command", repo: out },
    { ...base, type: "command", project: "other" },
    { ...base, type: "command", timestamp: "invalid" },
    { ...base, type: "command", timestamp: new Date(Date.now() - 3 * 86400000).toISOString() },
    { ...base, type: "unsupported" },
    { project, timestamp, type: "turn" },
  ]) + "\n{");
  await writeFile(path.join(codex, "session.jsonl"), lines([
    { type: "session_meta", payload: { id: secret, cwd: repo, project } },
    { timestamp, type: "response_item", payload: { type: "function_call", skill, name: "exec_command",
      call_id: "one", arguments: '{"cmd":"npm test"}' } },
    { timestamp, type: "response_item", payload: { type: "function_call_output", call_id: "one", output: "exit code 1" } },
  ]));
  await writeFile(path.join(agy, "log.json"), JSON.stringify({ events: [{ ...base, type: "procedure_step" }] }));
  await writeFile(path.join(agy, "log.jsonl"), lines([{ ...base, type: "revert" }]));
  await writeFile(path.join(agy, "log.txt"), "project=" + project + " type=skill skill=two");
  const flags = ["--json", "--since", "2"];
  const output = invoke(flags);
  assert.equal(output, invoke(flags));
  const result = JSON.parse(output);
  const [first, second] = result.skills;
  assert.equal(result.skills.length, 2);
  assert.deepEqual(result.sources.map(source => source.status), ["available", "partial", "available", "available"]);
  assert.equal(result.sources[1].unassigned, 1);
  assert.equal(result.sources[3].mtimeFallbacks, 1);
  for (const entry of result.skills) {
    assert.deepEqual(Object.keys(entry.dimensions), ["efficiency", "quality", "procedureCompliance", "verbosityBloat"]);
    assert.ok(entry.suggestions.every(item => item.evidence.length && item.count));
  }
  const { efficiency, quality, procedureCompliance, verbosityBloat } = first.dimensions;
  assert.equal(efficiency.turns.ratio, 1);
  assert.equal(efficiency.retries.ratio, 1);
  assert.deepEqual(quality.failedCommands, { count: 2, denominator: 2, ratio: 1 });
  assert.equal(quality.reverts, 1);
  assert.equal(procedureCompliance.inferred, 1);
  assert.equal(procedureCompliance.procedureSteps.ratio, 1);
  assert.deepEqual(verbosityBloat.files[0].exceeded, ["lines"]);
  assert.equal(verbosityBloat.files[0].bytes, Buffer.byteLength(bodies[2]));
  assert.equal(second.dimensions.verbosityBloat.files[0].characters, [...bodies[3]].length);
  assert.equal(second.dimensions.quality.failedCommands.ratio, "unavailable");
  assert.equal(first.suggestions.length, 3);
  assert.match(second.suggestions[0].action, /verification/);
  assert.equal(JSON.parse(invoke(["--json"])).skills[0].dimensions.quality.failedCommands.denominator, 3);
  const outputs = ["--report", out, "--emit-observations", out];
  invoke([...outputs, "--dry-run"]);
  await assert.rejects(stat(out), { code: "ENOENT" });
  invoke(outputs);
  invoke(outputs);
  const folders = await readdir(out);
  assert.equal(folders.length, 4);
  for (const folder of folders) {
    const dir = path.join(out, folder);
    const [file] = await readdir(dir);
    const target = path.join(dir, file);
    const body = await readFile(target, "utf8");
    assert.doesNotMatch(body, unsafe);
    assert.match(body, /skill-1/);
    if (process.platform !== "win32") assert.equal((await stat(target)).mode & 0o077, 0);
  }
  for (const bad of [["--since", "0"], ["--since", "1.5"], ["--json", "--json"], ["--online"],
    ["--report", root], ["--report", repo], ["--emit-observations", path.join(skills, "new")],
    ["--report", path.join(claude, "new")], ["--report", root + "/../synthetic"], ["--ghp_private"]]) {
    invoke(bad, false);
  }
  const alias = path.join(root, "alias");
  await symlink(repo, alias, "junction");
  invoke(["--report", path.join(alias, "new")], false);
  await symlink(claude, path.join(agy, "escape"), "junction");
  assert.equal(JSON.parse(invoke(flags)).sources[3].status, "partial");
  const global = path.join(root, ".agents/skills/global");
  await mkdir(global, { recursive: true });
  await writeFile(path.join(global, "SKILL.md"), "# Shared guide");
  const withoutInventoryOverride = args.slice(0, -2);
  assert.equal(JSON.parse(invoke(flags, true, withoutInventoryOverride)).skills.length, 2);
  const globalFlags = [...flags, "--include-global-skills"];
  assert.equal(JSON.parse(invoke(globalFlags, true, withoutInventoryOverride)).skills.length, 3);
  assert.equal(JSON.parse(invoke(globalFlags)).skills.length, 2);
  invoke(["--report", path.join(root, ".agents/output")], false);
  const otherRepo = path.join(root, "other");
  await mkdir(path.join(otherRepo, ".git"), { recursive: true });
  invoke(["--emit-observations", path.join(otherRepo, "out")], false);
  const degraded = JSON.parse(invoke(["--json"], true, args.map(value => {
    if (value === claude) return path.join(root, "missing");
    if (value === agy) return protectedFiles[0];
    if (value === codex) return alias;
    return value;
  })));
  assert.deepEqual(degraded.sources.slice(1).map(item => item.status), ["unavailable", "unreadable", "unreadable"]);
  assert.equal(degraded.skills[0].dimensions.efficiency.turns.ratio, "unavailable");
  for (const [i, file] of protectedFiles.entries()) assert.equal(await readFile(file, "utf8"), bodies[i]);
}
