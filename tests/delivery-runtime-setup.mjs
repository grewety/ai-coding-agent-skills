import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, readdir, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { evidenceCommand, sha256 } from "../skills/software-development/openspec-delivery/scripts/evidence-cli.mjs";
import { deliveryCommand } from "../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs";
import { copyGitTemplate } from "./git-fixture-template.mjs";

const delivery = fileURLToPath(new URL("../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs", import.meta.url));
const nextRouter = fileURLToPath(new URL("../skills/software-development/openspec-next/scripts/next.mjs", import.meta.url));
const nextCommands = new Map([["inspect", "status"], ["init", "init"], ["proposal", "proposal"],
  ["checkpoint-relay", "checkpoint-relay"], ["next", "decision"], ["finish-readiness", "finish-readiness"],
  ["finish", "finish"], ["continue", "continue"], ["sync-skills", "sync-skills"], ["ui", "ui"],
  ["external", "external"], ["push-triggers", "push-triggers"]]);
const exercisedRoutes = new Set();
export const change = "delivery-fixture";
export const own = `openspec/changes/${change}`;
export const current = "openspec/specs/widget/spec.md";
const requirement = "### Requirement: Widget works\nThe widget SHALL load.\n\n#### Scenario: Launch\n- **WHEN** the widget opens\n- **THEN** it loads\n";
export const currentSpec = `---\nmetadata_version: 1\nartifact: spec\ncapability: widget\n---\n# Widget\n\n## Requirements\n\n${requirement}`;
export const gateArgv = process.platform === "win32" ? ["node", "-e", "const fs=require('node:fs');if(fs.readFileSync('widget.txt','utf8')!=='new')process.exit(8);fs.writeSync(1,'widget tested')"] :
  ["/bin/sh", "-c", "[ \"$(cat widget.txt)\" = new ] && [ \"$(wc -c < widget.txt)\" -eq 3 ] && printf 'widget tested' || exit 8"];
const env = { PATH: `${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH}`, GIT_CONFIG_NOSYSTEM: "1",
  ...(process.platform === "win32" ? { SystemRoot: process.env.SystemRoot } : {}),
  GIT_CONFIG_GLOBAL: process.platform === "win32" ? "NUL" : os.devNull };
export const boundary = { reversibleLocal: true, orderedDependencies: false, stagedAuthority: false, prescribedMethod: false };

