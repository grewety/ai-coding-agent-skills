import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkUnattendedProposalRules, stagedDecisions } from "../skills/software-development/openspec-delivery/scripts/adr-guard.mjs";
import { candidate, draftPolicyContext, planning, planningWorktree, policyContext, verifyIntegratedAdrs } from "../skills/software-development/openspec-delivery/scripts/change-guard.mjs";
import { finishReadiness } from "../skills/software-development/openspec-delivery/scripts/finish-readiness.mjs";
import { createPlanningHelpers } from "../skills/software-development/openspec-delivery/scripts/delivery-preflight.mjs";
import { charterObservation } from "../skills/software-development/openspec-delivery/scripts/operator-planning.mjs";
import { cardDisplay, recordCard, recordReply } from "../skills/software-development/openspec-delivery/scripts/operator-records.mjs";
import { intentAdrAdopted } from "../skills/software-development/openspec-delivery/scripts/planning-inventory.mjs";
import { buildExport, changedEntries, hash, tree } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";

const change = "choose-storage";
const guard = fileURLToPath(new URL("../skills/software-development/openspec-delivery/scripts/change-guard.mjs", import.meta.url));
const root = `openspec/changes/${change}`;
const adr = root + "/adr.md";
const tasks = root + "/tasks.md";
const nativeTask = "# Tasks\n\n- [ ] 1.1 Deliver the result\n";
const delta = "## ADDED Requirements\n\n### Requirement: Result\nShip the result.\n\n#### Scenario: Success\nThe result works.\n";
const none = "# ADR Review Manifest\n\n## New Durable ADRs Created\n\n- None - no major durable architectural decisions were introduced.\n";
const decision = (title, option, predecessor = "") => `# ${title}\n\nStatus: proposed\nDate: YYYY-MM-DD\n${predecessor ? `Supersedes: ${predecessor}\n` : ""}\n## Decision\n\n${option}\n`;
const accept = (draft, number) => draft.replace("Status: proposed", "Status: accepted")
  .replace("Date: YYYY-MM-DD", "Date: 2026-03-10").replace(/^# /, number ? `# ADR-${number}: ` : "# ");
const store = decision("Keep the Store", "Choose option A.", "ADR-0001");
const recovery = decision("Recover the Cache", "Rebuild it after restart.");
const old = "adr/0001-original.md";
const first = "adr/0002-store.md";
const second = "adr/0003-cache.md";
const manifest = (...decisions) => "# ADR Review Manifest\n\n## New Durable ADRs Created\n\n" +
  decisions.map((content) => `~~~adr\n${content}~~~\n`).join("\n");

function fixture(t, { adopted = true, config = "schema: intent-driven\n", selection = "created: 2026-03-10\n" } = {}) {
  const repo = mkdtempSync(path.join(realpathSync(os.tmpdir()), "adr-fixture-"));
  t.after(() => rmSync(repo, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const env = { ...process.env };
  for (const key of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR"]) delete env[key];
  const git = (...args) => execFileSync("git", ["-C", repo, ...args],
    { env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const write = (file, source) => {
    mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
    writeFileSync(path.join(repo, file), source);
  };
  const save = () => {
    git("add", "--all");
    git("-c", "user.name=ADR Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-m", "Record fixture");
    return git("rev-parse", "HEAD");
  };
  git("init", "--initial-branch=main");
  configureFixtureGit(repo);
  write("AGENTS.md", "<!-- openspec-low-touch: {} -->\n" + (adopted ?
    "<!-- openspec-intent-adr: staged-v1 -->\n<!-- openspec-proposal: propose-to-freeze -->\n" : ""));
  write("openspec/config.yaml", config);
  write(old, accept(decision("Original Storage", "Start with an empty store.")));
  const base = save();
  git("switch", "-c", "change/" + change);
  write(root + "/.openspec.yaml", selection);
  write(root + "/proposal.md", "# Proposal\n");
  write(root + "/design.md", "# Design\n");
  write(root + "/specs/result/spec.md", delta);
  write(tasks, nativeTask);
  const draft = () => draftPolicyContext({ repo, change, parent: base, target: base });
  const context = (plan) => policyContext({ repo, change, target: base, plan });
  const snapshot = (plan, head) => ({ repo, change, target: base, base, plan, head });
  const checked = () => write(tasks, nativeTask.replace("[ ]", "[x]"));
  return { repo, base, git, write, save, draft, context, snapshot, checked };
}

function requestFor(f, inputs, mode, snapshot, attachments = {}, planningModes) {
  const approach = mode === "approach";
  return { schemaVersion: 1, mode, session: "10000000-2000-4000-8000-000000000001",
    worker: { schemaVersion: 1, identity: {
      attempt: "fixture-attempt", predecessor: null, role: approach ? "approach-reviewer" : "reviewer",
      change, group: "1", task: "1.1", action: "1.1", workspace: f.repo, plan: snapshot.plan ?? null,
      planDigest: snapshot.planDigest ?? null, candidate: snapshot.target ?? null, inputs,
      implementerSession: approach ? null : "fixture-driver",
    }, outcome: "Review synthetic ADR custody", acceptance: ["The ADR bytes bind the decision"],
    scope: [root, "adr"], nonGoals: ["Publication"],
    authority: { orchestrator: "owner", writer: "owner", authorSession: "owner",
      approvalReference: approach ? null : "plan", executionReference: "execution" },
    restrictions: ["no Git writes", "no tasks.md writes", "no profile writes", "no subagents", "no multiplexers", "read-only"],
    budget: { limit: 20, unit: "minutes" }, stop: "Out of scope",
    evidenceRoots: [f.repo + "-evidence"], requiredEvidence: ["native.txt", "lifecycle.jsonl"], mutablePaths: [],
    },
    policy: { parent: f.base, target: f.base, ...(planningModes ? { planningModes } : {}) },
    snapshot, attachments, limits: { diffBytes: 16_384 },
  };
}

const approachSnapshot = { record: { schemaVersion: 1, change, goal: "Review ADR custody",
  charter: { clauses: [], boundaries: [], tasks: [], gates: [] }, binding: { route: "direct-cli" },
  passRule: "Complete", budget: 1, cumulativeCycles: 0, entries: [], ledger: [],
}, correction: null, authority: { reference: "fixture", write: true, validate: true, review: true }, priorLaunches: [] };

test("the staged ADR is required and byte-bound in the draft, digest and review packets", async (t) => {
  const f = fixture(t, { config: "schema: spec-driven\n", selection: 'schema: "intent-driven"\n' });
  assert.throws(f.draft, /Missing intent-driven planning file: .*adr\.md/);
  f.write(adr, manifest(store));
  const draft = f.draft();
  const review = requestFor(f, draft.inputs, "approach", approachSnapshot, {}, draft.modes);
  const exported = await buildExport(review);
  assert.equal(exported.files.get("plan/" + adr).toString(), manifest(store));
  f.write(adr, manifest(store.replace("option A", "option B")));
  await assert.rejects(buildExport(review), /Approved file identity mismatch/);
  f.write(adr, manifest(store));
  const plan = f.save();
  const frozen = f.context(plan);
  assert.equal(frozen.inputs[adr], draft.inputs[adr]);
  assert.equal(frozen.planDigest, planning(f.repo, plan, change, true).digest);
  f.write(adr, manifest(store.replace("option A", "option B")));
  const changed = f.save();
  assert.notEqual(planning(f.repo, changed, change, true).digest, frozen.planDigest);
  assert.throws(() => candidate(f.snapshot(plan, changed)), /frozen planning package/);

  f.git("checkout", "--detach", plan);
  f.write(first, accept(store, "0002"));
  const target = f.save();
  const log = "Frozen synthetic gate\n";
  f.write("gate.txt", log);
  const diff = changedEntries(f.repo, f.base, target, tree(f.repo, f.base), tree(f.repo, target), change).diff;
  const request = requestFor(f, frozen.inputs, "candidate", { base: f.base, target, plan, planDigest: frozen.planDigest,
    diffSha256: hash(diff), gates: [{ command: "fixture gate", commit: target, exitCode: 0, evidence: "gate.txt" }],
  }, { "gate.txt": hash(log) });
  const candidateExport = await buildExport(request);
  assert.equal(candidateExport.files.get("plan/" + adr).toString(), manifest(store));
});

test("draft and frozen plan reject off-directory writes and unsupported staged inputs", (t) => {
  const f = fixture(t);
  f.write(adr, none);
  f.write(first, accept(store));
  assert.throws(f.draft, /writes must stay within/);
  const badPlan = f.save();
  assert.throws(() => f.context(badPlan), /writes must stay within/);
  f.git("reset", "--hard", f.base);
  f.write(root + "/.openspec.yaml", "schema: intent-driven\n");
  f.write(root + "/proposal.md", "# Proposal\n");
  f.write(tasks, nativeTask);
  f.write(root + "/design.md", "# Design\n");
  f.write(root + "/specs/result/spec.md", delta);
  if (process.platform !== "win32") {
    symlinkSync("design.md", path.join(f.repo, adr));
    assert.throws(f.draft, /symlink/i);
    const unsafe = f.save();
    assert.throws(() => f.context(unsafe), /regular files/);
  }
});

test("legacy parents and spec-driven overrides retain their existing inventories", (t) => {
  const older = fixture(t, { adopted: false });
  assert.equal(older.draft().inputs[adr], undefined);
  assert.doesNotThrow(() => older.context(older.save()));
  const native = fixture(t, { selection: "schema: spec-driven\n" });
  assert.equal(native.draft().inputs[adr], undefined);
  assert.doesNotThrow(() => native.context(native.save()));
});

test("the project configuration cannot disable inherited ADR custody before freeze", (t) => {
  const f = fixture(t);
  f.write("openspec/config.yaml", "schema: spec-driven\n");
  assert.throws(f.draft, /config\.yaml to match the integrated parent/);
  const plan = f.save();
  assert.throws(() => f.context(plan), /config\.yaml to match the integrated parent/);
});

test("policy-bound planning applies the frozen ADR inventory to the requested descendant", (t) => {
  const f = fixture(t);
  f.write(adr, none);
  const plan = f.save();
  const observe = (head) => spawnSync(process.execPath, [guard, "planning", "--repo", f.repo, "--change", change,
    "--head", head, "--plan", plan, "--target", f.base], { encoding: "utf8" });
  const approved = observe(plan);
  assert.equal(approved.status, 0, approved.stderr);
  assert.ok(JSON.parse(approved.stdout).inputs[adr]);
  rmSync(path.join(f.repo, adr));
  f.write("openspec/config.yaml", "schema: spec-driven\n");
  const missing = observe(f.save());
  assert.equal(missing.status, 1, missing.stdout);
  assert.match(JSON.parse(missing.stdout).error, /Missing intent-driven planning file: .*adr\.md/);
});

test("intent-driven inventory and approach export require a nonempty capability spec", async (t) => {
  const f = fixture(t);
  f.write(adr, none);
  rmSync(path.join(f.repo, root, "specs"), { recursive: true, maxRetries: 6, retryDelay: 50 });
  f.write(root + "/specs/README.md", "Documentation alone is insufficient.\n");
  assert.throws(f.draft, /Missing nonempty intent-driven delta spec/);
  const readmeOnly = f.save();
  assert.throws(() => f.context(readmeOnly), /Missing nonempty intent-driven delta spec/);
  f.git("checkout", "--detach", f.base);
  f.git("checkout", readmeOnly, "--", root);
  const draft = planningWorktree(f.repo, change, true);
  await assert.rejects(buildExport(requestFor(f, draft.inputs, "approach", approachSnapshot, {}, draft.modes)),
    /Missing nonempty intent-driven delta spec/);
  f.write(root + "/specs/Wrong_Case/spec.md", "Invalid capability.\n");
  f.write(root + "/specs/nested/valid/spec.md", " \n");
  assert.throws(f.draft, /Missing nonempty intent-driven delta spec/);
  f.write(root + "/specs/nested/valid/spec.md", delta);
  assert.equal(f.draft().intentDriven, true);
});

test("staged ADR marker ignores longer, mismatched and unclosed documentation fences", () => {
  const marker = "<!-- openspec-intent-adr: staged-v1 -->";
  assert.equal(intentAdrAdopted(["````md", "```", marker, "`````"].join("\n")), false);
  assert.equal(intentAdrAdopted(["~~~markdown", "````", marker].join("\r\n")), false);
  assert.equal(intentAdrAdopted(["~~~markdown", "~~~~", marker].join("\n")), true);
  assert.throws(() => intentAdrAdopted(marker + "\n" + marker), /Ambiguous/);
});

test("candidate cannot choose legacy inventory for an intent-driven merge plan", (t) => {
  for (const adopted of [true, false]) {
    const f = fixture(t, { adopted });
    f.write(adr, none);
    const plan = f.save();
    const mergePlan = f.git("-c", "user.name=ADR Fixture", "-c", "user.email=fixture@example.invalid",
      "commit-tree", plan + "^{tree}", "-p", f.base, "-p", plan, "-m", "Merge-shaped plan");
    const admission = () => candidate(f.snapshot(mergePlan, mergePlan), false);
    if (adopted) assert.throws(admission, /exactly one integrated plan parent/);
    else assert.doesNotThrow(admission);
  }
});

test("candidate admits only approved decisions and finish requires both numbered ADRs", (t) => {
  const f = fixture(t);
  f.write(adr, manifest(store, recovery));
  const plan = f.save();
  f.write(first, accept(store.replace("option A", "option B")));
  const substituted = f.save();
  assert.throws(() => candidate(f.snapshot(plan, substituted)), /no unique frozen approved source decision/);
  assert.throws(() => candidate({ ...f.snapshot(plan, substituted), target: undefined }), /exact integrated target/);

  f.write(first, accept(store, "0002"));
  f.checked();
  f.write("openspec/specs/result/spec.md", "---\nmetadata_version: 1\nartifact: spec\ncapability: result\n---\n\n# Result\n\n" + delta.slice(delta.indexOf("### Requirement")));
  const incomplete = f.save();
  assert.equal(candidate(f.snapshot(plan, incomplete)).tasksComplete, true);
  const finish = (head) => finishReadiness(f.snapshot(plan, head), { action: "accept-result", head });
  const omitted = finish(incomplete);
  assert.equal(omitted.predicate, "ADR_MATERIALIZATION_UNVERIFIED");
  assert.match(omitted.issue, /Missing 1 approved ADR/);
  f.write(second, accept(store));
  assert.throws(() => candidate(f.snapshot(plan, f.save())), /no unique frozen approved source decision/);
  f.write(second, accept(recovery));
  const complete = f.save();
  assert.equal(finish(complete).ready, true);
  f.write("adr/0004-extra.md", accept(decision("Extra decision", "Unapproved.")));
  assert.throws(() => candidate(f.snapshot(plan, f.save())), /no unique frozen approved source decision/);
});

test("accepted ADR custody rejects mutation, removal and invalid supersession", (t) => {
  const f = fixture(t);
  f.write(adr, manifest(store));
  const plan = f.save();
  f.write(old, accept(decision("Original Storage", "Rewrite the accepted record.")));
  assert.throws(() => candidate(f.snapshot(plan, f.save())), /immutable/);
  rmSync(path.join(f.repo, old));
  assert.throws(() => candidate(f.snapshot(plan, f.save())), /immutable/);
  f.write(old, accept(decision("Original Storage", "Start with an empty store.")));
  for (const [file, content, expected] of [
    [first, accept(store.replace("ADR-0001", "ADR-0099")), /Invalid or ambiguous Supersedes target/],
    [first, accept(store.replace("ADR-0001", "ADR-0002")), /cycle/],
    [first, accept(store.replace("ADR-0001", "../0001-original.md")), /Unsafe or duplicate Supersedes/],
    ["adr/0003-gap.md", accept(store), /sequential ADR number/],
    ["adr/nested/0002-store.md", accept(store), /Unsafe numbered ADR path/],
  ]) {
    f.write(file, content);
    assert.throws(() => candidate(f.snapshot(plan, f.save())), expected);
    f.git("reset", "--hard", plan);
  }
});

test("receipt custody binds the accepted path, mode and blob at both integrated revisions", (t) => {
  const f = fixture(t);
  f.write(adr, manifest(store));
  const plan = f.save();
  f.write(first, accept(store));
  const head = f.save();
  const binding = f.snapshot(plan, head);
  f.write("integration.txt", "Merge readback\n");
  const integrated = f.save();
  assert.doesNotThrow(() => verifyIntegratedAdrs(binding, [integrated, integrated]));
  f.write("adr/0005-independent.md", accept(decision("Independent Cache", "Use a separate cache.", "ADR-0002")));
  const later = f.save();
  assert.doesNotThrow(() => verifyIntegratedAdrs(binding, [integrated, later]));
  f.write("adr/0005-independent.md", accept(decision("Independent Cache", "Use a separate cache.", "ADR-0099")));
  assert.throws(() => verifyIntegratedAdrs(binding, [integrated, f.save()]), /Invalid or ambiguous Supersedes target/);
  f.git("reset", "--hard", integrated);
  f.write(first, accept(store).replace("2026-03-10", "2026-03-11"));
  const dateEdited = f.save();
  assert.throws(() => verifyIntegratedAdrs(binding, [dateEdited, dateEdited]), /Integrated ADR differs/);
  assert.throws(() => verifyIntegratedAdrs(binding, [integrated, dateEdited]), /Integrated ADR differs/);
  f.write(first, accept(store));
  const restored = f.save();
  assert.throws(() => verifyIntegratedAdrs(binding, [dateEdited, restored]), /Integrated ADR differs/);
  f.git("reset", "--hard", integrated);
  f.git("mv", first, "adr/0002-renamed.md");
  const renamed = f.save();
  assert.throws(() => verifyIntegratedAdrs(binding, [integrated, renamed]), /Integrated ADR differs/);
  f.git("reset", "--hard", integrated);
  f.git("update-index", "--chmod=+x", first);
  f.git("-c", "user.name=ADR Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-m", "Change accepted mode");
  assert.throws(() => verifyIntegratedAdrs(binding, [integrated, f.git("rev-parse", "HEAD")]), /Unsafe numbered ADR/);
});

test("empty, ambiguous and malformed decisions are distinguished before freeze", () => {
  assert.equal(stagedDecisions(none).size, 0);
  assert.throws(() => stagedDecisions(manifest(store, store)), /Ambiguous duplicate/);
  assert.throws(() => stagedDecisions(none + manifest(store)), /stage decisions/);
  assert.throws(() => stagedDecisions(manifest(store).replace("Date:", "Unrecognized date:")), /date placeholder/);
  assert.throws(() => stagedDecisions(manifest(store.replace("## Decision", "## Decision\n\nSupersedes: ADR-0002"))), /once in the header/);
});

test("unattended proposal checks only active proposal rules", () => {
  assert.throws(() => checkUnattendedProposalRules("rules:\n  proposal:\n    - Must use grill-me skill\n"), /attended draft/);
  assert.throws(() => checkUnattendedProposalRules("rules:\n  proposal:\n    - Before drafting, you must use the grill-me skill.\n"), /attended draft/);
  assert.throws(() => checkUnattendedProposalRules("rules:\n  proposal:\n    - Before drafting, the grill-me skill is required.\n"), /attended draft/);
  assert.throws(() => checkUnattendedProposalRules('rules:\n  "proposal":\n    - >\n      Always run the\n      interactive-only workshop.\n'), /attended draft/);
  assert.doesNotThrow(() => checkUnattendedProposalRules("rules:\n  proposal:\n    # Must use grill-me skill\n    - Describe scope\n  design:\n    - Must use grill-me skill\n"));
  assert.doesNotThrow(() => checkUnattendedProposalRules("rules:\n  proposal:\n" +
    "    - Must document scope\n    - Grill-me is an option\n    - Do not use grill-me\n" +
    "    - You may run an interactive interview\n    - Use grill-me if helpful\n    - Record whether grill-me was used\n" +
    "    - Record whether the grill-me skill is required.\n" +
    "    - Before drafting, you must not use grill-me.\n    - Before drafting, you may use grill-me.\n"));
  for (const yaml of [
    "custom: &required\n  proposal:\n    - Must use grill-me\nrules: *required\n",
    "rules: &required\n  proposal:\n    - Must use grill-me\n",
    "rules:\n  proposal:\n    - &required Must use grill-me\n",
    "rules:\n  proposal:\n    - *required\n",
    "rules:\n  proposal: [Must use grill-me]\n",
    "rules:\n  <<: *required\n",
    "rules: {proposal: [Must use grill-me]}\n",
  ]) assert.throws(() => checkUnattendedProposalRules(yaml), /Cannot resolve .*Use an attended draft/);
});

test("short unattended proposal stops on a required interactive rule before workspace setup", async (t) => {
  const f = fixture(t, { config: "schema: intent-driven\nrules:\n  proposal:\n    - Must use grill-me skill\n" });
  const { assessProposal } = createPlanningHelpers();
  await assert.rejects(assessProposal({ repo: f.repo, parent: f.base, target: f.base, change, proposal: {
    kind: "short-proposal", phase: "prepare", verified: true, reference: "fixture", goal: "Keep storage consistent",
  } }), /requires an interactive proposal step/);
});

test("revision assessment honors restrictions from retained feedback before checking interactive rules", async (t) => {
  const f = fixture(t, { config: "schema: intent-driven\nrules:\n  proposal:\n    - Must use grill-me skill\n" });
  f.write(adr, none);
  const plan = f.save();
  const scratch = mkdtempSync(path.join(realpathSync(os.tmpdir()), "adr-revision-"));
  t.after(() => rmSync(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const workspace = path.join(scratch, "worktree");
  const records = path.join(scratch, "records");
  mkdirSync(records, { mode: 0o700 });
  f.git("switch", "main");
  f.git("worktree", "add", workspace, "change/" + change);
  const frozen = f.context(plan);
  const policy = { mode: "goal-first", policyRevision: f.base, proposeToFreeze: true };
  const identity = { repo: f.repo, repository: "fixture/adr", change, mode: policy.mode, policyRevision: f.base,
    workspace, branch: "change/" + change, plan, planDigest: frozen.planDigest, inputs: frozen.inputs };
  const time = Date.now();
  const at = (delta) => new Date(time + delta).toISOString();
  const control = { records, thread: "fixture", operator: "operator", card: "card", displayedAt: at(-3_000), expiresAt: at(60_000) };
  const turn = { verified: true, reference: "fixture", operator: control.operator, thread: control.thread };
  const inspect = ({ phase }) => phase === "execute"
    ? { context: frozen, policy, planDigest: frozen.planDigest }
    : { context: draftPolicyContext({ repo: workspace, change, parent: f.base, target: f.base, draftHead: plan }), policy };
  const { assessProposal } = createPlanningHelpers(inspect);
  const summary = { outcome: "Review ADR change", gates: [["npm", "test"]], exclusions: ["Publish"],
    restrictions: { inspect: false, noCommits: true, group: null, keepWorktree: true } };
  const display = cardDisplay(control, identity, summary);
  const card = recordCard({ ...control, turn: { ...turn, id: "display", kind: "display",
    card: control.card, at: control.displayedAt, displaySha256: display.displaySha256 } }, identity, summary, plan);
  const feedback = recordReply({ ...control, cardSha256: card.sha256, turn: { ...turn, id: "reply", kind: "reply",
    inReplyTo: "display", at: at(-1_000), immediate: true, scope: "routine-in-scope", text: "changes: Clarify the ADR review" } }, identity, plan);
  const result = await assessProposal({ repo: f.repo, workspace, parent: f.base, target: f.base, change,
    repositoryObservation: { verified: true, reference: "fixture", repo: f.repo, repository: identity.repository },
    proposal: { kind: "short-proposal", phase: "assess", verified: true, reference: "fixture", goal: summary.outcome },
    revision: { plan, operator: { ...control, replySha256: feedback.sha256 } },
  });
  assert.equal(result.proposal.draftOnly, true);
  assert.equal(result.reason, "NATIVE_VALIDATION_PENDING");
});

test("ADR charter correction keeps project config read-only before issuing write authority", async (t) => {
  const f = fixture(t);
  f.write(adr, none);
  const context = f.draft();
  const scratch = mkdtempSync(path.join(realpathSync(os.tmpdir()), "adr-charter-"));
  t.after(() => rmSync(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const verifier = path.join(scratch, "orchestration-core.mjs");
  const stub = "export const acceptConvergenceReview = () => ({ action: 'correct', record: { ledger: [] } });\n" +
    "export const convergenceDecision = ({ authorizedPaths }) => authorizedPaths;\n";
  writeFileSync(verifier, stub);
  const verified = { verified: true, reference: "fixture" };
  const seal = (name, value) => {
    const file = path.join(scratch, name + ".json");
    const bytes = JSON.stringify(value);
    writeFileSync(file, bytes);
    return { file, sha256: hash(bytes) };
  };
  const goal = "Review intent-driven ADR custody";
  const reviewBinding = { route: "fixture" };
  const observation = seal("observation", { record: { change, goal, budget: 1, binding: reviewBinding }, planningModes: context.modes });
  const changeRoot = path.join(f.repo, root);
  const artifacts = { adr: [path.join(f.repo, adr)] };
  const validation = seal("validation", { ...verified, change, policyRevision: f.base, nativeReady: true,
    strictExitCode: 0, metadataExitCode: 0, inputs: context.inputs, modes: context.modes,
    status: { changeName: change, changeRoot, schemaName: "intent-driven", isPlanningComplete: true,
      artifacts: [{ id: "adr", status: "done" }], artifactPaths: { adr: { existingOutputPaths: artifacts.adr } } },
    instructions: { changeName: change, changeDir: changeRoot, state: "ready", contextFiles: artifacts },
  });
  const charter = { verifier, verifierSha256: hash(stub), observation,
    inventory: { ...verified, match: true, verifierSha256: hash(stub) } };
  const input = { repo: f.repo, charter, validation, proposal: { phase: "correct" }, correction: { launchFailures: 1 },
    planningGrant: { ...verified, change, policyRevision: f.base, workspace: f.repo, write: true, validate: true,
      review: true, reviewBinding, minutes: 5, minutesUsed: 0, corrections: 1, stop: "Fixture", stopReached: false, paths: [adr] } };
  const observe = (paths) => charterObservation({ ...input, planningGrant: { ...input.planningGrant, paths } },
    context, { goal }, { workspace: f.repo });
  assert.deepEqual(await observe([adr]), [adr]);
  await assert.rejects(observe([adr, "openspec/config.yaml"]), /authorized draft paths/);
});
