import { randomUUID } from "node:crypto";
import path from "node:path";
import {
  gitValue, lanes, operatorHandle, readPrivate, refuse, requireEvidence, savePrivate, sha256Hex, validCalendarDate, validChangeId,
  wikiClaimFreshness as freshness, wikiGitObjectId as objectId,
} from "./lib.mjs";

const minute = 60_000;
const workingTtl = 120 * minute;
export const maxTtl = 24 * 60 * minute;
const digest = /^[a-f0-9]{64}$/;
export const blocked = new Set(["awaiting-operator", "awaiting-ci", "awaiting-review"]);
export const renewable = new Set(["working", "publication-pending", ...blocked]);
export const terminal = new Set(["released", "revoked", "gc"]);
export const noncePattern = /^[a-f0-9]{32}$/;

function timestamp(value) {
  return typeof value === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(Date.parse(value)).toISOString() === value ? Date.parse(value) : NaN;
}

function ttlLimit(state) {
  return blocked.has(state) ? maxTtl : workingTtl;
}

export function validateClaimRecord(record, changeId, filename) {
  requireEvidence(record?.schema === 1 && record.policy_version === 1, "Unknown or invalid claim schema or policy");
  const { epoch, seq, nonce, state } = record;
  const claimed = timestamp(record.claimed_at);
  const renewed = timestamp(record.renewed_at);
  const expires = timestamp(record.expires_at);
  requireEvidence(record.change_id === changeId && validChangeId(changeId) && operatorHandle.test(record.owner ?? "") &&
    noncePattern.test(nonce ?? "") && Number.isSafeInteger(epoch) && epoch > 0 && Number.isSafeInteger(seq) && seq > 0 &&
    filename === epoch + "-" + nonce + "-" + seq + ".json" &&
    (renewable.has(state) || terminal.has(state)) && [...lanes, "shipped"].includes(record.lane_at_claim) &&
    digest.test(record.brief_sha256 ?? "") && claimed <= renewed && renewed <= expires &&
    record.max_ttl === maxTtl && expires - renewed <= record.max_ttl &&
    (renewable.has(state) ? expires > renewed && expires - renewed <= ttlLimit(state) : expires === renewed) &&
    (state === "revoked" ? operatorHandle.test(record.revoked_by ?? "") : record.revoked_by === undefined),
  "Malformed lease record or TTL exceeds policy");
  return record;
}

export function leaseTtl(options, state, prior, now) {
  const requested = options.ttl;
  if (requested !== undefined && !/^[1-9]\d*(?:m|h)$/.test(requested)) refuse("ttl-invalid", "Use a bounded positive TTL such as 90m or 6h");
  const defaultTtl = prior?.state === state && blocked.has(state)
    ? Date.parse(prior.expires_at) - Date.parse(prior.renewed_at) : workingTtl;
  const value = requested === undefined ? defaultTtl : Number(requested.slice(0, -1)) * (requested.endsWith("h") ? 60 : 1) * minute;
  if (!Number.isSafeInteger(value) || value <= 0 || value > ttlLimit(state) || (requested !== undefined && !blocked.has(state))) {
    refuse("ttl-invalid", "TTL is outside the selected lease class");
  }
  if (state === "working" && prior?.state !== undefined && prior.state !== "working") {
    const remaining = Date.parse(prior.expires_at) - now;
    if (remaining <= 0) refuse("ttl-invalid", "Renew the existing lease class before returning an expired lease to working");
    return Math.min(value, remaining);
  }
  return value;
}

export function renewalDecision(record, now = Date.now()) {
  const duration = Date.parse(record?.expires_at) - Date.parse(record?.renewed_at);
  const remaining = Date.parse(record?.expires_at) - now;
  const valid = renewable.has(record?.state) && Number.isFinite(duration) && duration > 0;
  const threshold = Math.max(duration / 2, 30 * minute);
  const renew = valid && remaining > 0 && remaining < threshold;
  return {
    renew,
    warn: valid && remaining > 0 && remaining < duration / 4,
    expired: !valid || remaining <= 0,
    wakeInMs: valid && remaining > 0 ? Math.max(1, Math.min(30 * minute, renew ? remaining / 2 : remaining - threshold + 1)) : 0,
  };
}

export const githubRepo = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const commitSha = /^[a-f0-9]{40}$/;
const refNumber = (value) => Number.isSafeInteger(value) && value > 0;
export const sameRemote = (left, right) => typeof left === "string" && typeof right === "string" && left.toLowerCase() === right.toLowerCase();

