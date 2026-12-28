import { execFile } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

const runFile = promisify(execFile);
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_RUNS = 20;
const usage = "Usage: pr-watch-snapshot.mjs --repo OWNER/REPO --pr NUMBER [--merge-authority operator|external] [--json]";
const PAGE_SIZE = 100;
const ACTIONS_STATUS = "https://www.githubstatus.com/api/v2/components.json";
const ACTIONS_COMPONENT = "br0l2tvcx85d";
const SNAPSHOT_QUERY = `
  query($owner: String!, $repo: String!, $pr: Int!) {
    repository(owner: $owner, name: $repo) {
      pullRequest(number: $pr) {
        state isDraft baseRefName headRepository { nameWithOwner } baseRepository { nameWithOwner } reviewDecision headRefOid createdAt mergeStateStatus
        commits(last: 1) {
          nodes { commit { oid committedDate statusCheckRollup {
            contexts(first: 100) {
              totalCount pageInfo { hasNextPage }
              nodes {
                __typename
                ... on CheckRun {
                  name status conclusion detailsUrl isRequired(pullRequestNumber: $pr)
                }
                ... on StatusContext {
                  context state isRequired(pullRequestNumber: $pr)
                }
              }
            }
          } } }
        }
        timelineItems(last: 1, itemTypes: [HEAD_REF_FORCE_PUSHED_EVENT]) {
          nodes { ... on HeadRefForcePushedEvent { createdAt afterCommit { oid } } }
        }
        reviewThreads(first: 100) {
          totalCount pageInfo { hasNextPage }
          nodes { isResolved path line originalLine comments(first: 1) { nodes { bodyText } } }
        }
      }
    }
  }
`;
const HEAD_QUERY = `query($owner: String!, $repo: String!, $pr: Int!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $pr) { state isDraft baseRefName headRepository { nameWithOwner } baseRepository { nameWithOwner } reviewDecision headRefOid mergeStateStatus }
  }
}`;
const ACTIVE = new Set(["EXPECTED", "IN_PROGRESS", "PENDING", "QUEUED", "REQUESTED", "WAITING"]);
const MERGE_STATES = new Set(["BEHIND", "BLOCKED", "CLEAN", "DIRTY", "DRAFT", "HAS_HOOKS", "UNKNOWN", "UNSTABLE"]);
const CONCLUSIONS = new Set([
  "ACTION_REQUIRED", "CANCELLED", "ERROR", "FAILURE", "NEUTRAL",
  "SKIPPED", "STALE", "STARTUP_FAILURE", "SUCCESS", "TIMED_OUT",
]);
const FAILED_STEPS = new Set(["FAILURE", "TIMED_OUT", "STARTUP_FAILURE", "ERROR"]);
const RUNNER_ERROR = /^The job was not acquired by Runner of type (?:hosted|self-hosted) even after multiple attempts[.!]?$/iu;

class ObservationError extends Error {}
class RetryableObservationError extends ObservationError {}
class PendingChecks extends RetryableObservationError {}
export const pendingChecksExit = 75;

function requireEvidence(condition, message) {
  if (!condition) throw new ObservationError(message);
}

function positiveId(value) {
  return Number.isSafeInteger(value) && value > 0;
}

