import { test } from "node:test";
import assert from "node:assert/strict";
import { copyFile, mkdir, mkdtemp, readFile, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sha256 } from "../skills/software-development/openspec-delivery/scripts/evidence-cli.mjs";

const read = (file) => readFile(new URL(`../${file}`, import.meta.url), "utf8");

const deliveryScripts = "skills/software-development/openspec-delivery/scripts";
const reviewerScripts = "skills/autonomous-ai-agents/autonomous-implementation-review/scripts";

test("delivery entrypoints retain the same helper bindings", async () => {
  for (const [source, destination, names] of [
    ["records-maintenance", "adr-guard", ["checkPromotion", "archivePromotionState", "archivePattern", "archivesIn", "isRegular", "verifyArchiveEdge"]],
    ["external-verification", "operator-status", ["protectedCheckDecision", "uiAcceptanceDecision", "protectedFinishResult", "protectedFinishStop"]],
    ["external-verification", "delivery-status", ["watchSha", "incompleteCheckRollup", "rollupSnapshot", "runSnapshot"]],
    ["evidence-cli", "delivery-status", ["checkRollup", "parseCheckRuns", "reconcileCheckRuns", "reviewThreadPage"]],
    ["evidence-cli", "operator-status", ["candidateReviewProof"]],
  ]) {
    const original = await import(`../${deliveryScripts}/${source}.mjs`);
    const helpers = await import(`../${deliveryScripts}/${destination}.mjs`);
    for (const name of names) {
      assert.ok(Object.hasOwn(helpers, name), name);
      assert.equal(original[name], helpers[name], name);
    }
  }
});

test("promotion checks compare real requirements and reject conflicting preimages", async () => {
  const { checkPromotion, archivePromotionState } = await import(`../${deliveryScripts}/adr-guard.mjs`);
  const requirement = "### Requirement: Readback\nKeep bytes.\n";
  const current = "---\nmetadata_version: 1\nartifact: spec\ncapability: proof\n---\n" + requirement;
  const input = { capability: "proof", delta: "## ADDED Requirements\n" + requirement, current };
  assert.equal(checkPromotion(input), 1);
  assert.equal(archivePromotionState(input), "promoted");
  assert.equal(archivePromotionState({ ...input, current: undefined }), "pending");
  assert.throws(() => archivePromotionState({ ...input, current: current + "Extra" }), /conflicting/);
  assert.throws(() => checkPromotion({ ...input, current: current + "~~~" }), /Unclosed Markdown block/);
});

test("UI acceptance binds a local try-out to a loopback URL and the exact candidate", async () => {
  const { uiAcceptanceDecision } = await import(`../${deliveryScripts}/operator-status.mjs`);
  const candidate = "a".repeat(40);
  const declaration = { localTryOut: true, deployPreview: false, interactions: [] };
  const local = { candidate, localOnly: true, tryOutPassed: true, interactions: [], url: "http://localhost" };
  assert.equal(uiAcceptanceDecision({ candidate, declaration, local }).action, "accepted");
  for (const override of [{ url: "https://example.org" }, { candidate: "b".repeat(40) }]) {
    assert.equal(uiAcceptanceDecision({ candidate, declaration, local: { ...local, ...override } }).reason,
      "LOCAL_UI_ACCEPTANCE_PENDING");
  }
});

test("PR readback validates pagination, head identity and REST state without changing the rollup", async () => {
  const { checkRollup, parseCheckRuns, reconcileCheckRuns, reviewThreadPage } =
    await import(`../${deliveryScripts}/delivery-status.mjs`);
  const head = "a".repeat(40);
  const page = JSON.stringify({ total_count: 1, check_runs: [
    { id: 1, head_sha: head, name: "CI", status: "completed", conclusion: "success" },
  ] });
  const runs = parseCheckRuns(page, head, true);
  assert.throws(() => parseCheckRuns(page, "b".repeat(40), true), /stale/);
  assert.throws(() => parseCheckRuns(page + "\n" + page, head, true), /pagination/);
  const pr = { headRefOid: head, statusCheckRollup: [{ __typename: "CheckRun", name: "CI", status: "QUEUED" }] };
  const observation = checkRollup(pr, head);
  assert.deepEqual(reconcileCheckRuns(pr, observation, runs, true).checks, ["success"]);
  assert.deepEqual(observation.checks, ["pending"]);
  assert.throws(() => reconcileCheckRuns(pr, observation, [], false), /Incomplete check-run rollup/);
  const reviewThreads = { nodes: [], pageInfo: { hasNextPage: true, endCursor: "next" } };
  const stdout = JSON.stringify({ data: { repository: { pullRequest: { reviewThreads } } } });
  assert.equal(reviewThreadPage(stdout, [], null).cursor, "next");
  assert.throws(() => reviewThreadPage(stdout, [], "next"), /Invalid review-thread cursor/);
});