function referenceNumbers(value, identity, kind) {
  if (!value || ["none", "null", "[]"].includes(value.trim())) return [];
  return [...new Set(value.replace(/^\[|\]$/g, "").split(/[,\s]+/).filter(Boolean).map((token) => {
    if (/^#?[1-9]\d*$/.test(token) && refNumber(Number(token.replace("#", "")))) return Number(token.replace("#", ""));
    const url = new URL(token);
    const match = /^\/([^/]+\/[^/]+)\/(issues|pull)\/([1-9]\d*)$/.exec(url.pathname);
    if (url.protocol !== "https:" || url.host !== identity.host || url.username || url.password || url.search || url.hash ||
        !match || !sameRemote(match[1], identity.repository) || match[2] !== kind || !refNumber(Number(match[3]))) {
      throw new Error(`Invalid declared GitHub ${kind} reference`);
    }
    return Number(match[3]);
  }))];
}

export function readClaim(data, identity) {
  const headRepo = data.head_repository ?? identity.repository;
  const branch = data.head_branch ?? data.worktree_branch ?? data.branch ??
    `${/closure|finish|archive/.test(data.stage ?? "") ? "closure" : "change"}/${data.change_id}`;
  if (!validChangeId(data.change_id) || !githubRepo.test(headRepo) || !branch || /[\s\x00-\x1f]/.test(branch)) {
    throw new Error("Unverified change branch identity");
  }
  const head = data.pr_head ?? data.worktree_head;
  if (head && head !== "null" && !commitSha.test(head)) throw new Error("Invalid declared PR head");
  return { branch, headRepo, head: commitSha.test(head ?? "") ? head : null,
    issues: referenceNumbers(data.github_issue, identity, "issues"), pulls: referenceNumbers(data.prs, identity, "pull") };
}

export function matchesHead(pull, claim) {
  return sameRemote(pull.headRepo, claim.headRepo) && pull.headRef === claim.branch && (!claim.head || pull.headSha === claim.head);
}

export function sameBranchClaim(left,right) {
  return sameRemote(left.headRepo,right.headRepo) && left.branch === right.branch;
}

export function pullIdentity(row, identity) {
  const { base, head, html_url: url, number, state } = row ?? {};
  const validSide = (side) => typeof side?.ref === "string" && side.ref.length > 0 && commitSha.test(side.sha) &&
    githubRepo.test(side.repo?.full_name ?? "") && sameRemote(side.repo?.html_url, `https://${identity.host}/${side.repo?.full_name}`);
  if (!refNumber(number) || !sameRemote(url, `https://${identity.host}/${identity.repository}/pull/${number}`) ||
      !["open", "closed"].includes(state) || !validSide(base) || !validSide(head) || !sameRemote(base.repo.full_name, identity.repository)) {
    throw new Error("Pull request identity or refs unavailable");
  }
  return { number, state, baseRef: base.ref, baseSha: base.sha, headRepo: head.repo.full_name, headRef: head.ref, headSha: head.sha };
}

export function validShippedBrief(item) {
  const { status, shipped_date: shipped, shipped_commit: commit, receipt_sha256: receipt, summary } = item.data;
  return status === "shipped" && validCalendarDate(shipped) && path.basename(path.dirname(item.file)) === shipped.slice(0, 7) &&
    /^(?:[a-f0-9]{7,40}|[a-f0-9]{64})$/i.test(commit ?? "") &&
    (receipt === "none" || /^[a-f0-9]{64}$/i.test(receipt ?? "")) && Boolean(summary);
}

function pullNumbers(value, project) {
  if (value === "none") return [];
  const tokens = String(value ?? "").split(",").map((part) => part.trim());
  const ids = tokens.map((token) => {
    const plain = /^#?([1-9]\d*)$/.exec(token);
    const full = /^https:\/\/([^/]+)\/([^/]+\/[^/]+)\/pull\/([1-9]\d*)$/.exec(token);
    return Number(plain?.[1] ?? (full && full[1] === project.host && full[2].toLowerCase() === project.repository.toLowerCase() ? full[3] : NaN));
  });
  requireEvidence(ids.every((number) => Number.isSafeInteger(number) && number > 0) &&
    ids.length === new Set(ids).size, "Declared PR inventory is incomplete or ambiguous");
  return ids;
}

function repositoryApi(ledger, project, suffix = "", options) {
  return ledger.api(project.host, "repos/" + project.repository + suffix, options);
}

function defaultBranchEvidence(ledger, project) {
  const repo = repositoryApi(ledger, project).data;
  requireEvidence(repo?.full_name?.toLowerCase() === project.repository.toLowerCase() &&
    typeof repo.default_branch === "string" && repo.default_branch.length, "Target default branch is unverified");
  const branch = repositoryApi(ledger, project, "/branches/" + encodeURIComponent(repo.default_branch)).data;
  requireEvidence(branch?.name === repo.default_branch && objectId.test(branch.commit?.sha), "Target branch tip is unverified");
  return { branch: repo.default_branch, head: branch.commit.sha };
}

function associatedPulls(ledger, project, id, state) {
  const [owner] = project.repository.split("/");
  const query = new URLSearchParams({ state, head: owner + ":change/" + id, per_page: "100" });
  const result = repositoryApi(ledger, project, "/pulls?" + query, { pages: true }).data;
  requireEvidence(Array.isArray(result) && result.every((pull) => Number.isSafeInteger(pull?.number) && pull.head?.ref === "change/" + id &&
    pull.head?.repo?.full_name?.toLowerCase() === project.repository.toLowerCase() &&
    pull.base?.repo?.full_name?.toLowerCase() === project.repository.toLowerCase() && objectId.test(pull.head.sha)),
  "Matching pull requests are unverifiable");
  return result;
}

export function publicationEvidence(ledger, project, item, online) {
  if (item.lane !== "shipped") return { published: false };
  requireEvidence(validShippedBrief(item), "Shipped brief fails validation");
  const key = sha256Hex(project.host + "/" + project.repository.toLowerCase() + "/" + item.data.change_id).slice(0, 40);
  const name = "publication-" + key + ".json";
  const cache = readPrivate(ledger.directory, name);
  if (!online) {
    requireEvidence(cache?.schema === 1 && cache.brief === item.digest && typeof cache.published === "boolean" &&
      typeof cache.branch === "string" && objectId.test(cache.head) && Number.isFinite(cache.observedAt) &&
      Math.abs(ledger.now() - cache.observedAt) <= freshness, "Target publication evidence is missing or stale");
    return cache;
  }
  const numbers = pullNumbers(item.data.prs, project);
  const target = defaultBranchEvidence(ledger, project);
  const commit = repositoryApi(ledger, project, "/commits/" + item.data.shipped_commit, { missing: true });
  let published = false;
  if (!commit.missing) {
    const shippedOid = commit.data?.sha;
    requireEvidence(objectId.test(shippedOid) && shippedOid.startsWith(item.data.shipped_commit.toLowerCase()), "Shipped commit is unverified");
    let prsVerified;
    if (numbers.length) {
      prsVerified = numbers.map((number) => {
        const pull = repositoryApi(ledger, project, "/pulls/" + number).data;
        requireEvidence(pull?.number === number && typeof pull.merged === "boolean" &&
          pull.base?.repo?.full_name?.toLowerCase() === project.repository.toLowerCase(), "Declared PR is unverified");
        return pull.merged;
      }).every(Boolean);
    } else {
      const pulls = repositoryApi(ledger, project, "/commits/" + shippedOid + "/pulls?per_page=100", { pages: true }).data;
      requireEvidence(Array.isArray(pulls), "Commit pull requests are unverifiable");
      prsVerified = pulls.length === 0 && associatedPulls(ledger, project, item.data.change_id, "all").length === 0;
    }
    const compare = repositoryApi(ledger, project, "/compare/" + shippedOid + "..." + target.head).data;
    requireEvidence(["ahead", "behind", "diverged", "identical"].includes(compare?.status) &&
      objectId.test(compare.merge_base_commit?.sha) && compare.base_commit?.sha === shippedOid,
    "Shipped commit reachability is unverified");
    published = prsVerified && compare.merge_base_commit.sha === shippedOid && ["ahead", "identical"].includes(compare.status);
  }
  const observation = {
    schema: 1, brief: item.digest, ...target, published, observedAt: ledger.now(),
    ...(published && item.data.stage === "pr-open" && { observation: "stale-pr-open" }),
  };
  savePrivate(ledger.directory, name, observation);
  return observation;
}

export function inFlightEvidence(ledger, project, item) {
  if (ledger.fixture.inFlight) return ledger.fixture.inFlight(project, item);
  const id = item.data.change_id;
  // Verify access to the project before treating a branch 404 as absence.
  const target = defaultBranchEvidence(ledger, project);
  const branchRefs = new Set(["change/" + id, ...(item.data.head_branch ? [item.data.head_branch] : [])]);
  const branches = [...branchRefs].map((ref) => {
    requireEvidence(gitValue(ledger.root, ["check-ref-format", "refs/heads/" + ref]) !== null, "Change branch name is invalid");
    const branch = repositoryApi(ledger, project, "/branches/" + encodeURIComponent(ref), { missing: true });
    requireEvidence(branch.missing || (branch.data?.name === ref && objectId.test(branch.data.commit?.sha)),
      "Change branch evidence is unverified");
    return { ref, tip: branch.missing ? null : branch.data.commit.sha,
      time: branch.missing ? null : branch.data.commit.commit?.committer?.date ?? null };
  });
  let issue = null;
  if (item.data.github_issue && item.data.github_issue !== "none") {
    const url = "https://" + project.host + "/" + project.repository + "/issues/";
    requireEvidence(item.data.github_issue.toLowerCase().startsWith(url.toLowerCase()), "Issue identity is unverified");
    const number = Number(item.data.github_issue.slice(url.length));
    requireEvidence(Number.isSafeInteger(number) && number > 0, "Invalid issue reference");
    const data = repositoryApi(ledger, project, "/issues/" + number).data;
    requireEvidence(data?.number === number && ["open", "closed"].includes(data.state), "Issue state is unverified");
    issue = { number, state: data.state };
  }
  const pulls = new Map(associatedPulls(ledger, project, id, "open")
    .map((pull) => [pull.number, { number: pull.number, head: pull.head.sha, state: "open" }]));
  const declared = item.data.prs;
  for (const number of (!declared || declared === "[]" ? [] : pullNumbers(declared, project))) {
    const pull = repositoryApi(ledger, project, "/pulls/" + number).data;
    requireEvidence(pull?.number === number && ["open", "closed"].includes(pull.state) && objectId.test(pull.head?.sha) &&
      pull.base?.repo?.full_name?.toLowerCase() === project.repository.toLowerCase(), "Declared PR evidence is unverified");
    pulls.set(number, { number, head: pull.head.sha, state: pull.state });
  }
  return {
    target,
    branch: branches.find(({ tip }) => tip)?.tip ?? null,
    branches,
    pulls: [...pulls.values()].sort((a, b) => a.number - b.number),
    issue,
  };
}

export function leaseTerms(context, current, action, options) {
  const { ledger, item } = context;
  const prior = current.record;
  const fresh = ["acquire", "steal", "revoke"].includes(action) || (action === "gc" && terminal.has(prior?.state));
  let state;
  if (action === "ship") state = "publication-pending";
  else if (action === "release") state = "released";
  else if (action === "revoke") state = "revoked";
  else if (action === "gc") state = "gc";
  else state = options.state ?? (action === "renew" ? prior.state : "working");
  if (!(renewable.has(state) || terminal.has(state)) ||
      (options.state && (!renewable.has(state) || !["acquire", "renew", "steal"].includes(action))) ||
      (state === "publication-pending" && action !== "ship" && prior?.state !== state && item.lane !== "shipped") ||
      (action === "renew" && prior.state === "publication-pending" && state !== prior.state)) {
    refuse("ttl-invalid", "Invalid lease class");
  }
  const clock = ledger.now();
  if (prior && Date.parse(prior.renewed_at) > clock) refuse("pending-unverifiable", "Local clock predates the observed renewal");
  if (options.ttl && terminal.has(state)) refuse("ttl-invalid", "Terminal events do not accept a TTL");
  const duration = terminal.has(state) ? 0 : leaseTtl(options, state, fresh ? null : prior, clock);
  return { fresh, state, clock, duration };
}

export function buildRecord(context, owner, current, action, terms) {
  const { id, item } = context;
  const prior = current.record;
  const { fresh, state, clock, duration } = terms;
  const stamp = new Date(clock).toISOString();
  return {
    schema: 1, policy_version: 1, change_id: id, owner: action === "revoke" ? prior.owner : fresh ? owner : prior.owner,
    nonce: fresh ? randomUUID().replaceAll("-", "") : prior.nonce,
    epoch: fresh ? (prior?.epoch ?? 0) + 1 : prior.epoch,
    seq: fresh ? 1 : prior.seq + 1,
    claimed_at: fresh ? stamp : prior.claimed_at, renewed_at: stamp, expires_at: new Date(clock + duration).toISOString(),
    max_ttl: maxTtl, state, lane_at_claim: fresh ? item.lane : prior.lane_at_claim, brief_sha256: item.digest,
    ...(action === "revoke" && { revoked_by: owner }),
  };
}
