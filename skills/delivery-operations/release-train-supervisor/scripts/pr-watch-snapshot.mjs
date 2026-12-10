import { execFile } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

const runFile = promisify(execFile);
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_RUNS = 20;
const usage = "Usage: pr-watch-snapshot.mjs --repo OWNER/REPO --pr NUMBER [--json]";
const PAGE_SIZE = 100;
const ACTIONS_STATUS = "https://www.githubstatus.com/api/v2/components.json";
const ACTIONS_COMPONENT = "br0l2tvcx85d";
const SNAPSHOT_QUERY = `
  query($owner: String!, $repo: String!, $pr: Int!) {
    repository(owner: $owner, name: $repo) {
      pullRequest(number: $pr) {
        state isDraft headRefOid createdAt mergeStateStatus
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
    pullRequest(number: $pr) { state isDraft headRefOid mergeStateStatus }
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

function requireEvidence(condition, message) {
  if (!condition) throw new ObservationError(message);
}

function positiveId(value) {
  return Number.isSafeInteger(value) && value > 0;
}

export function parseArgs(args) {
  const jsonIndex = args.indexOf("--json");
  const selectors = jsonIndex === -1 ? args : args.toSpliced(jsonIndex, 1);
  const [repoFlag, repository, prFlag, number] = selectors;
  const match = typeof repository === "string" &&
    /^([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/([A-Za-z0-9_.-]{1,100})$/u.exec(repository);
  requireEvidence((jsonIndex === -1 || jsonIndex % 2 === 0) &&
    selectors.length === 4 && repoFlag === "--repo" && prFlag === "--pr" &&
    match && match[0] === repository && ![".", ".."].includes(match[2]) &&
    /^[1-9][0-9]{0,9}$/u.test(number) && String(Number(number)) === number && Number(number) <= 2147483647,
  usage);
  return { owner: match[1], repo: match[2], pr: Number(number) };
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

async function readRuns(api, prefix, head, now) {
  const index = await api(`${prefix}/actions/runs?head_sha=${head}&per_page=${MAX_RUNS}`);
  const runs = inventory(index?.workflow_runs, index?.total_count, MAX_RUNS);
  const active = [];
  const activeRuns = new Map();
  const failures = [];
  const aggregates = new Set();
  const verifyJobs = [];
  const stopped = [];
  const ids = new Set();
  for (const run of runs) {
    requireEvidence(positiveId(run.id) && !ids.has(run.id) && run.head_sha === head,
      "GitHub Actions run identity does not match the PR head");
    ids.add(run.id);
    const status = actionsStatus(run);
    if (ACTIVE.has(status)) activeRuns.set(run.id, status);
    if (["SUCCESS", "SKIPPED"].includes(status)) continue;
    requireEvidence(positiveId(run.run_attempt), "GitHub Actions attempt is missing");
    const jobs = await api(`${prefix}/actions/runs/${run.id}/attempts/${run.run_attempt}/jobs?per_page=${PAGE_SIZE}`);
    const jobIds = new Set();
    for (const job of inventory(jobs?.jobs, jobs?.total_count)) {
      requireEvidence(positiveId(job.id) && !jobIds.has(job.id) && job.run_id === run.id &&
        job.head_sha === head && Array.isArray(job.steps), "GitHub Actions job identity or steps are incomplete");
      jobIds.add(job.id);
      const jobStatus = actionsStatus(job);
      if (["SUCCESS", "SKIPPED"].includes(jobStatus)) continue;
      const detail = describeJob(job, run.id, jobStatus);
      if (job.name === "verify") verifyJobs.push(detail);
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
    if (!ACTIVE.has(status) && !failures.some(job => job.runId === run.id) &&
      !stopped.some(({ detail }) => detail.runId === run.id)) {
      stopped.push({ detail: { runId: run.id }, job: null });
    }
  }
  return { count: runs.length, activeRuns, active, failures, aggregates, verifyJobs, stopped };
}

function hasUnexplainedFailedSteps(runs) {
  if (runs.failures.length !== runs.aggregates.size) return true;
  const aggregateRuns = new Set(runs.failures.map(({ runId }) => runId));
  const stoppedRuns = new Set(runs.stopped.map(({ detail }) => detail.runId));
  return aggregateRuns.size !== runs.failures.length ||
    [...aggregateRuns].some(runId => !stoppedRuns.has(runId));
}

function jobCheckUrl(prefix, { runId, jobId }) {
  return `https://github.com/${prefix.slice("repos/".length)}/actions/runs/${runId}/job/${jobId}`.toLowerCase();
}

function finalizingAggregates(verifyJobs, cancelledRuns) {
  const finalizing = new Set();
  for (const [runId, jobs] of Map.groupBy(verifyJobs, job => job.runId)) {
    const [job] = jobs;
    if (jobs.length === 1 && cancelledRuns.has(runId) &&
      (ACTIVE.has(job.status) || ["FAILURE", "CANCELLED"].includes(job.status))) {
      finalizing.add(job);
    }
  }
  return finalizing;
}

