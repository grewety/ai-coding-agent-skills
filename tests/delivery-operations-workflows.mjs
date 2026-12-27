import { fixtureTest } from "./test-shards.mjs";
import assert from "node:assert/strict";
import { lstat, mkdir, readFile, readdir, realpath, rename, rm, symlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { date, digest, exampleId, exists, gitIn, markdown, note, privateNote, read, scratch, shell, wiki, write } from "./delivery-operations-fixture.mjs";

const repository = "example-org/sample-widget";
const projectPath = "projects/sample-widget";
const issueUrl = "https://github.com/example-org/sample-widget/issues/73";

function shellBlocks(file) {
  return [...file.matchAll(/^\s*\x60{3}sh\n([\s\S]*?)^\s*\x60{3}$/gm)]
    .map((match) => match[1].trim());
}

function command(file, firstLine) {
  const block = shellBlocks(file).find((body) => body.startsWith(firstLine));
  assert.ok(block, firstLine);
  return block;
}

async function setupVault(t) {
  const directory = await scratch(t);
  const vault = path.join(directory, "vault; literal");
  const repo = path.join(directory, "repo with 'quotes' $(literal)");
  const project = path.join(vault, projectPath);
  const git = gitIn;
  for (const root of [vault, repo]) {
    await mkdir(path.join(root, "_meta"), { recursive: true });
    git(root, "init", "-q");
    await write(root, ".gitignore", "/_meta/local.md\n");
  }
  git(repo, "remote", "add", "origin", "https://github.com/" + repository + ".git");
  for (const lane of ["now", "next", "later", "parked", "contributed", "shipped"]) {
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
    assert.equal(path.resolve(f.git(root, "rev-parse", "--show-toplevel")), path.resolve(root));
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

fixtureTest("vault templates bootstrap portable navigation and route either root with private values ignored", async (t) => {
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
  for (const lane of ["now", "next", "later", "parked", "contributed", "shipped"]) {
    assert.ok(train.includes(`[briefs/${lane}/](briefs/${lane}/)`), lane);
  }
  assert.match(train, /wiki\.mjs view/);
  assert.match(plainMarkdown(await read(f.vault, "hot.md")), /\]\(projects\/sample-widget\/briefs\/now\/\)/);
  const log = plainMarkdown(await read(f.vault, "log.md"));
  assert.match(log, /\]\(logs\/\)/);
  assert.match(log, /\]\(projects\/sample-widget\/briefs\/shipped\/\)/);
});

fixtureTest("missing, stale, tracked, unsafe and conflicting reciprocal pointers preserve both roots", async (t) => {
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
    assert.deepEqual((await readdir(path.join(f.project, "briefs"))).sort(), ["contributed", "later", "next", "now", "parked", "shipped"]);
  });
});

fixtureTest("authorized intake mints one trusted identity, repairs a lane write, and binds only the verified provider issue", async (t) => {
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
    "project", "prs", "scope_specs", "slug", "stage", "status", "type", "updated", "worktree_head"]);
  assert.equal(brief.data.scope_specs, "none");
  await write(project, briefRelative, markdown(brief), "wx");
  await assert.rejects(write(project, briefRelative, markdown(brief), "wx"), { code: "EEXIST" });

  // Recovery reads the same minted identity and never rewrites the board.
  assert.equal(await discoverFrom(f, vault), project);
  const recovered = note(await read(project, briefRelative));
  assert.equal(recovered.data.change_id, identity.name);
  assert.equal(recovered.data.scope_specs, "none");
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

fixtureTest("closeout walkthrough verifies receipt bytes and replays one shipped brief without editing dashboards", async (t) => {
  const { vault, project } = await setupVault(t);
  const closeout = await wiki("references/closeout.md");
  assert.match(closeout, /Compute SHA-256 of the raw bytes/);
  assert.match(closeout, /briefs\/shipped\/YYYY-MM\/<change_id>\.md/);
  assert.match(closeout, /Conflicting copies or unexpected content stop/);
  const brief = note(await wiki("templates/change-brief.md"));
  brief.data.github_issue = issueUrl;
  brief.data.friction_key = "pin-note";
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
      assert.equal(current.data.worktree_head, readback.integrated, "shipped worktree head differs");
      assert.equal(current.data.stage, "verified", "shipped stage differs");
      assert.equal(current.data.lane, "shipped");
      assert.equal(current.data.status, "shipped");
      assert.equal(current.data.shipped_date, date);
      assert.equal(current.data.friction_key, "pin-note");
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
  for (const [key, value] of [["worktree_head", "c".repeat(40)], ["stage", "brief"]]) {
    const altered = note(completed[1]);
    altered.data[key] = value;
    await write(project, shipped, markdown(altered));
    const conflicting = await snapshot();
    await assert.rejects(ship(receipt), /shipped (?:worktree head|stage) differs/);
    assert.deepEqual(await snapshot(), conflicting);
  }
});