test("direct-run CLI guards recognize a symlinked or junctioned skill", async (t) => {
  const scratch = await realpath(await mkdtemp(path.join(os.tmpdir(), "skill-alias-")));
  t.after(() => rm(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  for (const [index, scripts] of [deliveryScripts, reviewerScripts].entries()) {
    const alias = path.join(scratch, `scripts-${index}`);
    const target = fileURLToPath(new URL(`../${scripts}`, import.meta.url));
    await symlink(target, alias, process.platform === "win32" ? "junction" : "dir");
    const spellPath = name => path.join(alias, name).replace(/^[A-Z]:/, drive => drive.toLowerCase());
    const commands = [
      ["detect-agents.mjs", ["--invalid"], 2, /Usage: detect-agents\.mjs/],
      ["setup.mjs", [], 2, /Usage: setup\.mjs/],
    ];
    if (scripts === deliveryScripts) commands.push(["gate-capture.mjs", [], 1, /Expected one --input/]);
    for (const [name, args, status, message] of commands) {
      const result = spawnSync(process.execPath, [spellPath(name), ...args], { encoding: "utf8" });
      assert.ifError(result.error);
      assert.equal(result.status, status, name);
      assert.match(result.stderr, message);
    }
  }
});

test("archive help works and missing YAML is actionable in a linked worktree", async (t) => {
  const scratch = await realpath(await mkdtemp(path.join(os.tmpdir(), "archive-no-yaml-")));
  t.after(() => rm(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const primary = path.join(scratch, "primary");
  const checkout = path.join(scratch, "checkout");
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: process.platform === "win32" ? "NUL" : os.devNull };
  await mkdir(primary);
  for (const file of ["scripts/archive-change.mjs", "scripts/worktree-lifecycle.mjs",
    "scripts/validate-openspec-metadata.mjs", `${deliveryScripts}/git-environment.mjs`,
    `${deliveryScripts}/planning-inventory.mjs`]) {
    const destination = path.join(primary, file);
    await mkdir(path.dirname(destination), { recursive: true });
    await copyFile(new URL(`../${file}`, import.meta.url), destination);
  }
  function git(cwd, ...args) {
    const result = spawnSync("git", ["-C", cwd, "-c", "user.name=Fixture",
      "-c", "user.email=fixture@example.invalid", ...args], { env, encoding: "utf8" });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  }
  git(primary, "init");
  git(primary, "add", ".");
  git(primary, "commit", "-m", "Archive fixture");
  git(primary, "worktree", "add", "--detach", checkout, "HEAD");
  function archive(...args) {
    const result = spawnSync(process.execPath, ["scripts/archive-change.mjs", ...args],
      { cwd: checkout, env, encoding: "utf8" });
    assert.ifError(result.error);
    return result;
  }
  const help = archive("--help");
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /^Usage:/);
  const result = archive("--change-id", "fixture", "--json");
  assert.equal(result.status, 1, result.stderr);
  const diagnostic = JSON.parse(result.stderr);
  assert.equal(diagnostic.ok, false);
  assert.match(diagnostic.error, /requires "yaml".*create --link-node-modules/);
  assert.equal(git(checkout, "status", "--porcelain"), "");
});
test("proposal issue wording requires adoption and bounded operator authority without expanding planning", async () => {
  const source = await read("skills/software-development/openspec-delivery/SKILL.md");
  const paragraph = source.slice(source.indexOf("GitHub issues and pull requests are documentation"), source.indexOf("For metadata-enabled projects"));
  assert.match(paragraph, /requires both explicit project adoption/);
  assert.match(paragraph, /operator-authorized proposal that includes the bounded issue write/);
  assert.match(paragraph, /Otherwise use the separately authorized `document <name>`/);
  assert.match(paragraph, /PR creation and later issue updates need separate\s+authority/);
  assert.match(source, /planning-only request ends at\s+proposal\/spec\/design\/tasks plus a bounded issue write only when the project's\s+explicitly selected proposal policy includes it/);
  assert.match(source, /installation alone never grants that authority/);
  assert.match(source, /does not authorize push, a pull request, merge, issue closure or retirement/);
});
test("Git helper guidance preserves explicit selectors, trust boundaries and native completion blockers", async () => {
  const contract = await read("skills/software-development/openspec-delivery/references/workspace.md");
  for (const name of ["GIT_CONFIG_GLOBAL", "GIT_CONFIG_SYSTEM", "GIT_CONFIG_NOSYSTEM", "GIT_NO_REPLACE_OBJECTS=1", "GIT_OPTIONAL_LOCKS=0", "LC_ALL=C"]) assert.ok(contract.includes(name), name);
  for (const pattern of [/Absent selectors stay absent/, /including deliberate empty values/, /case-insensitive/, /case-sensitive/, /before any value read/, /not a sandbox/, /Missing native platform evidence blocks hardening\s+completion/, /unchanged\s+trusted scanner/, /independent exact-candidate review/]) assert.match(contract, pattern);
  for (const file of ["references/guard.md", "references/workspace.md", "SKILL.md"]) assert.match(await read(`skills/software-development/openspec-delivery/${file}`), /workspace\.md#git-environment/);
  for (const file of ["README.md", "docs/openspec-workflow.md", "docs/openspec-installation.md"]) assert.match(await read(file), /workspace\.md#git-environment/);
});
test("short delivery invocations own local plumbing without granting remote or next-change authority", async () => {
  const source = await read("skills/software-development/openspec-delivery/SKILL.md");
  for (const pattern of [/\/openspec-delivery <name>/, /\/openspec-delivery finish <name>/, /\/openspec-delivery prepare <name>/, /Operator restrictions override/, /autonomous local commits/, /next unfinished task group/, /does not authorize push/, /plan approval/, /references\/workspace\.md/, /operator-workflow\.md#continuation-from-repository-truth/]) assert.match(source, pattern);
  assert.doesNotMatch(source, /A longer prompt is.*add authority/);
});
test("next advances only a grounded approved group and offers an inspect-only mode", async () => {
  const source = await read("skills/software-development/openspec-next/SKILL.md");
  for (const pattern of [/\/openspec-next/, /inspect/, /tasks\.md/, /approved/, /ambiguous/i, /already merged/i, /open pull request awaiting/, /do not push/i, /one task group/, /no next change/i]) assert.match(source, pattern);
});
test("workspace and continuation recipes cover bootstrap, exact argv, closeout and recoverable cleanup", async () => {
  const workspace = await read("skills/software-development/openspec-delivery/references/workspace.md");
  for (const pattern of [/change-workspace\.mjs prepare/, /change-workspace\.mjs locate/, /change-workspace\.mjs retire/, /argv/, /bootstrap/i, /no force/i, /ignored/i, /common.*Git|Git.*shared/i, /independent clone/i]) assert.match(workspace, pattern);
  const continuation = await read("skills/software-development/openspec-delivery/references/operator-workflow.md");
  for (const pattern of [/already merged/i, /approval/i, /one task group/, /remote/i, /closure/i, /archive/i, /read.?back/i, /no second task/i, /Open implementation PR/, /Normal pause/, /changed SHA/]) assert.match(continuation, pattern);
});
test("delivery guidance retains approval and retry evidence and binds review after task updates", async () => {
  const continuation = await read("skills/software-development/openspec-delivery/references/operator-workflow.md");
  for (const pattern of [/actual operator approval/i, /SHA\/digest/, /no mutable.*ledger/i, /ticks.*final candidate|final candidate[\s\S]*ticks/i, /after review.*SHA|after review[\s\S]*changes the SHA/i, /Per-group verdicts do not substitute/, /cycle evidence.*recovery blocker/i, /circular.*guard/i]) assert.match(continuation, pattern);
  const orchestration = await read("skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md");
  assert.match(orchestration, /ticks in the final[\s\S]*reviewer/);
  assert.match(orchestration, /checkbox commit[\s\S]*renewed candidate review/);
});
test("workspace guidance distinguishes detached receipts, trusted hooks and retained source checkout", async () => {
  const guard = await read("skills/software-development/openspec-delivery/references/guard.md");
  assert.match(guard, /Candidate\/review checks require a clean attached/);
  assert.match(guard, /Receipt checks also allow a clean detached/);
  const workspace = await read("skills/software-development/openspec-delivery/references/workspace.md");
  for (const pattern of [/derive a retained source\/primary checkout/, /planning-directory[\s\S]*not symlinks/, /post-checkout hooks/, /never silently disables project hooks/]) assert.match(workspace, pattern);
});
test("old package is absent and installation rename is explicit rather than silently deleting a profile copy", async () => {
  assert.equal(await stat(new URL("../skills/software-development/openspec-change-integration", import.meta.url)).then(() => true, () => false), false);
  const source = await read("docs/openspec-workflow.md");
  assert.match(source, /openspec-change-integration/);
  assert.match(source, /installed.*(?:unchanged|not updated)|does not.*installed/s);
  assert.match(source, /\/openspec-next inspect/);
});

test("delivery routes lossless evidence retention without adding a gate runner or polling authority", async () => {
  const skill = await read("skills/software-development/openspec-delivery/SKILL.md");
  const reference = await read("skills/software-development/openspec-delivery/references/integration.md");
  const guard = await read("skills/software-development/openspec-delivery/references/guard.md");
  const integration = await read("skills/software-development/openspec-delivery/references/integration.md");
  const recovery = await read("skills/software-development/openspec-delivery/references/operator-workflow.md");
  const continuation = await read("skills/software-development/openspec-delivery/references/operator-workflow.md");

  for (const source of [skill, guard, integration, recovery, continuation]) assert.match(source, /integration\.md#lossless-evidence-retention/);
  for (const pattern of [/original-byte/i, /storedArtifactSha256/, /decodedOriginalSha256/, /provenance/i, /completeness/i, /confidentiality/i, /partial\s+response/i, /fresh\s+corroboration/i, /merge\s+response/i, /unattended polling/i, /fail/i]) assert.match(reference, pattern);
  assert.match(reference, /completion time.*precede.*merge/is);
  assert.match(reference, /wrapperSha256/);
  assert.match(reference, /assessClaimSupport/);
  assert.match(reference, /not a command runner, scheduler, GitHub\s+client, polling loop, approval service, or publication authority/i);
});

test("lossless evidence guidance documents the fail-closed claim contract", async () => {
  const reference = await read("skills/software-development/openspec-delivery/references/integration.md");
  for (const pattern of [/coherence.*after deserialization/is, /strict UTC instant/i, /successful exit status/i, /publishable non-redacted/i, /completed before merge/i, /missing or contrary evidence blocks/i]) {
    assert.match(reference, pattern);
  }
});

test("policy/textual procedure retains successor history and narrower inherited correction limits", async () => {
  const continuation = await read("skills/software-development/openspec-delivery/references/operator-workflow.md");
  for (const pattern of [/distinct rejected-candidate, rejected-review and successor-disposition/, /names the rejected candidate\/review and the new\s+candidate/, /carries the consumed correction\/re-review cycles forward/, /fresh gates and review bound to that exact successor SHA/, /Retain the old bytes\s+and hashes after a later pass/, /never overwrite or relabel rejection as acceptance/, /narrower inherited two-cycle limit.*retained\s+across successors and resumes/, /Missing attempt\s+or cycle evidence refuses continuation until a separately authorized recovery/, /new filename or reviewer does not restart the budget/, /not a product budget validator or persistent ledger/]) assert.match(continuation, pattern);
  // Synthetic procedure illustration only: no scheduler, ledger or runtime budget check.
  const first = { candidate: "synthetic-rejected-1", review: "synthetic-review-1", consumedCycles: 1 };
  const successor = { rejectedCandidate: first.candidate, rejectedReview: first.review, candidate: "synthetic-successor", consumedCycles: first.consumedCycles };
  const second = { ...successor, consumedCycles: 2 };
  assert.equal(successor.consumedCycles, first.consumedCycles);
  assert.equal(second.consumedCycles, 2, "a resume does not restart at zero");
  const missingCycle = { ...second, consumedCycles: undefined };
  assert.equal(missingCycle.consumedCycles, undefined);
  assert.match(continuation, /Missing cycle evidence is a recovery blocker, never\s+a reset to cycle zero/);
  assert.match(continuation, /eight cumulative automatic cycles or the narrower inherited group\/authority limit/);
});

test("policy/textual closure procedure separates exact identities and orders gates, fresh review and publication", async () => {
  const integration = await read("skills/software-development/openspec-delivery/references/integration.md");
  const continuation = await read("skills/software-development/openspec-delivery/references/operator-workflow.md");
  const gates = integration.indexOf("Run the required local closure gates on the exact closure SHA");
  const review = integration.indexOf("Then obtain a fresh independent");
  const publication = integration.indexOf("Only after those gates");
  assert.ok(gates >= 0 && review > gates && publication > review);
  for (const pattern of [/factual closure review bound to that exact closure SHA/, /separately authorized publication\/integration/, /changed closure SHA requires\s+renewed local closure gates and fresh exact-SHA review/, /implementation candidate and gates plus its\s+implementation-review identity\/session/, /integrated verified revision and its\s+gates/, /closure SHA and local closure gates/, /fresh closure-review identity\/session/, /Never reuse the implementation-review session, packet or JSON/, /relabel\s+implementation\/integrated gates as closure evidence/, /Stored-artifact and original-byte hashes/, /decoded-original hashes and lossless wrapper round-trips/, /Exact archive identity and byte\/mode-identical movement without omitted records/, /Source\/claim completeness/, /partial\/missing\/contrary evidence/, /historical failures\/rejections remain retained/, /do not authenticate a real reviewer or implement\s+lifecycle-order enforcement/]) assert.match(integration, pattern);
  assert.match(continuation, /local closure gates, then fresh independent factual closure\s+review at the exact closure SHA, then separately authorized publication/);
  assert.match(continuation, /structural JSON\s+validation does not authenticate a real reviewer or enforce lifecycle ordering/);
});

test("policy/textual plan self-comparison never manufactures approval, commit authority or a reset", async () => {
  const guard = await read("skills/software-development/openspec-delivery/references/guard.md");
  const continuation = await read("skills/software-development/openspec-delivery/references/operator-workflow.md");
  assert.match(guard, /setting `--plan` equal to `--head` computes identity only/);
  assert.match(guard, /neither approval nor commit authority and resets neither operator restrictions\s+nor the inherited correction\/re-review budget/);
  for (const pattern of [/evidence-only additions from actual checkbox-only progress and\s+covered planning-text changes/, /evidence additions do not approve a plan/, /drift refuses continuation pending separately approved recovery of the exact new\s+plan identity/, /Missing actual approval or unresolved operator restrictions still stop execution/]) assert.match(continuation, pattern);
});

test("Candidate admission rejects ignored inputs and binds gates to a fresh disposable exact-SHA checkout", async (t) => {
  const root = await realpath(await mkdtemp(path.join(os.tmpdir(), "ignored-candidate-")));
  t.after(() => rm(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const repo = path.join(root, "implementation");
  const checkout = path.join(root, "disposable");
  const output = path.join(root, "good-gates.json");
  await mkdir(repo);
  const change = "ignored-candidate";
  const planPath = `openspec/changes/${change}`;
  await mkdir(path.join(repo, planPath), { recursive: true });
  const env = { PATH: `${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH}`, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: process.platform === "win32" ? "NUL" : os.devNull };
  function run(executable, args) {
    const result = spawnSync(executable, args, { stdio: ["ignore", "pipe", "pipe"], env, encoding: "utf8" });
    assert.equal(result.error, undefined);
    return result;
  }
  function git(cwd, ...args) {
    const result = run("git", ["--no-optional-locks", "-C", cwd, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", ...args]);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trimEnd();
  }
  const guard = fileURLToPath(new URL("../skills/software-development/openspec-delivery/scripts/change-guard.mjs", import.meta.url));
  const evidence = fileURLToPath(new URL("../skills/software-development/openspec-delivery/scripts/evidence-cli.mjs", import.meta.url));
  git(repo, "init", "-b", "main");
  await writeFile(path.join(repo, ".gitignore"), "/dist/\n/ambient\n");
  await writeFile(path.join(repo, "openspec/config.yaml"), "schema: spec-driven\n");
  await writeFile(path.join(repo, planPath, ".openspec.yaml"), "schema: spec-driven\n");
  await writeFile(path.join(repo, planPath, "proposal.md"), "# Fixture\n");
  await writeFile(path.join(repo, planPath, "tasks.md"), "# Work\n- [ ] 1.1 Prove isolation\n");
  git(repo, "add", ".");
  git(repo, "commit", "-m", "Fixture plan");
  const plan = git(repo, "rev-parse", "HEAD");
  await writeFile(path.join(repo, "app.txt"), "candidate");
  git(repo, "add", ".");
  git(repo, "commit", "-m", "Fixture candidate");
  const head = git(repo, "rev-parse", "HEAD");
  const args = ["--repo", repo, "--change", change, "--head", head, "--base", plan, "--plan", plan];
  const inspect = (...options) => {
    const result = run(process.execPath, [guard, "candidate", ...args, ...options]);
    return { status: result.status, ...JSON.parse(result.stdout) };
  };
  assert.equal(inspect().ok, true);
  await writeFile(path.join(repo, "ambient"), "ignored but unapproved");
  assert.equal(git(repo, "status", "--porcelain"), "");
  assert.match(inspect().error, /unclassified ignored input: ambient/);
  await rm(path.join(repo, "ambient"));
  git(repo, "update-index", "--assume-unchanged", "app.txt");
  await writeFile(path.join(repo, "app.txt"), "Unseen modification");
  assert.match(inspect().error, /unsupported Git index entries or flags/);
  git(repo, "update-index", "--no-assume-unchanged", "app.txt");
  await writeFile(path.join(repo, "app.txt"), "candidate");
  const planDigest = inspect().planDigest;
  git(repo, "worktree", "add", "--detach", checkout, plan);
  let index = 0;
  const capture = async (options) => {
    const file = path.join(root, `request-${++index}.json`);
    await writeFile(file, JSON.stringify({ output, checkout, implementation: repo, head, base: plan, plan, change, planDigest,
      generated: ["dist"], gates: [{ argv: ["node", "-e", "const fs=require('node:fs');if(fs.readFileSync('app.txt','utf8')!=='candidate')process.exit(5);fs.writeSync(1,'exact')"], timeoutMs: 5_000 }],
      bootstrap: [{ argv: ["node", "-e", "const fs=require('node:fs');fs.mkdirSync('dist');fs.writeFileSync('dist/generated.txt','built here')"], timeoutMs: 5_000 }], ...options }));
    const result = run(process.execPath, [evidence, "gate-capture", "--input", file]);
    return { status: result.status, ...JSON.parse(result.stdout) };
  };
  assert.match((await capture()).error, /HEAD changed/);
  git(checkout, "switch", "--detach", head);
  await mkdir(path.join(checkout, "dist"));
  await writeFile(path.join(checkout, "dist/contaminated"), "ambient ignored material");
  assert.match((await capture()).error, /unclassified ignored input: dist/);
  await rm(path.join(checkout, "dist"), { recursive: true, maxRetries: 6, retryDelay: 50 });
  assert.match((await capture({ checkout: repo })).error, /isolated/);
  const verified = await capture();
  assert.equal(verified.ok, true, JSON.stringify(verified));
  const record = JSON.parse(await readFile(output, "utf8"));
  assert.deepEqual(record.initial.ignoredGenerated, []);
  assert.deepEqual(record.final.ignoredGenerated, ["dist"]);
  assert.equal(record.commands.at(-1).cwd, checkout);
  assert.equal(record.commands.at(-1).revision, head);
  assert.equal(inspect("--gate-run", output, "--gate-run-sha256", verified.fileSha256).ok, true);
  record.commands.at(-1).revision = plan;
  const moved = path.join(root, "altered-gates");
  const changed = JSON.stringify(record);
  await writeFile(moved, changed);
  assert.match(inspect("--gate-run", moved, "--gate-run-sha256", sha256(changed)).error, /seal mismatch/);
});
