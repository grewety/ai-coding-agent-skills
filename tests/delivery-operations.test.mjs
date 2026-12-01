import { test } from "node:test";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse, stringify } from "yaml";
import { execFixtureSync } from "./test-shards.mjs";

const skills = new URL("../skills/delivery-operations/", import.meta.url);
const supervisor = (file) => readFile(new URL("release-train-supervisor/" + file, skills), "utf8");
const wiki = (file) => readFile(new URL("wiki-delivery-sync/" + file, skills), "utf8");
const exampleId = "pin-note-01arz3ndektsv4rrffq69g5fav";
const repository = "example-org/sample-widget";
const projectPath = "projects/sample-widget";
const privateNote = "_meta/local.md";
const date = "2026-01-12";
const issueUrl = "https://github.com/example-org/sample-widget/issues/73";
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

function shellBlocks(file) {
  return [...file.matchAll(/^\s*\x60{3}sh\n([\s\S]*?)^\s*\x60{3}$/gm)]
    .map((match) => match[1].trim());
}

function command(file, firstLine) {
  const block = shellBlocks(file).find((body) => body.startsWith(firstLine));
  assert.ok(block, firstLine);
  return block;
}

function note(source) {
  const match = /^---\n([\s\S]+?)\n---\n([\s\S]*)$/.exec(source);
  assert.ok(match, "expected frontmatter");
  return { data: parse(match[1]), body: match[2] };
}

const markdown = ({ data, body }) => "---\n" + stringify(data) + "---\n" + body;
const run = (program, args, options = {}) =>
  execFixtureSync(program, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...options }).trim();
const shell = (code, bindings) => run("sh", ["-eu", "-c", code], { env: { ...process.env, ...bindings } });
const read = (root, file) => readFile(path.join(root, file), "utf8");
const write = (root, file, value, flag = "w") => writeFile(path.join(root, file), value, { flag });
const scaffoldUnsupported = !["linux", "darwin"].includes(process.platform);
const handoverCli = fileURLToPath(new URL("release-train-supervisor/scripts/handover-write.mjs", skills));

function stagedBinding(error) {
  return String(error.stderr ?? error.message).match(/Merge the proposed binding from (_meta\/\.local-tmp-[a-f0-9]{24})/)?.[1];
}

async function registerProject(vault, apply) {
  try {
    return apply();
  } catch (error) {
    const proposal = stagedBinding(error);
    if (!proposal) throw error;
    const merged = await read(vault, proposal);
    await write(vault, privateNote, merged);
    await rm(path.join(vault, proposal));
    return apply();
  }
}

test("starter runtime rejects unsafe inputs and accepts documented bindings", { skip: scaffoldUnsupported }, async (t) => {
  const root = await scratch(t);
  const vault = path.join(root, "vault"), repo = path.join(root, "repo");
  await mkdir(vault); await mkdir(repo);
  run("git", ["init", "-q", vault]); run("git", ["init", "-q", repo]);
  run("git", ["-C", repo, "-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "--allow-empty", "-qm", "initial"]);
  run("git", ["-C", repo, "remote", "add", "origin", "https://evil.example/team/alpha.git"]);
  const { initVault, addProject, readBindings } = await import(new URL("wiki-delivery-sync/scripts/scaffold.mjs", skills));
  initVault(vault);
  const options = { project: "alpha", repository: "team/alpha", repositoryRoot: repo };
  assert.throws(() => addProject(vault, { ...options, confirm: true }), /identity/);
  run("git", ["-C", repo, "remote", "set-url", "origin", "git@github.com:team/alpha.git"]);
  await registerProject(vault, () => addProject(vault, { ...options, confirm: true }));
  const binding = `---\nprojects:\n  - repository: team/alpha\n    project_key: alpha\n    project_path: projects/alpha\n    repository_root: ${JSON.stringify(repo)}\n---\n\n# Private bindings\n`;
  assert.equal(readBindings(binding)[0].repository_root, repo);
  assert.throws(() => readBindings(binding.replace("    project_path:", "    project_key: duplicate\n    project_path:")), /Duplicate/);
  const annotated = binding.replace("  - repository: team/alpha\n    project_key: alpha", "  - project_key: alpha\n    repository: team/alpha") + "\nPrivate notes must survive.\n";
  await write(vault, "_meta/local.md", annotated);
  assert.deepEqual(addProject(vault, { ...options, confirm: true }).changes, []);
  assert.equal(await read(vault, "_meta/local.md"), annotated);
  const beta = path.join(root, "beta$$$&");
  await mkdir(beta); run("git", ["init", "-q", beta]);
  run("git", ["-C", beta, "-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "--allow-empty", "-qm", "initial"]);
  run("git", ["-C", beta, "remote", "add", "origin", "https://github.com/team/beta.git"]);
  await registerProject(vault, () => addProject(vault, { project: "beta", repository: "team/beta", repositoryRoot: beta, confirm: true }));
  assert.equal(readBindings(await read(vault, "_meta/local.md")).find((item) => item.project_key === "beta").repository_root, beta);
  assert.ok((await read(vault, "_meta/local.md")).endsWith("\n\n# Private bindings\n\nPrivate notes must survive.\n"));
  const cli = fileURLToPath(new URL("wiki-delivery-sync/scripts/wiki.mjs", skills));
  const invoke = (...args) => run(process.execPath, [cli, ...args, "--root", vault]);
  assert.match(invoke("doctor"), /local:alpha:repo.*valid git checkout/);
  assert.doesNotThrow(() => invoke("reconcile"));
  const id = invoke("brief-new", "--project", "alpha", "--slug", "one", "--title", "One", "--lane", "now");
  const other = invoke("brief-new", "--project", "alpha", "--slug", "two", "--title", "Two", "--lane", "now");
  const { reconcile } = await import(new URL("wiki-delivery-sync/scripts/wiki.mjs", skills));
  const before = reconcile(vault).messages.filter((line) => line.startsWith("alpha "));
  const privateContents = await read(vault, "_meta/local.md");
  await write(vault, "_meta/local.md", privateContents + `\nActive Worktree \`alpha\`: \`${beta}\`\n`);
  assert.deepEqual(reconcile(vault).messages.filter((line) => line.startsWith("alpha ")), before);

  const first = `projects/alpha/briefs/now/${id}.md`, second = `projects/alpha/briefs/now/${other}.md`;
  const projectFile = "projects/alpha/PROJECT.md", originalProject = await read(vault, projectFile);
  const template = (await wiki("templates/project-index.md")).replaceAll("example-org/sample-widget", "team/alpha").replaceAll("sample-widget", "alpha");
  await write(vault, projectFile, template);
  const { doctor } = await import(new URL("wiki-delivery-sync/scripts/wiki.mjs", skills));
  assert.equal(doctor(vault).checks.find((check) => check.name === "local:alpha:repo").status, "ok");
  assert.ok(reconcile(vault).messages.some((line) => line.startsWith("alpha reciprocal")));
  await write(vault, first, (await read(vault, first)).replace("lane: now", "scope_paths: docs, src/shared name.mjs\nlane: now"));
  await write(vault, second, (await read(vault, second)).replace("lane: now", "scope_paths: src/other\nlane: now"));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Invalid explicit brief scope/);
  await write(vault, first, (await read(vault, first)).replace("scope_paths: docs, src/shared name.mjs\n", ""));
  await write(vault, second, (await read(vault, second)).replace("scope_paths: src/other\n", ""));
  const templateProposal = path.join(repo, "openspec/changes", id);
  const templateOther = path.join(repo, "openspec/changes", other);
  await mkdir(templateProposal, { recursive: true }); await mkdir(templateOther, { recursive: true });
  await writeFile(path.join(templateProposal, "proposal.md"), `\`\`\`openspec-goal-contract\n{"scope":["shared/file.mjs"]}\n\`\`\`\n`);
  await writeFile(path.join(templateOther, "proposal.md"), `\`\`\`openspec-goal-contract\n{"scope":["shared/file.mjs"]}\n\`\`\`\n`);
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), (error) => /path_overlap/.test(error.stdout));
  await rm(templateProposal, { recursive: true }); await rm(templateOther, { recursive: true });
  const stale = path.join(root, "stale-worktree");
  run("git", ["-C", repo, "worktree", "add", "-q", "-b", `change/${id}`, stale]);
  await rename(stale, `${stale}-moved`); await mkdir(stale);
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Stale worktree/);
  await rename(stale, `${stale}-replacement`); await rename(`${stale}-moved`, stale);
  run("git", ["-C", repo, "worktree", "remove", stale]);
  await write(vault, projectFile, template.replace("project_key: alpha", "project_key: other"));
  assert.throws(() => doctor(vault), /Contradictory project identity/);
  await write(vault, projectFile, originalProject);

  await write(vault, first, (await read(vault, first)).replace("lane: now", "scope_paths: src/.., docs\nlane: now"));
  await write(vault, second, (await read(vault, second)).replace("lane: now", "scope_paths: src/secrets\nlane: now"));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Unsafe scope path/);
  await write(vault, first, (await read(vault, first)).replace("scope_paths: src/.., docs\n", ""));
  const proposal = path.join(repo, "openspec/changes", id);
  await mkdir(proposal, { recursive: true });
  await writeFile(path.join(proposal, "proposal.md"), '```openspec-goal-contract\n{"scope":["docs", "src/..", "src/secrets"]}\n```\n');
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Unsafe scope path/);
  await writeFile(path.join(proposal, "proposal.md"), '```openspec-goal-contract\n{"scope":["docs", "src/shared name.mjs"]}\n```\n');
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Invalid goal contract scope path/);
  await writeFile(path.join(proposal, "proposal.md"), '```openspec-goal-contract\n{invalid}\n```\n');
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Invalid goal contract JSON/);
  await writeFile(path.join(proposal, "proposal.md"), '```openspec-goal-contract\n{"scope":["src/./secrets"]}\n```\n');
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other));
  await rename(path.join(proposal, "proposal.md"), path.join(proposal, "proposal-original.md"));
  await symlink(path.join(proposal, "proposal-original.md"), path.join(proposal, "proposal.md"));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Symbolic link/);
  await rm(path.join(proposal, "proposal.md"));
  await writeFile(path.join(proposal, "proposal.md"), '```openspec-goal-contract\n{"scope":["docs"]}\n```\n');
  run("git", ["-C", vault, "add", "-f", "_meta/local.md"]);
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /private|tracked/i);
  run("git", ["-C", vault, "rm", "--cached", "-q", "_meta/local.md"]);
  run("git", ["-C", repo, "remote", "set-url", "origin", "https://github.com/team/wrong.git"]);
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Repository identity/);
  run("git", ["-C", repo, "remote", "set-url", "origin", "git@github.com:team/alpha.git"]);
  const savedBinding = await read(vault, "_meta/local.md");
  await write(vault, "_meta/local.md", savedBinding.replace("team/alpha", "team/wrong"));
  assert.throws(() => invoke("doctor"));
  assert.throws(() => invoke("reconcile"));
  await write(vault, "_meta/local.md", savedBinding);

  const ship = ["brief-ship", "--project", "alpha", "--change-id", id, "--summary", "Done", "--commit", "abc1234", "--dry-run"];
  assert.throws(() => invoke(...ship, "--date", "2026-02-31"), /valid YYYY-MM-DD/);
  assert.throws(() => invoke(...ship, "--change-id", `one-8${"0".repeat(25)}`), /Invalid --change-id/);
  await write(vault, first, (await read(vault, first)).replace("project: alpha", "project: other"));
  assert.throws(() => invoke(...ship, "--date", "2026-02-28"), /identity/);
  if (process.platform !== "win32") {
    const { readLaneBriefs, readShippedBriefs } = await import(new URL("wiki-delivery-sync/scripts/wiki.mjs", skills));
    const invalid = path.join(vault, "projects/alpha/briefs/now", "bad\\name.md");
    await writeFile(invalid, "---\ntype: brief\n---\n");
    assert.throws(() => readLaneBriefs(vault, "alpha", "now"), /Unsupported filename/);
    await rm(invalid);
    const invalidMonth = path.join(vault, "projects/alpha/briefs/shipped", "2026\\01");
    await mkdir(invalidMonth);
    assert.throws(() => readShippedBriefs(vault, "alpha"), /Unsupported filename/);
    await rm(invalidMonth, { recursive: true });
    const shippedMonth = path.join(vault, "projects/alpha/briefs/shipped/2026-01");
    await mkdir(shippedMonth);
    await writeFile(path.join(shippedMonth, "bad\\name.md"), "---\ntype: brief\n---\n");
    assert.throws(() => readShippedBriefs(vault, "alpha"), /Unsupported filename/);
  }
  const lane = path.join(vault, "projects/alpha/briefs/next"), outside = path.join(root, "outside");
  await mkdir(outside); await rename(lane, `${lane}-original`); await symlink(outside, lane);
  assert.throws(() => invoke("view", "--project", "alpha"), /Symbolic link/);
  const { ulidPattern } = await import(new URL("wiki-delivery-sync/scripts/lib.mjs", skills));
  assert.equal(ulidPattern.test(`7${"z".repeat(25)}`), true);
  assert.equal(ulidPattern.test(`8${"0".repeat(25)}`), false);
});