export function parseArgs(args) {
  const jsonIndex = args.indexOf("--json");
  const selectors = jsonIndex === -1 ? [...args] : args.toSpliced(jsonIndex, 1);
  const index = selectors.indexOf("--merge-authority");
  let authority = "operator";
  if (index !== -1) {
    requireEvidence(index % 2 === 0 && ["operator", "external"].includes(selectors[index + 1]), usage);
    authority = selectors.splice(index, 2)[1];
  }
  const [repoFlag, repository, prFlag, number] = selectors;
  const match = typeof repository === "string" &&
    /^([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/([A-Za-z0-9_.-]{1,100})$/u.exec(repository);
  requireEvidence((jsonIndex === -1 || jsonIndex % 2 === 0) &&
    selectors.length === 4 && repoFlag === "--repo" && prFlag === "--pr" &&
    match && match[0] === repository && ![".", ".."].includes(match[2]) &&
    /^[1-9][0-9]{0,9}$/u.test(number) && String(Number(number)) === number && Number(number) <= 2147483647,
  usage);
  return { owner: match[1], repo: match[2], pr: Number(number), ...(authority === "external" && { external: true }) };
}

async function statusJson(signal) {
  const response = await fetch(ACTIONS_STATUS, { signal, redirect: "error", credentials: "omit" });
  requireEvidence(response.ok && response.body, "GitHub Status is unavailable");
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let body = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      requireEvidence(bytes <= MAX_BYTES, "GitHub Status response exceeds the byte limit");
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } finally {
    await reader.cancel();
  }
}

function liveTransport() {
  const deadline = Date.now() + 45_000;
  const remaining = () => {
    const time = deadline - Date.now();
    requireEvidence(time > 0, "Snapshot deadline expired");
    return Math.min(time, 10_000);
  };
  return {
    async gh(args) {
      const { stdout } = await runFile("gh", args, {
        shell: false, windowsHide: true, timeout: remaining(), maxBuffer: MAX_BYTES, encoding: "utf8",
        env: { ...process.env, GH_PROMPT_DISABLED: "1", GH_PAGER: "", GH_NO_UPDATE_NOTIFIER: "1" },
      });
      return JSON.parse(stdout);
    },
    status: () => statusJson(AbortSignal.timeout(remaining())),
  };
}

function display(value, limit = 160) {
  requireEvidence(typeof value === "string", "GitHub display field is missing");
  const sanitized = value.slice(0, limit * 4)
    .replace(/[\p{C}\p{Z}\s]+/gu, " ")
    .trim();
  return Array.from(sanitized).slice(0, limit).join("");
}

function inventory(items, count, limit = PAGE_SIZE) {
  requireEvidence(Array.isArray(items) && items.length === count && count <= limit &&
    items.every(item => item && typeof item === "object"), "GitHub inventory is incomplete or exceeds the observation limit");
  return items;
}

function connection(value) {
  requireEvidence(value?.pageInfo?.hasNextPage === false, "GitHub connection exceeds the observation limit");
  return inventory(value.nodes, value.totalCount);
}

function timestamp(value) {
  const time = typeof value === "string" ? Date.parse(value) : NaN;
  requireEvidence(Number.isFinite(time), "GitHub timestamp is missing or invalid");
  return time;
}

function checkStatus(status, conclusion) {
  if (status === "COMPLETED" && CONCLUSIONS.has(conclusion)) return conclusion;
  requireEvidence(ACTIVE.has(status) && conclusion === null, "Unknown or inconsistent GitHub check status");
  return status;
}

function actionsStatus(item) {
  return checkStatus(item.status?.toUpperCase(), item.conclusion?.toUpperCase() ?? null);
}

function readChecks(commit) {
  if (commit.statusCheckRollup === null) return [];
  const checks = connection(commit.statusCheckRollup?.contexts);
  const names = Map.groupBy(checks, check => check.name ?? check.context);
  return checks.map(check => {
    requireEvidence(typeof check.isRequired === "boolean", "Check requirement status is missing");
    const name = check.__typename === "CheckRun" ? check.name : check.context;
    requireEvidence(typeof name === "string" && name.trim(), "Check name is missing");
    requireEvidence(!check.isRequired || names.get(name)?.length === 1, "Required check name is ambiguous");
    if (check.__typename === "CheckRun") {
      return { name: display(name), required: check.isRequired, status: checkStatus(check.status, check.conclusion),
        detailsUrl: check.detailsUrl };
    }
    requireEvidence(check.__typename === "StatusContext" &&
      (ACTIVE.has(check.state) || ["SUCCESS", "FAILURE", "ERROR"].includes(check.state)), "Unknown GitHub status context");
    return { name: display(name), required: check.isRequired, status: check.state };
  });
}

function readThreads(value) {
  return connection(value).flatMap(thread => {
    requireEvidence(typeof thread.isResolved === "boolean", "Review thread resolution status is missing");
    if (thread.isResolved) return [];
    const line = thread.line ?? thread.originalLine ?? null;
    requireEvidence(line === null || positiveId(line), "Review thread line is invalid");
    return [{
      file: display(thread.path, 240),
      line,
      summary: display(thread.comments?.nodes?.[0]?.bodyText, 240),
    }];
  });
}

function describeJob(job, runId, status) {
  const name = display(job.name);
  requireEvidence(Array.isArray(job.labels) && job.labels.every(label => typeof label === "string"),
    "GitHub Actions runner labels are missing");
  const platform = /\b(windows|macos|ubuntu|linux)\b/iu.exec(job.labels.join(" ")) ??
    /\b(windows|macos|ubuntu|linux)\b/iu.exec(name);
  const label = platform?.[1].toLowerCase();
  const os = label === "ubuntu" ? "linux" : label ?? "unknown";
  return { runId, jobId: job.id, name, os, status };
}

function checkPassed(check) {
  return check.status === "SUCCESS" || (!check.required && check.status === "SKIPPED");
}

async function runnerAcquisitionFailed(api, prefix, head, job) {
  // Match the check-run URL returned by Actions, then build our own API path from its numeric ID.
  const match = typeof job.check_run_url === "string" &&
    /^https:\/\/api\.github\.com\/(repos\/[^/]+\/[^/]+\/check-runs\/)([1-9][0-9]*)$/u.exec(job.check_run_url);
  requireEvidence(match && match[0] === job.check_run_url &&
    match[1].toLowerCase() === `${prefix}/check-runs/`.toLowerCase() &&
    positiveId(Number(match[2])), "GitHub Actions check-run identity is invalid");
  const endpoint = `${prefix}/check-runs/${Number(match[2])}`;
  const check = await api(endpoint);
  requireEvidence(check?.id === Number(match[2]) && check.head_sha === head &&
    check.app?.slug === "github-actions", "GitHub Actions annotation provenance is incomplete");
  const annotations = await api(`${endpoint}/annotations?per_page=${PAGE_SIZE}`);
  return inventory(annotations, check.output?.annotations_count).some(annotation =>
    annotation.annotation_level === "failure" && typeof annotation.message === "string" &&
    RUNNER_ERROR.test(annotation.message.trim()));
}

async function readRuns(api, prefix, head, now, external) {
  let approval = false;
  const index = await api(`${prefix}/actions/runs?head_sha=${head}&per_page=${MAX_RUNS}`);
  const runs = inventory(index?.workflow_runs, index?.total_count, MAX_RUNS);
  const active = [];
  const activeRuns = new Set();
  const failures = [];
  const aggregates = new Set();
  const verifyCounts = new Map();
  const stopped = [];
  const passedJobUrls = new Set();
  const terminalJobUrls = new Set();
  const ids = new Set();
  for (const run of runs) {
    requireEvidence(positiveId(run.id) && !ids.has(run.id) && run.head_sha === head,
      "GitHub Actions run identity does not match the PR head");
    ids.add(run.id);
    const status = actionsStatus(run);
    if (external && status === "ACTION_REQUIRED") {
      approval = true;
      continue;
    }
    if (["SUCCESS", "SKIPPED"].includes(status)) continue;
    const runActive = ACTIVE.has(status);
    if (runActive) activeRuns.add(run.id);
    requireEvidence(positiveId(run.run_attempt), "GitHub Actions attempt is missing");
    const jobs = await api(`${prefix}/actions/runs/${run.id}/attempts/${run.run_attempt}/jobs?per_page=${PAGE_SIZE}`);
    const jobIds = new Set();
    for (const job of inventory(jobs?.jobs, jobs?.total_count)) {
      requireEvidence(positiveId(job.id) && !jobIds.has(job.id) && job.run_id === run.id &&
        job.head_sha === head && Array.isArray(job.steps), "GitHub Actions job identity or steps are incomplete");
      jobIds.add(job.id);
      const jobStatus = actionsStatus(job);
      const passed = ["SUCCESS", "SKIPPED"].includes(jobStatus);
      if (!runActive) {
        const url = jobCheckUrl(prefix, { runId: run.id, jobId: job.id });
        if (passed) passedJobUrls.add(url);
        if (["FAILURE", "CANCELLED"].includes(jobStatus)) terminalJobUrls.add(url);
      }
      if (job.name === "verify") verifyCounts.set(run.id, (verifyCounts.get(run.id) ?? 0) + 1);
      if (passed) continue;
      const detail = describeJob(job, run.id, jobStatus);
      const steps = job.steps.map(step => ({ name: display(step?.name), status: actionsStatus(step) }));
      if (ACTIVE.has(jobStatus)) {
        const since = job.started_at ?? job.created_at ?? run.created_at;
        active.push({ ...detail, elapsedMinutes: Math.max(0, Math.floor((now - timestamp(since)) / 60_000)),
          activeStep: steps.find(step => step.status === "IN_PROGRESS")?.name ?? null });
      } else {
        const failed = steps.filter(step => FAILED_STEPS.has(step.status)).map(step => step.name);
        if (failed.length) {
          const failure = { ...detail, steps: failed };
          failures.push(failure);
          // Only the exact case-sensitive Actions job name "verify" is an aggregate.
          if (job.name === "verify" && jobStatus === "FAILURE") aggregates.add(failure);
        } else stopped.push({ detail, job });
      }
    }
    if (!runActive &&
      !failures.some(job => job.runId === run.id) &&
      !stopped.some(({ detail }) => detail.runId === run.id)) {
      stopped.push({ detail: { runId: run.id }, job: null });
    }
  }
  return { approval, count: runs.length, activeRuns, active, failures, aggregates, verifyCounts, stopped,
    passedJobUrls, terminalJobUrls };
}

function hasUnexplainedFailedSteps(runs) {
  if (runs.failures.length !== runs.aggregates.size) return true;
  const aggregateRuns = new Set(runs.failures.map(({ runId }) => runId));
  const stoppedRuns = new Set(runs.stopped.filter(({ job }) => job && job.name !== "verify")
    .map(({ detail }) => detail.runId));
  return aggregateRuns.size !== runs.failures.length ||
    [...aggregateRuns].some(runId => !stoppedRuns.has(runId) ||
      runs.verifyCounts.get(runId) !== 1);
}

function jobCheckUrl(prefix, { runId, jobId }) {
  return `https://github.com/${prefix.slice("repos/".length)}/actions/runs/${runId}/job/${jobId}`.toLowerCase();
}

async function runnerOutage(checks, runs, api, prefix, head) {
  const explained = [...runs.stopped.filter(({ job }) => job).map(({ detail }) => detail), ...runs.aggregates];
  const jobUrls = new Set(explained.map(job => jobCheckUrl(prefix, job)));
  if (!checks.every(check => {
    if (checkPassed(check)) return true;
    if (typeof check.detailsUrl !== "string") return false;
    const url = check.detailsUrl.toLowerCase();
    return jobUrls.has(url) || (ACTIVE.has(check.status) && runs.passedJobUrls.has(url));
  })) {
    return { blockedBy: "Additional check failures prevent runner outage advice" };
  }

  const affected = new Map();
  const cancelledAggregates = [];
  const blockedBy = "Terminal CI evidence does not establish a failed step or a runner acquisition error";
  for (const { detail, job } of runs.stopped) {
    if (job?.name === "verify" && detail.status === "CANCELLED" && job.steps.length === 0 &&
      runs.verifyCounts.get(detail.runId) === 1) {
      cancelledAggregates.push(detail);
      continue;
    }
    const verified = job && ["FAILURE", "CANCELLED"].includes(detail.status) && job.steps.length === 0 &&
      await runnerAcquisitionFailed(api, prefix, head, job);
    if (!verified) {
      return { blockedBy };
    }
    const entry = affected.get(detail.runId) ?? {
      runId: detail.runId, command: `gh run rerun ${detail.runId} --failed`, jobs: [],
    };
    entry.jobs.push(detail);
    affected.set(detail.runId, entry);
  }
  // A single zero-step cancelled verify needs no annotation only after a same-run sibling proves the outage.
  if (cancelledAggregates.some(({ runId }) => !affected.has(runId))) return { blockedBy };
  return { reruns: [...affected.values()] };
}

async function classify({ pr, commit, external }, checks, threads, runs, api, prefix, transport, now) {
  if (runs.failures.length && hasUnexplainedFailedSteps(runs)) {
    return { state: "REAL_CI_FAILURE", failures: runs.failures, threads };
  }
  if (threads.length) return { state: "AIKIDO_THREAD", threads };
  if (external) {
    const red = checks.filter(check => check.required && !ACTIVE.has(check.status) &&
      check.status !== "ACTION_REQUIRED" && !checkPassed(check));
    if (red.length && !runs.stopped.length) {
      return { state: "REAL_CI_FAILURE", failures: red.map(({ name, status }) => ({ name, status })) };
    }
    if (!runs.stopped.length && (runs.approval || checks.some(check => check.status === "ACTION_REQUIRED"))) {
      return { state: "RUNNING", maintainerWait: true, maintainerWaitReason: "action_required" };
    }
  }
  if (runs.activeRuns.size || runs.active.length) {
    return { state: "RUNNING", activeRuns: runs.activeRuns.size, jobs: runs.active };
  }
  const activeChecks = checks.filter(check => {
    if (!ACTIVE.has(check.status)) return false;
    if (runs.stopped.length === 0) return true;
    const url = typeof check.detailsUrl === "string" ? check.detailsUrl.toLowerCase() : null;
    return !runs.passedJobUrls.has(url) && !runs.terminalJobUrls.has(url);
  });
  if (activeChecks.length) {
    return { state: "RUNNING", activeRuns: 0, jobs: runs.active,
      activeChecks: activeChecks.map(({ name, status }) => ({ name, status })) };
  }
  if (runs.stopped.length) {
    const outage = await runnerOutage(external ? checks.filter(check => check.status !== "ACTION_REQUIRED") : checks, runs, api, prefix, pr.headRefOid);
    if (outage.blockedBy) {
      requireEvidence(runs.failures.length > 0, outage.blockedBy);
      return { state: "REAL_CI_FAILURE", failures: runs.failures, threads };
    }
    return { state: "RUNNER_OUTAGE_RERUNNABLE", reruns: external ? outage.reruns.map(({ command, ...evidence }) => evidence) : outage.reruns };
  }
  const checksPassed = checks.every(checkPassed);
  if (external && checks.length && checksPassed && pr.reviewDecision === "REVIEW_REQUIRED" && pr.mergeStateStatus === "BLOCKED") {
    return { state: "RUNNING", maintainerWait: true, maintainerWaitReason: "review_blocked" };
  }
  if (checks.length && checksPassed && pr.mergeStateStatus === "CLEAN") return { state: "CLEAN" };
  if (!runs.count && checksPassed) {
    const status = await transport.status();
    const actions = status?.components?.filter(component => component?.id === ACTIONS_COMPONENT);
    requireEvidence(actions?.length === 1, "GitHub Status Actions component is unavailable");
    const actionsStatus = actions[0].status;
    if (["degraded_performance", "partial_outage", "major_outage"].includes(actionsStatus)) {
      return { state: "GITHUB_ACTIONS_OUTAGE", actionsStatus };
    }
    if (actionsStatus === "operational") {
      const forcePush = pr.timelineItems?.nodes?.[0];
      const lastHeadActivity = Math.max(
        timestamp(pr.createdAt),
        commit.committedDate == null ? -Infinity : timestamp(commit.committedDate),
        forcePush?.afterCommit?.oid === commit.oid ? timestamp(forcePush.createdAt) : -Infinity,
      );
      if (now - lastHeadActivity > 90_000) {
        return { state: "WEBHOOK_MISSING_REOPENABLE", actionsStatus, ...(external && { adviceWithheld: true }) };
      }
      if (!checks.length) throw new PendingChecks("Evidence does not support a PR snapshot state");
    }
  }
  throw new RetryableObservationError("Evidence does not support a PR snapshot state");
}

async function observe({ owner, repo, pr: number, external }, transport, now) {
  const api = endpoint => transport.gh(["api", "--hostname", "github.com", "--method", "GET", endpoint]);
  // GitHub serves GraphQL queries over POST. Both operation documents are fixed queries.
  const query = async document => {
    const result = await transport.gh(["api", "graphql", "--hostname", "github.com",
      "-f", `query=${document}`, "-f", `owner=${owner}`, "-f", `repo=${repo}`, "-F", `pr=${number}`]);
    requireEvidence(result?.errors === undefined || result.errors?.length === 0,
      "GitHub GraphQL returned incomplete evidence");
    const pr = result?.data?.repository?.pullRequest;
    requireEvidence(pr?.state === "OPEN" && pr.isDraft === false &&
      typeof pr.headRefOid === "string" && pr.headRefOid.length === 40 && /^[a-f0-9]{40}$/u.test(pr.headRefOid) &&
      MERGE_STATES.has(pr.mergeStateStatus), "An open, non-draft GitHub pull request is required");
    return pr;
  };
  const pr = await query(SNAPSHOT_QUERY);
  const baseRepository = pr.baseRepository?.nameWithOwner;
  const headRepository = pr.headRepository?.nameWithOwner;
  if (external) {
    requireEvidence(baseRepository?.toLowerCase() === (owner + "/" + repo).toLowerCase() &&
      /^[a-z0-9-]+\/[a-z0-9_.-]+$/i.test(headRepository), "PR repository identity unavailable");
  }
  const identity = {};
  if (baseRepository) identity.baseRepository = baseRepository;
  if (headRepository) identity.headRepository = headRepository;
  if (pr.baseRefName) identity.baseRefName = pr.baseRefName;
  if (baseRepository && headRepository) identity.isCrossFork = baseRepository.toLowerCase() !== headRepository.toLowerCase();
  const commit = pr.commits?.nodes?.[0]?.commit;
  requireEvidence(commit?.oid === pr.headRefOid, "GitHub check rollup is not bound to the PR head");
  const checks = readChecks(commit);
  const threads = readThreads(pr.reviewThreads);
  const prefix = `repos/${owner}/${repo}`;
  const runs = await readRuns(api, prefix, pr.headRefOid, now, external);
  const result = await classify({ pr, commit, external }, checks, threads, runs, api, prefix, transport, now);
  const current = await query(HEAD_QUERY);
  if (current.baseRefName !== pr.baseRefName || current.headRepository?.nameWithOwner !== headRepository || current.baseRepository?.nameWithOwner !== baseRepository ||
      current.reviewDecision !== pr.reviewDecision || current.headRefOid !== pr.headRefOid || current.mergeStateStatus !== pr.mergeStateStatus) {
    throw new RetryableObservationError("PR head or merge state changed during observation");
  }
  const output = { ...result, ...identity, repository: `${owner}/${repo}`, pr: number,
    head: pr.headRefOid, mergeStateStatus: pr.mergeStateStatus, unresolvedThreads: threads.length,
    workflowRuns: runs.count,
    ...(external && {
      observedAt: new Date(now).toISOString(),
      reviewDecision: pr.reviewDecision,
      requiredChecks: checks.filter(check => check.required).map(({ name, status }) => ({ name, status })),
    }) };
  requireEvidence(Buffer.byteLength(JSON.stringify(output)) <= 64 * 1024, "Snapshot exceeds the output byte limit");
  return output;
}

export async function snapshot(args, transport = liveTransport(), now, waitForRetry = () => delay(1_500)) {
  const selector = parseArgs(args);
  try {
    return await observe(selector, transport, now ?? Date.now());
  } catch (error) {
    if (!(error instanceof RetryableObservationError)) throw error;
    await waitForRetry();
    return observe(selector, transport, now ?? Date.now());
  }
}

export async function main(args, transport, { stdout, stderr, waitForRetry } = process) {
  if (args.length === 1 && args[0] === "--help") {
    stdout.write(usage + "\n");
    return 0;
  }
  try {
    stdout.write(JSON.stringify(await snapshot(args, transport, undefined, waitForRetry)) + "\n");
    return 0;
  } catch (error) {
    const message = error instanceof ObservationError ? error.message : "PR snapshot transport or response failed";
    stderr.write(JSON.stringify({ error: message }) + "\n");
    return error instanceof PendingChecks ? pendingChecksExit : 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main(process.argv.slice(2));
}

// Observe terminal PR states separately. Never turn a closed PR into a clean
// integration snapshot, or infer admission from the text of an issue comment.
export async function watchPull(target, transport = liveTransport()) {
  const { repository, number, head } = target;
  const args = ["--repo", repository, "--pr", String(number), "--merge-authority", "external"];
  parseArgs(args);
  const read = async () => {
    const row = await transport.gh(["api", "--hostname", "github.com", "--method", "GET",
      "repos/" + repository + "/pulls/" + number]);
    requireEvidence(row.number === number && row.base?.repo?.full_name === repository &&
      row.head?.sha === head && /^[a-f0-9]{40}$/.test(head) && typeof row.merged === "boolean" &&
      ["open", "closed"].includes(row.state) && (!row.merged || row.state === "closed"), "PR binding drift");
    return row.state === "open" ? "open" : row.merged ? "ship" : "park";
  };
  const state = await read();
  if (state !== "open") {
    requireEvidence(await read() === state, "PR changed");
    return state;
  }
  const result = await snapshot(args, transport);
  requireEvidence(result.head === head, "PR changed");
  return result.reviewDecision === "CHANGES_REQUESTED" || ["DIRTY", "BEHIND"].includes(result.mergeStateStatus) ||
    ["AIKIDO_THREAD", "REAL_CI_FAILURE"].includes(result.state) ? "resume" : null;
}

export async function watchIssue(target, transport = liveTransport()) {
  const { repository, number } = target;
  parseArgs(["--repo", repository, "--pr", String(number)]);
  const get = suffix => transport.gh(["api", "--hostname", "github.com", "--method", "GET",
    "repos/" + repository + "/issues/" + number + suffix]);
  const issue = await get("");
  requireEvidence(issue.number === number && !issue.pull_request && issue.state === "open" &&
    Number.isSafeInteger(issue.comments) && issue.comments <= 100, "Incomplete issue");
  const rows = inventory(await get("/comments?per_page=100"), issue.comments, 100);
  const current = await get("");
  requireEvidence(current.updated_at === issue.updated_at && current.comments === issue.comments &&
    current.state === issue.state, "Issue changed");
  return rows.filter(row => typeof row.body === "string" && /^\/(wave-admit|hold)\b/.test(row.body.trimStart()));
}
