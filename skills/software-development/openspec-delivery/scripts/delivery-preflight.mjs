import { validateSkillSpecialization } from "./skill-specialization.mjs";
import { parseGuardArguments as parseSingleGuard } from "./change-workspace.mjs";
export { guardReceiptOptions, parseGuardArguments } from "./change-workspace.mjs";
import { scopedPath, separate } from "./evidence-retention.mjs";
import { repositoryTopology, git } from "./git-environment.mjs";

export const externalSelection = o => o.openspecStore !== undefined || o.storePlan !== undefined ||
  o.storeParentSha !== undefined || o.storeArchiveSha !== undefined || o.storeTarget !== undefined;

import { parseStrictJson } from "./agent-configuration.mjs";
import { readBounded } from "./evidence-retention.mjs";

export function parseExternalGuardArguments(argv) {
  const modeArgs = argv.filter(arg => /^--integration-mode(?:=|$)/.test(arg));
  need(modeArgs.length <= 1, "Duplicate integration mode");
  if (modeArgs.length) {
    const pos = argv.indexOf(modeArgs[0]);
    const inline = modeArgs[0].includes("=");
    const mode = inline ? modeArgs[0].slice("--integration-mode=".length) : argv[pos + 1];
    need(["operator", "external-upstream"].includes(mode), "Invalid integration mode");
    const rest = argv.slice();
    rest.splice(pos, inline ? 1 : 2);
    if (mode === "operator") return parseExternalGuardArguments(rest);
    const index = rest.indexOf("--foreign-input");
    need(index > 0 && rest[index + 1] && rest.some(arg => /^--openspec-store(?:=|$)/.test(arg)),
      "Foreign guard requires --openspec-store and --foreign-input");
    const extra = parseStrictJson(readBounded(rest[index + 1]));
    rest.splice(index, 2);
    const parsed = parseExternalGuardArguments(rest);
    const allowed = ["upstreamRepository", "upstreamBranch", "forkRepository", "originalCodeParentSha",
      "upstreamPrUrl", "integrationReference", "issue", "contributionAuthority", "evidenceDirectory", "receiptSha256"];
    if (parsed.options.issue === "null") parsed.options.issue = null;
    for (const [key, value] of Object.entries(extra)) {
      need(allowed.includes(key) && (!Object.hasOwn(parsed.options, key) || parsed.options[key] === value),
        "Conflicting foreign guard selectors");
      parsed.options[key] = value;
    }
    parsed.options.integrationMode = mode;
    if (parsed.options.base) parsed.options.codeParentSha = parsed.options.base;
    return parsed;
  }
  if (!argv.some(arg => /^--(?:openspec-store|store-plan|store-parent|store-archive|store-target)(?:=|$)/.test(arg))) {
    return parseSingleGuard(argv);
  }
  const [command, ...args] = argv;
  const requiresBase = ["candidate", "review"].includes(command);
  const legacy = [command];
  const selectors = {};
  for (let i = 0; i < args.length; i++) {
    const match = /^--(openspec-store|store-plan|store-parent|store-archive|store-target|base|expect-plan|code-head)(?:=(.*))?$/.exec(args[i]);
    if (!match) {
      legacy.push(args[i]);
      continue;
    }
    const key = match[1];
    const value = match[2] ?? args[++i];
    if (requiresBase && key === "base") need(value?.trim() && !value.startsWith("--"), "--base is required");
    need(value && !value.startsWith("--") && !Object.hasOwn(selectors, key), "Invalid or duplicate external selector");
    selectors[key] = value;
  }
  const openspecStore = selectors["openspec-store"];
  const storePlan = selectors["store-plan"];
  need(openspecStore && (command === "planning-worktree" ? !storePlan : storePlan), "Missing or conflicting external store selection");
  if (!legacy.some(arg => /^--repo(?:=|$)/.test(arg))) legacy.push("--repo", scopedPath(process.cwd()));
  if (["candidate", "review", "policy-context"].includes(command) && !legacy.some(arg => /^--plan(?:=|$)/.test(arg))) {
    legacy.push("--plan", storePlan);
  }
  if (requiresBase) {
    need(selectors.base, "--base is required");
    legacy.push("--base", selectors.base);
  }
  const parsed = parseSingleGuard(legacy);
  Object.assign(parsed.options, selectors, { openspecStore, storePlan, storeParentSha: selectors["store-parent"],
    storeArchiveSha: selectors["store-archive"], storeTarget: selectors["store-target"], codeHeadSha: selectors["code-head"] });
  return parsed;
}