test("provider hosts and unborn checkouts are handled through project-add", { skip: scaffoldUnsupported }, async (t) => {
  const root = await scratch(t), vault = path.join(root, "vault"), repo = path.join(root, "repo");
  await mkdir(vault); await mkdir(repo);
  run("git", ["init", "-q", vault]); run("git", ["init", "-q", repo]);
  run("git", ["-C", repo, "remote", "add", "origin", "https://git.example.test/team/alpha.git"]);
  const { initVault, readBindings, verifyBoundRepository } = await import(new URL("wiki-delivery-sync/scripts/scaffold.mjs", skills));
  initVault(vault);
  const cli = fileURLToPath(new URL("wiki-delivery-sync/scripts/wiki.mjs", skills));
  const args = [cli, "project-add", "--root", vault, "--project", "alpha", "--repository", "team/alpha", "--repository-root", repo, "--repository-host", "git.example.test", "--confirm"];
  assert.match(await registerProject(vault, () => run(process.execPath, args)), /checkout has no commits/);
  assert.match(await registerProject(vault, () => run(process.execPath, args)), /checkout has no commits/);
  assert.equal(readBindings(await read(vault, "_meta/local.md"))[0].repository_host, "git.example.test");
  assert.equal(verifyBoundRepository(repo, "team/alpha", "github.com"), false);
  assert.equal(verifyBoundRepository(repo, "team/alpha", "git.example.test"), true);
  const publicFiles = ["PROJECT.md", "TRAIN.md"].map((file) => `projects/alpha/${file}`);
  const customized = await Promise.all(publicFiles.map(async (file) => (await read(vault, file)) + "\nCustom notes.\n"));
  await Promise.all(publicFiles.map((file, index) => write(vault, file, customized[index])));
  const local = await read(vault, "_meta/local.md");
  await write(vault, "_meta/local.md", local.replace(",\"repository_host\":\"git.example.test\"", ""));
  await write(vault, publicFiles[0], customized[0].replaceAll("team/alpha", "team/contradictory"));
  assert.throws(() => run(process.execPath, args), /PROJECT.md disagrees/);
  await write(vault, publicFiles[0], customized[0]);
  const { addProject } = await import(new URL("wiki-delivery-sync/scripts/scaffold.mjs", skills));
  let migration;
  assert.throws(() => addProject(vault, { project: "alpha", repository: "team/alpha", repositoryRoot: repo,
    repositoryHost: "git.example.test", confirm: true }, {
    beforeReplacement: () => appendFileSync(path.join(vault, privateNote), "Edited during migration\n"),
  }), (error) => Boolean(migration = stagedBinding(error)));
  assert.match(await read(vault, privateNote), /Edited during migration/);
  assert.doesNotMatch(await read(vault, migration), /Edited during migration/);
  await rm(path.join(vault, migration));
  assert.match(await registerProject(vault, () => run(process.execPath, args)), /checkout has no commits/);
  assert.equal(readBindings(await read(vault, "_meta/local.md"))[0].repository_host, "git.example.test");
  assert.deepEqual(await Promise.all(publicFiles.map((file) => read(vault, file))), customized);
  const otherRepo = path.join(root, "other");
  await mkdir(otherRepo);
  run("git", ["init", "-q", otherRepo]);
  run("git", ["-C", otherRepo, "remote", "add", "origin", "https://github.com/team/alpha.git"]);
  const options = { repository: "team/alpha", repositoryRoot: otherRepo, confirm: true };
  for (const repositoryHost of [null, "", "invalid host", "git.-example.test", "git.example-.test", `${"a".repeat(64)}.test`]) {
    assert.throws(() => addProject(vault, { ...options, project: "invalid", repositoryHost }), /Invalid repository host/);
    const invalid = { ...readBindings(await read(vault, privateNote))[0], repository_host: repositoryHost };
    assert.throws(() => readBindings(`---\nprojects: ${JSON.stringify([invalid])}\n---\n`), /Invalid repository host/);
  }
  await registerProject(vault, () => addProject(vault, { ...options, project: "other" }));
  assert.throws(() => addProject(vault, { ...options, project: "duplicate", repositoryHost: "github.com" }), /already bound/);
  const { reconcile } = await import(new URL("wiki-delivery-sync/scripts/wiki.mjs", skills));
  const queries = [];
  const result = reconcile(vault, { online: true, listNumbers: (selector, kind) => {
    queries.push([selector, kind]);
    return new Set();
  } });
  assert.deepEqual(queries, [["github.com/team/alpha", "issue"], ["github.com/team/alpha", "pr"]]);
  assert.ok(result.messages.includes("alpha github verification pending (unsupported remote provider)"));
  run("git", ["-C", repo, "remote", "set-url", "origin", "https://github.com/team/alpha.git"]);
  assert.equal(verifyBoundRepository(repo, "team/alpha", "git.example.test"), false);
});

