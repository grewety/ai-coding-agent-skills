#!/usr/bin/env node
import { spawn, execFile, execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs, promisify } from "node:util";
import { createRepresentation, verifyRepresentation, assertCloseoutReadbacks, maxInput, maxCommands, maxStream,
  readBounded, readJson, scopedPath, separate, sha256, stableJson, verifyCapture, verifyGateRun, verifyGateBundle } from "./evidence-retention.mjs";
export { sha256 } from "./evidence-retention.mjs";
import os from "node:os";
import { candidate, checkoutObservation, standaloneCheckoutObservation, proveTaskCompletion } from "./change-guard.mjs";
import { gitEnvironment } from "./git-environment.mjs";
import { safePlanningPath } from "./planning-inventory.mjs";
import { recordsPath, renameRecordsFile, requireLongPaths, scratchQuarantine } from "./agent-configuration.mjs";
import { repositoryRecords } from "./records-maintenance.mjs";

const need = (condition, message) => { if (!condition) throw new Error(message); };
const requireThat = (condition, message) => { if (!condition) throw new Error(message); };
const sha = (value) => typeof value === "string" && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value);
const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const text = (value) => typeof value === "string" && value.trim().length > 0;
const noNul = (value) => typeof value === "string" && !value.includes("\0");
// Host-private paths are not portable gate evidence and can disclose profile state.
function privateGatePath(arg, previous) {
  const selector = arg.replace(/^--[\w-]+[=:]/, "");
  const inlineCode = previous === "-e" || previous === "--eval";
  if (/file:\/\//i.test(arg) || /(?:^|[=:+,\s"'])file:/i.test(arg) || /^-[A-Za-z]+file:/i.test(arg)) return true;
  const networkUrl = /^(?:https?|ssh):\/\//i.test(selector);
  const nonportable = /^(?:[A-Za-z]:|[\\/])|(?:^|[\\/])\.\.(?:[\\/]|$)/;
  return !inlineCode && !networkUrl && nonportable.test(selector) ||
    /(?:^|[=:\s"'])(?:\/(?!\/)[^\s"']+|[A-Za-z]:[\\/]|\\\\|\.\.[\\/])|^-[A-Za-z]+\//.test(arg);
}
function portableGateCommands(commands) {
  requireThat(commands.every(({ argv }) => Array.isArray(argv) && argv.every((arg, index) => typeof arg === "string" &&
    (index === 0 ? !/(?:^|[=\s"'])(?:\/(?:home|Users|root|tmp|private|mnt|var\/tmp|var\/folders)\/|[A-Za-z]:[\\/](?:Users|Documents and Settings)[\\/]|\\\\)/i.test(arg) : !privateGatePath(arg, argv[index - 1])))),
    "Gate command contains a private absolute host path or escaping selector. Use repository-relative paths such as tests/fixture.json.");
}

function portableGeneratedPaths(repo, generated) {
  requireThat(Array.isArray(generated) && generated.every(safePlanningPath) &&
    new Set(generated).size === generated.length, "Generated selectors must use repository-relative paths such as dist/report.json");
  if (!repo) return;
  for (const relative of generated) {
    let current = repo;
    for (const part of relative.split("/")) {
      current = path.join(current, part);
      const info = lstatSync(current, { throwIfNoEntry: false });
      if (!info) break;
      requireThat(!info.isSymbolicLink() && realpathSync(current) === current,
        "Generated selector traverses an unsafe link");
    }
  }
}
const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

const runFile = promisify(execFile);
const watchSha = (value) => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);

const watchStates = new Set(["pending", "success", "failure", "skipped"]);

function selectChecks(named, head, requiredChecks, all) {
  if (!Array.isArray(named) || !named.length || named.some((check) => !check || !text(check.name))) return null;
  const grouped = Map.groupBy(named, (check) => check.name);
  if (requiredChecks.some((name) => !grouped.has(name))) return null;
  const selected = requiredChecks.flatMap((name) => grouped.get(name));
  const checked = all ? named : selected;
  if (checked.some((check) => !watchStates.has(check.state) || (check.head !== undefined && check.head !== head))) return null;
  for (const matches of all ? grouped.values() : Map.groupBy(selected, (check) => check.name).values()) {
    if (matches.length < 2) continue;
    const identities = matches.map((check) => check.detailsUrl || check.runId);
    if (matches.some((check) => check.head !== head) || !identities.every(text) ||
      new Set(identities).size !== matches.length) return null;
  }
  return selected;
}

// This observes an already existing PR. It never starts checks or changes remote state.
export async function watchPullRequest(input, { observe = observePullRequest, now = Date.now,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) } = {}) {
  const { repository, number, head, timeoutMs, intervalMs, settleAll = false, requiredChecks } = input;
  need(typeof settleAll === "boolean" && (requiredChecks === undefined ? !settleAll :
    Array.isArray(requiredChecks) && requiredChecks.length > 0 && requiredChecks.every(text) &&
    new Set(requiredChecks).size === requiredChecks.length), "Invalid required checks");
  need(typeof repository === "string" && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository) &&
    Number.isSafeInteger(number) && number > 0 && watchSha(head), "Invalid PR identity");
  need(Number.isSafeInteger(timeoutMs) && timeoutMs > 0 && timeoutMs <= 600000 &&
    Number.isSafeInteger(intervalMs) && intervalMs >= 1000 && intervalMs <= 60000, "Invalid finite watch bounds");
  const deadline = now() + timeoutMs;
  let observations = 0;
  let last;
  const report = (state, details) => ({ schemaVersion: 1, state, repository, number, head, observations, ...details });
  const wait = async () => {
    const delay = Math.min(intervalMs, deadline - now());
    if (delay > 0) await sleep(delay);
  };
  for (;;) {
    const remaining = deadline - now();
    if (remaining <= 0) return report("timeout", last);
    let result;
    try {
      result = await observe({ repository, number, timeoutMs: Math.min(remaining, 30000), ...(settleAll && { settleAll }) });
    } catch (error) {
      return now() >= deadline ? report("timeout", last) : report("unverified", { detail: String(error.message) });
    }
    observations++;
    if (now() >= deadline) return report("timeout", last);
    if (!result || !watchSha(result.head) || !Array.isArray(result.checks)) return report("unverified");
    if (result.head !== head) return report("changed-head", { observedHead: result.head });
    if (!["OPEN", "CLOSED", "MERGED"].includes(result.prState)) return report("unverified");
    if (result.prState !== "OPEN") return report("closed", { prState: result.prState });
    if (settleAll && result.checksChanged === true) {
      last = undefined;
      await wait();
      continue;
    }

    const threads = result.reviewThreads;
    if (settleAll && (!threads || !Number.isSafeInteger(threads.totalUnresolved) ||
        !Array.isArray(threads.unresolvedThreads) || threads.totalUnresolved !== threads.unresolvedThreads.length))
      return report("unverified", { detail: "Review threads unavailable" });
    if (!settleAll && threads?.totalUnresolved > 0) return report("unresolved-threads", { reviewThreads: threads });
    const required = requiredChecks ? selectChecks(result.namedChecks, head, requiredChecks, settleAll) : null;
    if (requiredChecks && !required) return report("unverified", { detail: "Check missing or ambiguous" });
    const states = required ? required.map((check) => check.state) : result.checks;
    if (settleAll) {
      if (result.namedChecks.length !== result.checks.length) return report("unverified");
      last = { mergeStateStatus: result.mergeStateStatus ?? null, checks: result.namedChecks,
        unresolvedThreads: threads.unresolvedThreads, reviewThreads: threads };
      if (last.checks.every((check) => check.state !== "pending")) {
        if (threads.totalUnresolved) return report("unresolved-threads", last);
        return report(states.some((state) => state === "failure" || state === "skipped") ||
          last.checks.some((check) => check.state === "failure") ? "failure" : "complete", last);
      }
    } else {
      if (!states.length || states.some((state) => !watchStates.has(state))) return report("unverified");
      if (states.includes("failure") || required && states.includes("skipped")) return report("failure");
      if (states.every((state) => state === "success")) return report("complete", threads && { reviewThreads: threads });
    }
    await wait();
  }
}

async function readCheckRuns(repository, head, run) {
  need(watchSha(head), 'Missing check head');
  const response = await run('gh', ['api', '--paginate', '--jq', '{total_count, check_runs} | @json',
    `repos/${repository}/commits/${head}/check-runs?per_page=100`],
  { maxBuffer: 4 * 1024 * 1024, windowsHide: true });
  const pages = response.stdout.trim().split('\n').map((line) => JSON.parse(line));
  need(pages.length > 0 && pages.every((page) => Array.isArray(page.check_runs) &&
    Number.isSafeInteger(page.total_count) && page.total_count === pages[0].total_count), 'Incomplete check-run readback');
  const runs = pages.flatMap((page) => page.check_runs);
  need(runs.length === pages[0].total_count, 'Incomplete check-run pagination');
  return runs;
}

function rollupSnapshot(items) {
  need(Array.isArray(items) && items.every((item) => item?.__typename === 'CheckRun' ||
    item?.__typename === 'StatusContext'), 'Missing or invalid check rollup');
  return items.map((item) => JSON.stringify(item.__typename === 'CheckRun'
    ? ['CheckRun', item.name, item.detailsUrl || null, item.status, item.conclusion || null]
    : ['StatusContext', item.context, item.targetUrl || null, item.state])).sort();
}

function runSnapshot(runs) {
  return runs.map((run) => JSON.stringify([run.id, run.head_sha, run.name, run.details_url || null,
    run.status, run.conclusion, run.started_at, run.completed_at])).sort();
}

export async function observePullRequest({ repository, number, timeoutMs, settleAll = false }, run = runFile) {
  const deadline = Date.now() + timeoutMs;
  const boundedRun = (command, args, options) => {
    const timeout = deadline - Date.now();
    need(timeout > 0, 'PR observation deadline expired');
    return run(command, args, { ...options, timeout });
  };
  const fields = 'headRefOid,state,statusCheckRollup' + (settleAll ? ',mergeStateStatus' : '');
  const pr = ['pr', 'view', String(number), '--repo', repository, '--json'];
  const viewOptions = { maxBuffer: 1024 * 1024, windowsHide: true };
  const { stdout } = await boundedRun('gh', [...pr, fields], viewOptions);
  const value = JSON.parse(stdout);
  need(Array.isArray(value.statusCheckRollup), 'Missing check rollup');
  const checkState = (item) => {
    if (item.__typename === 'StatusContext') return ({ SUCCESS: 'success', FAILURE: 'failure', ERROR: 'failure', PENDING: 'pending', EXPECTED: 'pending' })[item.state];
    if (item.__typename !== 'CheckRun') return undefined;
    if (item.status !== 'COMPLETED') return ['QUEUED', 'IN_PROGRESS', 'PENDING', 'WAITING', 'REQUESTED'].includes(item.status) ? 'pending' : undefined;
    return ({ SUCCESS: 'success', SKIPPED: 'skipped', NEUTRAL: 'skipped', FAILURE: 'failure', CANCELLED: 'failure', TIMED_OUT: 'failure', ACTION_REQUIRED: 'failure', STARTUP_FAILURE: 'failure', STALE: 'failure' })[item.conclusion];
  };
  const checks = value.statusCheckRollup.map(checkState);
  const namedChecks = value.statusCheckRollup.map((item, index) => ({ name: item.name ?? item.context, state: checks[index],
    ...(item.detailsUrl ? { detailsUrl: item.detailsUrl } : {}) }));
  const duplicates = namedChecks.filter((item) => namedChecks.filter((other) => other.name === item.name).length > 1);
  const isCheckRun = (item) => item.__typename === 'CheckRun';
  const verifiedRollup = value.statusCheckRollup.slice();
  const checkRunCount = verifiedRollup.filter(isCheckRun).length;
  const runs = settleAll || checkRunCount ? await readCheckRuns(repository, value.headRefOid, boundedRun) : [];
  if (settleAll || checkRunCount) {
    need(runs.length === checkRunCount, 'Incomplete check-run rollup');
    const identified = new Set();
    for (const check of settleAll ? namedChecks.filter((_check, i) => value.statusCheckRollup[i].__typename === 'CheckRun') : duplicates) {
      const matches = runs.filter((run) => run.name === check.name &&
        (check.detailsUrl ? run.details_url === check.detailsUrl : settleAll));
      need(matches.length === 1 && matches[0].head_sha === value.headRefOid &&
        Number.isSafeInteger(matches[0].id) && matches[0].id > 0 && !identified.has(matches[0].id),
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
  }
  const reviewThreads = await readReviewThreads(repository, number, timeoutMs, boundedRun);
  if (settleAll) {
    const confirmed = JSON.parse((await boundedRun('gh', [...pr, fields], viewOptions)).stdout);
    if (confirmed.headRefOid !== value.headRefOid || confirmed.state !== 'OPEN') {
      return { head: confirmed.headRefOid, prState: confirmed.state, checks };
    }
    need(typeof confirmed.mergeStateStatus === 'string' && confirmed.mergeStateStatus.length > 0,
      'Missing merge state observation');
    // The rollup can lag the REST inventory, and a rerun can reuse a details
    // URL. Require the final rollup to agree on states and recheck REST run IDs.
    if (stableJson(rollupSnapshot(confirmed.statusCheckRollup)) !== stableJson(rollupSnapshot(verifiedRollup)) ||
        stableJson(runSnapshot(await readCheckRuns(repository, value.headRefOid, boundedRun))) !== stableJson(runSnapshot(runs))) {
      return { head: value.headRefOid, prState: value.state, checks, checksChanged: true };
    }
    value.mergeStateStatus = confirmed.mergeStateStatus;
  }
  return { head: value.headRefOid, prState: value.state, checks, namedChecks, reviewThreads,
    ...(settleAll && { mergeStateStatus: value.mergeStateStatus }) };
}

async function readReviewThreads(repository, number, timeoutMs, run) {
  const [owner, name] = repository.split('/');
  const query = 'query($owner:String!,$name:String!,$number:Int!,$cursor:String){repository(owner:$owner,name:$name){pullRequest(number:$number){reviewThreads(first:100,after:$cursor){nodes{id isResolved isOutdated path line comments(first:100){nodes{url commit{oid}} pageInfo{hasNextPage}}} pageInfo{hasNextPage endCursor}}}}}';
  const unresolvedThreads = [], seen = new Set(); let cursor = null;
  for (let page = 0; page < 100; page++) {
    const args = ['api', 'graphql', '-f', `query=${query}`, '-f', `owner=${owner}`, '-f', `name=${name}`, '-F', `number=${number}`];
    if (cursor !== null) args.push('-f', `cursor=${cursor}`);
    const { stdout } = await run('gh', args, { timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024, windowsHide: true });
    const data = JSON.parse(stdout); const threads = data.data?.repository?.pullRequest?.reviewThreads;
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
    if (!threads.pageInfo.hasNextPage) return { totalUnresolved: unresolvedThreads.length, unresolvedThreads };
    need(typeof threads.pageInfo.endCursor === 'string' && threads.pageInfo.endCursor && threads.pageInfo.endCursor !== cursor, 'Invalid review-thread cursor');
    cursor = threads.pageInfo.endCursor;
  }
  throw new Error('Review-thread pagination limit exceeded');
}

const hash = value => sha256(stableJson(value));
const git = (cwd, ...args) => execFileSync('git', args, { cwd, env: gitEnvironment(process.env), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const seal = payload => ({ ...payload, wrapperSha256: hash(payload) });

// Every command gets its own clone and scratch home. This isolates filesystem
// output; it is not an OS sandbox or evidence of network/process containment.
function snapshot(repo, head, root, index) {
  const dir = path.join(root, `gate-${index}`);
  const home = path.join(root, `home-${index}`);
  mkdirSync(home, { mode: 0o700 });
  requireLongPaths(() => {
    try { return git(repo, "config", "--type=bool", "--get", "core.longpaths"); }
    catch { return null; }
  });
  git(root, 'clone', '--quiet', '--no-hardlinks', '--', repo, dir);
  if (process.platform !== "win32") chmodSync(dir, 0o700);
  else git(dir, "config", "core.longpaths", "true");
  git(dir, 'checkout', '--quiet', '--detach', head);
  standaloneCheckoutObservation(dir, head);
  const initial = checkoutObservation(dir, head, { detached: true });
  return { dir, home, initial };
}

export async function captureGateBundle(request, { prepareSnapshot = snapshot } = {}) {
  const { repo, head, gates, generated = [], execution = 'parallel' } = request;
  scopedPath(repo);
  portableGeneratedPaths(null, generated);
  need(sha(head) && ['parallel', 'sequential'].includes(execution) &&
    Array.isArray(gates) && gates.length > 0 && gates.length <= maxCommands &&
    gates.every(g => Array.isArray(g.argv) && g.argv.length && g.argv.every(a => typeof a === 'string' && !a.includes('\0')) &&
      Number.isSafeInteger(g.timeoutMs) && g.timeoutMs > 0 && g.timeoutMs <= 3600000), 'Invalid gate capture request');
  portableGateCommands(gates);
  const layout = request.change && repositoryRecords(request);
  const output = gateOutput(request, layout, "gate-bundle", repo);
  const tree = git(repo, 'rev-parse', `${head}^{tree}`);
  let identity = null;
  if (request.plan !== undefined) {
    const checked = candidate({ ...request, 'expect-plan': request.planDigest }, false);
    need(checked.tree === tree, 'Candidate tree mismatch');
    identity = { implementation: repo, change: request.change, plan: request.plan, planDigest: checked.planDigest, mode: request.mode ?? 'task-guided' };
  }
  need(git(repo, 'rev-parse', `${head}^{commit}`) === head, 'Revision must be an exact commit SHA');
  const root = layout ? gateScratch(layout, request.change) : realpathSync(mkdtempSync(path.join(os.tmpdir(), 'delivery-gates-')));
  let mode = execution;
  let snapshots = [];
  try {
    if (mode === 'parallel') {
      try { snapshots = gates.map((_, i) => prepareSnapshot(repo, head, root, i)); }
      catch (error) {
        if (layout) {
          const failure = seal({ schemaVersion: 1, kind: "rejected-gate-bundle", head, tree, identity,
            execution: mode, gates, reason: error.message });
          return await retainGate(output, failure, false, layout, request.change, root);
        }
        // Discard every prepared legacy tree before attempting the complete sequential route.
        rmSync(root, { recursive: true, force: true });
        mkdirSync(root, { mode: 0o700 });
        mode = 'sequential'; snapshots = [];
      }
    }
    const run = async (spec, i) => {
      let snap, record;
      try {
        snap = snapshots[i] ?? snapshot(repo, head, root, i);
        need(snap.initial.tree === tree, 'Snapshot tree mismatch');
        portableGeneratedPaths(snap.dir, generated);
        const env = gateEnvironment(snap.home);
        record = await captureCommand({ ...spec, cwd: snap.dir, revision: head, scope: 'gate', environmentScope: 'isolated-snapshot', env });
        const final = checkoutObservation(snap.dir, head, { detached: true, generated });
        return { checkout: snap.dir, initial: snap.initial, final, record };
      } catch (error) { return { checkout: snap?.dir ?? null, initial: snap?.initial ?? null, final: null, record: record ?? null, error: error.message }; }
    };
    const results = mode === 'parallel' ? await Promise.all(gates.map(run)) : [];
    if (mode === 'sequential') for (let i = 0; i < gates.length; i++) results.push(await run(gates[i], i));
    // Recheck every tree after all parallel commands settle, not only on each exit.
    if (mode === 'parallel') for (let i = 0; i < results.length; i++) {
      try { results[i].final = checkoutObservation(snapshots[i].dir, head, { detached: true, generated }); }
      catch (error) { results[i].final = null; results[i].error = error.message; }
    }
    const bundle = seal({ schemaVersion: 1, kind: 'exact-gate-bundle', head, tree, identity, generated, execution: mode, gates, results,
      ...(request.securityBaselineDisposition ? { securityBaselineDisposition: request.securityBaselineDisposition } : {}) });
    let passed = false;
    try { passed = verifyGateBundle(bundle, { head, tree, gates }).passed; } catch { /* Retain incomplete results as failure. */ }
    return await retainGate(output, bundle, passed, layout, request.change, root);
  } finally { if (!layout) rmSync(root, { recursive: true, force: true }); }
}

function gateEnvironment(home) {
  return { ...process.env, HOME: home, USERPROFILE: home, TMPDIR: home, TMP: home, TEMP: home,
    XDG_CACHE_HOME: path.join(home, "cache"), XDG_CONFIG_HOME: path.join(home, "config"), XDG_STATE_HOME: path.join(home, "state") };
}

function gateOutput({ output: pinned, head }, layout, prefix, repo) {
  const output = pinned ?? (layout && path.join(layout.records, "gates", `${prefix}-${head}-${randomUUID()}.json`));
  if (layout) {
    need([layout.config, layout.hostConfig, layout.cache].every((item) => separate(item, output)),
      "Gate evidence overlaps configuration or scratch");
    if (!pinned) {
      recordsPath(layout.records, { create: true, privateDirectory: true });
      recordsPath(path.dirname(output), { create: true, privateDirectory: true });
    }
  }
  need(separate(scopedPath(output, true), scopedPath(repo)) && !existsSync(output),
    "Gate evidence needs a fresh destination outside its implementation");
  return output;
}

async function retainGate(output, record, passed, layout, change, root) {
  const saved = retain(output, record);
  if (root && layout) await quarantineGate(layout, change, root);
  return { ok: passed, ...saved, head: record.head, wrapperSha256: record.wrapperSha256,
    ...(record.execution ? { execution: record.execution } : {}),
    ...(record.reason ? { error: record.reason } : {}) };
}

function gateScratch(layout, change) {
  recordsPath(layout.worktrees, { create: true, privateDirectory: true });
  const root = mkdtempSync(path.join(layout.worktrees, `${change}-gates-`));
  recordsPath(root, { privateDirectory: true });
  return root;
}

async function quarantineGate(layout, change, root) {
  const quarantine = await scratchQuarantine(layout.trash, change);
  need(lstatSync(quarantine).dev === lstatSync(root).dev, "Gate quarantine is on another filesystem");
  await renameRecordsFile(root, path.join(quarantine, "gate-scratch"));
}

// Proof remains governed by the existing candidate/plan and native task guard.
export function verifyCheckboxInheritance({ parentBundle, expectedParent, parentGates, childBundle, childGates, candidate, acceptedTaskIds }) {
  need(expectedParent !== candidate.head, 'Parent and child must differ');
  const parent = verifyGateBundle(parentBundle, { head: expectedParent, gates: parentGates, tree: git(candidate.repo, 'rev-parse', `${expectedParent}^{tree}`) });
  need(parent.passed, 'Parent full gates did not pass');
  const required = [['openspec', 'validate', '--all', '--strict'], ['npm', 'run', 'validate:openspec', '--', '--require-issue']];
  need(stableJson(childGates.map(g => g.argv)) === stableJson(required), 'Incorrect checkbox-child gate inventory');
  const child = verifyGateBundle(childBundle, { head: candidate.head, gates: childGates, tree: git(candidate.repo, 'rev-parse', `${candidate.head}^{tree}`) });
  need(child.passed, 'Child gates did not pass');
  const proof = proveTaskCompletion(candidate, expectedParent, acceptedTaskIds);
  return { ok: true, ...proof, parentGate: parent.reference, childGate: child.reference };
}

async function companion(entry, filename) {
  const selected = scopedPath(entry.verifier);
  need(path.basename(selected) === filename && digest(entry.verifierSha256) &&
    sha256(readBounded(selected, 1024 * 1024)) === entry.verifierSha256, "Companion verifier identity mismatch");
  return import(pathToFileURL(selected).href);
}

function candidateReviewProof({ result, coverage, proofLevel }, expectation) {
  return { proofLevel, coverage, reviewedHead: result.identity.candidate, reviewedPlan: result.identity.plan,
    reviewedPlanDigest: result.identity.planDigest, statusSha256: expectation.statusSha256,
    reference: result.report.sha256, session: result.runtime.session,
    zeroWaiver: result.status === "completed" && result.verdict === "no_findings" &&
      result.nativeVerdict === "Verdict: No findings" && result.findings.length === 0 &&
      result.coverageLimitations.length === 0 && result.waivers === undefined };
}

export async function verifyHandover(input, pinnedReviewCommand) {
  if (input.kind === "review-candidate") {
    const reviewCommand = pinnedReviewCommand ?? (await companion(input, "review-candidate.mjs")).reviewCommand;
    const { request, expect, exportDirectory, output } = input;
    const requestBytes = readBounded(request, 1024 * 1024);
    need(digest(input.requestFileSha256) && sha256(requestBytes) === input.requestFileSha256,
      "Reviewer request file identity mismatch");
    const requestRecord = JSON.parse(utf8.decode(requestBytes));
    const expectBytes = readBounded(expect, 1024 * 1024);
    if (input.expectFileSha256 !== undefined) {
      need(digest(input.expectFileSha256) && sha256(expectBytes) === input.expectFileSha256, "Reviewer expectation file identity mismatch");
    }
    const expectation = JSON.parse(utf8.decode(expectBytes));
    need(requestRecord.mode === "candidate" && expectation.requestSha256 === sha256(`${stableJson(requestRecord)}\n`),
      "Expected independently retained candidate review request");
    const verified = await reviewCommand(["--verify", "--request", request, "--expect", expect, "--export", exportDirectory, "--output", output]);
    need(verified.phase === "complete" && verified.result?.identity?.role === "reviewer" &&
      stableJson(requestRecord.worker.identity) === stableJson(verified.result.identity) &&
      verified.result.runtime?.session === requestRecord.session &&
      verified.sessions?.[expectation.schemaVersion === 2 ? 0 : 1] === requestRecord.session &&
      (expectation.schemaVersion !== 2 || digest(input.expectFileSha256) &&
        verified.transport === "direct-cli" && ["whole-file", "receipt-only"].includes(verified.coverage)) &&
      readBounded(request, 1024 * 1024).equals(requestBytes) && readBounded(expect, 1024 * 1024).equals(expectBytes),
    "Reviewer request or runtime identity differs from its handover");
    need(verified.proofLevel === expectation.proofLevel &&
      (!expectation.proofLevel || verified.proofComplete === true && digest(expectation.statusSha256)),
    "Sealed review proof differs from its independent expectation");
    const reviewProof = expectation.proofLevel ? candidateReviewProof(verified, expectation) : undefined;
    return { ...verified, ...(reviewProof ? { reviewProof } : {}), request: requestRecord.worker, reviewSnapshot: requestRecord.snapshot,
      reviewPolicyBinding: requestRecord.policy, reviewConfigurationSha256: expectation.configurationSha256,
      reviewExplicitBinding: expectation.explicit, reviewGenerator: expectation.generator,
      reviewTransport: verified.transport, reviewCoverage: verified.coverage, reviewRuntime: expectation.runtime,
      reviewAttachments: requestRecord.attachments,
      reviewHarnessReferenceSha256: expectation.harness === undefined ? undefined : sha256(stableJson(expectation.harness)),
      reviewStatusSha256: expectation.statusSha256 };
  }
  const { readClosed, readHandoff, requestBytes, validateRequest } = await companion(input, "worker-handoff.mjs");
  const { expected, runtime } = input;
  if (input.kind === "active-attempt") {
    validateRequest(expected.request);
    const identity = expected.request.identity;
    const directory = scopedPath(expected.directory);
    need(expected.request.evidenceRoots.includes(directory) && input.activeFile === path.join(directory, "active.json"),
      "Active attempt is outside its retained evidence root");
    const req = await readClosed(path.join(directory, "request.md"), 1024 * 1024, true);
    need(sha256(req) === expected.requestSha256 && req.equals(requestBytes(expected.request)), "Active request identity mismatch");
    const bytes = await readClosed(input.activeFile, 1024 * 1024, true);
    need(sha256(bytes) === input.activeSha256, "Active observation seal mismatch");
    const active = JSON.parse(utf8.decode(bytes));
    need(active.schemaVersion === 1 && active.kind === "active-attempt-observation" &&
      ["working", "waiting"].includes(active.state) &&
      stableJson(active.identity) === stableJson(identity) && active.requestSha256 === expected.requestSha256 &&
      active.session === runtime?.session && typeof active.session === "string" && active.session.length > 0 &&
      active.session !== expected.request.authority.orchestrator &&
      (identity.role === "implementer" || (runtime.readOnly === true && active.session !== identity.implementerSession &&
        active.session !== expected.request.authority.authorSession)), "Active observation identity or provenance mismatch");
    return { request: expected.request, active, deliveryAccepted: false };
  }
  need(input.kind === "portable-role", "Unknown handover route");
  return { ...await readHandoff({ expected, runtime }), request: expected.request };
}

function retain(file, value) {
  scopedPath(file, true);
  const bytes = Buffer.from(`${JSON.stringify(value)}\n`);
  requireThat(bytes.length <= maxInput, "Evidence output exceeds the retention bound");
  writeFileSync(file, bytes, { flag: "wx", mode: 0o600 });
  return { output: file, fileSha256: sha256(bytes) };
}
function commandSpec(spec) {
  requireThat(spec && Array.isArray(spec.argv) && spec.argv.length > 0 && spec.argv.length <= 64 &&
    text(spec.argv[0]) && spec.argv.every((arg) => noNul(arg) && Buffer.byteLength(arg) <= 4096), "Expected a bounded argument vector");
  requireThat(Number.isSafeInteger(spec.timeoutMs) && spec.timeoutMs > 0 && spec.timeoutMs <= 3_600_000, "Expected a finite command timeout");
}
function gateInvocation(argv, env) {
  const [command, ...args] = argv;
  if (process.platform !== "win32" || !["npm", "openspec"].includes(command)) {
    return { executable: command, args };
  }
  const names = [command + ".exe", command + ".cmd"];
  for (const directory of (env.PATH ?? env.Path ?? "").split(path.delimiter)) {
    if (!path.isAbsolute(directory)) continue;
    for (const name of names) {
      const file = path.join(directory, name);
      if (!lstatSync(file, { throwIfNoEntry: false })?.isFile()) continue;
      if (name.endsWith(".exe")) return { executable: file, args };
      requireThat(path.isAbsolute(env.SystemRoot ?? "") && !/["%&|<>^!\x00-\x1f]/.test(file) &&
        args.every(arg => /^[A-Za-z0-9._:/@=+-]+$/.test(arg)), "Unsafe Windows gate command arguments");
      return { executable: path.join(env.SystemRoot, "System32", "cmd.exe"),
        args: ["/d", "/s", "/v:off", "/c", `""${file}" ${args.join(" ")}"`], windowsVerbatimArguments: true };
    }
  }
  return { executable: command, args };
}
export async function captureCommand({ argv, cwd, revision, scope, environmentScope, timeoutMs, env = process.env }) {
  commandSpec({ argv, timeoutMs });
  scopedPath(cwd);
  requireThat(lstatSync(cwd).isDirectory() && (revision === null || sha(revision)) &&
    text(scope) && text(environmentScope), "Missing checkout or capture provenance");
  const result = await new Promise((resolve) => {
    const { executable, args, windowsVerbatimArguments } = gateInvocation(argv, env);
    const child = spawn(executable, args, { cwd, env, stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true, windowsVerbatimArguments });
    const captured = { stdout: [], stderr: [] };
    let interruption = null;
    const interrupt = (reason) => {
      interruption ??= reason;
      child.kill("SIGKILL");
      child.stdout?.destroy();
      child.stderr?.destroy();
    };
    const timer = setTimeout(() => interrupt("TIMEOUT"), timeoutMs);
    for (const name of ["stdout", "stderr"]) {
      let size = 0;
      child[name].on("data", (chunk) => {
        const remaining = maxStream - size;
        captured[name].push(chunk.subarray(0, remaining));
        size += Math.min(remaining, chunk.length);
        if (chunk.length > remaining) interrupt("OUTPUT_LIMIT");
      });
      child[name].on("error", (error) => interrupt(error.code ?? "STREAM_ERROR"));
    }
    child.on("error", (error) => { interruption ??= error.code ?? "SPAWN_ERROR"; });
    child.once("close", (status, signal) => {
      clearTimeout(timer);
      resolve({ status, interruption: interruption ?? signal,
        stdout: Buffer.concat(captured.stdout), stderr: Buffer.concat(captured.stderr) });
    });
  });
  const complete = !result.interruption && Number.isInteger(result.status);
  const exitStatus = complete ? result.status : -1;
  const observedAt = new Date().toISOString();
  const provenance = { command: argv, environmentScope, exitStatus, observedAt,
    revision: revision ?? "not-applicable", scope, pagination: complete ? "complete" : "partial", readbackType: "lossless-representation" };
  const stream = (source, original) => createRepresentation({ original: original ?? Buffer.alloc(0),
    provenance: { source, ...provenance }, labels: { representation: provenance.readbackType,
      completeness: provenance.pagination, confidentiality: "restricted" } });
  return { schemaVersion: 1, kind: "command-capture", argv, cwd, revision, exitStatus, observedAt, complete,
    interruption: complete ? null : (result.interruption ?? "UNKNOWN"),
    stdout: stream("command-stdout", result.stdout), stderr: stream("command-stderr", result.stderr) };
}

export async function captureGates(request, { prepareSnapshot = snapshot } = {}) {
  const { implementation, head, base, plan, change, mode, target, planDigest, generated = [], bootstrap = [], gates } = request;
  scopedPath(implementation);
  // Generated selectors refer to the gate checkout. The implementation may
  // have unrelated ignored developer dependencies linked outside its tree.
  portableGeneratedPaths(request.checkout ? scopedPath(request.checkout) : null, generated);
  requireThat(Array.isArray(bootstrap) && Array.isArray(gates) && gates.length > 0 &&
    bootstrap.length + gates.length <= maxCommands, "Invalid gate run request");
  [...bootstrap, ...gates].forEach(commandSpec);
  portableGateCommands([...bootstrap, ...gates]);
  const layout = request.checkout ? null : repositoryRecords({ ...request, repo: implementation });
  const candidateSnapshot = candidate({ repo: implementation, base, head, plan, change, mode, target, "expect-plan": planDigest });
  const output = gateOutput(request, layout, "gate-run", implementation);
  const root = layout ? gateScratch(layout, change) : null;
  const commands = [];
  const identity = { schemaVersion: 1, implementation, head, change, plan,
    planDigest: candidateSnapshot.planDigest, mode: mode ?? "task-guided", tree: candidateSnapshot.tree, generated };
  let checkout = request.checkout, initial, final, run, passed;
  try {
    const scratch = root ? prepareSnapshot(implementation, head, root, 0) : null;
    checkout = scratch?.dir ?? checkout;
    requireThat(separate(scopedPath(checkout), implementation) && separate(output, checkout), "Gate checkout is not isolated");
    initial = scratch?.initial ?? checkoutObservation(checkout, head, { detached: true });
    requireThat(initial.tree === candidateSnapshot.tree, "Gate checkout tree does not match the candidate");
    portableGeneratedPaths(checkout, generated);
    for (const [index, spec] of [...bootstrap, ...gates].entries()) {
      const record = await captureCommand({ argv: spec.argv, timeoutMs: spec.timeoutMs, cwd: checkout, revision: head, environmentScope: "disposable-checkout",
        scope: index < bootstrap.length ? "bootstrap" : "gate", ...(scratch ? { env: gateEnvironment(scratch.home) } : {}) });
      commands.push(record);
      final = checkoutObservation(checkout, head, { detached: true, generated });
      if (!record.complete || record.exitStatus !== 0) break;
    }
    need(commands.length > bootstrap.length, "Bootstrap failed before any gate ran");
    run = seal({ ...identity, kind: "disposable-gate-run", checkout, initial, final, bootstrapCount: bootstrap.length, commands });
    passed = verifyGateRun(run, { head, implementation, change, plan, planDigest: candidateSnapshot.planDigest,
      mode: identity.mode, tree: candidateSnapshot.tree }).passed;
  } catch (error) {
    if (!root && !initial) throw error;
    run = seal({ ...identity, kind: "rejected-gate-run", checkout: checkout ?? null,
      initial: initial ?? null, final: final ?? null, commands, reason: error.message });
    passed = false;
  }
  return retainGate(output, run, passed, layout, change, root);
}

export async function evidenceCommand(command, input) {
  if (command === "pre-pr-hook") return (await import("./delivery-preflight.mjs")).runPrePrHook(input);
  if (command === "direct-edit-readiness") return (await import("./finish-readiness.mjs")).directEditReadiness(input, verifyHandover);
  if (command === "direct-edit-seal") return (await import("./finish-readiness.mjs")).sealDirectEdit(input, verifyHandover);
  if (command === "gate-capture") return captureGates(input);
  if (command === "capture") {
    const { cwd, revision = null, output, argv, timeoutMs, scope, environmentScope } = input;
    requireThat(separate(scopedPath(output, true), scopedPath(cwd)) && !existsSync(output),
      "Capture evidence needs a fresh destination outside its checkout");
    const check = revision === null ? null : (await import("./change-guard.mjs")).checkoutObservation;
    const observation = () => check?.(cwd, revision, { detached: input.detached === true });
    observation();
    const record = await captureCommand({ cwd, revision, argv, timeoutMs, scope, environmentScope });
    try { observation(); }
    catch (error) {
      return { ok: false, ...retain(output, { schemaVersion: 1, kind: "rejected-command-capture", reason: error.message, record }),
        error: error.message, exitStatus: record.exitStatus };
    }
    return { ok: verifyCapture(record), ...retain(output, record), exitStatus: record.exitStatus };
  }
  if (command === "seal") {
    const { original, provenance, labels, output } = input;
    const record = createRepresentation({ original: readBounded(original), provenance, labels });
    return { ok: true, ...retain(output, record), wrapperSha256: record.wrapperSha256 };
  }
  if (command === "verify") {
    const bytes = readBounded(input.file);
    requireThat(digest(input.sha256) && sha256(bytes) === input.sha256, "Retained evidence file identity mismatch");
    const record = JSON.parse(utf8.decode(bytes));
    if (record.kind === "command-capture") return { ok: record.complete, passed: verifyCapture(record), fileSha256: input.sha256, revision: record.revision };
    if (record.kind === "exact-gate-bundle") {
      const verified = verifyGateBundle(record, input.expected);
      return { ok: verified.passed, ...verified, fileSha256: input.sha256 };
    }
    if (record.kind === "disposable-gate-run") {
      const verified = verifyGateRun(record, input.expected);
      return { ok: record.commands.every(({ complete }) => complete), ...verified, fileSha256: input.sha256 };
    }
    verifyRepresentation(record);
    return { ok: record.labels.completeness !== "partial", fileSha256: input.sha256, wrapperSha256: record.wrapperSha256,
      originalSha256: record.decodedOriginalSha256, revision: record.provenance.revision };
  }
  if (command === "assert-closeout") {
    const readbacks = Object.fromEntries(Object.entries(input.readbacks ?? {}).map(([key, ref]) => {
      requireThat(["pr", "checks", "checkRuns", "threads", "closure"].includes(key), "Unknown closeout readback");
      const bytes = readBounded(ref.file);
      requireThat(digest(ref.sha256) && sha256(bytes) === ref.sha256, `Retained ${key} file identity mismatch`);
      return [key, JSON.parse(utf8.decode(bytes))];
    }));
    return assertCloseoutReadbacks({ ...input, readbacks });
  }
  throw new Error("Expected capture, gate-capture, seal, verify or assert-closeout");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [command, ...args] = process.argv.slice(2);
    const { values } = parseArgs({ args, options: { input: { type: "string", multiple: true } } });
    requireThat(values.input?.length === 1, "Expected one --input JSON file");
    const result = await evidenceCommand(command, readJson(values.input[0]));
    writeFileSync(1, `${JSON.stringify(result)}\n`);
    if (!result.ok) process.exitCode = 1;
  } catch (error) {
    writeFileSync(1, `${JSON.stringify({ ok: false, error: error.message })}\n`);
    process.exitCode = 1;
  }
}