async function runnerOutage(checks, runs, finalizing, api, prefix, head) {
  const explained = [...runs.stopped.map(({ detail }) => detail), ...runs.aggregates];
  const jobUrls = new Set(explained.map(job => jobCheckUrl(prefix, job)));
  if (!checks.every(check => checkPassed(check) || (
    CONCLUSIONS.has(check.status) && typeof check.detailsUrl === "string" &&
    jobUrls.has(check.detailsUrl.toLowerCase())
  ))) {
    return { blockedBy: "Additional check failures prevent runner outage advice" };
  }

  const affected = new Map();
  for (const { detail, job } of runs.stopped) {
    if (detail.status === "CANCELLED" && finalizing.has(detail)) continue;
    const verified = job && ["FAILURE", "CANCELLED"].includes(detail.status) && job.steps.length === 0 &&
      await runnerAcquisitionFailed(api, prefix, head, job);
    if (!verified) {
      return { blockedBy: "Terminal CI evidence does not establish a failed step or a runner acquisition error" };
    }
    const entry = affected.get(detail.runId) ?? {
      runId: detail.runId, command: `gh run rerun ${detail.runId} --failed`, jobs: [],
    };
    entry.jobs.push(detail);
    affected.set(detail.runId, entry);
  }
  return { reruns: [...affected.values()] };
}

async function classify({ pr, commit }, checks, threads, runs, api, prefix, transport, now) {
  if (runs.failures.length && hasUnexplainedFailedSteps(runs)) {
    return { state: "REAL_CI_FAILURE", failures: runs.failures, threads };
  }
  if (threads.length) return { state: "AIKIDO_THREAD", threads };
  const activeChecks = checks.filter(check => ACTIVE.has(check.status));
  const running = runs.activeRuns.size || runs.active.length || activeChecks.length
    ? { state: "RUNNING", activeRuns: runs.activeRuns.size,
      jobs: runs.active.length ? runs.active : activeChecks.map(({ name, status }) => ({ name, status })) }
    : null;
  const cancelledRuns = new Set(runs.stopped
    .filter(({ detail, job }) => job && job.name !== "verify" && detail.status === "CANCELLED" && job.steps.length === 0)
    .map(({ detail }) => detail.runId));
  const finalizing = finalizingAggregates(runs.verifyJobs, cancelledRuns);
  if (running) {
    const finalizingUrls = new Set([...finalizing].map(job => jobCheckUrl(prefix, job)));
    if ([...runs.activeRuns].some(([runId, status]) => status !== "IN_PROGRESS" || !cancelledRuns.has(runId)) ||
      runs.active.some(job => !finalizingUrls.has(jobCheckUrl(prefix, job))) ||
      activeChecks.some(check => typeof check.detailsUrl !== "string" ||
        !finalizingUrls.has(check.detailsUrl.toLowerCase()))) return running;
  }
  if (runs.stopped.length) {
    // The bound aggregate may still appear active in the rollup after its shards settle.
    const outage = await runnerOutage(checks.filter(check => !ACTIVE.has(check.status)), runs, finalizing,
      api, prefix, pr.headRefOid);
    if (outage.blockedBy) {
      if (running && !runs.failures.length) return running;
      requireEvidence(runs.failures.length > 0, outage.blockedBy);
      return { state: "REAL_CI_FAILURE", failures: runs.failures, threads };
    }
    return { state: "RUNNER_OUTAGE_RERUNNABLE", reruns: outage.reruns };
  }
  const checksPassed = checks.every(checkPassed);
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
        return { state: "WEBHOOK_MISSING_REOPENABLE", actionsStatus };
      }
    }
  }
  throw new RetryableObservationError("Evidence does not support a PR snapshot state");
}

async function observe({ owner, repo, pr: number }, transport, now) {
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
  const commit = pr.commits?.nodes?.[0]?.commit;
  requireEvidence(commit?.oid === pr.headRefOid, "GitHub check rollup is not bound to the PR head");
  const checks = readChecks(commit);
  const threads = readThreads(pr.reviewThreads);
  const prefix = `repos/${owner}/${repo}`;
  const runs = await readRuns(api, prefix, pr.headRefOid, now);
  const result = await classify({ pr, commit }, checks, threads, runs, api, prefix, transport, now);
  const current = await query(HEAD_QUERY);
  if (current.headRefOid !== pr.headRefOid || current.mergeStateStatus !== pr.mergeStateStatus) {
    throw new RetryableObservationError("PR head or merge state changed during observation");
  }
  const output = { ...result, repository: `${owner}/${repo}`, pr: number,
    head: pr.headRefOid, mergeStateStatus: pr.mergeStateStatus, unresolvedThreads: threads.length,
    workflowRuns: runs.count };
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
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main(process.argv.slice(2));
}