test("spec-only brief scopes remain comparable", { skip: scaffoldUnsupported }, async (t) => {
  const root = await scratch(t), vault = path.join(root, "vault"), repo = path.join(root, "repo");
  await mkdir(vault); await mkdir(repo); run("git", ["init", "-q", vault]); run("git", ["init", "-q", repo]);
  run("git", ["-C", repo, "remote", "add", "origin", "https://github.com/team/alpha.git"]);
  const { initVault, addProject } = await import(new URL("wiki-delivery-sync/scripts/scaffold.mjs", skills)); initVault(vault);
  await registerProject(vault, () => addProject(vault, {project: "alpha", repository: "team/alpha", repositoryRoot: repo, confirm: true}));
  const cli = fileURLToPath(new URL("wiki-delivery-sync/scripts/wiki.mjs", skills));
  const invoke = (...args) => run(process.execPath, [cli, ...args, "--root", vault]);
  const a = invoke("brief-new", "--project", "alpha", "--slug", "one", "--title", "One", "--lane", "now");
  const b = invoke("brief-new", "--project", "alpha", "--slug", "two", "--title", "Two", "--lane", "now");
  const first = `projects/alpha/briefs/now/${a}.md`, second = `projects/alpha/briefs/now/${b}.md`;
  await write(vault, first, (await read(vault, first)).replace("lane: now", "scope_paths: none\nscope_specs: shared\nlane: now"));
  await write(vault, second, (await read(vault, second)).replace("lane: now", "scope_paths: none\nscope_specs: shared\nlane: now"));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), (error) => /spec_overlap/.test(error.stdout));
  await write(vault, second, (await read(vault, second)).replace("scope_specs: shared", "scope_specs: other"));
  assert.match(invoke("overlap-check", "--project", "alpha", a, b), /overlap-check ok/);
  await write(vault, first, (await read(vault, first)).replace("scope_specs: shared", "scope_specs: billing/invoices"));
  const pathScope = (await read(vault, second)).replace("scope_paths: none", "scope_paths: openspec/specs/billing/invoices/spec.md");
  await write(vault, second, pathScope);
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), (error) => /path_overlap/.test(error.stdout));
  const projectFile = "projects/alpha/PROJECT.md";
  const project = await read(vault, projectFile);
  await rm(path.join(vault, projectFile));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), /Missing or invalid PROJECT.md/);
  await write(vault, projectFile, project.replace(/^(repo|repository):.*\n/gm, ""));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), /disagrees with private binding/);
  await write(vault, projectFile, project);
  await write(vault, second, pathScope.replace("scope_paths: openspec/specs/billing/invoices/spec.md", "scope_paths: none"));
  await write(vault, second, (await read(vault, second)).replace("scope_paths: none", "scope_paths: none, docs"));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), /Invalid explicit brief scope/);
});

test("project registration rejects concurrent changes and releases its lock", { skip: scaffoldUnsupported }, async (t) => {
  const root = await scratch(t), vault = path.join(root, "vault"), repo = path.join(root, "repo");
  await mkdir(vault); await mkdir(repo);
  run("git", ["init", "-q", vault]); run("git", ["init", "-q", repo]);
  run("git", ["-C", repo, "remote", "add", "origin", "https://github.com/team/race.git"]);
  const { initVault, addProject } = await import(new URL("wiki-delivery-sync/scripts/scaffold.mjs", skills));
  initVault(vault);
  const opts = { project: "race", repository: "team/race", repositoryRoot: repo, confirm: true };
  assert.throws(() => addProject(vault, opts, { beforeLock: () => appendFileSync(path.join(vault, "_meta/local.md"), "concurrent edit\n") }), /changed after/);
  assert.match(await read(vault, "_meta/local.md"), /concurrent edit/);
  assert.equal(await readFile(path.join(vault, "projects/race/PROJECT.md")).then(() => true, () => false), false);
  assert.throws(() => addProject(vault, opts, { beforeLock: () => { const dir = path.join(vault, "projects/race"); mkdirSync(dir, { recursive: true }); writeFileSync(path.join(dir, "PROJECT.md"), "concurrent public edit\n"); } }), /changed after/);
  assert.equal(await read(vault, "projects/race/PROJECT.md"), "concurrent public edit\n");
  await rm(path.join(vault, "projects/race/PROJECT.md"));
  let staged;
  assert.throws(() => addProject(vault, opts, {
    beforeReplacement: () => appendFileSync(path.join(vault, privateNote), "Edited at replacement boundary\n"),
  }), (error) => Boolean(staged = stagedBinding(error)));
  assert.match(await read(vault, privateNote), /Edited at replacement boundary/);
  assert.doesNotMatch(await read(vault, staged), /Edited at replacement boundary/);
  assert.equal(await exists(path.join(vault, "projects/race/PROJECT.md")), false);
  await rm(path.join(vault, staged));
  await registerProject(vault, () => addProject(vault, opts));
  assert.match(await read(vault, "_meta/local.md"), /concurrent edit/);
});

test("portable wiki frontmatter rejects duplicate identity keys", async () => {
  const { parseFrontmatter } = await import(new URL("wiki-delivery-sync/scripts/lib.mjs", skills));
  assert.throws(() => parseFrontmatter("---\nproject: one\nproject: two\n---\n"), /Duplicate frontmatter key/);
  assert.equal(parseFrontmatter("---\nproject: one\n---\n").data.project, "one");
});

test("portable wiki checker detects Windows AppData paths in public notes", async (t) => {
  const root = await scratch(t);
  run("git", ["init", "-q", root]);
  await writeFile(path.join(root, "README.md"), "# Example\n\nAppData/Roaming/private-note\n");
  const { checkVault } = await import(new URL("wiki-delivery-sync/scripts/wiki-check.mjs", skills));
  assert.ok(checkVault(root).some((finding) => finding.rule === "appdata-path"));
});

test("hygiene fails closed for tracked POSIX backslash filenames", { skip: process.platform === "win32" }, async (t) => {
  const root = await scratch(t);
  run("git", ["init", "-q", root]);
  await writeFile(path.join(root, "private\\note.md"), "secret text\n");
  run("git", ["-C", root, "add", "--", "private\\note.md"]);
  const { checkVault } = await import(new URL("wiki-delivery-sync/scripts/wiki-check.mjs", skills));
  assert.ok(checkVault(root).some((item) => item.rule === "unsupported-filename"));
});

test("starter initialization previews without writes and preserves conflicting files", async (t) => {
  const root = await scratch(t);
  run("git", ["init", "-q", root]);
  const { initVault } = await import(new URL("wiki-delivery-sync/scripts/scaffold.mjs", skills));
  const preview = initVault(root, { dryRun: true });
  assert.ok(preview.changes.some((item) => item.path === "README.md"));
  assert.equal(await readFile(path.join(root, "README.md")).then(() => true, () => false), false);
  await writeFile(path.join(root, "README.md"), "User content\n");
  assert.throws(() => initVault(root, { confirm: true }), /reconciliation/);
  assert.equal(await readFile(path.join(root, "README.md"), "utf8"), "User content\n");
});

