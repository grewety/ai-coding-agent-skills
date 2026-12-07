import { randomUUID } from "node:crypto";
import { existsSync, lstatSync, readFileSync, unlinkSync } from "node:fs";
import path from "node:path";
import {
  assertUnlinkedPath, atomicWrite, claimSnapshot, fileSnapshot, git, gitValue, githubIdentity, isAncestor,
  lanes, localGitEnv, matchesBriefIdentity, refuse, requireEvidence, wikiGitHubHost, wikiGitObjectId,
  observeProtection, onlineSnapshot, openLedger, parseFrontmatter, privateFile, projectRepository,
  readPrivate, readSnapshot, runGit, safeVaultPath, savePrivate, sha256Hex, sleepSync, treeEntries,
  upsertField, validCalendarDate, validChangeId, wikiClaimBranch as claimBranch,
  wikiClaimFreshness as freshness, withLedgerLock,
} from "./lib.mjs";

export { ClaimRefusal, claimSnapshot, githubClaimProtection } from "./lib.mjs";

const minute = 60_000;
const workingTtl = 120 * minute;
const maxTtl = 24 * 60 * minute;
const objectId = wikiGitObjectId;
const digest = /^[a-f0-9]{64}$/;
export const operatorHandle = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;
const repositoryName = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const hostName = wikiGitHubHost;
const blocked = new Set(["awaiting-operator", "awaiting-ci", "awaiting-review"]);
const renewable = new Set(["working", "publication-pending", ...blocked]);
const terminal = new Set(["released", "revoked", "gc"]);
const noncePattern = /^[a-f0-9]{32}$/;

function evidenceRead(read, detail) {
  try {
    return read();
  } catch (error) {
    if (error.result) throw error;
    refuse("pending-unverifiable", detail);
  }
}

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

