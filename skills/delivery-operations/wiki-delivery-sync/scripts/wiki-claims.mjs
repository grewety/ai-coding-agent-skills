import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, unlinkSync } from "node:fs";
import path from "node:path";
import {
  atomicWrite, claimSnapshot, fileSnapshot, git, gitValue, isAncestor,
  lanes, localGitEnv, matchesBriefIdentity, refuse, requireCard, requireEvidence, wikiGitObjectId,
  observeProtection, onlineSnapshot, openLedger, parseFrontmatter, privateFile,
  readPrivate, readSnapshot, rosterEdit, runGit, runRosterAction, safeVaultPath, savePrivate,
  selectedOperator, sha256Hex, sleepSync, targetProject, treeEntries,
  upsertField, validChangeId, validateContribution, wikiClaimBranch as claimBranch,
  withLedgerLock,
} from "./lib.mjs";

import {
  claimLog, confirmedReassignment,
  claimCard, dependencyIds, latestClaim, lookupBrief, projectClaim, validateCheckpoint, validateCustody,
  blocked, buildRecord, inFlightEvidence, leaseTerms, publicationEvidence, renewable, terminal, validateClaimRecord,
} from "./wiki-publication-evidence.mjs";

export { claimLog, confirmedReassignment, claimCard, dependencyIds, latestClaim, lookupBrief, projectClaim, validateCheckpoint, validateCustody } from "./wiki-publication-evidence.mjs";
export { renewalDecision, validateClaimRecord, validShippedBrief } from "./wiki-publication-evidence.mjs";
export { ClaimRefusal, claimSnapshot, githubClaimProtection, operatorHandle } from "./lib.mjs";

const objectId = wikiGitObjectId;

function evidenceRead(read, detail) {
  try {
    return read();
  } catch (error) {
    if (error.result) throw error;
    refuse("pending-unverifiable", detail);
  }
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
  return latestClaim(events);
}

function readCheckpoint(ledger, id) {
  const item = readPrivate(ledger.directory, id + ".json");
  return validateCheckpoint(item);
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
    refuse("claim-lost", "Claim path changed or previously held claim disappeared. Run brief-claim settle to check for a superseded checkpoint.");
  }
  return true;
}

function retireCheckpoint(ledger, id) {
  const file = privateFile(ledger.directory, id + ".json");
  if (existsSync(file)) unlinkSync(file);
}

function finishCheckpoint(ledger, id, oid, record) {
  if (terminal.has(record.state)) return retireCheckpoint(ledger, id);
  savePrivate(ledger.directory, id + ".json", {
    schema: 1, expected_oid: oid, pending_target_oid: null, pending_op: null,
    pending_seq: null, pending_nonce: null, pending_started_at: null,
    nonce: record.nonce, epoch: record.epoch,
  });
}

