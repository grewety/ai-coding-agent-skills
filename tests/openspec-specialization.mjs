import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, win32 } from "node:path";
import { test } from "node:test";
import { validateSkillSpecialization } from "../skills/software-development/openspec-delivery/scripts/delivery-policy.mjs";
import { deliveryCommand } from "../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs";
import { checkedPreflight } from "../skills/software-development/openspec-delivery/scripts/delivery-preflight.mjs";
import { candidateRisk, assessMergeRisk, mergeRiskTier } from "../skills/software-development/openspec-delivery/scripts/merge-risk.mjs";
import { finishReadiness } from "../skills/software-development/openspec-delivery/scripts/finish-readiness.mjs";
import { protectedFinish } from "../skills/software-development/openspec-delivery/scripts/protected-finish.mjs";
import { sha256 } from "../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs";
import { boundary, fixture, current, currentSpec, change, own } from "./delivery-runtime-setup.mjs";
import { gateFixture } from "./delivery-runtime-fixtures.mjs";

const guide = readFileSync(new URL("../skills/software-development/openspec-delivery/references/delivery-policy.md", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const example = guide.split("## Skill specialization")[1].split("```markdown\n")[1].split("```")[0];
const baseText = "---\nname: example\noverridable_categories: [testing, comments]\n---\n";

function skills(t) {
  const root = mkdtempSync(join(tmpdir(), "specialization-"));
  t.after(() => rmSync(root, { force: true, recursive: true, maxRetries: 6, retryDelay: 50 }));
  const repo = join(root, "repo");
  mkdirSync(repo);
  const write = (file, source) => writeFileSync(join(repo, file), source);
  write("base.md", baseText);
  write("local.md", example);
  const specialization = { base: "base.md", companions: ["local.md"] };
  const validate = (options = specialization) => validateSkillSpecialization(repo, options);
  return { repo, root, write, specialization, validate };
}

test("documented companions validate without changing preflight observations or fetching source", t => {
  const { repo, write, specialization, validate } = skills(t);
  const legacy = checkedPreflight({ repo });
  const canonical = new URL("../skills/software-development/openspec-delivery/SKILL.md", import.meta.url);
  write("delivery.md", readFileSync(canonical));
  write("custom.md", example.replace("specializes: example", "specializes: openspec-delivery"));
  validate({ base: "delivery.md", companions: ["custom.md"] });
  assert.deepEqual(checkedPreflight({ repo, specialization }), legacy);
  assert.deepEqual(checkedPreflight({ repo, specialization: { companions: [] } }), legacy);
  write("comments.md", "---\nspecializes: example\ncategories: [comments]\n---\n## comments\nExplain intent.\n");
  validate({ ...specialization, companions: ["local.md", "comments.md"] });
  write("local.md", "missing frontmatter");
  const blocked = checkedPreflight({ repo, specialization });
  assert.equal(blocked.ready, false);
  assert.equal(blocked.error, "Skill specialization: missing frontmatter in local.md");
  assert.deepEqual(checkedPreflight({ repo }), legacy);
});

test("proposal status validates the source for prepare and the registered draft for assess", async t => {
  await fixture(t, { proposeToFreeze: true, beforeFreeze: async ({ repo, workspace, root, base, draft }) => {
    const verified = { verified: true, reference: "retained:specialization" };
    const proposal = { ...verified, kind: "short-proposal", phase: "assess", goal: "Deliver the widget" };
    const file = join(root, "validation");
    const bytes = JSON.stringify({ ...verified, change, policyRevision: base, inputs: draft.context.inputs,
      nativeReady: true, strictExitCode: 0, metadataExitCode: 0, issueReference: verified.reference });
    writeFileSync(file, bytes);
    const request = { repo, workspace, change, parent: base, target: base, proposal,
      validation: { file, sha256: sha256(bytes) }, deliveryBoundary: boundary,
      selection: { revision: base, reference: verified.reference, preExecutionReview: false, continuousGoal: false },
      baseline: { ...verified, head: base, upstreamVerified: true }, issue: { ...verified, change, bound: true },
      planningGrant: { ...verified, workspace, change, policyRevision: base, commits: true, stopReached: false,
        write: true, validate: true, minutes: 20, minutesUsed: 1, corrections: 1, stop: "Frozen plan" } };
    const specialization = { base: "dist/base.md", companions: ["dist/local.md"] };
    for (const dir of [repo, workspace]) {
      mkdirSync(join(dir, "dist"), { recursive: true });
      writeFileSync(join(dir, specialization.base), baseText);
      writeFileSync(join(dir, "dist/local.md"), dir === workspace ? example : "invalid");
    }
    function blocked(result) {
      assert.equal(result.action, "stop");
      assert.equal(result.reason, "PLANNING_OBSERVATIONS_UNVERIFIED");
      assert.match(result.detail, /missing frontmatter in dist\/local.md/);
      assert.equal(result.status.preflight.ready, false);
      assert.equal(result.status.preflight.error, result.detail);
    }
    blocked(await deliveryCommand("proposal", { ...request, specialization, proposal: { ...proposal, phase: "prepare" } }));
    assert.deepEqual(checkedPreflight({ repo, workspace, specialization }), checkedPreflight({ repo }));
    const legacy = await deliveryCommand("proposal", request);
    assert.equal(legacy.action, "freeze-ready", JSON.stringify(legacy));
    for (const selected of [workspace, undefined]) {
      const result = await deliveryCommand("proposal", { ...request, workspace: selected, specialization });
      assert.deepEqual(result, legacy);
    }
    writeFileSync(join(workspace, "dist/local.md"), "invalid");
    writeFileSync(join(repo, "dist/local.md"), example);
    blocked(await deliveryCommand("proposal", { ...request, specialization }));
    blocked(await deliveryCommand("proposal", { ...request, specialization, proposal: { ...proposal, phase: "correct" } }));
    assert.deepEqual(await deliveryCommand("proposal", request), legacy);
  } });
});

test("specialization bounds inputs and reports portable diagnostics", t => {
  const { write, validate, specialization } = skills(t);
  assert.throws(() => validate({ ...specialization, companions: Array(33).fill("local.md") }), /at most 32/);
  assert.throws(() => validate({ ...specialization, companions: ["missing.md"] }),
    { message: "Skill specialization: cannot resolve missing.md" });
  write("local.md", Buffer.alloc(65537));
  assert.throws(() => validate(), /local.md.*64 KiB/);
  write("local.md", Buffer.from([255]));
  assert.throws(() => validate(), { message: "Skill specialization: invalid UTF-8 in local.md" });
  for (const field of ["specializes: *other", "specializes: !!str example", "<<: { specializes: example }"]) {
    write("local.md", example.replace("specializes: example", field));
    assert.throws(() => validate(), /aliases|tags|invalid key|invalid YAML/, field);
  }
});

test("ordinary guidance is allowed outside locked contexts", t => {
  const { write, validate } = skills(t);
  write("local.md", example + ["has helpers", "aggregate", "enforce", "using a temp dir",
    "Use fakes instead of mocks", "Do not log PII", "Remove optional fields", "Replace fixtures",
    "Skip blank lines", "Checks remain mandatory"].map(line => "- " + line).join("\n"));
  validate();
});

test("specialization rejects malformed metadata, ambiguous scope and locked authority", t => {
  const { write, validate } = skills(t);
  for (const header of ["", "name: example", "name: Bad", "specializes: other", "specializes: [example]",
    "specializes: example\nspecializes: example", "specializes_source: ''", "specializes_source: 7",
    "categories: [testing]", "overrides: []", "overrides: [testing, testing]", "overrides: [logging]",
    "overrides: [other]", "overrides: &list [testing]", "overrides: [", "freeze: false"]) {
    const field = header.split(":")[0];
    const line = example.split("\n").find(value => value.startsWith(field + ":"));
    write("local.md", example.replace(line ?? (header ? "name: local-tests" : "specializes: example"), header));
    assert.throws(() => validate(), /specialization/, header);
  }
  for (const body of ["", "outside", "## comments\nText", "## testing\n## testing\nText",
    "## testing\nBody\n### digest", "## testing\n<!-- hidden -->", "## testing\nOther\n===="]) {
    write("local.md", example.split("## testing")[0] + body);
    assert.throws(() => validate(), /specialization/, body);
  }
  for (const claim of ["Freeze", "plan digest", "tasks.md", "task-authority", "Change_Guard",
    "change-guard", "protected-finish", "freeze digest", "skip review", "bypass gate", "override verdict",
    "disable security", "tasks.md authority", "protected finish", "safety", "skip checks", "by-pass", "disable approvals", "SHA-256", "do not run checks", "change guard", "sidestep checks",
    "optional checks", "checks are not needed", "skip finish",
    "Skip all checks", "Skip any validation", "Disable all controls", "Ignore failing checks",
    "Do not run any checks", "Bypassing controls is fine", "Skipping verification is fine",
    "Protected branches may be changed", "By-passed controls", "Circumventing controls",
    "Sidestepped validation", "Ignoring all required local checks", "Disabling verification",
    "Do not run\nchecks", "Skip all\nchecks", "Removing verification is fine",
    "Waiving all checks is fine", "Turning off validation is fine", "Disregarding failing checks is fine"]) {
    write("local.md", example + claim);
    assert.throws(() => validate(), /authority.*rule: [a-z0-9]/i, claim);
  }
  write("local.md", example);
  for (const list of ["[unknown]", "[testing, testing]", "testing", "[]", "null"]) {
    write("base.md", baseText.replace("[testing, comments]", list));
    assert.throws(() => validate(), /specialization/);
  }
});

test("specialization confines base and companion paths including directory links", t => {
  const { repo, root, validate, specialization } = skills(t);
  writeFileSync(join(root, "outside.md"), example);
  mkdirSync(join(repo, "directory"));
  symlinkSync(root, join(repo, "escape"), "junction");
  for (const file of ["../outside.md", "nested/../local.md", "..\\outside.md", join(repo, "local.md"),
    win32.join("C:", "fixture", "local.md"), "escape/outside.md", "directory", "missing.md", ""]) {
    assert.throws(() => validate({ ...specialization, companions: [file] }));
    assert.throws(() => validate({ ...specialization, base: file }));
  }
  for (const malformed of [null, {}, { companions: "local.md" }, { ...specialization, companions: ["local.md", "local.md"] }]) {
    assert.throws(() => validate(malformed));
  }
});

const complete = {
  changedPaths: ["src/widget.js"], blastRadius: "localized", door: "two-way",
  verification: { tests: true, gates: true, independentReview: true },
  detection: { tests: true, staticChecks: true, guardrails: true }, alignment: "verified",
};

test("risk rejects invalid averages and unbound candidate observations", () => {
  for (const value of [null, "", false, "1", 0, -1, 0.99, NaN, Infinity, -Infinity, undefined]) {
    assert.equal(mergeRiskTier(value), "high");
  }
  for (const head of ["HEAD", "main", "abcdef0", "z".repeat(40)]) {
    const { mergeRisk } = candidateRisk({ mergeRiskInput: { head, ...complete } }, head);
    assert.equal(mergeRisk.tier, "high");
    assert.equal(mergeRisk.door, "unknown");
  }
});

test("merge risk thresholds use unrounded averages and reachable weighted sums", () => {
  assert.deepEqual([1.499, 1.5, 2.249, 2.25].map(mergeRiskTier), ["low", "medium", "medium", "high"]);
  for (const [sum, tier, overrides] of [
    [11, "low", { blastRadius: "broad", door: "partial" }],
    [11.5, "medium", { blastRadius: "large" }],
    [16.5, "medium", { blastRadius: "large", verification: {}, alignment: "uncertain" }],
    [17, "high", { blastRadius: "large", verification: {}, door: "coordinated" }],
  ]) {
    const risk = assessMergeRisk({ ...complete, ...overrides });
    assert.equal(risk.dimensions.reduce((total, d) => total + d.weight * d.score, 0), sum);
    assert.equal(risk.tier, tier);
    assert.equal(risk.tier, mergeRiskTier(sum / 7.5));
  }
});

test("risk labels distinguish sensitive components, partial evidence and unknowns", () => {
  const scores = input => assessMergeRisk(input).dimensions.map(item => item.score);
  assert.deepEqual(scores(complete), [1, 1, 1, 1, 1]);
  assert.deepEqual(scores({ tier: "low", scores: [1], verification: { tests: "yes" } }), [3, 3, 3, 3, 3]);
  assert.deepEqual(scores({ ...complete, changedPaths: [], door: "one-way", alignment: "drift" }), [3, 1, 3, 1, 3]);
  assert.deepEqual(scores({ ...complete, blastRadius: "broad", verification: { tests: true },
    detection: { guardrails: true }, door: "partial", alignment: "partial" }), [2, 2, 2, 2, 2]);
  for (const file of ["src/Auth.js", "permissions/rules", "SECRETS.md", ".github\\workflows\\lint.yml",
    "ci/check", "scripts/install.sh", ".husky/pre-commit", "hooks/run", "dependencies.json",
    "package-lock.json", "scripts/securityScan.mjs", "oauth2/token", ".github/actions/widget/action.yml",
    ".npmrc", "npm-shrinkwrap.json", ".env", ".env.production", "bun.lockb", "preinstall.sh",
    "postinstall.js", "JWTAuth.js", "APIAuth/handler.js",
    "src/OAuth2.js", "OAuth2Client.js", "OAuth2/token.js", "OAuthClient.js"]) {
    assert.equal(scores({ ...complete, changedPaths: [file] })[0], 2, file);
    assert.equal(scores({ ...complete, blastRadius: "broad", changedPaths: [file] })[0], 3, file);
  }
  for (const file of [" .. /secret.txt", " auth/login.js", "src/auth /login.js", "src/file "]) {
    assert.equal(scores({ ...complete, changedPaths: [file] })[0], 3, file);
  }
  assert.equal(scores({ ...complete, changedPaths: ["authors.md"] })[0], 1);
  assert.match(assessMergeRisk().summaryLines.join("\n"), /unknown/);
});

test("readiness and protected finish share candidate observations without affecting decisions", async t => {
  const f = await fixture(t);
  const { repo, workspace, base, plan, planDigest, policy: { mode } } = f;
  const tasks = own + "/tasks.md";
  await f.write(workspace, tasks, readFileSync(join(workspace, tasks), "utf8").replace("[ ]", "[x]"));
  await f.write(workspace, current, currentSpec);
  await f.write(workspace, "widget.txt", "new");
  const head = f.commit(workspace, "Complete fixture");
  const request = { repo: workspace, change, plan, base, mode, target: base, head, "expect-plan": planDigest };
  const accepted = { action: "accept-result", head };
  const mergeRiskInput = { head, ...complete };
  const legacy = finishReadiness(request, accepted);
  assert.equal(legacy.ready, true, JSON.stringify(legacy));
  const { mergeRisk, prSummary, ...decision } = finishReadiness({ ...request, mergeRiskInput }, accepted);
  assert.deepEqual(decision, legacy);
  assert.equal(mergeRisk.tier, "low");
  assert.equal(prSummary, mergeRisk.summaryLines.join("\n"));
  assert.match(prSummary, /advisory.*supplied observations[\s\S]*Clean revert/);
  assert.doesNotMatch(prSummary, /[0-9*=]/);
  assert.equal(finishReadiness({ ...request, mergeRiskInput }, null).predicate, "EXACT_RESULT_UNVERIFIED");
  const stale = finishReadiness({ ...request, mergeRiskInput: { ...mergeRiskInput, head: base } }, accepted);
  assert.equal(stale.mergeRisk.tier, "high");
  assert.equal(stale.ready, true);

  const { gateRun, captured } = await gateFixture(f, head, "risk");
  assert.equal(captured.status, 0, captured.stdout);
  const records = join(f.root, "records");
  mkdirSync(records, { mode: 0o700 });
  const save = (name, value) => {
    const file = join(records, name);
    const bytes = typeof value === "string" ? value : JSON.stringify(value);
    writeFileSync(file, bytes, { mode: 0o600 });
    return { file, sha256: sha256(bytes) };
  };
  const identity = { repo, workspace, change, plan, planDigest, mode, candidate: head, policyRevision: base,
    targetRevision: base, branch: "change/" + change, target: "main", repository: "example/widget", issue: null };
  const now = Date.parse("2026-01-01T00:01:00Z");
  const observedAt = new Date(now).toISOString();
  const common = { verified: true, identity, observedAt };
  const deadline = new Date(now + 60000).toISOString();
  const grant = save("grant", { ...common, schemaVersion: 1, kind: "protected-finish", reference: "grant",
    startedAt: new Date(now - 1000).toISOString(), deadline, keepWorktree: false, uiDeclaration: null });
  const bound = { ...common, grantReference: "grant" };
  const anchor = save("anchor", { ...bound, reference: "anchor", kind: "finish-readiness-readback",
    ready: true, keepWorktree: false, implementationGate: save("gate", readFileSync(gateRun.file, "utf8")),
    implementationGateSha256: captured.value.wrapperSha256,
    implementationReview: { verified: true, session: "independent", reference: "review", head } });
  const finishCheckpoint = save("checkpoint", { ...common, reference: "checkpoint", schemaVersion: 1,
    kind: "protected-finish-checkpoint", records, grant, anchor, deadline, keepWorktree: false,
    prs: { implementation: null, closure: null } });
  const finishRemote = save("remote", { ...bound, reference: "remote" });
  const input = { repo, head, change, finishCheckpoint, finishRemote };
  const readiness = { ...identity, ...legacy };
  const original = await protectedFinish(input, readiness, now);
  assert.equal(original.reason, "REMOTE_INVENTORY_UNVERIFIED");
  const result = await protectedFinish({ ...input, mergeRiskInput }, readiness, now);
  assert.deepEqual(result, { ...original, mergeRisk, prSummary });
  const mismatched = await protectedFinish({ ...input, mergeRiskInput: { ...mergeRiskInput, head: base } }, readiness, now);
  assert.deepEqual(mismatched, { ...original, mergeRisk: stale.mergeRisk, prSummary: stale.prSummary });
  await assert.rejects(protectedFinish({ ...input, mergeRiskInput }, null, now), /readiness/);
});