export function externalRoots({ repo, openspecStore: store, change }) {
  planningLayout(change);
  scopedPath(repo);
  scopedPath(store);
  need(separate(repo, store), "External store and code roots must be disjoint");
  for (const root of [repo, store]) {
    for (let dir = root; dir !== path.dirname(dir); dir = path.dirname(dir)) {
      need(!lstatSync(dir).isSymbolicLink(), "Linked external custody path");
    }
  }
  need(repositoryTopology(repo).common !== repositoryTopology(store).common, "External store requires a separate Git history");
  need(!lstatSync(path.join(repo, "openspec", "changes", change), { throwIfNoEntry: false }),
    "Conflicting active change in code repository");
  return git(store, "rev-parse", "HEAD").trim();
}

export function externalStoreId(store, parent, committedDocument) {
  const file = ".openspec-store/store.yaml";
  need(git(store, "ls-tree", "-z", parent, "--", file), "Missing committed external store identity");
  scopedPath(path.join(store, file));
  const source = committedDocument(store, parent, file);
  const rows = source.split(/\r?\n/).filter(line => line.trim() && !line.trimStart().startsWith("#"));
  need(rows.every(line => /^[\w-]+[ \t]*:/.test(line)), "Expected literal external store metadata");
  const ids = rows.filter(line => /^id\s*:/.test(line));
  const match = ids.length === 1 && /^id\s*:\s+(["']?)([a-z0-9]+(?:-[a-z0-9]+)*)\1(?:\s+#.*)?\s*$/.exec(ids[0]);
  need(match, "Invalid external store ID");
  return match[2];
}
import { execFileSync } from "node:child_process";
import { closeSync, constants, fstatSync, lstatSync, openSync, opendirSync, readSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { gitEnvironment, childEnv, inspectImmutableStore, prefetchBlobs, prefetchSizes, readPlanningBatch } from "./git-environment.mjs";
import { sha256 } from "./evidence-retention.mjs";

const need = (ok, message) => { if (!ok) throw new Error(message); };
const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const relative = (name) => typeof name === "string" && name.length > 0 && !path.isAbsolute(name) &&
  name.split('/').every((part) => part && part !== '.' && part !== '..');

// Repository-declared companions are read from the verified integrated parent.
// Declarations grant only mechanically checkable version/count edits; they do
// not add paths to the Goal Contract or authorize arbitrary edits to a file.
function companionGit(repo, ...args) {
  return execFileSync('git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-C', repo, ...args],
    { env: gitEnvironment(process.env), maxBuffer: 8 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
}
function companionFile(repo, revision, file) {
  need(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(revision) && relative(file) && !file.includes(':'), 'Invalid companion input');
  const entry = companionGit(repo, 'ls-tree', '-z', revision, '--', `:(literal)${file}`).toString('utf8');
  need(/^100644 blob [a-f0-9]{40,64}\t/.test(entry) && entry.endsWith(`\t${file}\0`), `Missing regular companion: ${file}`);
  const bytes = companionGit(repo, 'show', `${revision}:${file}`);
  need(bytes.length <= 1024 * 1024, 'Companion file exceeds bound');
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}
function companionDeclaration(repo, parent, scope) {
  const roots = Object.keys(integratedPolicyContext(repo, parent, parent).contractInputs).filter((file) => !file.includes('/')).sort();
  need(roots.length > 0, 'Missing integrated root contributor contract');
  const source = companionFile(repo, parent, roots[0]);
  const matches = [...source.matchAll(/^<!-- openspec-mechanical-companions: (.+) -->$/gm)];
  if (!matches.length) return [];
  need(matches.length === 1 && matches[0][1].length <= 16384, 'Invalid companion declaration');
  const data = JSON.parse(matches[0][1]);
  need(data && Object.getPrototypeOf(data) === Object.prototype && Object.keys(data).join(',') === 'packages' &&
    data.packages && Object.getPrototypeOf(data.packages) === Object.prototype && Object.keys(data.packages).length <= 32,
  'Invalid companion declaration');
  const selected = [];
  for (const [skill, paths] of Object.entries(data.packages)) {
    need(/^skills\/[a-z0-9-]+\/[a-z0-9-]+$/.test(skill) && Array.isArray(paths) && paths.length <= 64 &&
      paths.every((file) => relative(file) && !file.includes('\\') && !file.startsWith('openspec/changes/') &&
        (!file.startsWith('skills/') || (file.startsWith(`${skill}/`) && file !== `${skill}/SKILL.md`))) &&
      new Set(paths).size === paths.length, 'Invalid companion package declaration');
    if (scope.some((root) => skill === root || skill.startsWith(`${root}/`) || root.startsWith(`${skill}/`))) {
      selected.push({ skill, paths });
    }
  }
  return selected;
}
export function discoverMechanicalCompanions({ repo, parent, scope }) {
  need(Array.isArray(scope) && scope.every(relative), 'Invalid companion scope');
  const packages = companionDeclaration(repo, parent, scope);
  const assertions = [];
  for (const { skill, paths } of packages) for (const file of paths) {
    const body = companionFile(repo, parent, file), lines = body.split(/\r?\n/);
    const terms = [skill, skill.split('/').at(-1)];
    if (!terms.some((term) => body.includes(term))) continue;
    let catalogOwners;
    if (file === '.claude-plugin/marketplace.json') {
      const catalog = JSON.parse(body);
      need(Array.isArray(catalog.plugins), 'Invalid companion catalog');
      catalogOwners = new Set(catalog.plugins.filter((plugin) => Array.isArray(plugin.skills) &&
        plugin.skills.includes('./' + skill)).map((plugin) => plugin.name));
      need(catalog.plugins.every((plugin) => typeof plugin.name === 'string') &&
        new Set(catalog.plugins.map((plugin) => plugin.name)).size === catalog.plugins.length, 'Ambiguous catalog ownership');
    }
    let catalogOwner;
    for (const [index, line] of lines.entries()) {
      if (catalogOwners) {
        const name = /^\s*"name"\s*:\s*"([^"\\]+)"\s*,?\s*$/.exec(line);
        if (name) catalogOwner = name[1];
        if (!catalogOwner || !catalogOwners.has(catalogOwner)) continue;
      }
      const nearby = lines.slice(Math.max(0, index - 3), Math.min(lines.length, index + 4)).join('\n');
      if ((catalogOwners || terms.some((term) => nearby.includes(term))) &&
          /\b(?:version|inventory|count|length|files|packages|skills|bundles)\b/i.test(line) &&
          (/\b\d+\.\d+\.\d+\b/.test(line) || /\b\d+\b/.test(line))) {
        assertions.push({ skill, path: file, line: index + 1, text: line, sha256: sha256(Buffer.from(body)) });
      }
    }
  }
  return { packages, assertions };
}
export function verifyMechanicalCompanions({ repo, parent, plan, head, scope, paths }) {
  const { packages: declaration, assertions } = discoverMechanicalCompanions({ repo, parent, scope });
  const owners = new Map();
  for (const { skill, paths: files } of declaration) for (const file of files) {
    const list = owners.get(file) ?? []; list.push(skill); owners.set(file, list);
  }
  const catalogAt = (revision) => {
    let source;
    try { source = companionFile(repo, revision, '.claude-plugin/marketplace.json'); } catch { return []; }
    const { plugins } = JSON.parse(source);
    need(Array.isArray(plugins), 'Invalid companion catalog');
    return plugins;
  };
  const oldPlugins = catalogAt(plan), newPlugins = catalogAt(head);
  for (const file of paths) {
    need(owners.has(file), `Goal Contract scope drift: ${file}`);
    const before = companionFile(repo, plan, file), after = companionFile(repo, head, file);
    const skills = owners.get(file);
    const fileHash = sha256(Buffer.from(before));
    const exactAssertions = assertions.filter((entry) => entry.path === file && entry.sha256 === fileHash);
    if (file === '.claude-plugin/marketplace.json') {
      const old = JSON.parse(before), next = JSON.parse(after);
      need(Array.isArray(old.plugins) && Array.isArray(next.plugins) && old.plugins.length === next.plugins.length, 'Invalid companion catalog');
      let changes = 0;
      for (let index = 0; index < old.plugins.length; index++) {
        const prior = old.plugins[index], current = next.plugins[index];
        if (prior.version !== current.version) {
          need(Array.isArray(prior.skills) && skills.some((skill) => prior.skills.includes('./' + skill)) &&
            /^\d+\.\d+\.\d+$/.test(prior.version) && /^\d+\.\d+\.\d+$/.test(current.version), 'Unrelated catalog version change');
          current.version = prior.version; changes++;
        }
      }
      need(changes > 0 && stableJson(old) === stableJson(next), 'Non-mechanical companion catalog edit');
    }
    const diff = companionGit(repo, 'diff', '--no-ext-diff', '--no-textconv', '--no-renames', '--unified=0', plan, head, '--', `:(literal)${file}`).toString('utf8');
    const changes = companionChanges(file, diff);
    const versions = new Map(), counts = new Map();
    for (const skill of skills) {
      const version = (revision) => {
        const metadata = companionFile(repo, revision, skill + '/SKILL.md');
        const match = /^version:\s*(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\s*$/m.exec(metadata);
        need(match, 'Missing scoped skill version: ' + skill);
        return match[1];
      };
      const count = (revision) => String(companionGit(repo, 'ls-tree', '-r', '-z', '--name-only', revision, '--',
        ':(literal)' + skill).toString('utf8').split('\0').filter(Boolean).length);
      versions.set(skill, [[version(plan), version(head)], ...oldPlugins.flatMap((plugin) => {
        const next = newPlugins.find(({ name }) => name === plugin.name);
        return plugin.skills?.includes('./' + skill) && next?.skills?.includes('./' + skill)
          ? [[plugin.version, next.version]] : [];
      })]);
      counts.set(skill, [count(plan), count(head)]);
    }
    verifyCompanionChanges(file, changes, exactAssertions, versions, counts);
  }
  return true;
}
import { ancestor, commit, committedDocument, goalContractContentDigest, integratedPolicyContext, planning, planningWorktree as guardedPlanningWorktree } from "./change-guard.mjs";
import { reconcileWorkspace, sourceObservation, workspacePreview } from "./change-workspace.mjs";
import { preflight } from "./delivery-status.mjs";
export { deliveryFeasibility, pythonProbe, runPrePrHook } from "./delivery-status.mjs";
import { approvalSummary, charterObservation, companionChanges, proposalFreeze, proposalInput,
  taskLines, verifyCompanionChanges } from "./operator-planning.mjs";
export { approvalSummary, taskLines } from "./operator-planning.mjs";
import { cardDisplay, narrowRestrictions, observed, privateRecords, readPlanningFeedback, recoveryRevision, recordCard, recordReply, same, sealBrief, sealedObservation, verifyShortRoles } from "./operator-records.mjs";
import { stableJson } from "./evidence-retention.mjs";
import { checkUnattendedProposalRules, stagedDecisions, verifyAdrConfig } from "./adr-guard.mjs";

export function createPlanningHelpers(inspectPolicy) {
function operatorIdentity(input, { context, policy, planDigest }, workspace) {
  need(workspace && observed(input.repositoryObservation) && input.repositoryObservation.repo === input.repo &&
    typeof input.repositoryObservation.repository === "string" && input.repositoryObservation.repository.trim(),
  "Missing verified repository identity or registered dedicated workspace");
  const contentBound = !policy.conditions && input.operatorRecovery?.held.phase !== "planning" &&
    (input.contentApproval === true || input.contentApproval !== false && context.proposeToFinishReady === true);
  const contentDigest = contentBound && policy.mode === "goal-first" && context.ok ?
    goalContractContentDigest(input.repo, context.plan, context.change, context.parent, context.target) : undefined;
  return { repo: input.repo, repository: input.repositoryObservation.repository, change: context.change,
    mode: policy.mode, policyRevision: policy.policyRevision, workspace: workspace.workspace,
    branch: workspace.branch, plan: context.plan, planDigest, inputs: context.inputs,
    ...(policy.conditions ? { conditions: policy.conditions } : {}), ...(contentDigest ? { contentDigest } : {}) };
}

async function assessProposal(input) {
  const parent = integratedPolicyContext(input.repo, input.parent, input.target);
  const proposal = proposalInput(input, parent);
  const unattended = (draft) => {
    if (!(parent.intentAdr && parent.proposeToFreeze && !draft.draftOnly)) return false;
    checkUnattendedProposalRules(committedDocument(input.repo, parent.parent, "openspec/config.yaml"));
    return true;
  };
  need(["prepare", "assess", "correct"].includes(input.proposal.phase), "Unknown proposal phase");
  if (input.proposal.phase === "prepare") {
    validateSkillSpecialization(input.repo, input.specialization);
    unattended(proposal);
    const workspace = workspacePreview("prepare", { ...input, base: parent.parent });
    const briefSeal = parent.proposeToFinishReady ? sealBrief({ records: input.briefRecords, repo: input.repo,
      workspace: workspace.workspace, change: input.change, policyRevision: parent.parent,
      proposal: { verified: true, reference: input.proposal.reference, goal: proposal.goal }, brief: input.proposal.brief }) : undefined;
    return { action: "prepare-native-draft", proposal, workspace, ...(briefSeal ? { briefSeal } : {}) };
  }
  const { implementation: workspace } = reconcileWorkspace({ ...input, base: parent.parent });
  need(workspace, "Prepare and verify the registered draft workspace before native scaffolding");
  validateSkillSpecialization(workspace.workspace, input.specialization);
  let revision;
  if (input.revision?.conditionalIdentity) {
    const prior = input.revision.conditionalIdentity;
    need(prior.repo === input.repo && prior.workspace === workspace.workspace && prior.change === input.change &&
      prior.plan === input.revision.plan && prior.policyRevision === parent.parent,
    "Recovery amendment crosses the original workspace or policy");
    revision = recoveryRevision(input.revision.operator, prior, workspace.head, input.operatorRecovery);
  } else if (input.revision) {
    const previous = inspectPolicy({ ...input, reviewAcceptance: input.revision.reviewAcceptance,
      plan: input.revision.plan, phase: "execute" });
    need(previous.context.parent === parent.parent && previous.policy.proposeToFreeze, "Revision crosses the inherited integrated policy");
    revision = { ...readPlanningFeedback(input.revision.operator, operatorIdentity(input, previous, workspace), workspace.head),
      inputs: previous.context.inputs };
  }
  need(workspace.head === (revision?.plan ?? parent.parent), "Draft HEAD differs from the integrated parent or recorded predecessor");
  const restrictions = revision ? narrowRestrictions(revision.restrictions, input.restrictions) : input.restrictions;
  const revisionProposal = { ...proposal, revision, draftOnly: proposal.draftOnly || restrictions?.noCommits === true };
  const request = { ...input, repo: workspace.workspace, plan: undefined, phase: "draft", draftHead: revision?.plan,
    unattendedProposal: unattended(revisionProposal) };
  const evaluation = inspectPolicy(request);
  const { context, policy } = evaluation;
  let companionAssertions;
  if (parent.proposeToFinishReady) {
    const records = privateRecords(input.briefRecords, [input.repo, workspace.workspace]);
    need(input.briefSeal?.file === path.join(records, `brief-${sha256(stableJson([input.change, parent.parent]))}.json`), "Missing sealed proposal brief");
    const brief = sealedObservation(input.briefSeal);
    need(brief.kind === "proposal-brief" && brief.change === input.change && brief.policyRevision === parent.parent &&
      brief.workspace === workspace.workspace && brief.goal === proposal.goal && brief.proposalReference === input.proposal.reference,
    "Proposal differs from its sealed brief");
    revisionProposal.briefSha256 = input.briefSeal.sha256;
    companionAssertions = discoverMechanicalCompanions({ repo: input.repo, parent: parent.parent, scope: brief.scope });
  }
  const charterRequired = policy.approachPolicy === "charter-v1" && (policy.requireApproachReview || proposal.reviewRequested);
  if (input.proposal.phase === "correct" || charterRequired && input.charter) {
    need(charterRequired, "Charter corrections require selected charter-v1 policy");
    const charter = await charterObservation(input, context, revisionProposal, workspace);
    const after = inspectPolicy(request);
    need(same(context.inputs, after.context.inputs), "Complete draft planning inventory changed during charter verification");
    if (input.proposal.phase === "correct") return { ...charter, proposal, workspace, policy, ...(companionAssertions ? { companionAssertions } : {}) };
    return { ...proposalFreeze({ input, context: after.context, policy, proposal: revisionProposal, workspace, charter }),
      ...(companionAssertions ? { companionAssertions } : {}) };
  }
  const result = proposalFreeze({ input: charterRequired ? { ...input, reviewAcceptance: null } : input,
    context, policy, proposal: revisionProposal, workspace });
  return { ...result, ...(companionAssertions ? { companionAssertions } : {}) };
}

function approvalCardCommand(command, input) {
  const evaluation = inspectPolicy({ ...input, phase: "execute" });
  const { context, policy } = evaluation;
  need(policy.proposeToFreeze, "Integrated plan parent has not selected short approval cards");
  const { implementation: workspace } = reconcileWorkspace({ ...input, base: context.parent });
  const identity = operatorIdentity(input, evaluation, workspace);
  need(!workspace.dirty && workspace.head === identity.plan, "Frozen checkout must be clean and at the exact plan SHA");
  need(same(guardedPlanningWorktree(workspace.workspace, identity.change, Boolean(context.lowTouch)).inputs, identity.inputs),
    "Working planning inputs differ from the complete frozen bytes");
  if (command === "approval-reply") return recordReply(input.operator, identity, workspace.head);
  const freeze = sealedObservation(input.freeze);
  const summary = approvalSummary(input, evaluation, identity, workspace, freeze);
  if (summary.local) verifyShortRoles(summary.local.roles, input.roleBindings);
  return command === "approval-card" ? cardDisplay(input.operator, identity, summary) :
    recordCard(input.operator, identity, summary, workspace.head, freeze.proposal?.revision?.plan, input.operatorRecovery);
}

return { operatorIdentity, assessProposal, approvalCardCommand };
}

export function nativeGroups(input, evaluation, workspace) {
  const record = input.taskGuidance;
  if (evaluation.policy.mode !== "task-guided" || !record) return undefined;
  need(record.verified === true && typeof record.reference === "string" && record.reference &&
    record.planDigest === evaluation.context.planDigest && Array.isArray(record.groups), "Unverified frozen task guidance");
  const { plan, change } = evaluation.context;
  const { taskStates } = planning(input.repo, plan, change, Boolean(evaluation.context.lowTouch));
  const head = workspace?.head ?? plan;
  const current = planning(workspace?.workspace ?? input.repo, head, change, Boolean(evaluation.context.lowTouch));
  need(current.digest === record.planDigest && stableJson(taskStates.map((task) => task.id)) ===
    stableJson(record.groups.flatMap((group) => group.taskIds)) && taskStates.every((task) => task.id) &&
    new Set(taskStates.map((task) => task.id)).size === taskStates.length, "Frozen task guidance does not cover native tasks in order");
  const states = new Map(current.taskStates.map(({ id, checked }) => [id, checked]));
  return record.groups.map((group) => {
    const { taskIds } = group;
    need(Array.isArray(taskIds) && taskIds.length > 0 && Array.isArray(group.gates) && group.gates.length > 0, "Incomplete frozen group gates or tasks");
    const acceptance = record.acceptedGroups?.find((entry) => entry.id === group.id);
    let accepted = false;
    if (acceptance) {
      const repo = workspace?.workspace ?? input.repo;
      need(acceptance.verified === true && acceptance.planDigest === record.planDigest &&
        typeof acceptance.reviewReference === "string" && !!acceptance.reviewReference && digest(acceptance.gateReference),
      "Missing exact accepted group provenance");
      const reviewed = commit(repo, acceptance.candidateSha);
      ancestor(repo, plan, reviewed);
      ancestor(repo, reviewed, head);
      const verified = planning(repo, reviewed, change, Boolean(evaluation.context.lowTouch));
      accepted = verified.digest === record.planDigest && taskIds.every((task) => verified.taskStates.some(({ id, checked }) => id === task && checked));
      need(accepted, "Accepted group evidence lacks reviewed native task progress");
    }
    return { ...group, completed: accepted && taskIds.every((task) => states.get(task) === true) };
  });
}

function blockedSpecialization(error) {
  return { schemaVersion: 1, ready: false, items: [], followUp: "specialization", error };
}

export function checkedPreflight(input, policy, delegation) {
  if (input.specialization !== undefined) {
    const phase = input.proposal?.phase;
    let root = phase === "prepare" ? input.repo : input.workspace ?? input.repo;
    if (["assess", "correct"].includes(phase) && input.specialization?.companions?.length) {
      try {
        const { implementation } = reconcileWorkspace({ ...input, base: input.parent });
        need(implementation, "Missing draft workspace");
        root = implementation.workspace;
      } catch {
        return blockedSpecialization("Skill specialization: cannot verify registered draft workspace");
      }
    }
    try {
      validateSkillSpecialization(root, input.specialization);
    } catch (error) {
      return blockedSpecialization(error.message);
    }
  }
  const observations = input.preflight ?? {};
  const { branch, remote } = observations.live ?? {};
  if (!policy && !input.plan && observed(observations.live) && observed(observations.checkpoint)) {
    try {
      const checkpoint = integratedPolicyContext(input.repo, observations.checkpoint.policyRevision, observations.live.head);
      policy = { policyRevision: checkpoint.parent, directReviewer: checkpoint.directReviewer, proofLevel: checkpoint.proofLevel };
    } catch { /* P7 reports blocked. */ }
  }
  let source;
  if (typeof branch === "string" && typeof remote === "string") {
    try { source = sourceObservation({ repo: input.repo, targetBranch: branch, remote }); } catch { /* P3 reports blocked. */ }
  }
  return preflight(observations, source, policy, delegation ? {
    repository: delegation.repository, configuration: delegation.roles.pair.reviewer.configuration.sha256,
    inventory: delegation.reviewerInventorySha256,
  } : null);
}


import { createHash } from "node:crypto";
import { capabilitySpec, planningBudget, planningLayout, planningLimits, safePlanningPath, verifyAdrInventory } from "./planning-inventory.mjs";

export function createPlanningInventory({ repository, decode, runGit, ignoredOutputs, entries }) {
const regularBlob = (entry) => entry?.type === "blob" && ["100644", "100755"].includes(entry.mode);
function blobSize(repo, oid) {
  const size = runGit(repo, 128, ["cat-file", "-s", oid]).toString("utf8").trim();
  need(/^\d+$/.test(size), "Malformed Git blob size");
  return Number(size);
}
function planningBlob(repo, oid, size, file) {
  const bytes = runGit(repo, size + 1, ["cat-file", "blob", oid]);
  need(bytes.length === size, `Incomplete planning input: ${file}`);
  return bytes;
}
function planningObjects(repo, ref, tree, layout, budget, custom, checkpoint) {
  const blobs = [...tree].filter(([file, entry]) => layout.includes(file) && entry.type === "blob");
  need(blobs.length <= planningLimits.files, "Planning inventory file limit exceeded");
  const sizes = new Map();
  const account = (sizeFor) => {
    for (const [file, entry] of tree) {
      if (custom && entry.type === "tree" && !layout.required.includes(file)) continue;
      if (!custom && (file === layout.specs || entry.type === "tree" && file.startsWith(`${layout.specs}/`))) {
        need(entry.type === "tree", "Planning specs must be a directory: " + file);
        budget.add(file, null);
      } else if (layout.includes(file)) {
        need(regularBlob(entry), "Planning inputs must be regular files: " + file);
        const size = sizeFor(entry.oid);
        budget.add(file, size);
        sizes.set(file, size);
      }
    }
  };
  const ids = [...new Set(blobs.map(([, entry]) => entry.oid))];
  if (ids.length > 1 && !inspectImmutableStore(repo, childEnv())) {
    const read = readPlanningBatch(repo, ref, ids, metadata => account(oid => metadata.get(oid)), checkpoint);
    if (read) return { sizes, read: file => read(tree.get(file).oid), batched: true };
  }
  prefetchSizes(repo, blobs.map(([, entry]) => entry), planningLimits.files);
  account(oid => blobSize(repo, oid));
  const byOid = new Map([...sizes].map(([file, size]) => [tree.get(file).oid, size]));
  prefetchBlobs(repo, [...byOid.keys()], byOid, planningLimits.bytes);
  return { sizes, read: file => planningBlob(repo, tree.get(file).oid, sizes.get(file), file) };
}
function contributorContracts(repo, ref, tree) {
  const contracts = [...tree].filter(([file]) => ["AGENTS.md", "CLAUDE.md"].includes(file.split("/").at(-1)));
  const budget = planningBudget();
  for (const [file, entry] of contracts) {
    need(regularBlob(entry), "Contributor contract must be a regular file: " + file);
  }
  const ids = [...new Set(contracts.map(([, entry]) => entry.oid))];
  const fast = inspectImmutableStore(repo, childEnv());
  if (fast) {
    prefetchSizes(repo, contracts.map(([, entry]) => entry), planningLimits.files);
    const sizes = new Map(ids.map(oid => [oid, blobSize(repo, oid)]));
    for (const [file, entry] of contracts) budget.add(file, sizes.get(entry.oid));
    prefetchBlobs(repo, ids, sizes, planningLimits.bytes);
    return contracts.map(([file, entry]) => [file, planningBlob(repo, entry.oid, sizes.get(entry.oid), file)]);
  }
  const read = ids.length > 1 && ids.length <= planningLimits.files && readPlanningBatch(repo, ref, ids, metadata => {
    for (const [file, entry] of contracts) budget.add(file, metadata.get(entry.oid));
  });
  return contracts.map(([file, entry]) => {
    if (read) return [file, read(entry.oid)];
    const size = blobSize(repo, entry.oid);
    budget.add(file, size);
    return [file, planningBlob(repo, entry.oid, size, file)];
  });
}
function lstatOptional(file) {
  try { return lstatSync(file); }
  catch (error) { if (error.code === "ENOENT") return null; throw error; }
}

function committedDocument(repo, ref, file) {
  need(safePlanningPath(file), "Invalid committed document path");
  const entry = entries(repo, ref, [file]).get(file);
  need(regularBlob(entry), `Missing or non-regular committed document: ${file}`);
  const size = blobSize(repo, entry.oid);
  need(Number.isSafeInteger(size) && size >= 0 && size <= planningLimits.fileBytes, `Committed document too large: ${file}`);
  return decode(planningBlob(repo, entry.oid, size, file), `Invalid UTF-8: ${file}`);
}
function customPlanningTree(repo, ref, layout, budget) {
  const tree = entries(repo, ref, ["openspec/config.yaml", layout.directory], true);
  function visit(prefix, entry) {
    need(entry?.type === "tree", `Planning directory is not regular: ${prefix}`);
    budget.add(prefix, null);
    for (const [basename, child] of entries(repo, entry.oid, [], true)) {
      budget.visit();
      need(!basename.includes("/") && safePlanningPath(basename), "Unsafe Git planning tree entry");
      const file = prefix + "/" + basename;
      if (!layout.includes(file)) continue;
      need(!tree.has(file), "Duplicate Git planning path");
      tree.set(file, child);
      if (child.type === "tree" && !layout.required.includes(file)) visit(file, child);
    }
  }
  visit(layout.directory, tree.get(layout.directory));
  return tree;
}

function planningWorktree(repo, change, custom = false, adrParent, unattended = false, externalInventory) {
  repository(repo);
  const layout = planningLayout(change, custom);
  const [config, selection] = layout.required;
  ignoredOutputs(repo, [], ["--", config, layout.directory]);
  const prefix = `${layout.directory}/`;
  const budget = planningBudget(custom);
  const dirs = new Map();
  const recordDirectory = (file, info) => {
    const old = dirs.get(file);
    if (old) need(old.dev === info.dev && old.ino === info.ino && old.mtimeMs === info.mtimeMs &&
      old.ctimeMs === info.ctimeMs, `Planning directory changed during inventory: ${file}`);
    else dirs.set(file, info);
  };
  const inspect = (relative) => {
    let current = repo;
    const parts = relative.split("/");
    for (const [index, part] of parts.entries()) {
      current = path.join(current, part);
      const info = lstatSync(current);
      need(!info.isSymbolicLink(), `Planning symlink is unsupported: ${relative}`);
      if (index < parts.length - 1) {
        need(info.isDirectory(), `Planning parent must be a directory: ${relative}`);
        recordDirectory(current, info);
      } else return info;
    }
  };
  const optional = (relative) => {
    try { return inspect(relative); }
    catch (error) { if (error.code === "ENOENT") return null; throw error; }
  };
  const files = new Map();
  const add = (file, info) => {
    need(info.isFile() && (!custom || info.nlink === 1), `Planning input must be a bounded regular file: ${file}`);
    budget.add(file, info.size);
    files.set(file, info);
  };
  for (const file of layout.required) add(file, inspect(file));
  const design = custom ? null : optional(layout.design);
  if (design) add(layout.design, design);
  const walk = (relative) => {
    if (custom && relative !== layout.directory && !layout.includes(relative)) return;
    const info = inspect(relative);
    if (!info.isDirectory()) {
      if (!files.has(relative)) add(relative, info);
      return;
    }
    need(!layout.required.includes(relative), "Expected regular native planning file");
    need(!custom || !lstatOptional(path.join(repo, relative, ".git")), "Nested Git repositories are unsupported planning inputs");
    budget.add(relative, null);
    recordDirectory(path.join(repo, relative), info);
    const handle = opendirSync(path.join(repo, relative), { encoding: "buffer" });
    try {
      for (let entry; (entry = handle.readSync());) {
        if (custom) budget.visit();
        walk(`${relative}/${decode(entry.name, "Planning path is not valid UTF-8")}`);
      }
    } finally { handle.closeSync(); }
  };
  const specs = custom ? null : optional(layout.specs);
  if (specs) need(specs.isDirectory(), "Planning specs must be a directory");
  if (custom || specs) walk(custom ? layout.directory : layout.specs);
  const inputs = {};
  const modes = {};
  const adrSources = new Map();
  let taskCount;
  let normalizedTasksSha256;
  for (const file of [...files.keys()].sort()) {
    const before = files.get(file);
    const descriptor = openSync(path.join(repo, file),
      constants.O_RDONLY | (constants.O_NOFOLLOW || 0) | (constants.O_NONBLOCK || 0));
    try {
      const info = fstatSync(descriptor);
      need(info.isFile() && info.size === before.size && info.dev === before.dev && info.ino === before.ino &&
        info.mtimeMs === before.mtimeMs && info.ctimeMs === before.ctimeMs, `Planning input changed during open: ${file}`);
      const buffer = Buffer.alloc(info.size + 1);
      let total = 0;
      while (total < buffer.length) {
        const length = readSync(descriptor, buffer, total, buffer.length - total, null);
        if (!length) break;
        total += length;
      }
      const after = fstatSync(descriptor);
      need(total === info.size && after.mtimeMs === info.mtimeMs && after.ctimeMs === info.ctimeMs, `Planning input changed during read: ${file}`);
      const bytes = buffer.subarray(0, total);
      if (externalInventory && file === `${prefix}proposal.md`) externalInventory.proposal = bytes;
      const isTasks = file === `${prefix}tasks.md`;
      if (!custom || isTasks) {
        const source = decode(bytes, `Planning input is not valid UTF-8: ${file}`);
        if (isTasks) {
          const tasks = taskLines(source);
          taskCount = tasks.count;
          normalizedTasksSha256 = sha256(tasks.normalized);
        }
      }
      if ((adrParent && ([config, selection, layout.design, layout.adr].includes(file) ||
          capabilitySpec(layout.specs, file))) ||
          unattended && file === config) {
        adrSources.set(file, decode(bytes, `Invalid UTF-8: ${file}`));
      }
      modes[file] = info.mode & 0o100 ? "100755" : "100644";
      inputs[file] = createHash("sha256").update(bytes).digest("hex");
    } finally { closeSync(descriptor); }
  }
  for (const [relative, before] of files) {
    const after = inspect(relative);
    need(after.dev === before.dev && after.ino === before.ino && after.size === before.size &&
      after.mtimeMs === before.mtimeMs && after.ctimeMs === before.ctimeMs, `Planning input changed during inventory: ${relative}`);
  }
  for (const dir of dirs.keys()) recordDirectory(dir, lstatSync(dir));
  if (adrParent) verifyAdrConfig(committedDocument(repo, adrParent, config), adrSources.get(config), adrSources.get(selection));
  const intentDriven = adrParent && verifyAdrInventory(layout, Object.keys(inputs), (file) => adrSources.get(file));
  if (unattended) checkUnattendedProposalRules(adrSources.get(config));
  if (intentDriven) {
    stagedDecisions(adrSources.get(layout.adr));
    ignoredOutputs(repo, [], ["--", "adr"]);
  }
  return { ok: true, change, ...(intentDriven ? { intentDriven } : {}), inputs, inventory: budget.totals(), taskCount, ...(custom ? { customPlanning: true, modes, normalizedTasksSha256 } : {}) };
}
return { committedDocument, customPlanningTree, taskLines, planningWorktree, planningObjects, contributorContracts };
}