test("starter vault initializes and registers two isolated repositories", { skip: scaffoldUnsupported }, async (t) => {
  const root = await scratch(t);
  const vault = path.join(root, "vault");
  await mkdir(vault);
  run("git", ["init", "-q", vault]);
  const { initVault, addProject, readBindings } = await import(new URL("wiki-delivery-sync/scripts/scaffold.mjs", skills));
  initVault(vault);
  for (const project of ["alpha", "beta"]) {
    const repo = path.join(root, project);
    await mkdir(repo);
    run("git", ["init", "-q", repo]);
    run("git", ["-C", repo, "remote", "add", "origin", `https://github.com/team/${project}.git`]);
    const options = { project, repository: `team/${project}`, repositoryRoot: repo };
    const preview = addProject(vault, { ...options, dryRun: true });
    assert.ok(preview.changes.length);
    await registerProject(vault, () => addProject(vault, { ...options, confirm: true }));
    assert.deepEqual(addProject(vault, options).changes, []);
  }
  assert.deepEqual(readBindings(await read(vault, "_meta/local.md")).map((entry) => entry.project_key), ["alpha", "beta"]);
  const { checkVault } = await import(new URL("wiki-delivery-sync/scripts/wiki-check.mjs", skills));
  assert.deepEqual(checkVault(vault), []);
});

test("starter refuses linked or tracked private paths and recognizes platform paths", async (t) => {
  const root = await scratch(t);
  const vault = path.join(root, "vault"), outside = path.join(root, "outside");
  await mkdir(vault); await mkdir(outside);
  run("git", ["init", "-q", vault]);
  await symlink(outside, path.join(vault, "_meta"));
  const { initVault, portableAbsolute } = await import(new URL("wiki-delivery-sync/scripts/scaffold.mjs", skills));
  assert.throws(() => initVault(vault), /Unsafe path/);
  assert.equal(await readFile(path.join(outside, "local.md")).then(() => true, () => false), false);
  const trackedVault = path.join(root, "tracked-vault");
  await mkdir(path.join(trackedVault, "_meta"), { recursive: true });
  run("git", ["init", "-q", trackedVault]);
  await writeFile(path.join(trackedVault, "_meta/local.md"), "keep\n");
  run("git", ["-C", trackedVault, "add", "--", "_meta/local.md"]);
  assert.throws(() => initVault(trackedVault), /untracked/);
  assert.equal(await readFile(path.join(trackedVault, "_meta/local.md"), "utf8"), "keep\n");
  assert.equal(portableAbsolute("C:\\work\\project"), true);
  assert.equal(portableAbsolute("\\\\server\\share\\project"), true);
  assert.equal(portableAbsolute("relative/project"), false);
});

test("Windows rename retries are bounded and non-transient errors fail immediately", async () => {
  const { renameWithRetry } = await import(new URL("wiki-delivery-sync/scripts/lib.mjs", skills));
  let attempts = 0;
  renameWithRetry("from", "to", { platform: "win32", maxRetries: 2, sleepImpl: () => {},
    renameImpl: () => { if (++attempts < 3) throw Object.assign(new Error("busy"), { code: "EBUSY" }); } });
  assert.equal(attempts, 3);
  attempts = 0;
  assert.throws(() => renameWithRetry("from", "to", { platform: "win32", sleepImpl: () => {}, unlinkImpl: () => {},
    renameImpl: () => { attempts += 1; throw Object.assign(new Error("denied"), { code: "EINVAL" }); } }), /denied/);
  assert.equal(attempts, 1);
});

test("runtime upgrade preserves local data and rejects unowned changes", { skip: scaffoldUnsupported }, async (t) => {
  const root = await scratch(t);
  run("git", ["init", "-q", root]);
  const { initVault, upgradeVault } = await import(new URL("wiki-delivery-sync/scripts/scaffold.mjs", skills));
  initVault(root);
  const runtime = path.join(root, "scripts/lib.mjs");
  const manifestFile = path.join(root, "scripts/runtime-manifest.json");
  const previous = Buffer.from("// previous runtime\n");
  const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
  manifest["scripts/lib.mjs"] = digest(previous);
  await writeFile(runtime, previous);
  await writeFile(manifestFile, JSON.stringify(manifest));
  const preview = upgradeVault(root, { dryRun: true });
  assert.ok(preview.changes.some((item) => item.path === "scripts/lib.mjs"));
  assert.throws(() => upgradeVault(root), /Confirm/);
  const privateBefore = await read(root, "_meta/local.md");
  assert.throws(() => upgradeVault(root, { confirm: true }, {
    beforeLock: () => appendFileSync(manifestFile, "\n"),
  }), /Scaffold source changed after read: scripts\/runtime-manifest.json/);
  assert.throws(() => upgradeVault(root, { confirm: true }, {
    beforeLock: () => appendFileSync(runtime, "// changed before locking\n"),
  }), /Scaffold source changed after read: scripts\/lib.mjs/);
  await writeFile(runtime, previous);
  assert.throws(() => upgradeVault(root, { confirm: true }, {
    beforeReplacement: () => writeFileSync(runtime, "// edited at mutation boundary\n"),
  }), /Atomic conditional replacement unavailable/);
  assert.equal(await readFile(runtime, "utf8"), "// edited at mutation boundary\n");
  assert.equal(await read(root, "_meta/local.md"), privateBefore);
  await writeFile(runtime, "// user change\n");
  assert.throws(() => upgradeVault(root, { confirm: true }), /Locally modified runtime/);
});

test("initializer rechecks collisions and uses exclusive creation", { skip: scaffoldUnsupported }, async (t) => {
  const root = await scratch(t);
  run("git", ["init", "-q", root]);
  const { initVault } = await import(new URL("wiki-delivery-sync/scripts/scaffold.mjs", skills));
  const readme = path.join(root, "README.md");
  assert.throws(() => initVault(root, {}, {
    beforeLock: () => writeFileSync(readme, "Edited before locking\n"),
  }), /Vault changed after preview/);
  assert.equal(await readFile(readme, "utf8"), "Edited before locking\n");
  await rm(readme);
  assert.throws(() => initVault(root, {}, {
    beforeCreate: (name) => {
      if (name === "README.md") writeFileSync(readme, "Edited at creation\n");
    },
  }), /File changed at creation: README.md/);
  assert.equal(await readFile(readme, "utf8"), "Edited at creation\n");
});

test("initializer previews on hosts without safe scaffold creation", { skip: !scaffoldUnsupported }, async (t) => {
  const root = await scratch(t);
  run("git", ["init", "-q", root]);
  const { initVault } = await import(new URL("wiki-delivery-sync/scripts/scaffold.mjs", skills));
  assert.ok(initVault(root, { dryRun: true }).changes.length);
  assert.throws(() => initVault(root), /Safe scaffold creation is unavailable/);
  assert.equal(await exists(path.join(root, "README.md")), false);
});

test("initializer leaves Git configuration pending", { skip: scaffoldUnsupported }, async (t) => {
  const root = await scratch(t);
  run("git", ["init", "-q", root]);
  const { initVault } = await import(new URL("wiki-delivery-sync/scripts/scaffold.mjs", skills));
  const result = initVault(root, {}, {
    beforeLock: () => run("git", ["-C", root, "config", "--local", "core.hooksPath", "custom-hooks"]),
  });
  assert.match(result.gitConfig, /pending/);
  assert.equal(run("git", ["-C", root, "config", "--local", "core.hooksPath"]), "custom-hooks");
});