function sharedBriefs(ledger, snapshot, project) {
  const byId = new Map();
  const prefix = project.prefix + "/briefs/";
  for (const { file, mode } of treeEntries(ledger.root, snapshot.sharedOid, prefix)) {
    const [, lane, name] = /^(now|next|later|parked|contributed)\/([^/]+)\.md$/.exec(file.slice(prefix.length)) ??
      /^(shipped)\/\d{4}-\d\d\/([^/]+)\.md$/.exec(file.slice(prefix.length)) ?? [];
    if (!lane) continue;
    requireEvidence(mode === "100644", "Shared brief is not a regular Git file");
    const text = git(ledger.root, ["show", snapshot.sharedOid + ":" + file]).stdout;
    const { data } = parseFrontmatter(text);
    const item = { file, lane, data, digest: sha256Hex(text), valid: matchesBriefIdentity({ file, data }, project.project, lane) };
    try {
      validateContribution(data, lane, project.target);
    } catch {
      item.valid = false;
    }
    for (const id of new Set([name, data.change_id])) {
      if (!validChangeId(id)) continue;
      const matches = byId.get(id) ?? [];
      matches.push(item);
      byId.set(id, matches);
    }
  }
  return byId;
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

function preflight(root, options, fixture, callback, { projectOnly = false } = {}) {
  const ledger = evidenceRead(() => openLedger(root, fixture), "Canonical ledger identity could not be read");
  const work = () => {
    const context = evidenceRead(() => {
      const snapshot = options.online ? onlineSnapshot(ledger, options) : readSnapshot(ledger);
      const project = targetProject(ledger, snapshot, options.project, { allowFirstRoster: projectOnly });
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
  return validateCustody(context, owner, workingOwner, status, live, allowBootstrap);
}

function checkDependencies(context, online) {
  const { ledger, snapshot, project, briefs, id } = context;
  const result = depsSatisfied(ledger, snapshot, project, briefs, id, online);
  if (!result.ok) refuse("dependency-blocked", result.blockers.join(", "));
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
  const { file, content } = claimLog(project, id, action, record, oid);
  const target = safeVaultPath(root, file);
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
    const record = ledgerRecord(ledger.root, snapshot.oid, id);
    if (checkpoint && record && snapshot.oid !== checkpoint.expected_oid &&
        isAncestor(ledger.root, checkpoint.expected_oid, snapshot.oid)) {
      const prior = ledgerRecord(ledger.root, checkpoint.expected_oid, id);
      if (prior?.epoch === checkpoint.epoch && prior.nonce === checkpoint.nonce &&
          ((record.epoch > prior.epoch && record.nonce !== prior.nonce) ||
            (record.epoch === prior.epoch && record.seq > prior.seq && terminal.has(record.state)))) {
        selectedOperator(project, options);
        retireCheckpoint(ledger, id);
        return { result: "superseded-checkpoint-retired", record, observedOid: snapshot.oid };
      }
    }
    const current = leaseStatus(context, { record });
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
        return [id, projectClaim(status, dependencies, owner)];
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

export function checkOwnerEdits(root, projectName, files, fixture, operator = process.env.WIKI_OPERATOR) {
  const prefix = "projects/" + projectName;
  const projectPath = prefix + "/PROJECT.md";
  const profile = safeVaultPath(root, projectPath);
  const workingText = existsSync(profile) ? readFileSync(profile, "utf8") : null;
  const stagedBlob = git(root, ["show", ":" + projectPath], { allowFailure: true });
  const stagedText = stagedBlob.status === 0 ? stagedBlob.stdout : null;
  const working = workingText === null ? {} : parseFrontmatter(workingText).data;
  const staged = stagedText === null ? {} : parseFrontmatter(stagedText).data;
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
    const project = targetProject(ledger, snapshot, projectName, { allowFirstRoster: true });
    return (checked = { ledger, snapshot, project });
  };
  const findings = [];
  for (const [source, profile, text] of [["working", working, workingText], ["staged", staged, stagedText]]) {
    if (profile.owners === sharedRoster) continue;
    try {
      const context = freshContext();
      const stored = readPrivate(ledger.directory, "roster-" + projectName + ".json");
      if (!stored) refuse("needs-operator-card", "Roster changes require an exact confirmed operator card");
      const { card, proposed } = rosterEdit(context, {}, profile.owners, stored);
      if (profile.owners !== card.owners || JSON.stringify(stored) !== JSON.stringify(card) ||
          (!context.project.roster && text?.replace(/\r\n/g, "\n") !== proposed)) {
        refuse("needs-operator-card", "Roster changes require an exact confirmed operator card");
      }
      if (!context.project.roster && source === "staged") {
        const entry = gitValue(root, ["ls-files", "--stage", "--", projectPath]);
        requireEvidence(/^100644 [a-f0-9]+ 0\t[^\r\n]+$/.test(entry ?? ""), "Staged project profile is not a regular file");
      }
    } catch (error) {
      findings.push({ file: projectPath, detail: source + " roster: " + error.message });
    }
  }
  for (const [file, text] of files) {
    const relative = file.slice(prefix.length + 1);
    const match = /^briefs\/(parked|later|next|now|contributed|shipped)\/(?:\d{4}-\d\d\/)?([^/]+)\.md$/.exec(relative);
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
        if (!(lane === "shipped" || (lane === "later" && !data.owner)) && !project.roster?.has(data.owner)) {
          refuse("owner-mismatch", "Brief owner is absent from the shared roster");
        }
        if (!original) {
          requireEvidence(["later", "parked", "contributed"].includes(lane), "New briefs must enter Later or Parked or Contributed");
          continue;
        }
        const card = readPrivate(ledger.directory, "owner-" + id + ".json");
        if (!sameOwner && confirmedReassignment(card, projectName, id, snapshot, original, data, operator, project, lane)) continue;
        requireCustody({ ledger, snapshot, id, project, item: original }, { owner: operator });
        if (!sameOwner) refuse("needs-operator-card", "Changing custody requires an operator reassignment card");
      } catch (error) {
        findings.push({ file, detail: source + " owner: " + error.message });
      }
    }
  }
  return findings;
}

function sharedLedger(root) {
  const branches = ["refs/remotes/origin/claims", "refs/heads/claims"];
  try {
    const remote = git(root, ["config", "--get", "wiki.claimRemote"], { allowFailure: true });
    if (remote.status !== 1) return true;
    const refs = git(root, ["for-each-ref", "--format=%(refname)", "refs/wiki-claims/", ...branches]);
    if (refs.stderr) return true;
    for (const ref of refs.stdout.split("\n").filter(Boolean)) {
      if (!branches.includes(ref)) return true;
      // Include directory entries so even an unexpected empty tree blocks solo mode.
      const tree = git(root, ["--no-replace-objects", "ls-tree", "-rtz", "--full-tree", ref]);
      if (tree.stderr || !tree.stdout.endsWith("\0")) return true;
      let scaffold = false;
      for (const entry of tree.stdout.slice(0, -1).split("\0")) {
        const file = entry.slice(entry.indexOf("\t") + 1);
        if (entry.startsWith("040000 tree ") &&
          (file === "claims" || file === "claims/_probe" || file.startsWith("claims/_probe/"))) continue;
        if (!/^100(?:644|755) blob /.test(entry) ||
          (file !== "claims/README.md" && !file.startsWith("claims/_probe/"))) return true;
        scaffold = true;
      }
      if (!scaffold) return true;
    }
    return false;
  } catch {
    return true;
  }
}

export function claimProjectConfigured(root, project) {
  if (sharedLedger(root)) return true;
  if (Array.isArray(project)) return project.some(name => hasRoster(root, name));
  return hasRoster(root, project);
}

function hasRoster(root, project) {
  const profile = safeVaultPath(root, "projects/" + project + "/PROJECT.md");
  return ["", "HEAD"].some((revision) => ownerFields(root, revision, "projects/" + project + "/PROJECT.md").owners !== undefined) ||
    (existsSync(profile) && parseFrontmatter(readFileSync(profile, "utf8")).data.owners !== undefined);
}
