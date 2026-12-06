import { execFileSync, spawnSync } from "node:child_process";
import { closeSync, constants, fstatSync, lstatSync, openSync, opendirSync, readSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { gitEnvironment, childEnv, inspectImmutableStore, prefetchBlobs, prefetchSizes, readPlanningBatch } from "./git-environment.mjs";
import { readBounded, separate, sha256 } from "./evidence-retention.mjs";
import { directReviewSettings, validateDirectHost } from "./agent-role-adapters.mjs";
import { reviewBudget, reviewProofLevels, reviewTokenReservation } from "./low-touch-policy.mjs";

const directories = ["assets", "examples", "references", "scripts", "templates"];
const packages = ["skills/software-development/openspec-delivery", "skills/autonomous-ai-agents/autonomous-implementation-review"];
const need = (ok, message) => { if (!ok) throw new Error(message); };
const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const relative = (name) => typeof name === "string" && name.length > 0 && !path.isAbsolute(name) &&
  name.split('/').every((part) => part && part !== '.' && part !== '..');

function inventory(root) {
  const files = ["SKILL.md"];
  need(lstatSync(path.join(root, "SKILL.md")).isFile(), "Missing regular SKILL.md");
  function walk(dir, prefix) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      need(/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(entry.name) && !/^AGENTS\.md$/i.test(entry.name) &&
        !/\.(?:pem|key|p12|pfx)$/i.test(entry.name), "Unsafe package path");
      const name = prefix + '/' + entry.name;
      if (entry.isDirectory()) walk(path.join(dir, entry.name), name);
      else { need(entry.isFile(), "Package contains a non-regular entry"); files.push(name); }
    }
  }
  for (const dir of directories) {
    const name = path.join(root, dir);
    let info;
    try { info = lstatSync(name); } catch (error) { if (error.code === "ENOENT") continue; throw error; }
    need(info.isDirectory(), "Package support path is not a directory");
    walk(name, dir);
  }
  return files.sort();
}
function pinned(ref) {
  need(ref && path.isAbsolute(ref.file) && digest(ref.sha256), "Missing independently pinned review input");
  const bytes = readBounded(ref.file, 1024 * 1024);
  need(sha256(bytes) === ref.sha256, "Review input hash mismatch");
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}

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
      paths.every((file) => relative(file) && !file.startsWith('skills/') && !file.startsWith('openspec/changes/')) &&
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
    const removed = [], added = [];
    let oldLine = 0, newLine = 0, hunkNumber = 0;
    for (const line of diff.split('\n')) {
      if (line.startsWith('--- ') || line.startsWith('+++ ')) continue;
      const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
      if (hunk) { oldLine = Number(hunk[1]); newLine = Number(hunk[2]); hunkNumber++; continue; }
      if (line.startsWith('-')) removed.push({ line: line.slice(1), number: oldLine++, hunk: hunkNumber });
      if (line.startsWith('+')) added.push({ line: line.slice(1), number: newLine++, hunk: hunkNumber });
    }
    need(removed.length && removed.length === added.length, `Non-mechanical companion edit: ${file}`);
    const normalize = (line) => {
      const versioned = /\b(?:version|v\d|plugin|skill|bundle)\b/i.test(line);
      const counted = file.endsWith('.md') ? /\b(?:count|files|packages|skills|bundles|inventory)\b/i.test(line) :
        /^\s*assert\.(?:strictEqual|equal|deepEqual)\([^\n]*\.length\s*,\s*\d+\s*\)\s*;?\s*$/.test(line);
      let output = line;
      if (versioned) output = output.replace(/\b\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?\b/g, '<VERSION>');
      if (counted) output = file.endsWith('.md') ? output.replace(/\b\d+(?=\s+(?:files|packages|skills|bundles)\b)/gi, '<COUNT>') :
        output.replace(/(\.length\s*,\s*)\d+/, '$1<COUNT>');
      return output;
    };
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
    const matches = (line, pattern) => [...line.matchAll(pattern)].map((match) => match[1] ?? match[2] ?? match[0]);
    const substitutions = (beforeValues, afterValues, allowed) => beforeValues.length === afterValues.length &&
      beforeValues.every((value, i) => value === afterValues[i] ||
        allowed.some(([oldValue, newValue]) => oldValue === value && newValue === afterValues[i]));
    const versionPattern = /\b\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?\b/g;
    const countPattern = /\b(\d+)(?=\s+(?:files|packages|skills|bundles)\b)|\.length\s*,\s*(\d+)/gi;
    const validLine = ({ line, number, hunk }, index) => {
      const next = added[index];
      if (hunk !== next.hunk || number !== next.number || line === next.line || normalize(line) !== normalize(next.line)) return false;
      const skillsAtLine = exactAssertions.filter((entry) => entry.line === number && entry.text === line).map(({ skill }) => skill);
      return skillsAtLine.length > 0 &&
        substitutions(matches(line, versionPattern), matches(next.line, versionPattern), skillsAtLine.flatMap((skill) => versions.get(skill))) &&
        substitutions(matches(line, countPattern), matches(next.line, countPattern), skillsAtLine.map((skill) => counts.get(skill)));
    };
    need(removed.every(validLine), 'Non-mechanical companion edit: ' + file);
  }
  return true;
}
export function pythonProbe(source, env, { spawn = spawnSync } = {}) {
  const command = 'import importlib.util,sys; p=sys.argv[1]+"/tools/skills_guard.py"; s=importlib.util.spec_from_file_location("guard",p); m=importlib.util.module_from_spec(s); sys.modules[s.name]=m; s.loader.exec_module(m); print(m.SCANNER_VERSION)';
  const childEnv = { PATH: env.PATH || '/usr/bin:/bin', HOME: '/nonexistent', LC_ALL: 'C',
    PYTHONPATH: env.PYTHONPATH, HERMES_SOURCE: source, PYTHONNOUSERSITE: '1', PYTHONDONTWRITEBYTECODE: '1' };
  const result = spawn('python3', ['-B', '-c', command, source], { env: childEnv, encoding: 'utf8', timeout: 1200, maxBuffer: 65536 });
  return result.status === 0 && result.stdout.trim() === 'skills-guard-v16';
}
export function deliveryFeasibility(input, { env = process.env, probe = pythonProbe } = {}) {
  const checks = []; const add = (id, fn) => { try { const value = fn(); checks.push({ id, ok: true, ...value }); } catch (error) { checks.push({ id, ok: false, error: error.message }); } };
  const root = input.repo; const options = input.feasibility;
  add('packages', () => {
    need(path.isAbsolute(root), 'Expected an absolute repository path');
    const result = packages.map((name) => ({ path: name, files: inventory(path.join(root, name)).length, cap: 50 }));
    need(result.every((entry) => entry.files <= entry.cap), `Package file limit exceeded: ${JSON.stringify(result)}`);
    return { measurements: result };
  });
  add('scripts', () => {
    const output = execFileSync('git', ['-C', root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', '*.mjs', '*.js', '*.py'],
      { env: gitEnvironment(env), maxBuffer: 16 * 1024 * 1024 });
    const names = [...new Set(output.toString('utf8').split('\0').filter(Boolean))];
    let count = 0; const oversized = [];
    for (const name of names) {
      need(relative(name), 'Unsafe script path');
      const file = path.join(root, name); let stat;
      try { stat = lstatSync(file); } catch (error) { if (error.code === "ENOENT") continue; throw error; }
      need(stat.isFile(), `Non-regular script: ${name}`); count++;
      const cap = packages.some((pkg) => name.startsWith(pkg + "/scripts/")) ? 55000 : 65536;
      if (stat.size > cap) oversized.push({ path: name, bytes: stat.size, cap });
    }
    need(count > 0 && oversized.length === 0, `Script byte limit exceeded or no scripts: ${JSON.stringify(oversized)}`);
    return { count, capBytes: 65536, coreCapBytes: 55000, oversized };
  });
  add('reviewEstimate', () => {
    const manifest = pinned(options?.manifest); const host = pinned(options?.host);
    const maxPackets = options?.maxPackets, maxUsd = options?.maxUsd;
    need(manifest.schemaVersion === 1 && Array.isArray(manifest.packets) && manifest.packets.length > 0 &&
      manifest.packets.every((packet) => Array.isArray(packet.paths) && packet.paths.length > 0 && packet.paths.every(relative)), 'Invalid review packet inventory');
    const { proofLevel, authentication, fallbackReviewer, ...baseHost } = host ?? {};
    const config = validateDirectHost(baseHost);
    need(proofLevel === undefined || reviewProofLevels.includes(proofLevel), 'Unsupported host review proof level');
    if (authentication !== undefined) {
      need(authentication !== null && typeof authentication === 'object' && Object.getPrototypeOf(authentication) === Object.prototype,
        'Unsupported reviewer authentication binding');
      const { mode, home } = authentication;
      need((mode === 'native-home' && typeof home === 'string' && path.isAbsolute(home) && Object.keys(authentication).length === 2 ||
        mode === 'xai-api-key' && home === undefined && Object.keys(authentication).length === 1) &&
      (config.reviewer.client === 'claude' && mode === 'native-home' || config.reviewer.client === 'grok' && proofLevel === 'receipt-only' ||
        config.reviewer.client === 'agy' && mode === 'native-home' && proofLevel === 'receipt-only'),
      'Unsupported reviewer authentication binding');
    }

    if (fallbackReviewer !== undefined) {
      need(fallbackReviewer && Object.getPrototypeOf(fallbackReviewer) === Object.prototype &&
        Object.keys(fallbackReviewer).every((key) => ['client', 'model', 'reasoningEffort'].includes(key)) &&
        config.reviewer.client === 'agy' && config.reviewer.model === 'claude-opus-5-5-medium' &&
        fallbackReviewer.client === 'agy' && fallbackReviewer.model === 'gemini-4-carbon-medium' &&
        proofLevel === 'receipt-only' && authentication?.mode === 'native-home', 'Unsupported pinned reviewer fallback');
      directReviewSettings({ ...fallbackReviewer, timeoutMs: config.reviewer.timeoutMs, packetConcurrency: config.reviewer.packetConcurrency });
    }
    const packetCount = manifest.packets.length, invocations = packetCount * (fallbackReviewer ? 2 : 1);
    if (options?.budget !== undefined) {
      const budget = reviewBudget(options.budget);
      need(config.schemaVersion === 4 && maxUsd === undefined && maxPackets === undefined,
        "Review estimate differs from the versioned host bound");
      const reservedTokens = reviewTokenReservation(budget, invocations, packetCount);
      return { packetCount, invocations, budget, ...(reservedTokens === undefined ? {} : { reservedTokens }), estimateOnly: true };
    }
    need(config.schemaVersion === 3 && Number.isSafeInteger(maxPackets) && maxPackets > 0 &&
      Number.isFinite(maxUsd) && maxUsd > 0, "Missing review cost bounds");
    const estimatedUsd = invocations * host.maxBudgetUsd;
    need(invocations <= maxPackets && estimatedUsd <= maxUsd, `Review estimate exceeds cap: ${invocations} invocations, ${estimatedUsd} USD`);
    // Native Claude result streams can report cost; missing or invalid telemetry
    // still retains the applicable reservation during actual settlement.
    const costSettlement = config.reviewer.client === 'claude' ? 'reported' : 'retained-upper-bound';
    return { packetCount, ...(fallbackReviewer ? { invocations } : {}), maxPackets, estimatedUsd, maxUsd, costSettlement, estimateOnly: true };
  });
  add('hermes', () => {
    const source = env.HERMES_SOURCE, pythonPath = env.PYTHONPATH;
    need(typeof source === 'string' && path.isAbsolute(source) && typeof pythonPath === 'string' &&
      pythonPath.split(path.delimiter).includes(source), 'HERMES_SOURCE or PYTHONPATH is missing');
    const scanner = path.join(source, 'tools', 'skills_guard.py');
    need(lstatSync(scanner).isFile() && probe(source, env), 'Hermes v16 scanner or Python import is unavailable');
    return { source, pythonPath, scannerSha256: sha256(readFileSync(scanner)), baselineDiff: 'diff -u "$BASELINE_REPORT" "$CANDIDATE_REPORT"' };
  });
  return { schemaVersion: 1, ok: checks.every((check) => check.ok), checks, executionAuthorized: false, spendingAuthorized: false };
}

// A hook is opt-in and binds a single command and checkout to a separately
// retained authority. The caller still authenticates that authority.
export async function runPrePrHook(input, capture) {
  const authority = pinned(input.authority);
  need(authority.schemaVersion === 1 && authority.kind === 'pre-pr-local-hook' && authority.authorized === true &&
    typeof authority.reference === 'string' && authority.reference.trim() && authority.checkout === input.checkout &&
    authority.head === input.head && JSON.stringify(authority.argv) === JSON.stringify(input.argv) &&
    authority.timeoutMs === input.timeoutMs && /^[a-f0-9]{40}$/.test(input.head) && path.isAbsolute(input.checkout) &&
    path.isAbsolute(input.output) && separate(input.authority.file, input.checkout) && separate(input.authority.file, input.output) &&
    Array.isArray(input.argv) && input.argv.length > 0 && input.argv.every((v) => typeof v === 'string' && v && !v.includes('\0')) &&
    Number.isSafeInteger(input.timeoutMs) && input.timeoutMs > 0 && input.timeoutMs <= 3600000,
  'Missing exact pre-PR hook authority');
  const run = capture ?? (await import('./evidence-cli.mjs')).evidenceCommand;
  const result = await run('capture', { cwd: input.checkout, revision: input.head, detached: true,
    output: input.output, argv: input.argv, timeoutMs: input.timeoutMs, scope: 'pre-pr-local-hook',
    environmentScope: 'authorized-detached-checkout' });
  return { ...result, authorityReference: authority.reference };
}

import { ancestor, commit, committedDocument, goalContractContentDigest, integratedPolicyContext, planning, planningWorktree as guardedPlanningWorktree } from "./change-guard.mjs";
import { reconcileWorkspace, sourceObservation, workspacePreview } from "./change-workspace.mjs";
import { preflight } from "./delivery-status.mjs";
import { proposalInput, charterObservation, proposalFreeze } from "./operator-planning.mjs";
import { cardDisplay, narrowRestrictions, observed, privateRecords, readPlanningFeedback, recordCard, recordReply, same, sealBrief, sealedObservation, verifyShortRoles } from "./operator-records.mjs";
import { stableJson } from "./evidence-retention.mjs";
import { checkUnattendedProposalRules, stagedDecisions, verifyAdrConfig } from "./adr-guard.mjs";

export function createPlanningHelpers(inspectPolicy) {
function operatorIdentity(input, { context, policy, planDigest }, workspace) {
  need(workspace && observed(input.repositoryObservation) && input.repositoryObservation.repo === input.repo &&
    typeof input.repositoryObservation.repository === "string" && input.repositoryObservation.repository.trim(),
  "Missing verified repository identity or registered dedicated workspace");
  const contentBound = input.contentApproval === true || input.contentApproval !== false && context.proposeToFinishReady === true;
  const contentDigest = contentBound && policy.mode === "goal-first" && context.ok ?
    goalContractContentDigest(input.repo, context.plan, context.change, context.parent, context.target) : undefined;
  return { repo: input.repo, repository: input.repositoryObservation.repository, change: context.change,
    mode: policy.mode, policyRevision: policy.policyRevision, workspace: workspace.workspace,
    branch: workspace.branch, plan: context.plan, planDigest, inputs: context.inputs, ...(contentDigest ? { contentDigest } : {}) };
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
    unattended(proposal);
    const workspace = workspacePreview("prepare", { ...input, base: parent.parent });
    const briefSeal = parent.proposeToFinishReady ? sealBrief({ records: input.briefRecords, repo: input.repo,
      workspace: workspace.workspace, change: input.change, policyRevision: parent.parent,
      proposal: { verified: true, reference: input.proposal.reference, goal: proposal.goal }, brief: input.proposal.brief }) : undefined;
    return { action: "prepare-native-draft", proposal, workspace, ...(briefSeal ? { briefSeal } : {}) };
  }
  const { implementation: workspace } = reconcileWorkspace({ ...input, base: parent.parent });
  need(workspace, "Prepare and verify the registered draft workspace before native scaffolding");
  let revision;
  if (input.revision) {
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
  const { context, goal, policy } = evaluation;
  need(policy.proposeToFreeze, "Integrated plan parent has not selected short approval cards");
  const { implementation: workspace } = reconcileWorkspace({ ...input, base: context.parent });
  const identity = operatorIdentity(input, evaluation, workspace);
  need(!workspace.dirty && workspace.head === identity.plan, "Frozen checkout must be clean and at the exact plan SHA");
  need(same(guardedPlanningWorktree(workspace.workspace, identity.change, Boolean(context.lowTouch)).inputs, identity.inputs),
    "Working planning inputs differ from the complete frozen bytes");
  if (command === "approval-reply") return recordReply(input.operator, identity, workspace.head);
  const freeze = sealedObservation(input.freeze);
  need(freeze.action === "freeze-ready" && freeze.change === context.change && freeze.policyRevision === context.parent &&
    freeze.policy?.mode === policy.mode && freeze.workspace?.workspace === workspace.workspace &&
    freeze.workspace?.branch === workspace.branch && freeze.workspace?.head === (freeze.proposal?.revision?.plan ?? context.parent) &&
    freeze.proposal?.draftOnly === false && same(freeze.inputs, context.inputs) && (!context.lowTouch || same(freeze.modes, context.modes)) &&
    context.changedPaths.length > 0 && context.changedPaths.every((file) => Object.hasOwn(context.inputs, file)),
  "Frozen commit differs from the validated plan-only freeze observation");
  const summary = input.cardSummary;
  if (goal) {
    need(summary.outcome === goal.contract.outcome && same(summary.gates, goal.contract.gates) &&
      same(summary.exclusions, goal.contract.nonGoals), "Displayed summary differs from the frozen Goal Contract");
    if (summary.local) need(summary.local.budgets?.minutes <= goal.contract.budgets.minutes &&
      summary.local.budgets?.corrections <= goal.contract.budgets.corrections &&
      summary.local.stop === goal.contract.localAuthority.stop && (!summary.local.commits || goal.contract.localAuthority.commits),
    "Displayed grant exceeds the frozen Goal Contract");
  } else {
    need(observed(input.cardScope) && input.cardScope.planDigest === identity.planDigest &&
      same(input.cardScope.summary, summary), "Missing verified frozen Task-Guided scope and gate readback");
  }
  if (summary.local) verifyShortRoles(summary.local.roles, input.roleBindings);
  return command === "approval-card" ? cardDisplay(input.operator, identity, summary) :
    recordCard(input.operator, identity, summary, workspace.head, freeze.proposal?.revision?.plan);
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

export function checkedPreflight(input, policy, delegation) {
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
function requireThat(condition, message) { if (!condition) throw new Error(message); }
function blobSize(repo, oid) {
  const size = runGit(repo, 128, ["cat-file", "-s", oid]).toString("utf8").trim();
  requireThat(/^\d+$/.test(size), "Malformed Git blob size");
  return Number(size);
}
function planningBlob(repo, oid, size, file) {
  const bytes = runGit(repo, size + 1, ["cat-file", "blob", oid]);
  requireThat(bytes.length === size, `Incomplete planning input: ${file}`);
  return bytes;
}
function planningObjects(repo, ref, tree, layout, budget, custom, checkpoint) {
  const blobs = [...tree].filter(([file, entry]) => layout.includes(file) && entry.type === "blob");
  requireThat(blobs.length <= planningLimits.files, "Planning inventory file limit exceeded");
  const sizes = new Map();
  const account = (sizeFor) => {
    for (const [file, entry] of tree) {
      if (custom && entry.type === "tree" && !layout.required.includes(file)) continue;
      if (!custom && (file === layout.specs || entry.type === "tree" && file.startsWith(`${layout.specs}/`))) {
        requireThat(entry.type === "tree", "Planning specs must be a directory: " + file);
        budget.add(file, null);
      } else if (layout.includes(file)) {
        requireThat(entry.type === "blob" && ["100644", "100755"].includes(entry.mode), "Planning inputs must be regular files: " + file);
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
    requireThat(entry.type === "blob" && ["100644", "100755"].includes(entry.mode), "Contributor contract must be a regular file: " + file);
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
const fenceMark = /^( {0,3})(`{3,}|~{3,})(.*)$/;
const indentedCode = /^(?: {4,}|\t)/;
const bulletList = /^(?:[-*+]|\d{1,9}[.)])[ \t]+\[/;

// Strict task grammar excludes code and comments and rejects ambiguity.
function taskLines(source) {
  const bom = source.startsWith("\ufeff") ? "\ufeff" : "";
  source = source.slice(bom.length);
  const tasks = [];
  let fence = null;
  let comment = false;
  let offset = bom.length;
  const normalized = (source.match(/[^\n]*\n|[^\n]+$/g) ?? []).map((line) => {
    const start = offset;
    offset += line.length;
    const body = line.replace(/\r?\n$/, "");
    const eol = line.slice(body.length);
    const quote = /^(?: {0,3}> ?)*/.exec(body)[0];
    const content = body.slice(quote.length);
    if (fence) {
      const close = fenceMark.exec(content);
      if (close && close[2][0] === fence[0] && close[2].length >= fence.length && !close[3].trim()) fence = null;
      return line;
    }
    const mark = fenceMark.exec(content);
    if (mark && !(mark[2][0] === "`" && mark[3].includes("`"))) { fence = mark[2]; return line; }
    if (comment) { if (content.includes("-->")) comment = false; return line; }
    if (content.startsWith("<!--")) { comment = !content.slice(4).includes("-->"); return line; }
    requireThat(!(indentedCode.test(content) && bulletList.test(content.trimStart())), "Ambiguous indented task line; task items must start at no more than three spaces");
    const task = /^( {0,3})([-*+]|\d{1,9}[.)])([ \t]+)\[([^\]]*)\](.*)$/.exec(content);
    if (!task) return line;
    const state = task[4];
    const rest = task[5];
    if (!/^[ xX]$/.test(state)) {
      // Explicit Markdown links are ordinary list text, not task checkboxes.
      if (state.trim().length > 1 && /^[([]/.test(rest)) return line;
      throw new Error("Unknown task checkbox state");
    }
    requireThat(rest === "" || /^[ \t]/.test(rest), "Task text requires whitespace after the checkbox");
    const id = /^[ \t]+(\d+\.\d+)(?:[ \t]|$)/.exec(rest)?.[1] ?? null;
    tasks.push({ id, checked: state.toLowerCase() === "x", state, offset: start + quote.length + task[1].length + task[2].length + task[3].length + 1 });
    return `${quote}${task[1]}${task[2]}${task[3]}[ ]${rest}${eol}`;
  }).join("");
  requireThat(!fence, "Unclosed Markdown fence in task file");
  requireThat(!comment, "Unclosed HTML comment in task file");
  requireThat(tasks.length > 0, "Expected at least one real OpenSpec task");
  return { normalized: bom + normalized, complete: tasks.every(({ checked }) => checked), count: tasks.length, states: tasks };
}
function lstatOptional(file) {
  try { return lstatSync(file); }
  catch (error) { if (error.code === "ENOENT") return null; throw error; }
}

function committedDocument(repo, ref, file) {
  requireThat(safePlanningPath(file), "Invalid committed document path");
  const entry = entries(repo, ref, [file]).get(file);
  requireThat(entry?.type === "blob" && ["100644", "100755"].includes(entry.mode), `Missing or non-regular committed document: ${file}`);
  const size = blobSize(repo, entry.oid);
  requireThat(Number.isSafeInteger(size) && size >= 0 && size <= planningLimits.fileBytes, `Committed document too large: ${file}`);
  return decode(planningBlob(repo, entry.oid, size, file), `Invalid UTF-8: ${file}`);
}
function customPlanningTree(repo, ref, layout, budget) {
  const tree = entries(repo, ref, ["openspec/config.yaml", layout.directory], true);
  function visit(prefix, entry) {
    requireThat(entry?.type === "tree", `Planning directory is not regular: ${prefix}`);
    budget.add(prefix, null);
    for (const [basename, child] of entries(repo, entry.oid, [], true)) {
      budget.visit();
      requireThat(!basename.includes("/") && safePlanningPath(basename), "Unsafe Git planning tree entry");
      const file = prefix + "/" + basename;
      if (!layout.includes(file)) continue;
      requireThat(!tree.has(file), "Duplicate Git planning path");
      tree.set(file, child);
      if (child.type === "tree" && !layout.required.includes(file)) visit(file, child);
    }
  }
  visit(layout.directory, tree.get(layout.directory));
  return tree;
}

function planningWorktree(repo, change, custom = false, adrParent, unattended = false) {
  repository(repo);
  const layout = planningLayout(change, custom);
  ignoredOutputs(repo, [], ["--", layout.required[0], layout.directory]);
  const prefix = `${layout.directory}/`;
  const budget = planningBudget(custom);
  const dirs = new Map();
  const recordDirectory = (file, info) => {
    const old = dirs.get(file);
    if (old) requireThat(old.dev === info.dev && old.ino === info.ino && old.mtimeMs === info.mtimeMs &&
      old.ctimeMs === info.ctimeMs, `Planning directory changed during inventory: ${file}`);
    else dirs.set(file, info);
  };
  const inspect = (relative) => {
    let current = repo;
    const parts = relative.split("/");
    for (const [index, part] of parts.entries()) {
      current = path.join(current, part);
      const info = lstatSync(current);
      requireThat(!info.isSymbolicLink(), `Planning symlink is unsupported: ${relative}`);
      if (index < parts.length - 1) {
        requireThat(info.isDirectory(), `Planning parent must be a directory: ${relative}`);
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
    requireThat(info.isFile() && (!custom || info.nlink === 1), `Planning input must be a bounded regular file: ${file}`);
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
    requireThat(!layout.required.includes(relative), "Expected regular native planning file");
    requireThat(!custom || !lstatOptional(path.join(repo, relative, ".git")), "Nested Git repositories are unsupported planning inputs");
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
  if (custom) {
    walk(layout.directory);
  } else if (specs) {
    requireThat(specs.isDirectory(), "Planning specs must be a directory");
    walk(layout.specs);
  }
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
      requireThat(info.isFile() && info.size === before.size && info.dev === before.dev && info.ino === before.ino &&
        info.mtimeMs === before.mtimeMs && info.ctimeMs === before.ctimeMs, `Planning input changed during open: ${file}`);
      const buffer = Buffer.alloc(info.size + 1);
      let total = 0;
      while (total < buffer.length) {
        const length = readSync(descriptor, buffer, total, buffer.length - total, null);
        if (!length) break;
        total += length;
      }
      const after = fstatSync(descriptor);
      requireThat(total === info.size && after.mtimeMs === info.mtimeMs && after.ctimeMs === info.ctimeMs, `Planning input changed during read: ${file}`);
      const bytes = buffer.subarray(0, total);
      if (!custom || file === `${prefix}tasks.md`) {
        const source = decode(bytes, `Planning input is not valid UTF-8: ${file}`);
        if (file === `${prefix}tasks.md`) {
          const tasks = taskLines(source);
          taskCount = tasks.count;
          normalizedTasksSha256 = sha256(tasks.normalized);
        }
      }
      if ((adrParent && ([layout.required[0], layout.required[1], layout.design, layout.adr].includes(file) ||
          capabilitySpec(layout.specs, file))) ||
          unattended && file === layout.required[0]) {
        adrSources.set(file, decode(bytes, `Invalid UTF-8: ${file}`));
      }
      modes[file] = info.mode & 0o100 ? "100755" : "100644";
      inputs[file] = createHash("sha256").update(bytes).digest("hex");
    } finally { closeSync(descriptor); }
  }
  for (const [relative, before] of files) {
    const after = inspect(relative);
    requireThat(after.dev === before.dev && after.ino === before.ino && after.size === before.size &&
      after.mtimeMs === before.mtimeMs && after.ctimeMs === before.ctimeMs, `Planning input changed during inventory: ${relative}`);
  }
  for (const dir of dirs.keys()) recordDirectory(dir, lstatSync(dir));
  const [config, selection] = layout.required;
  if (adrParent) verifyAdrConfig(committedDocument(repo, adrParent, config), adrSources.get(config), adrSources.get(selection));
  const intentDriven = adrParent && verifyAdrInventory(layout, Object.keys(inputs), (file) => adrSources.get(file));
  if (unattended) checkUnattendedProposalRules(adrSources.get(layout.required[0]));
  if (intentDriven) {
    stagedDecisions(adrSources.get(layout.adr));
    ignoredOutputs(repo, [], ["--", "adr"]);
  }
  return { ok: true, change, ...(intentDriven ? { intentDriven } : {}), inputs, inventory: budget.totals(), taskCount, ...(custom ? { customPlanning: true, modes, normalizedTasksSha256 } : {}) };
}
return { committedDocument, customPlanningTree, taskLines, planningWorktree, planningObjects, contributorContracts };
}
