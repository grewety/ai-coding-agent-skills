import { testPolicyRoots } from "./delivery-operations-pipeline-policy.mjs";
import "./feedback-loop.mjs";
import { fixtureTest } from "./test-shards.mjs";
import assert from "node:assert/strict";
import { lstat, mkdir, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  digest, exists, gitIn, loadWiki, read, repoPair, run, scratch, skills, snapshotFiles, write,
} from "./delivery-operations-fixture.mjs";
import { loadSupervisor } from "./delivery-operations-supervisor-helpers.mjs";
import {
  testRunnerCancellation, testReadinessStalls, testResumeCustody, testPreclaimRecovery,
  testAdapterCheckpoints, testBeforeClaim, testCredentialLiterals,
} from "./delivery-operations-wave-train.mjs";

const waveArchiveCli = process.env.OPENSPEC_WAVE_TEST_CLI;

fixtureTest("native wave archive preserves two members and promotes current specs in scratch", {
  skip: waveArchiveCli ? false : "set OPENSPEC_WAVE_TEST_CLI to the pinned OpenSpec 2.4.2 JavaScript entrypoint",
}, async t => {
  assert.ok(path.isAbsolute(waveArchiveCli), "use an absolute CLI entrypoint");
  const repo = await scratch(t);
  const profile = path.join(repo, "profile");
  await mkdir(profile);
  const cli = (...args) => run(process.execPath, [waveArchiveCli, ...args], {
    cwd: repo,
    env: { ...process.env, HOME: profile, USERPROFILE: profile, XDG_CONFIG_HOME: profile, DO_NOT_TRACK: "1" },
  });
  assert.equal(cli("--version"), "2.4.2");
  const { stampPromotedSpecs, verifyRecordOnlyClosure } = await import(new URL(
    "../skills/software-development/openspec-delivery/scripts/finish-readiness.mjs", import.meta.url));
  gitIn(repo, "init", "-qb", "main");
  gitIn(repo, "config", "user.name", "Test");
  gitIn(repo, "config", "user.email", "test@example.com");
  await mkdir(path.join(repo, "openspec/specs/release-train-supervision"), { recursive: true });
  await write(repo, "openspec/config.yaml", "schema: spec-driven\n");
  const currentPath = "openspec/specs/release-train-supervision/spec.md";
  const current = await readFile(new URL(`../${currentPath}`, import.meta.url), "utf8");
  await write(repo, currentPath, current);
  const members = [
    { change: "wave-existing", capability: "release-train-supervision", delta: current.match(
      /^### Requirement: Operator wave decision\r?\n[\s\S]*?(?=^### Requirement:)/m)?.[0].trimEnd(), operation: "MODIFIED" },
    {
      change: "wave-fresh",
      capability: "published-evidence",
      purpose: "Define how Drivers retain factual integration evidence for a wave.",
      delta: "### Requirement: Record verified evidence\n\nThe Driver SHALL record verified evidence.\n\n"
        + "#### Scenario: Accepted evidence\n\n- **WHEN** a member's evidence is accepted\n- **THEN** the Driver retains the result.\n",
      operation: "ADDED",
    },
  ];
  for (const [index, member] of members.entries()) {
    const active = `openspec/changes/${member.change}`;
    await mkdir(path.join(repo, active, "specs", member.capability), { recursive: true });
    await write(repo, `${active}/.openspec.yaml`, "schema: spec-driven\ncreated: 2026-01-12\n");
    const identity = artifact => `---\nmetadata_version: 1\nartifact: ${artifact}\nchange: ${member.change}\n`;
    await write(repo, `${active}/proposal.md`, identity("proposal")
      + `github_issue: https://github.com/example/project/issues/${index + 1}\n---\n# Wave member\n\n## Why\n\nTest native promotion.\n\n## What Changes\n\nUpdate a capability.\n`);
    await write(repo, `${active}/design.md`, identity("design") + "---\n# Design\n\nArchive with the native CLI.\n");
    await write(repo, `${active}/tasks.md`, identity("tasks") + "---\n# Tasks\n\n- [x] 1.1 Complete fixture.\n");
    assert.ok(member.delta, `missing delta for ${member.change}`);
    const purpose = member.purpose ? `## Purpose\n\n${member.purpose}\n\n` : "";
    await write(repo, `${active}/specs/${member.capability}/spec.md`,
      `${purpose}## ${member.operation} Requirements\n\n${member.delta.trimEnd()}\n`);
    member.before = await snapshotFiles(path.join(repo, active));
  }
  gitIn(repo, "add", "openspec");
  gitIn(repo, "commit", "-qm", "merged wave members");
  const verified = gitIn(repo, "rev-parse", "HEAD");
  for (const member of members) {
    assert.match(cli("archive", member.change, "--yes"), /archived/i);
    stampPromotedSpecs({ repo, change: member.change, base: verified });
    const archives = "openspec/changes/archive";
    const destination = (await readdir(path.join(repo, archives))).filter(name => name.endsWith(`-${member.change}`));
    assert.equal(destination.length, 1);
    assert.match(destination[0], /^\d{4}-\d{2}-\d{2}-/);
    member.archive = `${archives}/${destination[0]}`;
    assert.deepEqual(await snapshotFiles(path.join(repo, member.archive)), member.before);
    assert.equal(await exists(path.join(repo, "openspec/changes", member.change)), false);
    const receipt = JSON.stringify({ change: member.change, verified, gate: "fixture-pass" });
    member.receiptPath = `${member.archive}/evidence/integration.json`;
    member.receiptSha256 = digest(receipt);
    await mkdir(path.join(repo, member.archive, "evidence"));
    await write(repo, member.receiptPath, receipt);
  }
  assert.ok((await lstat(path.join(repo, currentPath))).size <= 45_000);
  const newSpec = await read(repo, "openspec/specs/published-evidence/spec.md");
  assert.match(newSpec, /^---\nmetadata_version: 1\nartifact: spec\ncapability: published-evidence\n---/);
  assert.ok(newSpec.includes(members[1].purpose), "native archive promotes the new capability's Purpose");
  assert.match(newSpec, /### Requirement: Record verified evidence/);
  assert.match(cli("validate", "--all", "--strict"), /0 failed/);
  const metadata = fileURLToPath(new URL("../scripts/validate-openspec-metadata.mjs", import.meta.url));
  assert.equal(JSON.parse(run(process.execPath, [metadata, "--root", repo, "--require-issue"])).ok, true);

  gitIn(repo, "add", "openspec");
  gitIn(repo, "commit", "-qm", "archive wave");
  const head = gitIn(repo, "rev-parse", "HEAD");
  const paths = gitIn(repo, "diff", "--name-only", "--no-renames", verified, head).split(/\r?\n/);
  assert.ok(paths.every(file => file.startsWith("openspec/")));
  for (const { before, ...member } of members) {
    assert.ok(paths.includes(member.receiptPath));
    assert.throws(() => verifyRecordOnlyClosure({ repo, verified, head, ...member }), /Non-archive content changed/);
  }
});

fixtureTest("the Supervisor CLI playbooks use portable examples and external model selection", async (t) => {
  await t.test("external store dispatch preserves the fork and direct review boundary", async t => {
    const { root, vault, repo } = await repoPair(t);
    const { resolveStore } = await loadWiki("scaffold-paths");
    const store = path.join(root, "store");
    const binding = { repository_root: repo, openspec_store_root: store };
    await mkdir(path.join(store, ".openspec-store"), { recursive: true });
    const resolve = () => resolveStore(vault, { openspec_store: "fork" }, binding);
    assert.throws(resolve, /Invalid OpenSpec store metadata/);
    await write(store, ".openspec-store/store.yaml", "version: 1\nid: fork\n");
    assert.equal(resolve().openspecStoreId, "fork");
    const guide = name => readFile(new URL("release-train-supervisor/references/" + name + ".md", skills), "utf8");
    for (const name of ["driver-safeguards", "wave-train"]) {
      const source = await guide(name);
      assert.match(source, /--store <id>/);
      assert.match(source, /Never use `openspec store bind`/);
    }
    const dispatch = await guide("driver-safeguards");
    for (const token of ["openspec store setup", "review-direct-worktree.mjs", "_meta/", "AGENTS.md", ".openspec.yaml", "openspec/"]) {
      assert.ok(dispatch.includes(token));
    }
  });
  const reference = await readFile(new URL("release-train-supervisor/references/cli-efficiency.md", skills), "utf8");
  await t.test("Stage 2 provides evidence without records access", () => {
    const agy = reference.split("## Antigravity CLI")[1].split("\n## ")[0].replace(/\s+/g, " ");
    assert.match(agy, /Stage 2.*read-only.*inline.*exact diff patch.*Stage 1 findings/i);
    assert.match(agy, /Never.*read_file.*\$RECORDS_ROOT.*agy-readonly-settings\.json/);
    assert.match(agy, /--mode plan. has no effect.*--disable-slash-commands.*--settings/);
    assert.match(agy, /150 KB.*transport.*argv.*print_timeout.*git diff --stat.*Stage 1 findings.*omitted paths.*incomplete coverage/);
  });
  const modelAlias = /\b(?:claude-(?:opus|sonnet|haiku)|gpt|gemini|grok)[-\w.]*-?\d+(?:[-.][\w]+)*\b|\b(?:opus|sonnet|haiku|o[34](?:-mini)?|(?:gpt|gemini|grok)-latest)\b/i;
  const localIdentity = /\b[a-z]:(?:\\|\/(?!\/))|\\\\\w[\w.-]*\\|\/(?:home|Users)\/[^\s/]+|\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i;
  for (const [pattern, fixtures] of [
    [modelAlias, ["claude-opus-9-9", "gpt-99-preview", "grok-latest", "opus", "sonnet", "haiku", "o3", "o4-mini"]],
    [localIdentity, ["Q:\\Users\\example\\state", "/home/example/state", "example-user@example.test"]],
  ]) {
    for (const fixture of fixtures) assert.match(fixture, pattern);
    assert.doesNotMatch(reference, pattern);
  }
  for (const heading of [/^## Antigravity CLI \(`agy`\)\r?$/m, /^## Codex CLI\r?$/m,
    /^## Claude Code CLI\r?$/m, /^## Grok CLI\r?$/m]) {
    assert.match(reference, heading);
  }
  assert.match(reference, /500 characters or the\s+tighter qualified transport limit/);
  const section = reference.match(/^## MiniMax Code CLI \(`mcode`\)\r?\n([\s\S]*?)^## Qualification and observations\r?$/m);
  assert.ok(section, "MiniMax playbook precedes qualification");
  const guideText = section[1].replace(/\s+/g, " ");
  const [shared, inline, profile] = guideText.split(/### Option [AB] /);
  assert.match(shared, /For both options, .*before and after review.*git status --porcelain.*git rev-parse HEAD/);
  assert.match(inline, /successful `exec\.result`.*`--output-schema`/);
  assert.match(profile, /mcode login --profile <name>/);
  assert.match(profile, /MINIMAX_API_KEY/);
  assert.match(profile, /read_only` blocks writes.*out-of-scope reads.*Prefer Option A/);
  assert.match(profile, /stream-json.*tool_call/);
  for (const rule of [
    "explicit operator request", "host.json", "review-candidate.mjs", "run-readonly-review.mjs",
    "mcode exec review", "local_changes", "base..head", "Never pass `--permission off`",
    "rejects `--permission ask`", "Never relocate `HOME`, `USERPROFILE`, or `MINIMAX_DATA_DIR`",
    "mcode.cmd", "node", "cli.js", "mcode.ps1", "hangs", "git status --porcelain",
    "git rev-parse HEAD", "tool_call", "`--config` alone", "mcp.json", '{"mcpServers":{}}',
    "tools: [read, grep, glob]", "builtinTools: []", "skills: []", "persona: {enabled: false}",
    "sandbox: enabled: true", "filesystem: policy: mode: read_only",
  ]) assert.ok(guideText.includes(rule), `Missing mcode safeguard: ${rule}`);
  const commands = [...section[1].matchAll(/^mcode exec .+$/gm)].map(match => match[0]);
  assert.equal(commands.length, 2);
  for (const command of commands) {
    assert.match(command, /--permission smart\b/);
    assert.doesNotMatch(command, /--permission (?:ask|off)\b|exec review/);
    assert.match(command, /--input -(?:\r?\n|$)/);
  }
  assert.match(commands[0], /--mode lightweight --no-ptc .*--output-format json --output-schema/);
  assert.match(commands[1], /--profile .*--config .*--mode standard .*--output-format stream-json/);
});

fixtureTest("verification manifest assigns declared checks once and keeps host commands private", async () => {
  const { formatVerificationManifest, coreLiteralPromptMode } = await loadSupervisor("driver-prompt");
  const inventory = ["build", "lint", "typecheck", "unit", "static", "e2e", "wcag", "preview"].map(kind =>
    ({ id: kind, kind, listener: kind === "preview", argv: ["npm", "run", kind + "-job"] }));
  const driver = inventory.slice(0, 5).map(gate => gate.id);
  const host = ["e2e", "wcag", "preview"];
  const format = (gates = inventory, local = driver, remote = host) =>
    formatVerificationManifest(gates, { driver: local, host: remote });
  const block = format();
  assert.match(block, /Driver sandbox.*workspace-write/);
  assert.match(block, /Supervisor host only.*e2e, wcag, preview/);
  for (const id of driver) assert.ok(block.includes("npm run " + id + "-job"));
  assert.doesNotMatch(block, /(?:e2e|wcag|preview)-job/);
  assert.equal(coreLiteralPromptMode(block, "unique_marker", "regular", "terminal"), "private-brief");
  assert.match(format(inventory.slice(0, 5), driver, []), /none declared/);
  const flagged = inventory.map(gate => ({ ...gate, argv: [...gate.argv,
    gate.kind === "e2e" ? "--project=chromium" : "--workers=1"] }));
  assert.ok(format(flagged).includes("npm run unit-job --workers=1"));
  assert.doesNotMatch(format(flagged), /chromium/);
  const browser = argv => format([{ ...inventory[5], argv }], [], ["e2e"]);
  assert.doesNotThrow(() => browser(["playwright", "test", "--project=chromium"]));
  assert.throws(() => browser(["NAME=value", "playwright", "test"]), /Unsafe gate arguments/);
  for (const token of ["two words", "'quoted'", '"quoted"', "$HOME", "`cmd`", "a|b", "a&&b", ">file"]) {
    assert.throws(() => format([{ ...inventory[0], argv: ["npm", "--arg=" + token] },
      ...inventory.slice(1)]), /Unsafe gate arguments/);
  }
  for (const bad of [[], ["e2e", "wcag", "other"], [...host, "unit"], [...host, "e2e"]]) {
    assert.throws(() => format(inventory, driver, bad));
  }
  for (const gate of [{ listener: true }, { kind: "unknown" }, { id: "x\nrun" },
    { argv: ["npm", "run;exit"] }, { argv: ["x".repeat(65536)] }]) {
    assert.throws(() => format([{ ...inventory[0], ...gate }, ...inventory.slice(1)]));
  }
  assert.throws(() => format([...inventory, inventory[0]]));
  assert.throws(() => format(inventory, [...driver, ...host], []));
});

fixtureTest("CI attribution binds exact observations, reports mixed regressions and limits debt", async () => {
  const { compareCiFailures } = await loadSupervisor("driver-prompt");
  const base = "a".repeat(40);
  const candidate = "b".repeat(40);
  const integrated = "c".repeat(40);
  const failure = { id: "search", file: "tests/search.spec.js", line: 42, signature: "missing-title",
    severity: "error", count: 1, paths: ["src/search"] };
  const pass = { id: "cart", file: "tests/cart.spec.js", line: 5, count: 0 };
  const run = (role, results) => ({ role, sha: { base, candidate, integrated }[role],
    gate: "unit", matrix: "linux", inventory: "suite-v1", complete: true, stable: true, results });
  const baseline = run("base", [failure, pass]);
  const policy = { scope_paths: ["src/cart"], allowDebt: true };
  const check = (results, options = {}, role = "candidate") => compareCiFailures({
    base, candidate, integrated, baseline, head: run(role, results), ...policy, ...options });
  const pending = check([pass, failure]);
  assert.equal(pending.blocked, true);
  assert.equal(pending.failures[0].reason, "disposition-required");
  const disposition = { ...pending.failures[0].evidence, brief: "briefs/later/search.md" };
  const recorded = { dispositions: [disposition] };
  const debt = check([failure, pass], recorded);
  assert.equal(debt.blocked, false);
  assert.deepEqual(debt.baseFailures, ["search"]);
  assert.deepEqual([debt.base, debt.head, debt.role], [base, candidate, "candidate"]);
  assert.equal(debt.failures[0].reason, "base-debt");
  assert.deepEqual(debt, check([pass, failure], recorded));
  const added = { ...pass, id: "checkout", line: 12 };
  assert.deepEqual(check([failure, pass, added], recorded), debt);
  const addedFailure = check([failure, pass, { ...failure, ...added, count: 1 }], recorded);
  assert.equal(addedFailure.blocked, true);
  assert.deepEqual(addedFailure.failures.map(({ evidence, reason }) => [evidence.id, reason]),
    [["checkout", "new"], ["search", "base-debt"]]);
  assert.throws(() => check([failure], recorded), /Incomparable CI coverage/);
  assert.throws(() => check([failure, added], recorded), /Incomparable CI coverage/);
  assert.equal(check([failure, pass], recorded, "integrated").blocked, true);
  const operator = { ...pending.failures[0].evidence, operatorDisposition: "decision-17" };
  assert.equal(check([failure, pass], { dispositions: [operator] }).blocked, false);
  assert.equal(check([failure, pass], { dispositions: [{ ...disposition, brief: "briefs/later/../fake.md" }] }).blocked, true);
  assert.equal(check([failure, pass], { ...recorded, scope_paths: ["src/searching"] }).blocked, false);
  for (const options of [{ allowDebt: false }, { scope_paths: ["src"] }, { scope_paths: ["tests/search.spec.js"] },
    { dispositions: [{ ...disposition, base: candidate }] }]) {
    assert.equal(check([failure, pass], { ...recorded, ...options }).blocked, true);
  }
  const regression = { ...failure, ...pass, count: 1 };
  const mixed = check([failure, regression], recorded);
  assert.ok(mixed.blocked);
  assert.deepEqual(mixed.failures.map(item => item.reason), ["new", "base-debt"]);
  for (const change of [{ count: 2 }, { severity: "critical" }, { signature: "timeout" }, { line: 43 }]) {
    assert.equal(check([{ ...failure, ...change }, pass], recorded, "integrated").failures[0].reason, "regressed");
  }
  const fixed = { id: failure.id, file: failure.file, line: failure.line, count: 0 };
  assert.deepEqual(check([fixed, pass]).resolved, ["search"]);
  assert.equal(check([fixed, pass]).blocked, false);
  assert.ok(check([fixed, regression]).blocked);
  for (const bad of [{ complete: false }, { stable: false }, { sha: candidate }, { matrix: "mac" },
    { inventory: "other-suite" }, { results: [failure, failure] }]) {
    assert.throws(() => check([failure, pass], { ...recorded, baseline: { ...baseline, ...bad } }));
  }
  assert.throws(() => check([failure, pass], { scope_paths: ["../src"] }));
  assert.throws(() => check([failure, pass], { head: run("integrated", [failure, pass]), integrated: candidate }));
});

testRunnerCancellation();

testReadinessStalls();
testResumeCustody();
testPreclaimRecovery();
testAdapterCheckpoints();
testBeforeClaim([["malformed", "race"]]);
testCredentialLiterals();

fixtureTest("pipeline policy: root precedence and legacy custody", testPolicyRoots);
