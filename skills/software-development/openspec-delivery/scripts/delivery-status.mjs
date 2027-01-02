// Deterministic read-only status from verified producer observations.
import { isUtf8 } from "node:buffer";
import { execFileSync, spawnSync } from "node:child_process";
import { lstatSync, readFileSync, readdirSync } from "node:fs";
import { validatedReviewHost } from "./agent-role-config.mjs";
import path from "node:path";
import { gitEnvironment } from "./git-environment.mjs";
import { readBounded, separate, sha256 } from "./evidence-retention.mjs";
import { reviewBudget, reviewTokenReservation } from "./low-touch-policy.mjs";

const sha = (value) => typeof value === "string" && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value);
const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const text = (value) => typeof value === "string" && value.trim().length > 0;
const changeName = (value) => typeof value === "string" && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value) && value !== "archive";
const attemptId = (value) => typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(value);
const retained = (value) => value?.verified === true && text(value.reference);

export function preflight({ live, auth, local, reviewer, reviewerSettings, relay, runtime, checkpoint, companions }, source, policy, delegation = null) {
  function matchInventory(actual, expected) {
    if (!actual || !expected || typeof actual !== "object" || typeof expected !== "object" ||
        Array.isArray(actual) || Array.isArray(expected)) return false;
    const wanted = Object.keys(expected).sort();
    return wanted.length > 0 && Object.keys(actual).length === wanted.length &&
      wanted.every((key) => digest(expected[key]) && actual[key] === expected[key]);
  }
  const direct = policy?.directReviewer === true;
  const entries = [
    ["P1", "live-target", live, () => text(live.remote) && text(live.branch) && text(live.repository) && sha(live.head) &&
      (!delegation || live.repository === delegation.repository)],
    ["P2", "repository-auth", auth, () => auth.authenticated === true && text(auth.repository) && auth.repository === live?.repository &&
      auth.requiredScopesPresent === true],
    ["P3", "local-baseline", local, () => sha(live?.head) && source && source.branch === `refs/heads/${live.branch}` &&
      source.head === live.head && source.targetHead === live.head && source.trackingHead === live.head && source.dirty === false && local.activeChangeInventoryVerified === true],
    ["P4", direct ? "reviewer-offline-preflight" : "reviewer-probe", reviewer, () => reviewer.outcome === "pass" &&
      (!direct || reviewer.transport === "direct-cli" && reviewer.packetFeasible === true &&
        reviewer.proofLevel === policy.proofLevel) && digest(reviewer.configurationSha256) &&
      reviewer.configurationSha256 === reviewer.expectedConfigurationSha256 && digest(reviewer.packageSha256) &&
      reviewer.packageSha256 === companions?.expected?.reviewer &&
      (!delegation || reviewer.configurationSha256 === delegation.configuration && reviewer.packageSha256 === delegation.inventory)],
    ["P5", direct ? "reviewer-settings" : "reviewer-relay", direct ? reviewerSettings : relay, () =>
      (direct ? reviewerSettings.ready === true && reviewerSettings.authentication === "normal-installed-client" &&
        reviewerSettings.configurationSha256 === reviewer?.configurationSha256 :
        relay.ready === true && relay.materialRetained === false &&
      relay.configurationSha256 === reviewer?.configurationSha256)],
    ["P6", "local-runtime", runtime, () => ["node", "openspec"].every((tool) => text(runtime[tool]) &&
      runtime[tool] === runtime.expected?.[tool]) && runtime.node === process.version],
    ["P7", "integrated-checkpoint", checkpoint, () => sha(checkpoint.head) && checkpoint.head === live?.head &&
      sha(policy?.policyRevision) && checkpoint.policyRevision === policy.policyRevision && checkpoint.prerequisitesVerified === true],
    ["P8", "companion-inventory", companions, () => matchInventory(companions.actual, companions.expected)],
  ];
  const items = entries.map(([id, name, value, test]) => ({
    id, name, state: !retained(value) ? "pending" : test() ? "pass" : "blocked",
    reference: retained(value) ? value.reference : null,
  }));
  const ready = items.every(({ state }) => state === "pass");
  const followUp = items.find(({ state }) => state !== "pass")?.id ?? null;
  return { schemaVersion: 1, ready, items, followUp,
    ...(direct ? { reviewerPreflight: items[3].state } :
      { reviewerProbeAuthority: items[3].state === "pass" ? "retained-probe" : "separate-grant-required" }) };
}