function ledgerRecord(root, tip, id) {
  requireEvidence(validChangeId(id), "Invalid change identity");
  const prefix = "claims/" + id + "/";
  const files = treeEntries(root, tip, prefix);
  if (git(root, ["log", "--full-history", "--max-count=1", "--no-renames", "--format=%H", "--diff-filter=DMT", tip, "--", prefix]).stdout.trim()) {
    refuse("claim-lost", "History rewrote or removed an immutable claim record");
  }
  const events = files.map(({ file, mode, oid }) => {
    requireEvidence(mode === "100644" && file.startsWith(prefix), "Claim path is not a regular immutable record");
    let record;
    try {
      record = JSON.parse(git(root, ["cat-file", "blob", oid], { maxBuffer: 16_384 }).stdout);
    } catch {
      refuse("pending-unverifiable", "Unparseable claim record");
    }
    return validateClaimRecord(record, id, file.slice(prefix.length));
  }).sort((a, b) => a.epoch - b.epoch || a.seq - b.seq);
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

function readCheckpoint(ledger, id) {
  const item = readPrivate(ledger.directory, id + ".json");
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

function pathUnchanged(root, base, tip, id) {
  return base === tip || (isAncestor(root, base, tip) &&
    git(root, ["log", "--full-history", "--format=%H", base + ".." + tip, "--", "claims/" + id + "/"]).stdout.trim() === "");
}

function verifyHolder(ledger, snapshot, id, record) {
  const checkpoint = readCheckpoint(ledger, id);
  if (!checkpoint) return false;
  if (checkpoint.pending_target_oid === snapshot.oid) {
    if (!record || record.nonce !== checkpoint.nonce || record.epoch !== checkpoint.epoch) refuse("claim-lost", "Pending append does not match the record");
    return true;
  }
  if (checkpoint.pending_target_oid) {
    if (!pathUnchanged(ledger.root, checkpoint.expected_oid, snapshot.oid, id)) {
      refuse("claim-lost", "Claim path changed during an uncertain push");
    }
    refuse("cas-conflict", "Claim append acknowledgment is unresolved. Run brief-claim settle.");
  }
  if (!record || record.nonce !== checkpoint.nonce || record.epoch !== checkpoint.epoch ||
      !pathUnchanged(ledger.root, checkpoint.expected_oid, snapshot.oid, id)) {
    refuse("claim-lost", "Claim path changed or previously held claim disappeared");
  }
  return true;
}

function finishCheckpoint(ledger, id, oid, record) {
  if (terminal.has(record.state)) {
    const file = privateFile(ledger.directory, id + ".json");
    if (existsSync(file)) unlinkSync(file);
    return;
  }
  savePrivate(ledger.directory, id + ".json", {
    schema: 1, expected_oid: oid, pending_target_oid: null, pending_op: null,
    pending_seq: null, pending_nonce: null, pending_started_at: null,
    nonce: record.nonce, epoch: record.epoch,
  });
}

function targetProject(ledger, snapshot, project) {
  requireEvidence(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(project ?? ""), "Invalid project");
  const prefix = "projects/" + project;
  const profilePath = prefix + "/PROJECT.md";
  const profileFile = treeEntries(ledger.root, snapshot.sharedOid, profilePath);
  requireEvidence(profileFile.length === 1 && profileFile[0].file === profilePath && profileFile[0].mode === "100644",
    "Canonical project profile is unverified");
  const text = git(ledger.root, ["show", snapshot.sharedOid + ":" + profilePath]).stdout;
  const { data } = parseFrontmatter(text);
  requireEvidence(data.project_key === undefined || data.project_key === project, "Wrong shared project identity");
  const repository = projectRepository(data, project);
  const host = data.repository_host ?? "github.com";
  requireEvidence(repositoryName.test(repository ?? "") && hostName.test(host), "Target repository identity is unverified");
  return { prefix, repository, host, project, roster: parseRoster(data.owners) };
}

function parseRoster(value) {
  const handles = String(value ?? "").split(",").map((handle) => handle.trim());
  requireEvidence(handles.every((handle) => operatorHandle.test(handle)) &&
    handles.length === new Set(handles.map((handle) => handle.toLowerCase())).size, "Shared owner roster is missing or malformed");
  return new Set(handles);
}

function selectedOperator(project, options) {
  const owner = options.owner ?? process.env.WIKI_OPERATOR;
  if (!project.roster.has(owner)) refuse("owner-mismatch", "Operator must match a handle on the shared roster");
  return owner;
}

function sharedBriefs(ledger, snapshot, project) {
  const byId = new Map();
  const prefix = project.prefix + "/briefs/";
  for (const { file, mode } of treeEntries(ledger.root, snapshot.sharedOid, prefix)) {
    const [, lane, name] = /^(now|next|later|parked)\/([^/]+)\.md$/.exec(file.slice(prefix.length)) ??
      /^(shipped)\/\d{4}-\d\d\/([^/]+)\.md$/.exec(file.slice(prefix.length)) ?? [];
    if (!lane) continue;
    requireEvidence(mode === "100644", "Shared brief is not a regular Git file");
    const text = git(ledger.root, ["show", snapshot.sharedOid + ":" + file]).stdout;
    const { data } = parseFrontmatter(text);
    const item = { file, lane, data, digest: sha256Hex(text), valid: matchesBriefIdentity({ file, data }, project.project, lane) };
    for (const id of new Set([name, data.change_id])) {
      if (!validChangeId(id)) continue;
      const matches = byId.get(id) ?? [];
      matches.push(item);
      byId.set(id, matches);
    }
  }
  return byId;
}

function lookupBrief(briefs, id, optional = false) {
  const matches = briefs.get(id);
  if (!matches && optional) return null;
  requireEvidence(matches?.length === 1 && matches[0].valid, "Shared brief identity is missing, invalid or ambiguous: " + id);
  return matches[0];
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

function publicationEvidence(ledger, project, item, online) {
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

function dependencyIds(value) {
  if (value === "none") return [];
  const ids = [...String(value ?? "").matchAll(/(?:\[\[([\w-]+)(?:\|[^\]]+)?\]\]|([a-z0-9-]+))(?:[,\s]+|$)/g)];
  const tokens = ids.map((match) => match[1] ?? match[2]);
  requireEvidence(ids.map((match) => match[0]).join("").trim() === String(value ?? "").trim() &&
    tokens.length > 0 && tokens.every(validChangeId) && new Set(tokens).size === tokens.length,
  "depends_on requires distinct full change IDs or none");
  return tokens;
}

export function depsSatisfied(ledger, snapshot, project, briefs, id, online) {
  const visiting = new Set();
  const visited = new Map();
  const observations = [];
  function visit(nextId, prerequisite) {
    requireEvidence(!visiting.has(nextId), "Dependency cycle at " + nextId);
    if (visited.has(nextId)) return visited.get(nextId);
    const item = lookupBrief(briefs, nextId);
    visiting.add(nextId);
    const upstream = dependencyIds(item.data.depends_on).map((child) => visit(child, true)).flat();
    visiting.delete(nextId);
    if (prerequisite) {
      const evidence = publicationEvidence(ledger, project, item, online);
      if (!evidence.published) upstream.push(nextId);
      if (evidence.observation) observations.push({ changeId: nextId, observation: evidence.observation });
    }
    const result = [...new Set(upstream)];
    visited.set(nextId, result);
    return result;
  }
  const blockers = visit(id, false);
  return { ok: blockers.length === 0, blockers, observations };
}

function inFlightEvidence(ledger, project, item) {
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

function preflight(root, options, fixture, callback, { projectOnly = false } = {}) {
  const ledger = evidenceRead(() => openLedger(root, fixture), "Canonical ledger identity could not be read");
  const work = () => {
    const context = evidenceRead(() => {
      const snapshot = options.online ? onlineSnapshot(ledger, options) : readSnapshot(ledger);
      const project = targetProject(ledger, snapshot, options.project);
      if (projectOnly) return { ledger, snapshot, project };
      const briefs = sharedBriefs(ledger, snapshot, project);
      const id = options["change-id"];
      requireEvidence(validChangeId(id), "Invalid change identity");
      const item = lookupBrief(briefs, id);
      return { ledger, snapshot, project, briefs, id, item };
    }, "Canonical claim, project or brief evidence could not be read");
    return callback(context);
  };
  return options.online ? withLedgerLock(ledger, work) : work();
}

function leaseStatus(context, { audit = true, record = ledgerRecord(context.ledger.root, context.snapshot.oid, context.id) } = {}) {
  const { ledger, snapshot, id } = context;
  const held = audit && verifyHolder(ledger, snapshot, id, record);
  const live = Boolean(record && renewable.has(record.state) && Date.parse(record.expires_at) > ledger.now());
  return { record, held, live, observedOid: snapshot.oid };
}

function requireCustody(context, options, {
  live = true, status = leaseStatus(context), workingOwner = context.item.data.owner, allowBootstrap = false,
} = {}) {
  const owner = selectedOperator(context.project, options);
  const sharedOwner = context.item.data.owner;
  if ((workingOwner ?? null) !== (sharedOwner ?? null)) refuse("owner-mismatch", "Working brief owner differs from shared ownership");
  if (allowBootstrap && !sharedOwner && context.item.lane === "later" && !status.record) return { ...status, needsBootstrap: true };
  if (sharedOwner !== owner) refuse("owner-mismatch", "Shared brief owner does not match the operator");
  if (status.record?.owner && status.record.owner !== owner) refuse("foreign-claim", "Claim belongs to another operator");
  if (!status.held || (live && !status.live) || !renewable.has(status.record?.state)) refuse("claim-lost", "Matching renewable holder custody is unavailable");
  return status;
}

function checkDependencies(context, online) {
  const { ledger, snapshot, project, briefs, id } = context;
  const result = depsSatisfied(ledger, snapshot, project, briefs, id, online);
  if (!result.ok) refuse("dependency-blocked", result.blockers.join(", "));
}

function claimCard(context, operation, successor, owner, state, evidence, publication) {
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

function requireCard(options, expected) {
  if (options.confirm !== true || !options.card) refuse("needs-operator-card", "Generate and explicitly confirm a current operator card");
  const file = path.resolve(options.card);
  assertUnlinkedPath(file);
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (!stat?.isFile() || stat.size > 64 * 1024) refuse("needs-operator-card", "Operator card is missing or invalid");
  let card;
  try {
    card = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    refuse("needs-operator-card", "Operator card is unreadable");
  }
  if (JSON.stringify(card) !== JSON.stringify(expected)) refuse("needs-operator-card", "Operator card is stale or mismatched");
}

function leaseTtl(options, state, prior, now) {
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

function leaseTerms(context, current, action, options) {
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

function buildRecord(context, owner, current, action, terms) {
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

function gitObject(ledger, args, index, input, owner) {
  const identity = owner ? {
    GIT_AUTHOR_NAME: owner, GIT_COMMITTER_NAME: owner,
    GIT_AUTHOR_EMAIL: owner + "@users.noreply.github.com", GIT_COMMITTER_EMAIL: owner + "@users.noreply.github.com",
  } : {};
  const result = runGit(ledger.root, args, { ...localGitEnv(), ...identity, GIT_INDEX_FILE: index }, input);
  requireEvidence(result.status === 0, "Claim commit preparation failed");
  return result.stdout.trim();
}

function ledgerCommit(ledger, base, record, actor) {
  const filename = record.epoch + "-" + record.nonce + "-" + record.seq + ".json";
  validateClaimRecord(record, record.change_id, filename);
  const file = "claims/" + record.change_id + "/" + filename;
  requireEvidence(treeEntries(ledger.root, base, file).length === 0, "Claim record already exists");
  const index = privateFile(ledger.directory, "index-" + randomUUID());
  try {
    gitObject(ledger, ["read-tree", base], index);
    const blob = gitObject(ledger, ["hash-object", "-w", "--stdin"], index, JSON.stringify(record) + "\n");
    gitObject(ledger, ["update-index", "--add", "--cacheinfo", "100644", blob, file], index);
    const tree = gitObject(ledger, ["write-tree"], index);
    const result = gitObject(ledger, ["-c", "commit.gpgsign=false", "commit-tree", tree, "-p", base,
      "-m", "Record brief claim " + record.change_id], index, undefined, actor);
    requireEvidence(objectId.test(result), "Invalid claim commit identity");
    return result;
  } finally {
    if (existsSync(index)) unlinkSync(index);
  }
}

function logEvent(root, project, id, action, record, oid) {
  const day = record.renewed_at.slice(0, 10);
  const file = "logs/" + day.slice(0, 7) + "/" + day + "-" + id + "-" + action + "-" + record.epoch + ".md";
  const target = safeVaultPath(root, file);
  const summary = "Brief claim " + action + " for " + id;
  const content = [
    "---", "type: log-entry", "date: " + day, "project: " + project, "summary: " + summary, "---", "",
    "# Brief claim " + action, "", "Change " + id + " has claim event " + oid + " for " + record.owner + ".", "",
  ].join("\n");
  if (!existsSync(target)) atomicWrite(target, content, { createOnly: true });
  requireEvidence(readFileSync(target, "utf8").replace(/\r\n/g, "\n") === content, "Claim event note differs; reconcile the published claim");
  return { file, staged: false };
}

function settleAppend(context, action, record, oid, observedOid, needsLog) {
  const { ledger, project, id } = context;
  try {
    const log = needsLog ? logEvent(ledger.root, project.project, id, action, record, oid) : undefined;
    finishCheckpoint(ledger, id, observedOid, record);
    return { result: action, head: oid, record, ...(log && { log }) };
  } catch (error) {
    throw new Error("Claim append was published at " + oid + " but local settlement was interrupted. Run brief-claim settle.", { cause: error });
  }
}

function settlePending(context, checkpoint, options) {
  const { ledger, snapshot, id, project } = context;
  if (!checkpoint?.pending_target_oid) {
    const current = leaseStatus(context);
    selectedOperator(project, options);
    return { result: "no-pending-append", ...current };
  }
  const pending = checkpoint.pending_target_oid;
  const base = checkpoint.expected_oid;
  const targetIsPublished = isAncestor(ledger.root, pending, snapshot.oid);
  if (!pathUnchanged(ledger.root, targetIsPublished ? pending : base, snapshot.oid, id)) {
    refuse("claim-lost", "Claim history changed beyond the unsettled append");
  }
  const record = ledgerRecord(ledger.root, targetIsPublished ? pending : snapshot.oid, id);
  const actor = selectedOperator(project, options);
  if (checkpoint.pending_actor && checkpoint.pending_actor !== actor) {
    refuse("owner-mismatch", "The operator differs from the original append");
  }
  if (targetIsPublished) {
    if (!record || record.nonce !== checkpoint.nonce || record.epoch !== checkpoint.epoch ||
        (checkpoint.pending_seq !== undefined && checkpoint.pending_seq !== record.seq)) {
      refuse("claim-lost", "The published target does not contain the pending claim record");
    }
    const action = checkpoint.pending_op;
    const note = checkpoint.pending_log ?? (["steal", "revoke"].includes(action) ||
      (action === "acquire" && (options.card || renewable.has(ledgerRecord(ledger.root, base, id)?.state))));
    return { ...settleAppend(context, action, record, pending, snapshot.oid, note), recovered: true };
  }
  const prior = checkpoint.pending_prior ?? (checkpoint.pending_prior === undefined &&
    ["renew", "release", "ship"].includes(checkpoint.pending_op) ? checkpoint : null);
  if (prior) {
    if (!record || record.nonce !== prior.nonce || record.epoch !== prior.epoch || !renewable.has(record.state)) {
      refuse("claim-lost", "The previous holder record no longer matches the checkpoint");
    }
    finishCheckpoint(ledger, id, snapshot.oid, record);
  } else {
    // An unsettled acquisition without previous custody has no holder to restore.
    unlinkSync(privateFile(ledger.directory, id + ".json"));
  }
  return { result: "pending-append-cleared", head: snapshot.oid };
}

function appendRecord(context, action, record, actor, options, needsLog, cardBound) {
  const { ledger, id } = context;
  const checkpointFile = id + ".json";
  const prior = readCheckpoint(ledger, id);
  if (prior?.pending_target_oid) refuse("cas-conflict", "Settle the previous append before writing another");
  let snapshot = context.snapshot;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const base = snapshot.oid;
    const target = ledgerCommit(ledger, base, record, actor);
    const protection = observeProtection(ledger, options);
    if (protection.oid !== base) {
      snapshot = onlineSnapshot(ledger, options);
    } else {
      savePrivate(ledger.directory, checkpointFile, {
        schema: 1, expected_oid: base, pending_target_oid: target, pending_op: action,
        pending_seq: record.seq, pending_nonce: record.nonce, pending_started_at: ledger.now(),
        pending_actor: actor, pending_log: needsLog, pending_prior: prior && { nonce: prior.nonce, epoch: prior.epoch },
        nonce: record.nonce, epoch: record.epoch,
      });
      ledger.fixture.beforePush?.({ id, base, target, attempt });
      const push = ledger.network(["push", "--porcelain", "--", ledger.remote, target + ":" + claimBranch]);
      ledger.fixture.afterPush?.(push);
      try {
        snapshot = onlineSnapshot(ledger, options);
      } catch (error) {
        throw new Error("Claim push readback was interrupted for " + target + ". Run brief-claim settle.", { cause: error });
      }
      if (snapshot.oid === target || (push.status === 0 && pathUnchanged(ledger.root, target, snapshot.oid, id))) {
        return settleAppend(context, action, record, target, snapshot.oid, needsLog);
      }
      const rejected = push.status !== 0 && /(?:\[rejected\]|\[remote rejected\])/.test(push.stdout ?? "") &&
        /(?:non-fast-forward|fetch first|cannot lock ref|failed to update ref|stale info)/i.test((push.stdout ?? "") + (push.stderr ?? ""));
      if (!rejected) {
        if (!pathUnchanged(ledger.root, base, snapshot.oid, id)) refuse("claim-lost", "Claim path changed during the write");
        refuse("cas-conflict", "Claim write acknowledgment could not be verified. Run brief-claim settle.");
      }
      if (prior) savePrivate(ledger.directory, checkpointFile, prior);
      else unlinkSync(privateFile(ledger.directory, checkpointFile));
    }
    if (!pathUnchanged(ledger.root, base, snapshot.oid, id)) refuse("claim-lost", "Another writer changed this claim");
    if (cardBound || snapshot.sharedOid !== context.snapshot.sharedOid) {
      refuse(cardBound ? "needs-operator-card" : "cas-conflict", "Verified observation changed during claim admission");
    }
    if (attempt < 3) sleepSync(15 + Math.floor(Math.random() * 40));
  }
  refuse("cas-conflict", "Disjoint ledger contention exceeded the retry bound");
}

function applyOwnerCard(context, options, actor, current, publication, evidence) {
  const { ledger, project, item, id, snapshot } = context;
  const successor = options["new-owner"];
  if (!project.roster.has(successor)) refuse("owner-mismatch", "Successor is not on the shared roster");
  if (current.live && current.record?.owner !== successor) refuse("foreign-claim", "Revoke the live claim before reassigning ownership");
  const expected = claimCard(context, "owner", successor, actor, current, evidence, publication);
  requireCard(options, expected);
  const note = safeVaultPath(ledger.root, item.file);
  const original = fileSnapshot(note);
  const { data } = parseFrontmatter(original.bytes.toString("utf8"));
  requireEvidence(data.change_id === id && data.project === project.project && data.lane === item.lane &&
    (data.owner === item.data.owner || data.owner === successor), "Worktree owner or brief identity changed");
  // The card is local evidence for wiki-check and the next publication check.
  savePrivate(ledger.directory, "owner-" + id + ".json", expected);
  if (data.owner !== successor) {
    atomicWrite(note, upsertField(original.bytes.toString("utf8"), "owner", successor), {
      beforeAttempt() { requireEvidence(fileSnapshot(note).digest === original.digest, "Brief changed during owner assignment"); },
    });
  }
  return { result: "owner", owner: successor, sharedOid: snapshot.sharedOid, brief: item.file };
}

function rosterCard(context, operator, owners) {
  const { ledger, snapshot, project } = context;
  const file = project.prefix + "/PROJECT.md";
  const base = git(ledger.root, ["show", snapshot.sharedOid + ":" + file]).stdout;
  return {
    schema: 1, operation: "roster", project: project.project, operator,
    ledger_oid: snapshot.oid, shared_oid: snapshot.sharedOid,
    profile_sha256: sha256Hex(base), owners: [...parseRoster(owners)].join(","),
  };
}

function runRosterAction(context, action, options) {
  const { ledger, snapshot, project } = context;
  const operator = selectedOperator(project, options);
  const cardFile = "roster-" + project.project + ".json";
  const stored = action === "verify" ? readPrivate(ledger.directory, cardFile) : null;
  if (action === "verify" && !stored) refuse("needs-operator-card", "Roster publication requires a confirmed roster card");
  const card = rosterCard(context, operator, stored?.owners ?? options.owners);
  if (action === "card") return card;
  const file = project.prefix + "/PROJECT.md";
  const shared = git(ledger.root, ["show", snapshot.sharedOid + ":" + file]).stdout;
  const text = upsertField(shared, "owners", card.owners);
  if (action === "verify") {
    if (JSON.stringify(stored) !== JSON.stringify(card)) refuse("needs-operator-card", "Roster card is stale");
    const head = gitValue(ledger.root, ["rev-parse", "HEAD"]);
    if (!head || !isAncestor(ledger.root, snapshot.sharedOid, head) ||
        gitValue(ledger.root, ["show", head + ":" + file])?.replace(/\r\n/g, "\n") !== text.trim()) {
      refuse("cas-conflict", "Commit the exact roster edit against the verified shared profile before publication");
    }
    return { result: "verified-roster-publication", sharedOid: snapshot.sharedOid, file };
  }
  requireCard(options, card);
  const target = safeVaultPath(ledger.root, file);
  const original = fileSnapshot(target);
  requireEvidence([shared.replace(/\r\n/g, "\n"), text].includes(original.bytes.toString("utf8").replace(/\r\n/g, "\n")),
    "Working project profile differs from the verified roster edit");
  savePrivate(ledger.directory, cardFile, card);
  atomicWrite(target, text, { beforeAttempt() {
    requireEvidence(fileSnapshot(target).digest === original.digest, "Project profile changed during roster assignment");
  } });
  return { result: "roster", file, sharedOid: snapshot.sharedOid };
}

function executeClaim(context, action, options) {
  const { ledger, snapshot, id, project, item } = context;
  if (action === "settle") return settlePending(context, readCheckpoint(ledger, id), options);
  const publication = ["acquire", "steal", "revoke", "card", "owner", "ship"].includes(action)
    ? publicationEvidence(ledger, project, item, true) : { published: false };
  if (publication.published && ["acquire", "steal"].includes(action)) refuse("already-published", "The brief has verified publication");
  if (action === "inspect") return requireCustody(context, options, { live: false });
  if (action === "verify") {
    if (options.operation === "owner") {
      const actor = selectedOperator(project, options);
      const current = leaseStatus(context, { audit: false });
      const stored = readPrivate(ledger.directory, "owner-" + id + ".json");
      const evidence = inFlightEvidence(ledger, project, item);
      const published = publicationEvidence(ledger, project, item, true);
      const expected = claimCard(context, "owner", stored?.successor, actor, current, evidence, published);
      if (!stored || JSON.stringify(stored) !== JSON.stringify(expected) || !project.roster.has(stored.successor)) {
        refuse("needs-operator-card", "Ownership publication requires the current operator card");
      }
      const committed = gitValue(ledger.root, ["show", "HEAD:" + item.file]);
      const shared = git(ledger.root, ["show", snapshot.sharedOid + ":" + item.file]).stdout;
      if (!committed || committed !== upsertField(shared, "owner", stored.successor).trim() ||
          !isAncestor(ledger.root, snapshot.sharedOid, gitValue(ledger.root, ["rev-parse", "HEAD"]))) {
        refuse("cas-conflict", "Commit the exact owner edit against the verified shared brief before publication");
      }
      return { result: "verified-owner-publication", sharedOid: snapshot.sharedOid, brief: item.file, owner: stored.successor };
    }
    const current = requireCustody(context, options);
    checkDependencies(context, true);
    return { result: "verified", ...current };
  }
  const checkpoint = readCheckpoint(ledger, id);
  const record = ledgerRecord(ledger.root, snapshot.oid, id);
  if (checkpoint?.pending_target_oid === snapshot.oid && checkpoint.pending_op === action) return settlePending(context, checkpoint, options);
  const current = leaseStatus(context, { record, audit: !["revoke", "gc", "card", "owner"].includes(action) });
  const actor = selectedOperator(project, options);
  if (checkpoint?.pending_target_oid === snapshot.oid) refuse("cas-conflict", "Settle the original claim operation before changing custody again");
  const actorMustOwn = ["acquire", "steal", "ship", "renew", "release"].includes(action);
  if (actorMustOwn && item.data.owner !== actor) refuse("owner-mismatch", "Shared brief owner does not match the operator");
  if (["acquire", "steal", "ship"].includes(action)) checkDependencies(context, true);
  if (["renew", "ship", "release"].includes(action)) {
    requireCustody(context, options, { live: action === "ship", status: current });
    if (action === "ship" && current.record.state === "publication-pending") {
      return { result: "ship", recovered: true, record: current.record, head: snapshot.oid };
    }
  }
  const effective = ["acquire", "steal"].includes(action) && item.lane === "shipped"
    ? { ...options, state: "publication-pending" } : options;
  const terms = ["acquire", "steal", "renew", "ship"].includes(action)
    ? leaseTerms(context, current, action, effective) : null;
  if (["acquire", "steal"].includes(action) && current.live) {
    refuse(current.record.owner === actor && current.held ? "claimed" : "foreign-claim", "Claim is already live");
  }
  if (["gc", "revoke"].includes(action) && !record) refuse("claim-lost", "No claim record exists");
  if (action === "revoke" && terminal.has(record.state)) refuse("claim-lost", "A terminal claim cannot be revoked");
  if (action === "gc" && (current.live || record.state === "gc" || record.state === "revoked" || item.lane === "now" ||
      (item.lane === "shipped" && record.state === "publication-pending"))) {
    refuse("needs-operator-card", "Existing custody or recovery requirements prevent GC");
  }
  let needsLog = false;
  let cardBound = false;
  if (["card", "owner", "acquire", "steal", "revoke", "gc"].includes(action)) {
    const evidence = inFlightEvidence(ledger, project, item);
    const inFlight = Boolean(evidence.branch || evidence.pulls.some(({ state }) => state === "open" || state === undefined));
    const expired = record && renewable.has(record.state) && !current.live;
    const requiresRecovery = record?.state === "revoked" || (expired && (item.lane === "now" || item.lane === "shipped")) ||
      inFlight || (item.lane === "shipped" && !publication.published);
    if (action === "card") {
      const proposed = options.operation;
      if (!["acquire", "steal", "revoke", "owner"].includes(proposed)) refuse("needs-operator-card", "Choose a card operation");
      const successor = options["new-owner"] ?? actor;
      if (!project.roster.has(successor)) refuse("owner-mismatch", "The card successor must be rostered");
      return claimCard(context, proposed, successor, actor, current, evidence, publication);
    }
    if (action === "owner") return applyOwnerCard(context, options, actor, current, publication, evidence);
    if (action === "gc" && inFlight) refuse("needs-operator-card", "Pushed work or an open PR prevents GC");
    needsLog = ["revoke", "steal"].includes(action) || (action === "acquire" && (expired || requiresRecovery));
    cardBound = action === "steal" || action === "revoke" || (action === "acquire" && requiresRecovery);
    if (cardBound) requireCard(options, claimCard(context, action, actor, actor, current, evidence, publication));
  }
  return appendRecord(context, action, buildRecord(context, actor, current, action, terms ?? leaseTerms(context, current, action, effective)),
    actor, options, needsLog, cardBound);
}

export function runClaim(root, options, fixture) {
  const action = options.action;
  if (!["acquire", "renew", "steal", "revoke", "release", "gc", "card", "owner", "verify", "inspect", "settle", "roster"].includes(action)) {
    throw new Error("Unknown brief-claim action. See brief-claim --help.");
  }
  if (action === "roster" || (["card", "verify"].includes(action) && options.operation === "roster")) {
    return preflight(root, { ...options, online: true }, fixture, (context) => runRosterAction(context, action, options),
      { projectOnly: true });
  }
  return preflight(root, { ...options, online: true }, fixture, (context) => executeClaim(context, action, options));
}

export function requireIntakeOwner(root, projectName, owner, fixture) {
  const { ledger, snapshot } = claimSnapshot(root, {}, fixture);
  const project = targetProject(ledger, snapshot, projectName);
  return selectedOperator(project, { owner });
}

export function checkLaneCustody(root, options, localOwner, { ship = false, dryRun = false, checkLocal, fixture } = {}) {
  const online = ship && !dryRun;
  return preflight(root, { ...options, online }, fixture, (context) => {
    const status = requireCustody(context, options, { workingOwner: localOwner ?? null, allowBootstrap: true });
    checkDependencies(context, online);
    if (status.needsBootstrap) refuse("needs-operator-card", "Bootstrap the shared Later owner before promotion");
    if (options["expected-upstream"] && context.snapshot.sharedOid !== options["expected-upstream"]) {
      refuse("cas-conflict", "Wiki upstream changed or differs from claim evidence");
    }
    checkLocal?.();
    if (online) return executeClaim(context, "ship", options);
    return status;
  });
}

// Read-side callers consume diagnostics without turning missing mirror evidence into a clean verdict.
export function claimProjection(root, projectName, ids, options = {}, fixture) {
  try {
    const { ledger, snapshot } = claimSnapshot(root, options, fixture);
    if (!projectName) return { protection: "verified", head: snapshot.oid, observedAt: snapshot.observedAt };
    const project = targetProject(ledger, snapshot, projectName);
    const briefs = sharedBriefs(ledger, snapshot, project);
    return Object.fromEntries(ids.map((id) => {
      try {
        const item = lookupBrief(briefs, id);
        const context = { ledger, snapshot, project, briefs, id, item };
        const status = leaseStatus(context);
        const dependencies = depsSatisfied(ledger, snapshot, project, briefs, id, options.online === true);
        const owner = options.owner ?? process.env.WIKI_OPERATOR;
        const result = !dependencies.ok ? "dependency-blocked" : !status.record ? "available" :
          status.live ? (status.held && status.record.owner === owner ? "claimed" : "foreign-claim") :
          renewable.has(status.record.state) ? "expired" : status.record.state;
        return [id, { ...status, result, dependencies }];
      } catch (error) {
        return [id, { result: error.result ?? "pending-unverifiable", detail: error.message }];
      }
    }));
  } catch (error) {
    const result = { result: error.result ?? "pending-unverifiable", detail: error.message };
    return projectName ? Object.fromEntries(ids.map((id) => [id, result])) : result;
  }
}

function ownerFields(root, revision, file) {
  const text = gitValue(root, ["show", revision + ":" + file]);
  return text === null ? {} : parseFrontmatter(text + "\n").data;
}

export function checkOwnerEdits(root, projectName, files, fixture) {
  const prefix = "projects/" + projectName;
  const projectPath = prefix + "/PROJECT.md";
  const profile = safeVaultPath(root, projectPath);
  const working = existsSync(profile) ? parseFrontmatter(readFileSync(profile, "utf8")).data : {};
  const staged = ownerFields(root, "", projectPath);
  const head = ownerFields(root, "HEAD", projectPath);
  if (!claimProjectConfigured(root, projectName) && staged.owners === undefined && head.owners === undefined) return [];

  let ledger;
  let baseline;
  try {
    ledger = openLedger(root, fixture);
    baseline = gitValue(root, ["rev-parse", "--verify", ledger.namespace + "/main"]);
    if (!baseline) {
      const trackingRoot = "refs/remotes/" + ledger.remote + "/";
      const tracking = gitValue(root, ["symbolic-ref", "--quiet", trackingRoot + "HEAD"]);
      if (tracking?.startsWith(trackingRoot)) baseline = gitValue(root, ["rev-parse", "--verify", tracking]);
    }
  } catch (error) {
    if (!error.result) throw error;
  }
  // HEAD can identify local edits before a first refresh. Only the verified mirror may authorize them.
  baseline ??= gitValue(root, ["rev-parse", "--verify", "HEAD"]);
  const sharedRoster = baseline ? ownerFields(root, baseline, projectPath).owners : undefined;
  const briefs = baseline ? sharedBriefs({ root }, { sharedOid: baseline }, { prefix, project: projectName }) : new Map();
  let checked;
  const freshContext = () => {
    requireEvidence(ledger, "Canonical ledger identity is unavailable");
    if (checked) return checked;
    const snapshot = readSnapshot(ledger);
    requireEvidence(snapshot.sharedOid === baseline, "Shared brief evidence changed during owner checks");
    const project = targetProject(ledger, snapshot, projectName);
    return (checked = { ledger, snapshot, project });
  };
  const findings = [];
  for (const [source, profile] of [["working", working], ["staged", staged]]) {
    if ((profile.owners ?? null) === (sharedRoster ?? null)) continue;
    try {
      const context = freshContext();
      const operator = selectedOperator(context.project, {});
      const stored = readPrivate(ledger.directory, "roster-" + projectName + ".json");
      const expected = rosterCard(context, operator, profile.owners);
      if (profile.owners !== expected.owners || JSON.stringify(stored) !== JSON.stringify(expected)) {
        refuse("needs-operator-card", "Roster changes require an exact confirmed operator card");
      }
    } catch (error) {
      findings.push({ file: projectPath, detail: source + " roster: " + error.message });
    }
  }
  for (const [file, text] of files) {
    const relative = file.slice(prefix.length + 1);
    const match = /^briefs\/(parked|later|next|now|shipped)\/(?:\d{4}-\d\d\/)?([^/]+)\.md$/.exec(relative);
    if (!match || !validChangeId(match[2])) continue;
    const [, lane, id] = match;
    const original = lookupBrief(briefs, id, true);
    const indexed = gitValue(root, ["show", ":" + file]);
    for (const [source, candidate] of [["working", text], ["staged", indexed && indexed + "\n"]]) {
      if (!candidate) continue;
      try {
        const { data } = parseFrontmatter(candidate);
        const sameOwner = (original?.data.owner ?? null) === (data.owner ?? null);
        if (original?.lane === lane && sameOwner) continue;
        if (!original && lane === "later" && !data.owner) continue;
        const { snapshot, project } = freshContext();
        if (!(lane === "shipped" || (lane === "later" && !data.owner)) && !project.roster.has(data.owner)) {
          refuse("owner-mismatch", "Brief owner is absent from the shared roster");
        }
        if (!original) {
          requireEvidence(["later", "parked"].includes(lane), "New briefs must enter Later or Parked");
          continue;
        }
        const operator = process.env.WIKI_OPERATOR;
        const card = readPrivate(ledger.directory, "owner-" + id + ".json");
        if (!sameOwner && card?.operation === "owner" && card.project === projectName && card.change_id === id &&
            card.shared_oid === snapshot.sharedOid && card.ledger_oid === snapshot.oid && card.brief_sha256 === original.digest &&
            card.successor === data.owner && card.operator === operator && project.roster.has(operator) && lane === original.lane) continue;
        requireCustody({ ledger, snapshot, id, project, item: original }, { owner: operator });
        if (!sameOwner) refuse("needs-operator-card", "Changing custody requires an operator reassignment card");
      } catch (error) {
        findings.push({ file, detail: source + " owner: " + error.message });
      }
    }
  }
  return findings;
}

export function claimProjectConfigured(root, project) {
  const profile = safeVaultPath(root, "projects/" + project + "/PROJECT.md");
  return gitValue(root, ["config", "--get", "wiki.claimRemote"]) !== null ||
    Boolean(githubIdentity(gitValue(root, ["remote", "get-url", "origin"]))) ||
    Boolean(gitValue(root, ["for-each-ref", "--count=1", "--format=%(refname)", "refs/wiki-claims/"])) ||
    (existsSync(profile) && parseFrontmatter(readFileSync(profile, "utf8")).data.owners !== undefined);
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