export function exec(executable, args, childEnv = env) {
  const result = spawnSync(executable, args, { env: childEnv, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  assert.equal(result.error, undefined);
  return result;
}
export async function fixture(t, { integratedOptIn = true, staged = false, exclusive = false, continuous = false,
  proposeToFreeze = false, proposeToFinishReady = false, lowTouch = false, extraScope = [], defaultWorkspace = false, mechanicalFixture = false, planningExtra = false, testGate = gateArgv, beforeFreeze } = {}) {
  const root = await realpath(await mkdtemp(path.join(os.tmpdir(), "delivery-runtime-")));
  t.after(async () => {
    // The contained reviewer seals export and output directories at 0500.
    async function restore(directory) {
      await chmod(directory, 0o700);
      for (const entry of await readdir(directory, { withFileTypes: true })) {
        if (entry.isDirectory()) await restore(path.join(directory, entry.name));
      }
    }
    await restore(root);
    await rm(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
  });
  const profile = path.join(root, "profile");
  const profiles = { HOME: path.join(root, "home"), USERPROFILE: profile,
    APPDATA: path.join(profile, "AppData", "Roaming"), LOCALAPPDATA: path.join(profile, "AppData", "Local"),
    XDG_CONFIG_HOME: path.join(profile, "config"), XDG_STATE_HOME: path.join(profile, "state"),
    XDG_CACHE_HOME: path.join(profile, "cache") };
  const profilePaths = Object.values(profiles);
  await Promise.all(profilePaths.map((directory) => mkdir(directory, { recursive: true })));
  const fixtureEnv = { ...env, ...profiles };
  const fixtureExec = (executable, args) => exec(executable, args, fixtureEnv);
  const profileProbe = fixtureExec(process.execPath, ["-p",
    "JSON.stringify([process.env.HOME, process.env.USERPROFILE, process.env.APPDATA, process.env.LOCALAPPDATA," +
    "process.env.XDG_CONFIG_HOME, process.env.XDG_STATE_HOME, process.env.XDG_CACHE_HOME])"]);
  assert.equal(profileProbe.status, 0, profileProbe.stderr);
  assert.deepEqual(JSON.parse(profileProbe.stdout), profilePaths);
  const repo = path.join(root, "source");
  const workspace = path.join(root, defaultWorkspace ? `source--${change}` : "implementation");
  const git = (cwd, ...args) => {
    const result = fixtureExec("git", ["--no-optional-locks", "-C", cwd, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", ...args]);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  const write = async (dir, file, contents) => {
    await mkdir(path.dirname(path.join(dir, file)), { recursive: true });
    await writeFile(path.join(dir, file), contents);
  };
  const commit = (dir, message) => {
    git(dir, "add", ".");
    git(dir, "commit", "-m", message);
    return git(dir, "rev-parse", "HEAD");
  };
  const contract = { schemaVersion: 1, outcome: "Deliver the widget", scope: [current, "widget.txt", ...extraScope],
    invariants: ["Use only local synthetic fixture data"], nonGoals: ["Publish"],
    adaptableAssumptions: ["Legacy fixture still uses its previous value"], acceptance: ["Widget loads"],
    gates: [testGate], localAuthority: { commits: true, stop: "Scope conflict" }, budgets: { minutes: 30, corrections: 2 } };
  const writePlan = async (dir) => {
    await Promise.all([
      write(dir, "openspec/config.yaml", "schema: spec-driven\n"),
      write(dir, `${own}/.openspec.yaml`, "schema: spec-driven\n"),
      write(dir, `${own}/proposal.md`, "# Proposal\n\n```openspec-goal-contract\n" + JSON.stringify(contract) + "\n```\n"),
      write(dir, `${own}/specs/widget/spec.md`, `# Spec Delta\n\n## ADDED Requirements\n\n${requirement}`),
      write(dir, `${own}/tasks.md`, "# Tasks\n\n## 1. Widget\n- [ ] 1.1 Pass the widget gate\n" +
        (staged ? "\n## 2. External\n- [ ] 2.1 Run separate preview\n" : "")),
    ]);
    if (planningExtra) await write(dir, `${own}/notes.md`, "approved\n");
    if (!integratedOptIn && !exclusive) await write(dir, "AGENTS.md", "# Unintegrated opt-in\n<!-- openspec-delivery-mode: goal-first -->\n");
  };
  const templateKey = JSON.stringify(["delivery-plan", integratedOptIn, proposeToFinishReady, proposeToFreeze, exclusive, lowTouch,
    staged, continuous, extraScope, mechanicalFixture, planningExtra, testGate, Boolean(beforeFreeze)]);
  const prepared = await copyGitTemplate(templateKey, repo, async (template) => {
    git(template, "init", "-b", "main");
    configureFixtureGit(template);
    await write(template, "AGENTS.md", `# Fixtures\n${integratedOptIn ? "<!-- openspec-delivery-mode: goal-first -->\n" : ""}` +
      (proposeToFinishReady ? "<!-- openspec-proposal: propose-to-finish-ready -->\n" :
        proposeToFreeze ? "<!-- openspec-proposal: propose-to-freeze -->\n" : "") +
      (exclusive ? "<!-- openspec-worker-runtime: exclusive -->\n" : "") +
      (lowTouch ? `<!-- openspec-low-touch: ${JSON.stringify(typeof lowTouch === "object" ? lowTouch : {})} -->\n` : "") +
      (mechanicalFixture ? '<!-- openspec-mechanical-companions: {"packages":{"skills/software-development/example-skill":["README.md"]}} -->\n' : ''));
    if (mechanicalFixture) await write(template, 'skills/software-development/example-skill/SKILL.md', '---\nversion: 1.0.0\n---\n');
    if (mechanicalFixture) await write(template, 'README.md', '# example-skill\nVersion 1.0.0\nalpha\nbeta\ngamma\ndelta\nepsilon\n');
    await write(template, ".gitignore", "/dist/\n/ignored-input\n");
    await write(template, "widget.txt", "old");
    const revision = commit(template, "Integrated policy and product");
    git(template, "update-ref", "refs/remotes/origin/main", revision);
    git(template, "remote", "add", "origin", "git@github.com:Example/Fixture.git");
    if (beforeFreeze) return { base: revision };
    git(template, "switch", "-c", `change/${change}`);
    await writePlan(template);
    const draft = await deliveryCommand("policy", { repo: template, change, phase: "freeze", parent: revision, target: revision,
      selection: { revision, reference: "retained:draft-policy", preExecutionReview: false, continuousGoal: continuous },
      deliveryBoundary: { ...boundary, stagedAuthority: staged }, declaredContractPaths: integratedOptIn || exclusive ? [] : ["AGENTS.md"],
      orchestrationAvailable: continuous });
    const plan = commit(template, "Freeze plan");
    const selection = { revision, reference: "retained:integrated-policy", preExecutionReview: false, continuousGoal: continuous };
    const evaluated = await deliveryCommand("policy", { repo: template, change, plan, target: revision, workspace: template, selection,
      deliveryBoundary: { ...boundary, stagedAuthority: staged }, declaredContractPaths: integratedOptIn || exclusive ? [] : ["AGENTS.md"],
      orchestrationAvailable: continuous });
    git(template, "switch", "main");
    return { base: revision, plan, draft, evaluated };
  });
  const { base } = prepared;
  if (beforeFreeze) {
    git(repo, "worktree", "add", "-b", `change/${change}`, workspace, base);
    await writePlan(workspace);
  } else git(repo, "worktree", "add", workspace, `change/${change}`);
  let index = 0;
  const run = async (command, input, cli = delivery, nodeArgs = []) => {
    if (cli === delivery && nodeArgs.length === 0 || path.basename(cli) === "evidence-cli.mjs" && nodeArgs.length === 0) {
      let value;
      const overrides = { PATH: fixtureEnv.PATH, ...profiles };
      const previous = Object.entries(overrides).map(([name]) => [name, process.env[name]]);
      Object.assign(process.env, overrides);
      try {
        const copy = JSON.parse(JSON.stringify(input));
        value = await (cli === delivery ? deliveryCommand(command, copy) : evidenceCommand(command, copy));
      } catch (error) {
        value = { schemaVersion: 1, ok: false, error: error.message };
      } finally {
        for (const [name, value] of previous) {
          if (value === undefined) delete process.env[name];
          else process.env[name] = value;
        }
      }
      const stdout = `${JSON.stringify(value)}\n`;
      return { status: value.ok === false ? 1 : 0, stdout, value: JSON.parse(stdout) };
    }
    const file = path.join(root, `input-${++index}.json`);
    await writeFile(file, JSON.stringify(input));
    const result = fixtureExec(process.execPath, [...nodeArgs, cli, command, "--input", file, ...(cli === delivery ? ["--json"] : [])]);
    assert.ok(result.stdout, result.stderr);
    return { status: result.status, stdout: result.stdout, value: JSON.parse(result.stdout) };
  };
  const draft = beforeFreeze ? await run("policy", {
    repo: workspace, change, phase: "freeze", parent: base, target: base,
    selection: { revision: base, reference: "retained:draft-policy", preExecutionReview: false, continuousGoal: continuous },
    deliveryBoundary: { ...boundary, stagedAuthority: staged }, declaredContractPaths: integratedOptIn || exclusive ? [] : ["AGENTS.md"],
    orchestrationAvailable: continuous,
  }) : { status: 0, value: structuredClone(prepared.draft), stdout: JSON.stringify(prepared.draft) };
  assert.equal(draft.status, 0, draft.stdout);
  assert.equal(draft.value.planDigest, null);
  assert.equal(draft.value.policy.executionAuthorized, false);
  await beforeFreeze?.({ repo, workspace, base, run, draft: draft.value, root, contract });
  const plan = beforeFreeze ? commit(workspace, "Freeze plan") : prepared.plan;
  const selection = { revision: base, reference: "retained:integrated-policy", preExecutionReview: false, continuousGoal: continuous };
  const defaults = { repo, change, plan, target: base, workspace, selection, deliveryBoundary: { ...boundary, stagedAuthority: staged },
    declaredContractPaths: integratedOptIn || exclusive ? [] : ["AGENTS.md"], orchestrationAvailable: continuous };
  const evaluated = beforeFreeze ? (await run("policy", defaults)).value : structuredClone(prepared.evaluated);
  assert.equal(evaluated.policy.mode, integratedOptIn && !staged ? "goal-first" : "task-guided");
  const { planDigest, policy } = evaluated;
  assert.equal(draft.value.goalContractDigest, evaluated.goalContractDigest);
  const identity = { change, plan, planDigest, workspace, mode: policy.mode, policyRevision: base };
  const approval = { ...identity, schemaVersion: 1, kind: policy.mode === "goal-first" ? "exact-goal-approval" : "exact-plan-approval",
    approved: true, verified: true, reference: "retained:approval" };
  const grant = { ...identity, schemaVersion: 1, kind: "local-execution-grant", verified: true, reference: "retained:local-grant",
    approvalReference: approval.reference, localOnly: true, budgets: { minutes: 25, corrections: 1 }, commits: true, stop: "Local result",
    eligibleGroups: ["1"], budget: { limit: 25, unit: "minutes" } };
  const retained = { verified: true, reference: "retained:preflight" };
  const reviewer = sha256("synthetic reviewer");
  const config = sha256("synthetic reviewer config");
  const preflight = {
    live: { ...retained, head: base, branch: "main", remote: "origin", repository: "example/fixture" },
    auth: { ...retained, authenticated: true, requiredScopesPresent: true, repository: "example/fixture" },
    local: { ...retained, activeChangeInventoryVerified: true },
    reviewer: { ...retained, outcome: "pass", configurationSha256: config, expectedConfigurationSha256: config, packageSha256: reviewer },
    relay: { ...retained, ready: true, materialRetained: false, configurationSha256: config },
    runtime: { ...retained, node: process.version, openspec: "2.4.2", expected: { node: process.version, openspec: "2.4.2" } },
    checkpoint: { ...retained, head: base, policyRevision: base, prerequisitesVerified: true },
    companions: { ...retained, actual: { reviewer }, expected: { reviewer } },
  };
  const observed = { plan, planDigest, ownership: "exclusive", host: "ready", humanInput: "none", remoteRequired: false, stopReached: false,
    alignment: { scope: "aligned", invariants: "aligned", nonGoals: "aligned", acceptance: "aligned", localAuthority: "aligned",
      "frozen-plan": "aligned", order: "aligned" }, adaptations: [], minutesUsed: 1, groupMinutesUsed: 1, correctionsUsed: 0,
    correctionHistory: [], activeAttempt: { group: "1", implementerSession: "fixture-implementer" }, dependencies: "accepted",
    gates: "pass", review: "pass", nextChange: false, budgetUsed: 1, authorityBudgetUsed: 1, completedGroups: 0 };
  const request = { ...defaults, approval, grant, preflight, observed, restrictions: { inspect: false, group: null, noCommits: false },
    deliveryPhase: "dispatch" };
  const route = (command, input) => {
    if (!exercisedRoutes.has(command) || !nextCommands.has(command)) {
      exercisedRoutes.add(command);
      return run(command, input, nextRouter);
    }
    return run(nextCommands.get(command), input);
  };
  return { root, repo, workspace, base, plan, planDigest, policy, evaluated, contract, request, git, run, route, write, commit };
}

export function twoGroupGuidance(planDigest) {
  return { verified: true, reference: "retained:frozen-guidance", planDigest, groups: [
    { id: "1", taskIds: ["1.1"], requires: [], authority: "local", gates: [gateArgv], stop: "Stage complete",
      resultBudget: { minutes: 20, corrections: 1 } },
    { id: "2", taskIds: ["2.1"], requires: ["1"], authority: "external", gates: [gateArgv], stop: "Stage complete",
      resultBudget: { minutes: 20, corrections: 1 } },
  ] };
}