const reasonPattern = /^[A-Z][A-Z_]+$/;
export function deliveryStatus({ change, policy, identity, candidate, decision, attempt, handoff, finish, closure, context, failure } = {}) {
  const selected = changeName(change) ? change : null;
  const mode = selected && ["goal-first", "task-guided"].includes(policy?.mode) && sha(policy.policyRevision) ? policy.mode : null;
  const pinned = candidate?.change === selected && sha(candidate?.head) ? candidate.head : null;
  const planDigest = mode && identity?.change === selected && digest(identity.planDigest) ? identity.planDigest : null;
  const reviewed = finish?.prFixLineage?.head === pinned ? finish.prFixLineage.reviewedAncestor :
    finish?.taskCompletion?.acceptanceChild === pinned ? finish.taskCompletion.reviewedParent : pinned;
  const id = handoff?.result?.identity ?? handoff?.active?.identity;
  const boundAttempt = selected && id?.change === selected && (id.planDigest === planDigest || handoff.goalContractDigest === planDigest) &&
    (id.role === "reviewer" ? reviewed && id.candidate === reviewed : id.candidate === null) ? id.attempt : null;
  const activeAttemptId = boundAttempt === attempt?.id && attemptId(boundAttempt) ? boundAttempt : null;
  const contextHint = activeAttemptId && ["same-session", "fresh-session"].includes(context) ? context : null;

  const proofLevel = policy?.proofLevel;
  const proof = finish?.reviewProof ?? decision?.reviewProof ?? handoff?.reviewProof;
  const reviewProof = proofLevel && proof?.proofLevel === proofLevel && proof.reviewedHead === reviewed &&
    digest(proof.statusSha256) && digest(proof.reference) && text(proof.session) && typeof proof.zeroWaiver === "boolean" &&
    proof.coverage === (proofLevel === "receipt-only" ? "receipt-only" : "whole-file") ? proof : null;
  let state = selected ? "draft" : "unresolved";
  let stopPredicate = null;
  let code = selected ? "ASSESS_DRAFT" : "RESOLVE_CHANGE";
  if (selected && failure) {
    state = "blocked";
    stopPredicate = "DELIVERY_OBSERVATIONS_UNVERIFIED";
    code = "RESOLVE_STOP";
  } else if (selected && (attempt?.invalid === true || (attempt?.id && !activeAttemptId))) {
    state = "blocked";
    stopPredicate = attempt?.invalid === true || !reasonPattern.test(decision?.reason ?? "") ? "HANDOVER_UNVERIFIED" : decision.reason;
    code = stopPredicate === "HANDOVER_UNVERIFIED" ? "VERIFY_HANDOVER" : "RESOLVE_STOP";
  } else if (selected && pinned && closure?.verified === true && closure.candidateSha === pinned && closure.change === selected) {
    state = "closed";
    code = null;
  } else if (mode && planDigest) {
    if (!decision || decision.reason === "EXACT_APPROVAL_PENDING") {
      state = "approval-pending";
      stopPredicate = "EXACT_APPROVAL_PENDING";
      code = "RECORD_EXACT_APPROVAL";
    } else if (decision.reason === "EXACT_REVIEW_PENDING") {
      state = "result-review-pending";
      stopPredicate = decision.reason;
      code = "VERIFY_EXACT_RESULT_REVIEW";
    } else if (activeAttemptId && ["ORIGINAL_ATTEMPT_ACTIVE", "HUMAN_INPUT_PENDING"].includes(decision.reason) && handoff?.active) {
      state = "active";
      stopPredicate = decision.reason === "HUMAN_INPUT_PENDING" ? decision.reason : null;
      code = stopPredicate ? "WAIT_FOR_ORIGINAL_OPERATOR_INPUT" : "RESUME_BOUNDED_ATTEMPT";
    } else if (decision.action === "stop" || decision.action === "queue") {
      state = "blocked";
      stopPredicate = reasonPattern.test(decision.reason ?? "") ? decision.reason : "DELIVERY_OBSERVATIONS_UNVERIFIED";
      code = decision.reason === "LOCAL_AUTHORITY_PENDING" ? "RECORD_LOCAL_EXECUTION_GRANT" : "RESOLVE_STOP";
    } else if (decision.action === "accept-result" && reviewed === decision.head && proofLevel && reviewProof?.zeroWaiver !== true) {
      state = "blocked";
      stopPredicate = "REVIEW_PROOF_UNVERIFIED";
      code = "VERIFY_EXACT_RESULT_REVIEW";
    } else if (decision.action === "accept-result" && reviewed === decision.head) {
      state = "local-verified";
      code = "ASSESS_FINISH_READINESS";
      if (finish?.ready === true && finish.head === pinned && candidate.tasksComplete) {
        state = "finish-ready";
        code = "REQUEST_FINISH_AUTHORITY";
      } else if (finish?.predicate === "NATIVE_OUTCOME_PENDING" && finish.head === pinned) {
        code = "RECORD_NATIVE_PROGRESS";
      } else if (finish?.ready === false && finish.head === pinned) {
        state = "blocked";
        stopPredicate = reasonPattern.test(finish.predicate ?? "") ? finish.predicate : "FINISH_PRECONDITIONS_UNVERIFIED";
        code = "RESOLVE_STOP";
      }
    } else if (activeAttemptId || ["continue", "correct"].includes(decision.action)) {
      state = "active";
      code = decision.action === "correct" ? "APPLY_ROUTINE_CORRECTION" : "RESUME_BOUNDED_ATTEMPT";
    } else if (decision.action === "dispatch") {
      state = "local-ready";
      code = "START_AUTHORIZED_LOCAL_RUN";
    } else {
      state = "blocked";
      stopPredicate = "DELIVERY_OBSERVATIONS_UNVERIFIED";
      code = "RESOLVE_STOP";
    }
  }
  return { schemaVersion: 1, change: selected, mode, state, candidateSha: pinned, planDigest,
    ...(proofLevel ? { proofLevel, reviewProof } : {}),
    activeAttemptId, stopPredicate, contextHint, recommendedNextAction: code ? { code, subject: selected } : null };
}