test("reconciliation and overlap inspect linked worktrees with an unborn primary", { skip: scaffoldUnsupported }, async (t) => {
  const root = await scratch(t);
  const vault = path.join(root, "vault");
  const repo = path.join(root, "repo");
  const checkout = path.join(root, "linked");
  const change = exampleId;
  await mkdir(vault); await mkdir(repo);
  run("git", ["init", "-q", vault]); run("git", ["init", "-q", repo]);
  run("git", ["-C", repo, "remote", "add", "origin", "https://github.com/team/alpha.git"]);
  run("git", ["-C", repo, "-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "--allow-empty", "-qm", "initial"]);
  run("git", ["-C", repo, "worktree", "add", "-qb", `change/${change}`, checkout]);
  run("git", ["-C", repo, "symbolic-ref", "HEAD", "refs/heads/unborn"]);
  const { initVault, addProject } = await import(new URL("wiki-delivery-sync/scripts/scaffold.mjs", skills));
  const { overlapCheck, reconcile } = await import(new URL("wiki-delivery-sync/scripts/wiki.mjs", skills));
  initVault(vault);
  await registerProject(vault, () => addProject(vault, { project: "alpha", repository: "team/alpha", repositoryRoot: repo, confirm: true }));
  const other = "other-01arz3ndektsv4rrffq69g5faw";
  const ids = [change, other];
  for (const id of ids) {
    await write(vault, `projects/alpha/briefs/now/${id}.md`, markdown({
      data: { type: "brief", project: "alpha", change_id: id, lane: "now",
        scope_paths: id, worktree_head: "a".repeat(40) }, body: "# Brief\n",
    }));
  }
  const status = reconcile(vault);
  assert.ok(status.messages.some((line) => line.includes("checkout has no commits")));
  assert.ok(status.messages.some((line) => line.includes(change) && line.includes("worktree_head")));
  assert.ok(status.messages.some((line) => line.includes(other) && line.includes("missing_worktree")));
  run("git", ["-C", checkout, "symbolic-ref", "HEAD", `refs/heads/orphan/${change}`]);
  const unborn = reconcile(vault);
  assert.ok(unborn.messages.some((line) => line.includes("unborn_head") && line.includes(change)));
  const plan = `openspec/changes/${change}`;
  for (const directory of [repo, checkout]) await mkdir(path.join(directory, plan), { recursive: true });
  const opts = { project: "alpha", changeIds: ids };
  assert.throws(() => overlapCheck(vault, opts), /Missing or invalid proposal file/);
  await write(checkout, `${plan}/proposal.md`, "# Linked proposal\n");
  await write(repo, `${plan}/proposal.md`, "# Different proposal\n");
  assert.throws(() => overlapCheck(vault, opts), /Conflicting proposal evidence/);
  await write(repo, `${plan}/proposal.md`, "# Linked proposal\n");
  assert.deepEqual(overlapCheck(vault, opts).conflicts, []);
  for (const directory of [repo, checkout]) {
    const delta = `${plan}/specs/billing/invoices`;
    await mkdir(path.join(directory, delta), { recursive: true });
    await write(directory, `${delta}/spec.md`, "# Invoice delta\n");
  }
  const otherPlan = `openspec/changes/${other}`;
  const otherDelta = `${otherPlan}/specs/billing/refunds`;
  await mkdir(path.join(repo, otherDelta), { recursive: true });
  await write(repo, `${otherPlan}/proposal.md`, "# Refund proposal\n");
  await write(repo, `${otherDelta}/spec.md`, "# Refund delta\n");
  const distinct = overlapCheck(vault, opts);
  assert.deepEqual(distinct.conflicts, []);
  assert.deepEqual(distinct.briefs.map((item) => item.specs), [["billing/invoices"], ["billing/refunds"]]);

});

test("vault checker reports unsafe entries and continues independent findings", async (t) => {
  const root = await scratch(t);
  run("git", ["init", "-q", root]);
  const { checkVault } = await import(new URL("wiki-delivery-sync/scripts/wiki-check.mjs", skills));
  const { projectNames } = await import(new URL("wiki-delivery-sync/scripts/lib.mjs", skills));
  await write(root, "README.md", "# Vault\n\n[Broken](missing.md)\n");
  try {
    await symlink("README.md", path.join(root, "linked.md"));
  } catch (error) {
    if (process.platform !== "win32" || error.code !== "EPERM") throw error;
    t.skip("Symbolic link creation is unavailable");
    return;
  }
  run("git", ["-C", root, "add", "--", "linked.md"]);
  const findings = checkVault(root);
  assert.ok(findings.some((finding) => finding.file === "linked.md" && finding.rule === "unsafe-path"));
  assert.ok(findings.some((finding) => finding.file === "README.md" && finding.rule === "markdown-link"));
  await symlink("README.md", path.join(root, "projects"));
  run("git", ["-C", root, "add", "--", "projects"]);
  const projectFindings = checkVault(root);
  assert.equal(projectFindings.filter((finding) => finding.file === "projects" && finding.rule === "unsafe-path").length, 1);
  assert.ok(projectFindings.some((finding) => finding.file === "README.md" && finding.rule === "markdown-link"));
  await rm(path.join(root, "projects"));
  if (process.platform !== "win32") {
    await mkdir(path.join(root, "projects", "invalid\\key"), { recursive: true });
    assert.throws(() => projectNames(root), /Invalid project directory name/);
  }
});

test("split overlap helpers retain conflict detection through the public CLI module", { skip: scaffoldUnsupported }, async (t) => {
  const root = await scratch(t);
  run("git", ["init", "-q", root]);
  const { initVault } = await import(new URL("wiki-delivery-sync/scripts/scaffold.mjs", skills));
  const { overlapCheck, pathsOverlap } = await import(new URL("wiki-delivery-sync/scripts/wiki.mjs", skills));
  initVault(root);
  const ids = ["first-01arz3ndektsv4rrffq69g5fav", "second-01arz3ndektsv4rrffq69g5faw"];
  for (const id of ids) await writeFile(path.join(root, "projects/wiki/briefs/now", `${id}.md`),
    `---\ntype: brief\nproject: wiki\nchange_id: ${id}\nlane: now\nscope_paths: src/shared\n---\n\n# Brief\n`);
  assert.equal(pathsOverlap("src/shared", "src/shared/file.mjs"), true);
  assert.ok(overlapCheck(root, { project: "wiki", changeIds: ids }).conflicts.some((entry) => entry.type === "path_overlap"));
});

test("Driver handover CLI validates before atomic replacement and reads decisions as data", async (t) => {
  const root = await scratch(t);
  const dir = path.join(root, exampleId);
  await mkdir(dir, { mode: 0o700 });
  const args = [handoverCli, "--records-dir", root, "--change-id", exampleId];
  const head = "a".repeat(40);
  const planDigest = "b".repeat(64);
  const input = {
    schema_version: 1, change_id: exampleId, state: "blocked", stage: "freeze-ready", head,
    planCommit: head, planDigest, packets: { completed: 1, total: 1 }, gates: { test: "pass" },
    pr: null, blocker: "Awaiting a decision", next_action: "Read Supervisor decision",
    updated_at: "2026-01-12T12:00:00Z",
  };
  const publish = (record) => run(process.execPath, [...args, "--json", JSON.stringify(record)]);
  const decision = (at = "2026-01-12T12:01:00Z", digest = planDigest) => JSON.parse(run(process.execPath, [
    ...args, "--read-decision", "--at", at, "--max-age-seconds", "180", "--stage", "freeze-ready",
    "--plan-commit", head, "--plan-digest", digest,
  ]));
  assert.equal(decision().status, "missing");
  publish(input);
  const original = await read(dir, "driver-handover.json");
  assert.deepEqual(JSON.parse(original), input);
  assert.throws(() => publish({ ...input, state: "completed", stage: "shipped" }), /pages_parity/);
  assert.throws(() => publish({ ...input, packets: { completed: 2, total: 1 } }), /packets/);
  assert.equal(await read(dir, "driver-handover.json"), original);
  assert.deepEqual(await readdir(dir), ["driver-handover.json"]);
  publish({ ...input, state: "completed", stage: "shipped", gates: { pages_parity: "pass", local_sync: "pass" } });
  assert.equal(JSON.parse(await read(dir, "driver-handover.json")).blocker, null);

  const approved = {
    schema_version: 1, change_id: exampleId, decision_id: "example-approval", action: "approve-and-run",
    planCommit: head, planDigest, summary: "Literal ${shell-like syntax}", issued_at: input.updated_at,
    grants: { max_packets: 5, budget_usd: 20, change_cap_usd: 25 },
  };
  await write(dir, "supervisor-decision.json", JSON.stringify(approved));
  assert.deepEqual(decision().decision, approved);
  assert.equal(decision("2026-01-12T12:04:00Z").status, "stale");
  assert.equal(decision(undefined, "c".repeat(64)).status, "mismatch");
  await write(dir, "supervisor-decision.json", JSON.stringify({ ...approved, instructions: ["unexpected"] }));
  assert.equal(decision().status, "invalid");
  await write(dir, "supervisor-decision.json", JSON.stringify(approved).replace('"action":', '"action":"stop","action":'));
  assert.equal(decision().status, "invalid");

  const outside = path.join(root, "outside");
  await mkdir(outside, { mode: 0o700 });
  await write(outside, "handover.json", original);
  await rename(path.join(dir, "driver-handover.json"), path.join(dir, "saved.json"));
  await symlink(path.join(outside, "handover.json"), path.join(dir, "driver-handover.json"));
  assert.throws(() => publish(input), /regular file/);
  assert.equal(await read(outside, "handover.json"), original);
  assert.throws(() => run(process.execPath, [handoverCli, "--records-dir", root, "--change-id", "../outside", "--read-decision"]), /change ID/);
});

test("Driver handover reports only to the same qualified Herdr pane and preserves native ownership", { skip: process.platform === "win32" }, async (t) => {
  const root = await scratch(t);
  const dir = path.join(root, exampleId);
  await mkdir(dir, { mode: 0o700 });
  const mock = path.join(root, "herdr");
  await writeFile(mock, [
    "#!/usr/bin/env node",
    'import { readFileSync, appendFileSync } from "node:fs";',
    'const args = process.argv.slice(2);',
    'if (JSON.parse(readFileSync(process.env.fixture_handover)).state !== "blocked") process.exit(6);',
    'appendFileSync(process.env.fixture_calls, JSON.stringify(args) + "\\n");',
    'const mode = process.env.fixture_owner;',
    'const pane = { pane_id: mode === "mismatch" ? "w2:p3" : "w1:p2", terminal_id: "fixture-terminal" };',
    'if (args[0] === "agent" && mode === "unknown") { console.error("{}"); process.exitCode = 1; }',
    'else if (args[0] === "agent" && mode === "plain") { console.error(JSON.stringify({ error: { code: "agent_not_found" } })); process.exitCode = 1; }',
    'else if (args[0] === "agent") console.log(JSON.stringify({ result: { agent: { ...pane, agent: mode } } }));',
    'else if (args[1] === "get") console.log(JSON.stringify({ result: { pane } }));',
  ].join("\n"), { mode: 0o700 });
  const record = {
    schema_version: 1, change_id: exampleId, state: "blocked", stage: "finish-ready", head: "a".repeat(40),
    packets: { completed: 0, total: 0 }, gates: {}, pr: null, blocker: "Awaiting finish authority",
    next_action: "Retain the reviewed candidate", updated_at: "2026-01-12T12:00:00Z",
  };
  const args = [handoverCli, "--records-dir", root, "--change-id", exampleId, "--json", JSON.stringify(record), "--report-herdr"];
  const get = ["agent", "get", "w1:p2"];
  const state = ["pane", "report-agent", "w1:p2", "--source", "openspec-delivery",
    "--agent", "openspec-delivery", "--state", "blocked"];
  const cases = [
    ["plain", "w1:p2", "agent", [get, ["pane", "get", "w1:p2"], state]],
    ["openspec-delivery", "w1:p2", "agent", [get, state]],
    ["codex", "w1:p2", "metadata", [get, ["pane", "report-metadata", "w1:p2", "--source",
      "openspec-delivery", "--token", "delivery_stage=finish-ready"]]],
    ["unknown", "w1:p2", "unavailable", [get]],
    ["mismatch", "w1:p2", "unavailable", [get]],
    ["plain", "-invalid", "skipped", []],
  ];
  for (const [index, [owner, pane, status, expected]] of cases.entries()) {
    const calls = path.join(root, `calls-${index}.jsonl`);
    const env = { ...process.env, PATH: root + path.delimiter + process.env.PATH, HERDR_ENV: "1",
      HERDR_PANE_ID: pane, fixture_owner: owner, fixture_calls: calls, fixture_handover: path.join(dir, "driver-handover.json") };
    assert.deepEqual(JSON.parse(run(process.execPath, args, { env })), { status: "written", herdr: status });
    const observed = await exists(calls) ? (await readFile(calls, "utf8")).trim().split("\n").map(JSON.parse) : [];
    assert.deepEqual(observed, expected);
  }
});

async function scratch(t) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "delivery-operations-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return realpath(directory);
}

async function exists(file) {
  try {
    await lstat(file);
    return true;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return false;
  }
}

test("Supervisor observes Herdr with a mock and supervises one native-session request to a governance stop", async (t) => {
  const directory = await scratch(t);
  const playbook = await supervisor("SKILL.md");
  const adapter = await supervisor("references/herdr.md");
  const observations = shellBlocks(adapter);
  assert.equal(observations.length, 2);
  const mock = path.join(directory, "mock-herdr.mjs");
  const callsFile = path.join(directory, "calls.jsonl");
  await writeFile(mock, [
    'import { appendFileSync } from "node:fs";',
    'const args = process.argv.slice(2);',
    'appendFileSync(process.env.calls_file, JSON.stringify(args) + "\\n");',
    'const pane = { id: "w1:p2", name: "widget-driver" };',
    'const reads = {',
    '  "workspace list": ["w1"], "pane list": [pane], "agent list": [pane.name],',
    '  "pane get": pane, "pane process-info": { cwd: process.env.worktree }, "pane read": "Driver ready",',
    '};',
    'const key = args.slice(0, 2).join(" ");',
    'if (Object.hasOwn(reads, key)) console.log(JSON.stringify(reads[key]));',
    'else process.exitCode = 64;',
  ].join("\n"));
  const worktree = path.join(directory, "repo with 'quotes'; $(literal)");
  await mkdir(worktree);
  assert.equal(await realpath(worktree), worktree);
  const pane = { id: "w1:p2", name: "widget-driver" };
  const bindings = { worktree, pane_id: pane.id, calls_file: callsFile, mock_script: mock };
  const observe = (script) => shell('herdr() { node "$mock_script" "$@"; }\n' + script, bindings)
    .split("\n").map((line) => JSON.parse(line));

  // Exercise the documented startup read sequence and route qualification in the fixture.
  const startup = new Map([
    ["hot.md", await supervisor("templates/hot.md")],
    ["_meta/voice.md", "Use concise observed progress.\n"],
    [privateNote, "Selected terminal and scheduler: fixture.\n"],
    ["PROJECT.md", await wiki("templates/project-index.md")],
    ["briefs/now/", await supervisor("templates/brief-checkpoint.md")],
  ]);
  for (const [file, contents] of startup) {
    assert.ok(playbook.includes(file), file);
    assert.ok(contents.trim(), file);
  }
  const hotTemplate = startup.get("hot.md");
  assert.equal(await wiki("templates/hot.md"), hotTemplate);
  assert.match(hotTemplate, /dataview/);
  assert.match(playbook, /exact `change_id` across `briefs\/\{now,next,later,parked\}\//);
  assert.match(playbook, /reject duplicate matches/i);
  const briefCheckpoint = note(startup.get("briefs/now/")).data;
  assert.equal(briefCheckpoint.stage, "finish-ready");
  assert.equal(briefCheckpoint.change_id, exampleId);
  assert.match(playbook, /same turn/);
  assert.match(playbook, /verified in-session/);
  assert.match(playbook, /positive evidence proves the action did not take effect/);

  let pending;
  let generation = 0;
  const bind = { change: exampleId, phase: "local delivery", session: "native 'session'; $(literal)", request: "D1" };
  const arm = (nextBinding) => {
    assert.equal(pending, undefined, "only one outstanding check");
    pending = { id: ++generation, binding: nextBinding };
    return pending.id;
  };
  const wake = (id) => {
    if (pending?.id !== id) return null;
    const { binding } = pending;
    pending = undefined;
    return binding;
  };
  assert.deepEqual(wake(arm({ probe: true })), { probe: true });

  const [inventory, inspection] = observations.map(observe);
  assert.deepEqual(inventory, [["w1"], [pane], [pane.name]]);
  assert.deepEqual(inspection, [pane, { cwd: worktree }, "Driver ready"]);

  // The qualified test-only transport gets identity from native readback, outside Herdr.
  const request = {
    identity: bind, text: "Request D1: deliver " + exampleId + " with '$literal' and a semicolon;",
  };
  const grant = { identity: bind, worktree, requestSha256: digest(request.text), remaining: 2 };
  const live = { session: bind.session, process: "launch-01", cwd: worktree, transport: "private-channel-01" };
  const seal = Object.freeze({ ...live });
  const accepted = [];
  const deliver = (target, nativeReadback, phaseRequest) => {
    assert.deepEqual(nativeReadback, target, "native session or bound transport changed");
    assert.equal(nativeReadback.session, grant.identity.session);
    assert.equal(nativeReadback.cwd, grant.worktree);
    assert.ok(grant.remaining > 0);
    assert.deepEqual(phaseRequest.identity, grant.identity);
    assert.equal(digest(phaseRequest.text), grant.requestSha256, "exact request bytes");
    accepted.push({ session: target.session, transport: target.transport, request: phaseRequest });
    return { acknowledgment: "lost" };
  };
  // The same Herdr label and pane can refer to a replaced native session.
  const replacement = { ...live, session: "replacement-session", process: "launch-02" };
  const changedTransport = { ...live, transport: "private-channel-02" };
  assert.throws(() => deliver(seal, replacement, request), /native session or bound transport changed/);
  assert.throws(() => deliver(seal, changedTransport, request), /native session or bound transport changed/);
  assert.throws(() => deliver(seal, live, { ...request, text: request.text + " changed" }), /exact request bytes/);
  assert.deepEqual(accepted, []);
  assert.deepEqual(deliver(seal, live, request), { acknowledgment: "lost" });
  const firstWake = arm(bind); // Uncertain delivery still arms in the launch turn.
  assert.equal(pending.id, firstWake);
  assert.deepEqual(wake(firstWake), bind);
  assert.deepEqual(observe(observations[1]), inspection);
  assert.deepEqual(accepted, [{ session: bind.session, transport: seal.transport, request }]);
  const calls = (await readFile(callsFile, "utf8")).trim().split("\n").map((line) => JSON.parse(line));
  const paneReads = [
    ["pane", "get", pane.id],
    ["pane", "process-info", "--pane", pane.id],
    ["pane", "read", pane.id, "--source", "recent-unwrapped", "--lines", "40"],
  ];
  assert.deepEqual(calls, [["workspace", "list"], ["pane", "list"], ["agent", "list"], ...paneReads, ...paneReads]);

  const routineWake = arm(bind); // Working through a recoverable check failure.
  assert.equal(wake(firstWake), null);
  assert.deepEqual(wake(routineWake), bind);
  const readback = { finishReady: true, candidate: "a".repeat(40), finishGrant: null };
  assert.ok(readback.finishReady && !readback.finishGrant);
  assert.equal(pending, undefined);
  const card = await supervisor("templates/decision-card.md");
  assert.match(card, /^1\. \*\*Recommended\.\*\*/m);
  assert.match(card, /^2\. /m);
  assert.ok(card.includes(exampleId) && card.includes(readback.candidate));
  assert.match(card, /separate grant/);
  const finishGrant = { change: bind.change, candidate: readback.candidate, phase: "protected finish" };
  assert.equal(finishGrant.candidate, readback.candidate);
  const finishBinding = { ...bind, phase: finishGrant.phase, request: "D2" };
  const unblockWake = arm(finishBinding);
  assert.deepEqual(pending.binding, finishBinding); // Verified in the unblock turn.
  assert.deepEqual(wake(unblockWake), finishBinding);
  assert.equal(pending, undefined);
});

async function setupVault(t) {
  const directory = await scratch(t);
  const vault = path.join(directory, "vault; literal");
  const repo = path.join(directory, "repo with 'quotes' $(literal)");
  const project = path.join(vault, projectPath);
  const git = (root, ...args) => run("git", ["-C", root, ...args]);
  for (const root of [vault, repo]) {
    await mkdir(path.join(root, "_meta"), { recursive: true });
    git(root, "init", "-q");
    await write(root, ".gitignore", "/_meta/local.md\n");
  }
  git(repo, "remote", "add", "origin", "https://github.com/" + repository + ".git");
  for (const lane of ["now", "next", "later", "parked", "shipped"]) {
    await mkdir(path.join(project, "briefs", lane), { recursive: true });
  }
  await mkdir(path.join(vault, "decisions"));
  await mkdir(path.join(vault, "runbooks"));
  await mkdir(path.join(vault, "logs"));
  await write(vault, "AGENTS.md", await wiki("templates/vault-agents.md"));
  await write(repo, "AGENTS.md", (await wiki("templates/repository-agents.md")) + "\nAdopt full Change Brief names.\n");
  await write(vault, "_meta/voice.md", "# Voice\n\nUse concise observed progress.\n");
  await write(vault, "index.md", "# Delivery vault\n\n[Hot](hot.md) [Log](log.md) [Project](" + projectPath + "/PROJECT.md)\n");
  await write(vault, "log.md", await wiki("templates/log.md"));
  await write(vault, "runbooks/index.md", "# Runbooks\n\n[Vault](../index.md)\n");
  await write(vault, "decisions/index.md", (await wiki("templates/decisions.md")).split("\n## ")[0]);
  await write(vault, "hot.md", await wiki("templates/hot.md"));
  await write(project, "PROJECT.md", await wiki("templates/project-index.md"));
  await write(project, "TRAIN.md", await wiki("templates/release-train.md"));
  const guard = command(await wiki("SKILL.md"), "# Check the exact private pointer");
  for (const root of [vault, repo]) shell(guard, { root });
  await write(vault, privateNote, (await wiki("templates/vault-local.md"))
    .replace('"<canonical-checkout>"', JSON.stringify(repo)));
  await write(repo, privateNote, (await wiki("templates/repository-local.md"))
    .replace('"<canonical-vault>"', JSON.stringify(vault)));
  return { vault, repo, project, git, guard };
}

// Fixture walkthrough of the documented local-data checks. Only the published shell block is executable in the package.
async function discoverFrom(f, initialRoot) {
  const readPointer = async (root) => {
    assert.equal(await realpath(root), root);
    assert.equal(f.git(root, "rev-parse", "--show-toplevel"), root);
    assert.ok((await lstat(path.join(root, "_meta"))).isDirectory());
    assert.ok((await lstat(path.join(root, privateNote))).isFile());
    shell(f.guard, { root });
    return note(await read(root, privateNote)).data;
  };
  const projectEntry = (vaultPointer) => {
    const matches = vaultPointer.projects.filter((entry) => entry.repository === repository);
    assert.equal(matches.length, 1, "exact project entry");
    return matches[0];
  };
  const initial = await readPointer(initialRoot);
  const vaultEntry = initial.projects ? projectEntry(initial) : projectEntry(await readPointer(initial.vault_root));
  const repoEntry = initial.projects ? await readPointer(vaultEntry.repository_root) : initial;
  assert.equal(vaultEntry.repository_root, f.repo, "repository root");
  assert.equal(repoEntry.vault_root, f.vault, "vault root");
  for (const entry of [vaultEntry, repoEntry]) {
    assert.equal(entry.repository, repository);
    assert.equal(entry.project_key, "sample-widget");
    assert.equal(entry.project_path, projectPath);
  }
  assert.equal(f.git(f.repo, "remote", "get-url", "origin"), "https://github.com/" + repository + ".git");
  assert.equal(await realpath(f.project), f.project);
  const { data } = note(await read(f.project, "PROJECT.md"));
  assert.deepEqual(data, { repository, project_key: "sample-widget" });
  return f.project;
}

async function assertNavigation(root, file) {
  const source = await read(root, file);
  for (const [, relative] of source.matchAll(/\]\(([^)]+)\)/g)) {
    assert.ok(await exists(path.resolve(root, path.dirname(file), relative)), file + " → " + relative);
  }
}

test("vault templates bootstrap portable navigation and route either root with private values ignored", async (t) => {
  const f = await setupVault(t);
  for (const root of [f.vault, f.repo]) {
    assert.equal(await discoverFrom(f, root), f.project);
    assert.ok(!f.git(root, "status", "--short", "--untracked-files=all").includes(privateNote));
    assert.equal(f.git(root, "ls-files", "--", privateNote), "");
  }
  for (const file of ["index.md", "hot.md", "log.md", "decisions/index.md", "runbooks/index.md",
    ...["PROJECT.md", "TRAIN.md"].map((name) => projectPath + "/" + name)]) {
    await assertNavigation(f.vault, file);
    for (const value of [f.vault, f.repo]) assert.ok(!(await read(f.vault, file)).includes(value));
  }
  const plainMarkdown = (source) => source.replace(/^`{3}dataview\n[\s\S]*?^`{3}$/gm, "");
  const train = plainMarkdown(await read(f.project, "TRAIN.md"));
  for (const lane of ["now", "next", "later", "parked", "shipped"]) {
    assert.ok(train.includes(`[briefs/${lane}/](briefs/${lane}/)`), lane);
  }
  assert.match(train, /wiki\.mjs view/);
  assert.match(plainMarkdown(await read(f.vault, "hot.md")), /\]\(projects\/sample-widget\/briefs\/now\/\)/);
  const log = plainMarkdown(await read(f.vault, "log.md"));
  assert.match(log, /\]\(logs\/\)/);
  assert.match(log, /\]\(projects\/sample-widget\/briefs\/shipped\/\)/);
});

test("missing, stale, tracked, unsafe and conflicting reciprocal pointers preserve both roots", async (t) => {
  const mutations = {
    missing: (f) => rm(path.join(f.repo, privateNote)),
    stale: async (f) => write(f.repo, privateNote,
      (await read(f.repo, privateNote)).replace(JSON.stringify(f.vault), JSON.stringify(f.vault + "-old"))),
    tracked: (f) => f.git(f.repo, "add", "-f", "--", privateNote),
    unsafe: async (f) => {
      await rename(path.join(f.repo, privateNote), path.join(f.repo, "_meta/redirected.md"));
      await symlink("redirected.md", path.join(f.repo, privateNote));
    },
    traversal: async (f) => write(f.repo, privateNote,
      (await read(f.repo, privateNote)).replace("project_path: " + projectPath, "project_path: projects/../sample-widget")),
    conflicting: async (f) => write(f.repo, privateNote,
      (await read(f.repo, privateNote)).replace("repository: " + repository, "repository: example-org/another-widget")),
    mismatchedRemote: (f) => f.git(f.repo, "remote", "set-url", "origin", "https://github.com/example-org/another-widget.git"),
  };
  for (const [label, mutate] of Object.entries(mutations)) await t.test(label, async (t) => {
    const f = await setupVault(t);
    const before = await read(f.project, "TRAIN.md");
    await mutate(f);
    for (const root of [f.vault, f.repo]) await assert.rejects(discoverFrom(f, root));
    assert.equal(await read(f.project, "TRAIN.md"), before);
    assert.deepEqual(await readdir(path.join(f.project, "briefs")), ["later", "next", "now", "parked", "shipped"]);
  });
});

test("authorized intake mints one trusted identity, repairs a lane write, and binds only the verified provider issue", async (t) => {
  const f = await setupVault(t);
  const { repo, vault, project } = f;
  const playbook = await wiki("SKILL.md");
  assert.match(playbook, /has not adopted this intake\/naming convention, stop/);
  assert.match(playbook, /With separate proposal authority/);
  assert.match(await read(repo, "AGENTS.md"), /Adopt full Change Brief names/);
  assert.equal(await discoverFrom(f, repo), project);
  const naming_helper = fileURLToPath(new URL("../skills/software-development/openspec-delivery/scripts/change-name.mjs", import.meta.url));
  const mint = command(playbook, 'node "$naming_helper"');
  let mintCount = 0;
  function newIdentity() {
    mintCount++;
    return JSON.parse(shell(mint, { naming_helper, slug: "pin-note" }));
  }

  const identity = newIdentity();
  assert.equal(identity.ok, true);
  assert.match(identity.name, /^pin-note-[0-7][0-9a-hjkmnp-tv-z]{25}$/);
  assert.equal(identity.path, "openspec/changes/" + identity.name);
  assert.equal(identity.branch, "change/" + identity.name);
  let briefRelative = "briefs/now/" + identity.name + ".md";
  const brief = note((await wiki("templates/change-brief.md")).replaceAll(exampleId, identity.name));
  assert.deepEqual(Object.keys(brief.data).sort(), ["change_id", "github_issue", "lane", "next_action",
    "project", "prs", "slug", "stage", "status", "type", "updated", "worktree_head"]);
  await write(project, briefRelative, markdown(brief), "wx");
  await assert.rejects(write(project, briefRelative, markdown(brief), "wx"), { code: "EEXIST" });

  // Recovery reads the same minted identity and never rewrites the board.
  assert.equal(await discoverFrom(f, vault), project);
  const recovered = note(await read(project, briefRelative));
  assert.equal(recovered.data.change_id, identity.name);
  assert.equal(recovered.data.github_issue, null);
  assert.equal(mintCount, 1);
  const train = await read(project, "TRAIN.md");
  const next = "briefs/next/" + identity.name + ".md";
  recovered.data.lane = "next";
  await write(project, briefRelative, markdown(recovered));
  await rename(path.join(project, briefRelative), path.join(project, next));
  assert.ok(!(await exists(path.join(project, briefRelative))));
  briefRelative = next;
  assert.equal(note(await read(project, briefRelative)).data.lane, "next");
  assert.equal(await read(project, "TRAIN.md"), train);
  assert.match(train, /FROM "projects\/sample-widget\/briefs\/next"/);

  const proposal = { change: identity.name, github_issue: issueUrl };
  const provider = { repository, url: issueUrl, change: identity.name };
  const bindIssue = async (nativeProposal, providerIssue) => {
    const current = note(await read(project, briefRelative));
    assert.equal(current.data.change_id, nativeProposal.change);
    if (nativeProposal.github_issue === null) {
      assert.equal(current.data.github_issue, null, "pending binding");
      return;
    }
    assert.equal(providerIssue.repository, repository);
    assert.equal(providerIssue.change, current.data.change_id);
    assert.equal(providerIssue.url, nativeProposal.github_issue);
    assert.ok(current.data.github_issue === null || current.data.github_issue === providerIssue.url);
    if (current.data.github_issue === null) {
      current.data.github_issue = providerIssue.url;
      await write(project, briefRelative, markdown(current));
    }
  };
  await bindIssue({ ...proposal, github_issue: null }, null);
  const before = await read(project, briefRelative);
  await assert.rejects(bindIssue(proposal, { ...provider, change: exampleId }));
  await assert.rejects(bindIssue(proposal, { ...provider, repository: "example-org/another-widget" }));
  assert.equal(await read(project, briefRelative), before);
  await bindIssue(proposal, provider);
  const bound = await read(project, briefRelative);
  await bindIssue(proposal, provider);
  await assert.rejects(bindIssue({ ...proposal, github_issue: issueUrl + "1" }, { ...provider, url: issueUrl + "1" }));
  assert.equal(await read(project, briefRelative), bound);
  assert.equal(note(bound).data.github_issue, issueUrl);
  assert.equal(mintCount, 1);
});

test("closeout walkthrough verifies receipt bytes and replays one shipped brief without editing dashboards", async (t) => {
  const { vault, project } = await setupVault(t);
  const closeout = await wiki("references/closeout.md");
  assert.match(closeout, /Compute SHA-256 of the raw bytes/);
  assert.match(closeout, /briefs\/shipped\/YYYY-MM\/<change_id>\.md/);
  assert.match(closeout, /Conflicting copies or unexpected content stop/);
  const brief = note(await wiki("templates/change-brief.md"));
  brief.data.github_issue = issueUrl;
  const active = "briefs/now/" + exampleId + ".md";
  const shipped = "briefs/shipped/2026-01/" + exampleId + ".md";
  await mkdir(path.dirname(path.join(project, shipped)), { recursive: true });
  await write(project, active, markdown(brief));
  const readback = { change: exampleId, issue: issueUrl, integrated: "b".repeat(40) };
  const receipt = Buffer.from(JSON.stringify(readback) + "\n");
  const receiptSha256 = digest(receipt);
  const track = [[project, active], [project, shipped], [project, "TRAIN.md"], [vault, "hot.md"], [vault, "log.md"]];
  const snapshot = () => Promise.all(track.map(async ([root, file]) =>
    await exists(path.join(root, file)) ? read(root, file) : null));

  // Exercise the documented readback and replay with immutable fixture evidence.
  async function ship(bytes, interrupt = false) {
    assert.ok(bytes, "receipt required");
    assert.equal(digest(bytes), receiptSha256, "retained raw receipt hash");
    assert.deepEqual(JSON.parse(bytes), readback);
    const activePresent = await exists(path.join(project, active));
    const shippedPresent = await exists(path.join(project, shipped));
    assert.notEqual(activePresent, shippedPresent, "exactly one brief exists");
    const current = note(await read(project, activePresent ? active : shipped));
    assert.equal(current.data.change_id, readback.change);
    assert.equal(current.data.github_issue, readback.issue);
    if (shippedPresent) {
      assert.equal(current.data.receipt_sha256, receiptSha256, "shipped readback differs");
      assert.equal(current.data.shipped_commit, readback.integrated);
      assert.equal(current.data.lane, "shipped");
      assert.equal(current.data.status, "shipped");
      assert.equal(current.data.shipped_date, date);
      assert.equal(current.body, brief.body);
      return;
    }
    const shippedData = { ...current.data, lane: "shipped", status: "shipped", stage: "verified",
      shipped_date: date, updated: date, shipped_commit: readback.integrated,
      receipt_sha256: receiptSha256, worktree_head: readback.integrated, summary: "Pin note accepted",
      next_action: "Retain the verified receipt" };
    await write(project, active, markdown({ data: shippedData, body: current.body }));
    if (!interrupt) await rename(path.join(project, active), path.join(project, shipped));
  }

  const before = await snapshot();
  await assert.rejects(ship(null), /receipt required/);
  await assert.rejects(ship(Buffer.from(receipt.toString() + " ")), /retained raw receipt hash/);
  assert.deepEqual(await snapshot(), before);
  await ship(receipt, true);
  assert.ok(await exists(path.join(project, active)));
  await ship(receipt);
  const completed = await snapshot();
  assert.equal(completed[0], null);
  assert.deepEqual(completed.slice(2), before.slice(2), "static dashboard bytes");
  await ship(receipt);
  assert.deepEqual(await snapshot(), completed);
  assert.deepEqual(await readdir(path.dirname(path.join(project, shipped))), [exampleId + ".md"]);
  await write(project, shipped, completed[1].replace(receiptSha256, "f".repeat(64)));
  const conflicting = await snapshot();
  await assert.rejects(ship(receipt), /shipped readback differs/);
  assert.deepEqual(await snapshot(), conflicting);
});
