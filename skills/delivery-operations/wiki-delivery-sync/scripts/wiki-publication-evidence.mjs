import { createHash, randomUUID } from "node:crypto";
import { formatYamlScalar } from "./wiki-help.mjs";
import path from "node:path";

export const slugPattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
export const ulidPattern = /^[0-7][0-9a-hjkmnp-tv-z]{25}$/;
export const datePattern = /^\d{4}-\d{2}-\d{2}$/;
export const yearMonthPattern = /^\d{4}-\d{2}$/;
export const lanes = ["now", "next", "later", "parked", "contributed"];

export function validCalendarDate(value) {
  if (typeof value !== "string" || !datePattern.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

export function validChangeId(id) {
  return typeof id === "string" && slugPattern.test(id.slice(0, -27)) && id.at(-27) === "-" && ulidPattern.test(id.slice(-26));
}

export function matchesBriefIdentity({ file, data }, project, lane) {
  return data.type === "brief" && validChangeId(data.change_id) && data.project === project && data.lane === lane &&
    data.slug === data.change_id.slice(0, -27) && path.basename(file) === `${data.change_id}.md`;
}

export function briefIdClaims({ file, data }) {
  return new Set([data.change_id, path.basename(file, ".md")].filter(validChangeId));
}

export function sha256Hex(content) {
  return createHash("sha256").update(content).digest("hex");
}

export const wikiGitHubHost = /^(?:github\.com|[a-z0-9-]+\.ghe\.com)$/;
export const wikiGitObjectId = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;

const codes = Object.freeze({
  "already-published": 1, claimed: 2, "foreign-claim": 3, "owner-mismatch": 4,
  "pending-unverifiable": 5, "dependency-blocked": 6, "ttl-invalid": 7,
  "cas-conflict": 8, "claim-lost": 9, "needs-operator-card": 10,
});

export class ClaimRefusal extends Error {
  constructor(result, detail) {
    super([result, detail].filter(Boolean).join(" - "));
    this.result = result;
    this.exitCode = codes[result];
  }
}

export function refuse(result, detail) {
  throw new ClaimRefusal(result, detail);
}

export function requireEvidence(ok, detail) {
  if (!ok) refuse("pending-unverifiable", detail);
}

export function githubIdentity(value) {
  const match = /^(?:https:\/\/|ssh:\/\/git@|git@)(github\.com|[a-z0-9-]+\.ghe\.com)(?:\/|:)([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+?)(?:\.git)?$/i.exec(value ?? "");
  return match && { host: match[1].toLowerCase(), repository: match[2].toLowerCase() };
}

export const wikiClaimFreshness = 15 * 60_000;

export const operatorHandle = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;

const objectId = wikiGitObjectId;
const freshness = wikiClaimFreshness;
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
    issues: referenceNumbers(data.github_issue, { ...identity, repository: identity.issueRepository ?? identity.repository }, "issues"),
    pulls: referenceNumbers(data.prs, identity, "pull") };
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
  const selected = project.target?.branch ?? repo.default_branch;
  const branch = repositoryApi(ledger, project, "/branches/" + encodeURIComponent(selected)).data;
  requireEvidence(branch?.name === selected && objectId.test(branch.commit?.sha), "Target branch tip is unverified");
  return { branch: selected, head: branch.commit.sha };
}

function associatedPulls(ledger, project, id, state) {
  const fork = project.fork ?? project.repository;
  const [owner] = fork.split("/");
  const query = new URLSearchParams({ state, head: owner + ":change/" + id, per_page: "100" });
  const result = repositoryApi(ledger, project, "/pulls?" + query, { pages: true }).data;
  requireEvidence(Array.isArray(result) && result.every((pull) => Number.isSafeInteger(pull?.number) && pull.head?.ref === "change/" + id &&
    pull.head?.repo?.full_name?.toLowerCase() === fork.toLowerCase() &&
    pull.base?.repo?.full_name?.toLowerCase() === project.repository.toLowerCase() && objectId.test(pull.head.sha)),
  "Matching pull requests are unverifiable");
  return result;
}

export function publicationEvidence(ledger, project, item, online) {
  if (item.lane !== "shipped") return { published: false };
  requireEvidence(validShippedBrief(item), "Shipped brief fails validation");
  // A project's later adoption of external authority cannot move an earlier
  // operator shipment or its cached evidence to a different repository.
  if (project.target && !Object.hasOwn(item.data, "upstream_pr")) project = { ...project, target: null };
  if (project.target) {
    requireEvidence(/^[a-f0-9]{64}$/i.test(item.data.receipt_sha256) && /^[a-f0-9]{40}$/i.test(item.data.shipped_commit),
      "Missing external receipt or integrated commit");
    project = { ...project, fork: project.repository, repository: project.target.repo };
  }
  const scope = project.target ? JSON.stringify([project.fork, project.target.branch ?? null]) : "";
  const key = sha256Hex(project.host + "/" + project.repository.toLowerCase() + "/" + item.data.change_id + scope).slice(0, 40);
  const name = "publication-" + key + ".json";
  const cache = ledger.readPrivate(ledger.directory, name);
  if (!online) {
    requireEvidence(cache?.schema === 1 && cache.brief === item.digest && typeof cache.published === "boolean" &&
      typeof cache.branch === "string" && objectId.test(cache.head) && Number.isFinite(cache.observedAt) &&
      Math.abs(ledger.now() - cache.observedAt) <= freshness, "Target publication evidence is missing or stale");
    return cache;
  }
  const numbers = pullNumbers(project.target ? item.data.upstream_pr : item.data.prs, project);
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
        return pull.merged && (!project.target || (pull.base.ref === target.branch && pull.merge_commit_sha === shippedOid &&
          pull.head?.repo?.full_name?.toLowerCase() === project.fork.toLowerCase()));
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
  ledger.savePrivate(ledger.directory, name, observation);
  return observation;
}

export function declaredPulls({ lane, data }) {
  if ((lane ?? data.lane) === "parked" && data.status === "parked") return data.prs;
  return data.upstream_pr ?? data.prs;
}

export function inFlightEvidence(ledger, project, item) {
  if (ledger.fixture.inFlight) return ledger.fixture.inFlight(project, item);
  const id = item.data.change_id;
  // Verify access to the project before treating a branch 404 as absence.
  const upstream = project.target ? { ...project, repository: project.target.repo, fork: project.repository } : project;
  const target = defaultBranchEvidence(ledger, upstream);
  const branchRefs = new Set(["change/" + id, ...(item.data.head_branch ? [item.data.head_branch] : [])]);
  const branches = [...branchRefs].map((ref) => {
    requireEvidence(ledger.gitValue(ledger.root, ["check-ref-format", "refs/heads/" + ref]) !== null, "Change branch name is invalid");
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
  const pulls = new Map(associatedPulls(ledger, upstream, id, "open")
    .map((pull) => [pull.number, { number: pull.number, head: pull.head.sha, state: "open" }]));
  const declared = declaredPulls(item);
  for (const number of (!declared || declared === "[]" ? [] : pullNumbers(declared, upstream))) {
    const pull = repositoryApi(ledger, upstream, "/pulls/" + number).data;
    requireEvidence(pull?.number === number && ["open", "closed"].includes(pull.state) && objectId.test(pull.head?.sha) &&
      pull.base?.repo?.full_name?.toLowerCase() === upstream.repository.toLowerCase() &&
      (!project.target || pull.head?.repo?.full_name?.toLowerCase() === project.repository.toLowerCase()), "Declared PR evidence is unverified");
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

export function parseApiResponse(response, pages, missing) {
  const output = response.stdout ?? "";
  if (response.status !== 0) {
    if (missing && /^HTTP\/\S+ 404\b/.test(output)) return { missing: true };
    refuse("pending-unverifiable", "GitHub evidence is unavailable");
  }
  const divider = /\r?\n\r?\n/.exec(output);
  requireEvidence(pages || divider, "GitHub response headers are unavailable");
  const headers = pages ? "" : output.slice(0, divider.index);
  const text = pages ? output : output.slice(divider.index + divider[0].length);
  try {
    const data = JSON.parse(text);
    if (pages && (!Array.isArray(data) || !data.every(Array.isArray))) throw new Error();
    const date = /^date:\s*([^\r\n]+)\r?$/im.exec(headers)?.[1];
    return { data: pages ? data.flat() : data, time: date ? Date.parse(date) : null };
  } catch {
    refuse("pending-unverifiable", "GitHub returned incomplete evidence");
  }
}

export function parseRoster(value) {
  const handles = String(value ?? "").split(",").map((handle) => handle.trim());
  requireEvidence(handles.every((handle) => operatorHandle.test(handle)) &&
    handles.length === new Set(handles.map((handle) => handle.toLowerCase())).size, "Shared owner roster is missing or malformed");
  return new Set(handles);
}

export function parseWorktrees(output) {
  const blocks = output.split("\0\0").filter(Boolean);
  const entries = [];
  for (const [index, block] of blocks.entries()) {
    const [location, ...fields] = block.split("\0");
    const worktreePath = location.slice("worktree ".length);
    if (!location.startsWith("worktree ") || !path.isAbsolute(worktreePath)) throw new Error("Worktree inventory unavailable");
    if (fields.includes("bare")) continue;
    let head;
    let branch = null;
    let prunable = false;
    for (const field of fields) {
      if (field.startsWith("HEAD ")) {
        const value = field.slice("HEAD ".length);
        if (/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value)) head = /^0+$/.test(value) ? null : value;
      }
      else if (field.startsWith("branch refs/heads/")) branch = field.slice("branch refs/heads/".length);
      else if (field === "prunable" || field.startsWith("prunable ")) prunable = true;
    }
    if (head === undefined) throw new Error("Worktree inventory unavailable");
    entries.push({
      path: worktreePath,
      head,
      branch,
      prunable,
      isPrimary: index === 0,
    });
  }
  if (!entries.length) throw new Error("Worktree inventory unavailable");
  return entries;
}

export function validateRuleset(rule, id, types, effective) {
  const matcher = rule?.conditions?.ref_name;
  requireEvidence(rule?.id === id && rule.target === "branch" && rule.enforcement === "active" &&
    Array.isArray(matcher?.include) && matcher.include.includes("refs/heads/claims") &&
    Array.isArray(matcher.exclude) && matcher.exclude.length === 0 &&
    Array.isArray(rule.bypass_actors) && rule.bypass_actors.length === 0 && rule.current_user_can_bypass === "never" &&
    Array.isArray(rule.rules) && rule.rules.length > 0 && rule.rules.every((item) => types.includes(item?.type)) &&
    effective.filter((row) => row.ruleset_id === id).every(({ type }) => rule.rules.some((item) => item.type === type)),
  "Ruleset applicability, bypass or rules are unverifiable");
}

export function latestClaim(events) {
  let previous;
  for (const event of events) {
    if (!previous || event.epoch !== previous.epoch) {
      requireEvidence(event.epoch === (previous?.epoch ?? 0) + 1 && event.seq === 1 &&
        (!previous || event.nonce !== previous.nonce), "Claim epochs are not contiguous");
    } else {
      requireEvidence(!terminal.has(previous.state) && event.seq === previous.seq + 1 &&
        event.owner === previous.owner && event.nonce === previous.nonce &&
        event.claimed_at === previous.claimed_at && event.lane_at_claim === previous.lane_at_claim &&
        event.renewed_at >= previous.renewed_at, "Claim history is inconsistent");
    }
    previous = event;
  }
  return previous ?? null;
}

export function validateCheckpoint(item) {
  if (!item) return null;
  const prior = item.pending_prior;
  const validPending = item.pending_seq === undefined || (Number.isSafeInteger(item.pending_seq) && item.pending_seq > 0 &&
    item.pending_nonce === item.nonce && Number.isFinite(item.pending_started_at) && operatorHandle.test(item.pending_actor ?? "") &&
    typeof item.pending_log === "boolean" && (prior === null ||
      (noncePattern.test(prior?.nonce ?? "") && Number.isSafeInteger(prior?.epoch) && prior.epoch > 0)));
  requireEvidence(item.schema === 1 && objectId.test(item.expected_oid) && noncePattern.test(item.nonce) &&
    Number.isSafeInteger(item.epoch) && item.epoch > 0 &&
    ((item.pending_target_oid === null && item.pending_op === null) ||
      (objectId.test(item.pending_target_oid) && ["acquire", "renew", "steal", "release", "revoke", "gc", "ship"].includes(item.pending_op) &&
        validPending)),
  "Invalid holder checkpoint");
  return item;
}

export function lookupBrief(briefs, id, optional = false) {
  const matches = briefs.get(id);
  if (!matches && optional) return null;
  requireEvidence(matches?.length === 1 && matches[0].valid, "Shared brief identity is missing, invalid or ambiguous: " + id);
  return matches[0];
}

export function dependencyIds(value) {
  if (value === "none") return [];
  const ids = [...String(value ?? "").matchAll(/(?:\[\[([\w-]+)(?:\|[^\]]+)?\]\]|([a-z0-9-]+))(?:[,\s]+|$)/g)];
  const tokens = ids.map((match) => match[1] ?? match[2]);
  requireEvidence(ids.map((match) => match[0]).join("").trim() === String(value ?? "").trim() &&
    tokens.length > 0 && tokens.every(validChangeId) && new Set(tokens).size === tokens.length,
  "depends_on requires distinct full change IDs or none");
  return tokens;
}

export function claimCard(context, operation, successor, owner, state, evidence, publication) {
  const { snapshot, item, id, project, briefs } = context;
  const dependents = [...briefs.entries()].filter(([, entries]) => entries.some((entry) => {
    try { return dependencyIds(entry.data.depends_on).includes(id); } catch { return false; }
  })).map(([dependent]) => dependent).sort();
  return {
    schema: 1, project: project.project, change_id: id, operation, successor, operator: owner,
    ledger_oid: snapshot.oid, shared_oid: snapshot.sharedOid, brief_sha256: item.digest,
    record: state.record, evidence,
    publication: { published: publication.published, branch: publication.branch ?? null, head: publication.head ?? null },
    dependents,
  };
}

export function validateCustody(context, owner, workingOwner, status, live, allowBootstrap) {
  const sharedOwner = context.item.data.owner;
  if ((workingOwner ?? null) !== (sharedOwner ?? null)) refuse("owner-mismatch", "Working brief owner differs from shared ownership");
  if (allowBootstrap && !sharedOwner && context.item.lane === "later" && !status.record) return { ...status, needsBootstrap: true };
  if (sharedOwner !== owner) refuse("owner-mismatch", "Shared brief owner does not match the operator");
  if (status.record?.owner && status.record.owner !== owner) refuse("foreign-claim", "Claim belongs to another operator");
  if (!status.held || (live && !status.live) || !renewable.has(status.record?.state)) refuse("claim-lost", "Matching renewable holder custody is unavailable");
  return status;
}

export function projectClaim(status, dependencies, owner) {
  const result = !dependencies.ok ? "dependency-blocked" : !status.record ? "available" :
    status.live ? (status.held && status.record.owner === owner ? "claimed" : "foreign-claim") :
    renewable.has(status.record.state) ? "expired" : status.record.state;
  return { ...status, result, dependencies };
}

export function claimLog(project, id, action, record, oid) {
  const day = record.renewed_at.slice(0, 10);
  const file = "logs/" + day.slice(0, 7) + "/" + day + "-" + id + "-" + action + "-" + record.epoch + ".md";
  const summary = "Brief claim " + action + " for " + id;
  const content = [
    "---", "type: log-entry", "date: " + formatYamlScalar(day), "project: " + formatYamlScalar(project),
    "summary: " + formatYamlScalar(summary), "---", "",
    "# Brief claim " + action, "", "Change " + id + " has claim event " + oid + " for " + record.owner + ".", "",
  ].join("\n");
  return { file, content };
}

export function confirmedReassignment(card, projectName, id, snapshot, original, data, operator, project, lane) {
  return card?.operation === "owner" && card.project === projectName && card.change_id === id &&
    card.shared_oid === snapshot.sharedOid && card.ledger_oid === snapshot.oid && card.brief_sha256 === original.digest &&
    card.successor === data.owner && card.operator === operator && project.roster?.has(operator) && lane === original.lane;
}