const directories = ["assets", "examples", "references", "scripts", "templates"];
// Installed skills have no repository files. The feasibility tests verify these portable bounds.
const packageFileMax = 150;
const packageFileWarn = 46;
const coreScriptWarnBytes = 50_000;
const coreScriptMaxBytes = 120_000;
const scriptLineWarn = 900;
const packages = ["skills/software-development/openspec-delivery", "skills/autonomous-ai-agents/autonomous-implementation-review"];
const need = (ok, message) => { if (!ok) throw new Error(message); };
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

export function pythonProbe(source, env, { spawn = spawnSync } = {}) {
  const command = 'import importlib.util,sys; p=sys.argv[1]+"/tools/skills_guard.py"; s=importlib.util.spec_from_file_location("guard",p); m=importlib.util.module_from_spec(s); sys.modules[s.name]=m; s.loader.exec_module(m); print(m.SCANNER_VERSION)';
  const childEnv = { PATH: env.PATH || '/usr/bin:/bin', HOME: '/nonexistent', LC_ALL: 'C',
    PYTHONPATH: env.PYTHONPATH, HERMES_SOURCE: source, PYTHONNOUSERSITE: '1', PYTHONDONTWRITEBYTECODE: '1' };
  const result = spawn('python3', ['-B', '-c', command, source], { env: childEnv, encoding: 'utf8', timeout: 1200, maxBuffer: 65536 });
  return result.status === 0 && result.stdout.trim() === 'skills-guard-v16';
}
export function deliveryFeasibility(input, { env = process.env, probe = pythonProbe, readScript = readBounded } = {}) {
  const checks = []; const add = (id, fn) => { try { const value = fn(); checks.push({ id, ok: true, ...value }); } catch (error) { checks.push({ id, ok: false, error: error.message }); } };
  const root = input.repo; const options = input.feasibility;
  const scriptNames = new Set();
  add('packages', () => {
    need(path.isAbsolute(root), 'Expected an absolute repository path');
    const result = packages.map(name => {
      const files = inventory(path.join(root, name));
      for (const file of files) {
        if (/(?:^|\/)scripts\//.test(file)) scriptNames.add(name + '/' + file);
      }
      return { path: name, files: files.length, cap: packageFileMax };
    });
    need(result.every((entry) => entry.files <= entry.cap), `Package file limit exceeded: ${JSON.stringify(result)}`);
    const warnings = result.filter(entry => entry.files >= packageFileWarn).map(({ path, files }) => ({
      path, files, threshold: packageFileWarn, kind: 'skill-files',
      recommendation: 'Consider splitting the skill by domain.' }));
    return { packageFileWarn, measurements: result, warnings };
  });
  add('scripts', () => {
    const output = execFileSync('git', ['-C', root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--',
      ':(glob)skills/**/scripts/**',
      '*.mjs', '*.cjs', '*.js', '*.mts', '*.cts', '*.ts', '*.tsx', '*.jsx', '*.py', '*.sh', '*.ps1', '*.rb', '*.cmd', '*.bat'],
      { env: gitEnvironment(env), maxBuffer: 16 * 1024 * 1024 });
    for (const name of output.toString('utf8').split('\0')) if (name) scriptNames.add(name);
    let count = 0; const oversized = []; const warnings = [];
    for (const name of scriptNames) {
      need(relative(name), 'Unsafe script path');
      const file = path.join(root, name); let stat;
      try { stat = lstatSync(file); } catch (error) { if (error.code === "ENOENT") continue; throw error; }
      need(stat.isFile(), `Non-regular script: ${name}`); count++;
      const cap = coreScriptMaxBytes;
      if (stat.size > cap) {
        oversized.push({ path: name, bytes: stat.size, cap });
        continue;
      }
      if (stat.size >= coreScriptWarnBytes) warnings.push({ path: name, bytes: stat.size, threshold: coreScriptWarnBytes,
        kind: 'script-bytes', recommendation: 'Consider splitting the script by domain.' });
      if (/\.(?:[cm]?js|[cm]?ts|jsx|tsx|py|sh|ps1|rb|cmd|bat)$/i.test(name)) {
        const bytes = readScript(file, cap);
        if (bytes.includes(0) || !isUtf8(bytes)) continue;
        const source = bytes.toString('utf8');
        const lines = source ? source.split(/\r\n?|\n/).length - Number(/[\r\n]$/.test(source)) : 0;
        if (lines > scriptLineWarn) warnings.push({ path: name, lines, threshold: scriptLineWarn, kind: 'script-lines',
          recommendation: 'Consider splitting the script by domain.' });
      }
    }
    need(count > 0 && oversized.length === 0, `Script byte limit exceeded or no scripts: ${JSON.stringify(oversized)}`);
    return { count, capBytes: coreScriptMaxBytes, coreCapBytes: coreScriptMaxBytes,
      warningBytes: coreScriptWarnBytes, scriptLineWarn, warnings, oversized };
  });
  add('reviewEstimate', () => {
    const manifest = pinned(options?.manifest); const host = pinned(options?.host);
    const maxPackets = options?.maxPackets, maxUsd = options?.maxUsd;
    need(manifest.schemaVersion === 1 && Array.isArray(manifest.packets) && manifest.packets.length > 0 &&
      manifest.packets.every((packet) => Array.isArray(packet.paths) && packet.paths.length > 0 && packet.paths.every(relative)), 'Invalid review packet inventory');
    const config = validatedReviewHost(host);
    const { fallbackReviewer, secondOpinionReviewer, apiKeyFailover } = config;
    const packetCount = manifest.packets.length, invocations = packetCount * (fallbackReviewer || secondOpinionReviewer ? 2 : 1);
    if (options?.budget !== undefined) {
      const budget = reviewBudget(options.budget);
      need(config.schemaVersion === 4 && maxUsd === undefined && maxPackets === undefined,
        "Review estimate differs from the versioned host bound");
      const reservedTokens = reviewTokenReservation(budget, invocations, packetCount);
      const exposure = apiKeyFailover && Math.min(packetCount * Math.round(apiKeyFailover.maxBudgetUsd * 1e6),
        Math.round(apiKeyFailover.maxRunUsd * 1e6), Math.round(apiKeyFailover.maxChangeUsd * 1e6));
      return { packetCount, invocations: invocations + (apiKeyFailover ? packetCount : 0),
        ...(apiKeyFailover && { estimatedFailoverUsd: exposure / 1e6 }), budget, ...(reservedTokens === undefined ? {} : { reservedTokens }), estimateOnly: true };
    }
    need(config.schemaVersion === 3 && Number.isSafeInteger(maxPackets) && maxPackets > 0 &&
      Number.isFinite(maxUsd) && maxUsd > 0, "Missing review cost bounds");
    const estimatedUsd = invocations * host.maxBudgetUsd;
    need(invocations <= maxPackets && estimatedUsd <= maxUsd, `Review estimate exceeds cap: ${invocations} invocations, ${estimatedUsd} USD`);
    // Native Claude result streams can report cost; missing or invalid telemetry
    // still retains the applicable reservation during actual settlement.
    const costSettlement = config.reviewer.client === 'claude' ? 'reported' : 'retained-upper-bound';
    return { packetCount, ...(fallbackReviewer || secondOpinionReviewer ? { invocations } : {}), maxPackets, estimatedUsd, maxUsd, costSettlement, estimateOnly: true };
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

export function closeoutStatus(change, closeout) {
  const id = closeout.identity;
  const next = !["closed", "sync-assessment"].includes(closeout.action) || closeout.sync && closeout.sync.action !== "sync-verified";
  return { ...deliveryStatus({ change }), state: closeout.archiveAccepted ?
    ((closeout.cleanupAction ?? closeout.action) === "closed" ? "closed" : "cleanup-pending") : "protected-closeout",
    mode: id?.mode ?? null, candidateSha: id?.candidate ?? null, planDigest: id?.planDigest ?? null,
    ...(closeout.proofLevel ? { proofLevel: closeout.proofLevel, reviewProof: closeout.reviewProof,
      closureReviewProof: closeout.closureReviewProof ?? null } : {}),
    stopPredicate: closeout.reason ?? closeout.sync?.reason ?? null,
    recommendedNextAction: next ? { code: "PROTECTED_CLOSEOUT_NEXT", subject: change } : null };
}

export function proposalStatus(change, result) {
  const base = deliveryStatus({ change });
  if (result.conditions) base.conditions = result.conditions;
  if (result.policy) base.mode = result.policy.mode;
  if (result.policy?.proofLevel) {
    base.proofLevel = result.policy.proofLevel;
    base.reviewProof = result.charter?.reviewProof ?? result.reviewProof ?? null;
  }
  if (result.reason) base.stopPredicate = /^[A-Z_]+$/.test(result.reason) ? result.reason : "PLANNING_CONVERGENCE_STOPPED";
  return base;
}

// Normalize GitHub observations without performing any requests.
export const watchSha = (value) => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
export const incompleteCheckRollup = 'Incomplete check-run rollup';
export function rollupSnapshot(items) {
  need(Array.isArray(items) && items.every((item) => item?.__typename === 'CheckRun' ||
    item?.__typename === 'StatusContext'), 'Missing or invalid check rollup');
  return items.map((item) => JSON.stringify(item.__typename === 'CheckRun'
    ? ['CheckRun', item.name, item.detailsUrl || null, item.status, item.conclusion || null]
    : ['StatusContext', item.context, item.targetUrl || null, item.state])).sort();
}

export function runSnapshot(runs) {
  return runs.map((run) => JSON.stringify([run.id, run.head_sha, run.name, run.details_url || null,
    run.status, run.conclusion, run.started_at, run.completed_at])).sort();
}

const validRunIdentity = (run, head) => run?.head_sha === head && Number.isSafeInteger(run.id) && run.id > 0;

export function parseCheckRuns(stdout, head, verifyIdentity) {
  const pages = stdout.trim().split('\n').map((line) => JSON.parse(line));
  need(pages.length > 0 && pages.every((page) => Array.isArray(page.check_runs) &&
    Number.isSafeInteger(page.total_count) && page.total_count === pages[0].total_count), 'Incomplete check-run readback');
  const runs = pages.flatMap((page) => page.check_runs);
  need(runs.length === pages[0].total_count, 'Incomplete check-run pagination');
  if (verifyIdentity) {
    need(runs.every((item) => validRunIdentity(item, head)) &&
      new Set(runs.map((item) => item.id)).size === runs.length, 'Ambiguous or stale check-run readback');
  }
  return runs;
}

const checkState = (item) => {
  if (item.__typename === 'StatusContext') return ({ SUCCESS: 'success', FAILURE: 'failure', ERROR: 'failure', PENDING: 'pending', EXPECTED: 'pending' })[item.state];
  if (item.__typename !== 'CheckRun') return undefined;
  if (item.status !== 'COMPLETED') return ['QUEUED', 'IN_PROGRESS', 'PENDING', 'WAITING', 'REQUESTED'].includes(item.status) ? 'pending' : undefined;
  return ({ SUCCESS: 'success', SKIPPED: 'skipped', NEUTRAL: 'skipped', FAILURE: 'failure', CANCELLED: 'failure', TIMED_OUT: 'failure', ACTION_REQUIRED: 'failure', STARTUP_FAILURE: 'failure', STALE: 'failure' })[item.conclusion];
};

export function checkRollup(value, head) {
  need(Array.isArray(value.statusCheckRollup), 'Missing check rollup');
  const checks = value.statusCheckRollup.map(checkState);
  if (head !== undefined && value.headRefOid !== head) return { head: value.headRefOid, checks };
  return { head: value.headRefOid, checks, checkRunCount: value.statusCheckRollup.filter(isCheckRun).length };
}

const isCheckRun = (item) => item.__typename === 'CheckRun';

export function reconcileCheckRuns(value, observation, runs, settleAll) {
  const { checkRunCount } = observation;
  const checks = observation.checks.slice();
  const namedChecks = value.statusCheckRollup.map((item, index) => ({ name: item.name ?? item.context, state: checks[index],
    ...(item.detailsUrl ? { detailsUrl: item.detailsUrl } : {}) }));
  const duplicates = namedChecks.filter((item) => namedChecks.filter((other) => other.name === item.name).length > 1);
  const verifiedRollup = value.statusCheckRollup.slice();
  if (settleAll || checkRunCount) {
    let incompleteRollup = runs.length !== checkRunCount;
    need(settleAll || !incompleteRollup, incompleteCheckRollup);
    const identified = new Set();
    for (const check of settleAll ? namedChecks.filter((_check, i) => isCheckRun(verifiedRollup[i])) : duplicates) {
      const matches = runs.filter((run) => run.name === check.name &&
        (check.detailsUrl ? run.details_url === check.detailsUrl : settleAll));
      if (settleAll && matches.length === 0) {
        incompleteRollup = true;
        continue;
      }
      need(matches.length === 1 && validRunIdentity(matches[0], value.headRefOid) && !identified.has(matches[0].id),
        'Ambiguous or stale check-run readback');
      if (settleAll) {
        const index = namedChecks.indexOf(check);
        const run = matches[0];
        verifiedRollup[index] = { ...verifiedRollup[index],
          status: run.status?.toUpperCase(), conclusion: run.conclusion?.toUpperCase() };
        checks[index] = check.state = checkState(verifiedRollup[index]);
      }
      identified.add(matches[0].id);
      check.head = matches[0].head_sha;
      check.runId = String(matches[0].id);
    }
    if (incompleteRollup) return { incompleteRollup, checks };
  }
  return { checks, namedChecks, verifiedRollup };
}

export function reviewThreadPage(stdout, previousIds, cursor) {
  const seen = new Set(previousIds);
  const unresolvedThreads = [];
  const data = JSON.parse(stdout);
  const threads = data.data?.repository?.pullRequest?.reviewThreads;
  need(!data.errors && Array.isArray(threads?.nodes) && typeof threads.pageInfo?.hasNextPage === 'boolean', 'Incomplete review-thread readback');
  for (const thread of threads.nodes) {
    need(typeof thread.id === 'string' && !seen.has(thread.id) && typeof thread.isResolved === 'boolean' &&
      typeof thread.isOutdated === 'boolean' && Array.isArray(thread.comments?.nodes) && thread.comments.pageInfo?.hasNextPage === false,
      'Incomplete review-thread data');
    seen.add(thread.id);
    if (!thread.isResolved) {
      need(thread.comments.nodes.length > 0 && thread.comments.nodes.every((comment) => typeof comment.url === 'string' &&
        (comment.commit === null || watchSha(comment.commit?.oid))), 'Incomplete review-thread comments');
      unresolvedThreads.push({ id: thread.id, path: thread.path, line: thread.line, isOutdated: thread.isOutdated,
        url: thread.comments.nodes[0].url, commitOid: thread.comments.nodes[0].commit?.oid ?? null,
        comments: thread.comments.nodes.map((comment) => ({ url: comment.url, commitOid: comment.commit?.oid ?? null })) });
    }
  }
  if (threads.pageInfo.hasNextPage) {
    need(typeof threads.pageInfo.endCursor === 'string' && threads.pageInfo.endCursor && threads.pageInfo.endCursor !== cursor, 'Invalid review-thread cursor');
  }
  return { seen, unresolvedThreads, cursor: threads.pageInfo.hasNextPage ? threads.pageInfo.endCursor : null };
}
