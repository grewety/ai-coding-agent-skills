import { zeroTrigger } from "./low-touch-policy.mjs";
// Verification boundary decisions. No vendor calls, tunnel process or automation trigger.
import { existsSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { captureCommand } from "./evidence-cli.mjs";
import { ancestor } from "./change-guard.mjs";
import { paidFinishTrigger, zeroCostRetryTrigger } from "./finish-trigger-credits.mjs";
import { need, observed } from "./operator-records.mjs";
import { readBounded, scopedPath, sha256, stableJson, verifyCapture } from "./evidence-retention.mjs";

const text = (value) => typeof value === "string" && value.trim().length > 0;
const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const sha = (value) => typeof value === "string" && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value);
const allowedData = new Set(["built-artifact", "synthetic-fixtures", "public-test-metadata"]);
const kinds = new Set(["external-check", "paid-check", "tunnel", "app-trigger", "deploy-preview"]);
const contains = (root, entry) => {
  const relative = path.relative(root, entry);
  return relative === "" || (!path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(`..${path.sep}`));
};
const same = (a, b) => stableJson(a) === stableJson(b);
const requireThat = (condition, message) => { if (!condition) throw new Error(message); };
const declarationFields = ["candidate", "target", "scope", "data", "expectedCost", "kind", "runs", "artifact", "trigger", "retryOf"];
function canonicalDirectory(file) {
  try { return lstatSync(scopedPath(file)).isDirectory(); }
  catch { return false; }
}
const canonicalFileIdentity = (file) => {
  requireThat(path.isAbsolute(file) && path.normalize(file) === file, "Invalid external reservation path");
  return scopedPath(file, true);
};

function validateCard(card) {
  if (!card || Object.keys(card).length !== declarationFields.length ||
      !declarationFields.every((field) => Object.hasOwn(card, field)) || !sha(card.candidate) ||
      !text(card.target) || !text(card.scope) || !kinds.has(card.kind) || card.runs !== 1 ||
      !Array.isArray(card.data) || card.data.length === 0 || !card.data.every((field) => allowedData.has(field)) ||
      new Set(card.data).size !== card.data.length ||
      !Number.isFinite(card.expectedCost?.amount) || card.expectedCost.amount < 0 || !text(card.expectedCost?.unit) ||
      !(card.retryOf === null || text(card.retryOf))) return false;
  if (card.kind === "app-trigger" ? !text(card.trigger) : card.trigger !== null) return false;
  if (card.data.includes("built-artifact")) {
    return typeof card.artifact?.root === "string" &&
      path.isAbsolute(card.artifact.root) && path.normalize(card.artifact.root) === card.artifact.root && digest(card.artifact.sha256);
  }
  return !["tunnel", "deploy-preview"].includes(card.kind) && card.artifact === null;
}

function checkExternalRun({ card, grant, observed, history }) {
  const stop = (reason) => ({ action: "queue", reason, automaticRetry: false });
  if (!validateCard(card)) return stop("EXTERNAL_SCOPE_UNVERIFIED");
  if (grant?.kind !== "external-single-run" || grant.schemaVersion !== 1 || grant.verified !== true ||
      !text(grant.reference) || grant.localOnly !== false || !same(grant.card, card) ||
      typeof grant.reservation !== "string" || !path.isAbsolute(grant.reservation) ||
      path.basename(grant.reservation) !== `${sha256(grant.reference)}.json`) return stop("EXTERNAL_AUTHORITY_PENDING");
  if (!Array.isArray(history) || history.some((entry) => !text(entry?.reference) || entry.verified !== true ||
    !["reserved", "consumed", "finished", "failed"].includes(entry.state)) ||
    new Set(history.map((entry) => entry.reference)).size !== history.length) return stop("EXTERNAL_HISTORY_UNVERIFIED");
  if (history.some((entry) => entry.reference === grant.reference)) return stop("EXTERNAL_GRANT_CONSUMED");
  const priorFailure = history.findLast((entry) => entry.state === "failed" && entry.candidate === card.candidate &&
    entry.target === card.target && entry.kind === card.kind && entry.scope === card.scope);
  if (priorFailure ? priorFailure.reference !== card.retryOf || priorFailure.cleanup !== "complete" :
      card.retryOf !== null) return stop("PRIOR_RUN_CLEANUP_UNVERIFIED");
  if (card.kind === "app-trigger" && !(observed?.pushGrant?.verified === true &&
    text(observed.pushGrant.reference) && observed.pushGrant.reference !== grant.reference &&
    observed.pushGrant.candidate === card.candidate && observed.pushGrant.target === card.target &&
    Array.isArray(observed.triggers) && observed.triggers.includes(card.trigger) &&
    observed.triggerInventoryVerified === true)) return stop("PUSH_TRIGGER_AUTHORITY_PENDING");
  if (card.artifact !== null && !(canonicalDirectory(card.artifact.root) && observed?.artifact?.root === card.artifact.root &&
    observed.artifact.sha256 === card.artifact.sha256 && observed.artifact.candidate === card.candidate &&
    observed.artifact.isolated === true && observed.artifact.approvedDataOnly === true &&
    observed.artifact.accountActions === false && observed.artifact.cleanupReady === true)) {
    return stop("ARTIFACT_BOUNDARY_UNVERIFIED");
  }
  return { action: "reserve", reason: null, automaticRetry: false, reference: grant.reference };
}

export function externalVerificationDecision(request) {
  const decision = checkExternalRun(request);
  if (decision.action === "reserve" && existsSync(canonicalFileIdentity(request.grant.reservation))) {
    return { action: "queue", reason: "EXTERNAL_GRANT_CONSUMED", automaticRetry: false };
  }
  return request.displayCard === true && validateCard(request.card) ? { ...decision, card: request.card } : decision;
}

export function reserveExternalRun(request) {
  const decision = externalVerificationDecision(request);
  if (decision.action !== "reserve") return { ok: false, ...decision };
  const { grant, card } = request;
  const file = canonicalFileIdentity(grant.reservation);
  const reservation = { schemaVersion: 1, reference: grant.reference, cardSha256: sha256(stableJson(card)), file, state: "reserved" };
  try { writeFileSync(file, `${JSON.stringify(reservation)}\n`, { flag: "wx", mode: 0o600 }); }
  catch (error) {
    if (error.code === "EEXIST") return { ok: false, action: "queue", reason: "EXTERNAL_GRANT_CONSUMED", automaticRetry: false };
    throw error;
  }
  // The exclusive reservation is an attempt, including abandonment or startup
  // failure. An existing file may be read for audit but never redeemed again.
  return { ok: true, action: "run-once", reason: null, automaticRetry: false, reference: grant.reference, card, reservation,
    pushReference: card.kind === "app-trigger" ? request.observed.pushGrant.reference : null,
    serveOnly: card.artifact?.root ?? null, cleanup: card.artifact === null ? null : "immediate-on-success-or-failure" };
}

export function retainedExternalReservation(run) {
  try {
    const { card, reference, reservation } = run;
    return run.ok === true && run.action === "run-once" && text(reference) && validateCard(card) &&
      path.basename(reservation.file) === `${sha256(reference)}.json` &&
      reservation.reference === reference && reservation.cardSha256 === sha256(stableJson(card)) &&
      reservation.schemaVersion === 1 && reservation.state === "reserved" &&
      same(JSON.parse(readBounded(canonicalFileIdentity(reservation.file), 8192)), reservation);
  } catch { return false; }
}

export function pushTriggerDecision({ candidate, pushGrant, observed, external }) {
  if (!sha(candidate) || pushGrant?.verified !== true || pushGrant.candidate !== candidate || !text(pushGrant.reference)) {
    return { action: "queue", reason: "PUSH_AUTHORITY_PENDING" };
  }
  if (observed?.candidate !== candidate || observed.verified !== true ||
      !Array.isArray(observed.triggers) || !observed.triggers.every(text) ||
      new Set(observed.triggers).size !== observed.triggers.length) return { action: "stop", reason: "TRIGGER_INVENTORY_UNVERIFIED" };
  if (observed.triggers.some((trigger) => !Array.isArray(external) || !external.some((entry) =>
      retainedExternalReservation(entry) && entry.card.kind === "app-trigger" &&
      entry.card.candidate === candidate && entry.card.target === pushGrant.target && entry.card.trigger === trigger &&
      entry.reference !== pushGrant.reference && entry.pushReference === pushGrant.reference))) {
    return { action: "queue", reason: "PUSH_TRIGGER_AUTHORITY_PENDING" };
  }
  return { action: "proceed", reason: null };
}

// Call only with the context re-read from the exact frozen plan's integrated parent.
export function standingTriggerDecision({ candidate, pushGrant, observed, external, policy, event, target, repository, finishReference,
  notBefore, now = Date.now(), bundledTrigger, strictInventory = false }) {
  const stop = (reason, action = "stop") => ({ action, reason });
  if (!sha(candidate) || pushGrant?.verified !== true || pushGrant.candidate !== candidate ||
      !text(pushGrant.reference) || pushGrant.target !== repository || pushGrant.finishReference !== finishReference ||
      pushGrant.event !== event || pushGrant.targetRef !== target) return stop("PUSH_AUTHORITY_PENDING", "queue");
  const observedAt = Date.parse(observed?.observedAt);
  if (observed?.candidate !== candidate || observed.verified !== true || observed.complete !== true || !text(observed.reference) ||
      observed.repository !== repository || observed.event !== event || observed.target !== target ||
      !Number.isFinite(observedAt) || new Date(observedAt).toISOString() !== observed.observedAt ||
      !(observedAt >= notBefore && observedAt <= now && now - observedAt <= 60_000) ||
      !Array.isArray(observed.triggers) || observed.triggers.length > 128) return stop("TRIGGER_INVENTORY_UNVERIFIED");
  const identities = new Set();
  const standing = [];
  const bundle = [];
  const visibility = observed.visibility;
  const visibilityAt = Date.parse(visibility?.observedAt);
  const publicRepository = policy?.publicZeroCost === true && visibility?.verified === true &&
    visibility.repository === repository && visibility.private === false && text(visibility.reference) &&
    Number.isFinite(visibilityAt) && new Date(visibilityAt).toISOString() === visibility.observedAt &&
    visibilityAt >= notBefore && visibilityAt <= now && now - visibilityAt <= 60_000;
  for (const entry of observed.triggers) {
    if (!entry || !text(entry.id) || identities.has(entry.id) || entry.repository !== repository ||
        entry.event !== event || entry.target !== target || entry.verified !== true ||
        !["repository-check", "app-trigger", "deploy-preview", "tunnel", "unknown"].includes(entry.kind) ||
        !(entry.configurationSha256 === null || digest(entry.configurationSha256)) ||
        !(entry.exposure === null || text(entry.exposure)) ||
        !(entry.costUsd === null || Number.isFinite(entry.costUsd) && entry.costUsd >= 0)) return stop("TRIGGER_INVENTORY_UNVERIFIED");
    if (strictInventory && (entry.kind === "unknown" || entry.costUsd === null ||
        entry.configurationSha256 === null || entry.exposure === null)) return stop("TRIGGER_INVENTORY_UNVERIFIED");
    identities.add(entry.id);
    const { verified, ...live } = entry;
    const bundled = bundledTrigger?.(entry, { notBefore, now, inventoryReference: observed.reference });
    if (bundled) {
      bundle.push(bundled);
      continue;
    }
    if (zeroTrigger(live) && (policy.standingTriggers.some((allowed) => same(allowed, live)) ||
        publicRepository && ["existing-public-pr-diff", "existing-public-source"].includes(live.exposure))) {
      standing.push(entry.id);
      continue;
    }
    const scope = triggerScope(live);
    const kind = ["deploy-preview", "tunnel"].includes(entry.kind) ? entry.kind : "app-trigger";
    if (!Array.isArray(external) || !external.some((run) =>
      retainedExternalReservation(run) && run.card.candidate === candidate && run.card.target === repository &&
      run.card.kind === kind && run.card.scope === scope &&
      (entry.costUsd === null || entry.costUsd === 0 ||
        run.card.expectedCost.unit.toLowerCase() === "usd" && run.card.expectedCost.amount >= entry.costUsd) &&
      (kind !== "app-trigger" || run.card.trigger === entry.id && run.pushReference === pushGrant.reference) &&
      run.reference !== pushGrant.reference && run.reference !== finishReference)) {
      return stop("PUSH_TRIGGER_AUTHORITY_PENDING", "queue");
    }
  }
  return { action: "proceed", reason: null, inventoryReference: observed.reference, event, target, standing, ...(bundle.length ? { bundle } : {}) };
}

export function triggerScope({ id, repository, event, target, configurationSha256, exposure, costUsd, kind }) {
  return "trigger:" + stableJson({ id, repository, event, target, configurationSha256, exposure, costUsd, kind });
}

const localUrl = (value) => {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && ["127.0.0.1", "[::1]", "localhost"].includes(url.hostname) &&
      !url.username && !url.password;
  } catch { return false; }
};
function previewUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !localUrl(value) ? url.href : null;
  } catch { return null; }
}
export function uiAcceptanceDecision({ declaration, local, preview, candidate, requirePreviewUrl = false }) {
  if (declaration === null) return { action: "not-declared", reason: null };
  if (!sha(candidate) || typeof declaration?.localTryOut !== "boolean" || typeof declaration.deployPreview !== "boolean" ||
      !Array.isArray(declaration.interactions) || !declaration.interactions.every((item) => text(item?.role) && text(item?.name)) ||
      new Set(declaration.interactions.map(stableJson)).size !== declaration.interactions.length) {
    return { action: "stop", reason: "UI_DECLARATION_INVALID" };
  }
  if (declaration.localTryOut || declaration.interactions.length) {
    if (local?.candidate !== candidate || !localUrl(local.url) || local.localOnly !== true ||
        (declaration.localTryOut && local.tryOutPassed !== true) || !Array.isArray(local.interactions) ||
        !declaration.interactions.every(({ role, name }) => local.interactions.some((item) =>
          item.role === role && item.name === name && item.matchedBy === "accessible-name" && item.passed === true))) {
      return { action: "queue", reason: "LOCAL_UI_ACCEPTANCE_PENDING" };
    }
  }
  if (declaration.deployPreview) {
    if (!text(preview?.authorityReference) || preview.candidate !== candidate || preview.verified !== true ||
        preview.separateGrant !== true || preview.artifactOnly !== true) return { action: "queue", reason: "PREVIEW_AUTHORITY_PENDING" };
    const url = previewUrl(preview.url);
    if (preview.deployment === "failed" || preview.rejected === true) {
      return { action: "pause", reason: "PREVIEW_FAILED", ...(url ? { previewUrl: url } : {}) };
    }
    if (requirePreviewUrl && !url) return { action: "queue", reason: "PREVIEW_URL_UNVERIFIED" };
    if (preview.reviewed !== true || !text(preview.reviewReference) || preview.reviewReference === preview.authorityReference ||
        (requirePreviewUrl && (preview.deployment !== "passed" || preview.reviewedUrl !== url))) {
      return { action: "pause", reason: "PREVIEW_REVIEW_PENDING", ...(url ? { previewUrl: url } : {}) };
    }
  }
  return { action: "accepted", reason: null };
}

const maxProbeCommands = 8;
const maxProbeTime = 120_000;
export async function discovery(request) {
  const { grant, target, repository, output, commands, limitMs } = request;
  requireThat(text(target) && grant?.schemaVersion === 1 && grant.kind === "local-planning-probe" && grant.verified === true &&
    text(grant.reference) && grant.target === target && grant.scope === "scratch-only" && grant.external === false &&
    same(grant.commands, commands) && grant.limitMs === limitMs && request.planLocked === false,
  "Bounded scratch-only planning authority is required before contract lock");
  requireThat(Array.isArray(commands) && commands.length > 0 && commands.length <= maxProbeCommands &&
    Number.isSafeInteger(limitMs) && limitMs > 0 && limitMs <= maxProbeTime &&
    commands.every((command) => Number.isSafeInteger(command?.timeoutMs) && command.timeoutMs > 0) &&
    commands.reduce((sum, command) => sum + command.timeoutMs, 0) <= limitMs, "Discovery limits exceeded");
  const trustedRepo = scopedPath(repository);
  requireThat(canonicalDirectory(trustedRepo), "Expected a canonical repository directory");
  scopedPath(output, true);
  const scratchParent = realpathSync(os.tmpdir());
  requireThat(!contains(trustedRepo, scratchParent) && !contains(trustedRepo, output) && !existsSync(output), "Discovery paths must be disposable and outside the repository");
  const scratch = mkdtempSync(path.join(scratchParent, "openspec-discovery-"));
  const env = { PATH: process.env.PATH ?? "", HOME: path.join(scratch, "home"), USERPROFILE: path.join(scratch, "home"),
    XDG_CONFIG_HOME: path.join(scratch, "config"), XDG_CACHE_HOME: path.join(scratch, "cache"),
    XDG_DATA_HOME: path.join(scratch, "data"), XDG_STATE_HOME: path.join(scratch, "state"),
    APPDATA: path.join(scratch, "config"), LOCALAPPDATA: path.join(scratch, "cache"),
    TMPDIR: path.join(scratch, "tmp"), TEMP: path.join(scratch, "tmp"), TMP: path.join(scratch, "tmp"),
    npm_config_userconfig: path.join(scratch, "config", "npmrc"), npm_config_cache: path.join(scratch, "cache", "npm"),
    GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: process.platform === "win32" ? "NUL" : os.devNull,
    ...(process.platform === "win32" ? { SystemRoot: process.env.SystemRoot, PATHEXT: process.env.PATHEXT } : {}) };
  const records = [];
  const started = performance.now();
  try {
    for (const directory of new Set(Object.values(env).filter((value) => typeof value === "string" && path.dirname(value) === scratch))) {
      mkdirSync(directory, { mode: 0o700 });
    }
    for (const { argv, timeoutMs } of commands) {
      const remaining = Math.floor(limitMs - (performance.now() - started));
      if (remaining <= 0) break;
      const record = await captureCommand({ argv, timeoutMs: Math.min(timeoutMs, remaining), cwd: scratch, env, revision: null, scope: target, environmentScope: "scratch-only" });
      records.push(record);
      if (!verifyCapture(record)) break;
    }
  } finally { rmSync(scratch, { recursive: true, force: true }); }
  const ok = records.length === commands.length && records.every(verifyCapture);
  const record = { schemaVersion: 1, kind: "scratch-discovery", target, limitMs, reference: grant.reference,
    records, cleanup: "complete", eligibleAsAcceptance: false };
  writeFileSync(output, `${JSON.stringify(record)}\n`, { flag: "wx", mode: 0o600 });
  return { ok, output, sha256: sha256(readBounded(output)), cleanup: record.cleanup, eligibleAsAcceptance: false };
}

// Protected check and publication decisions share the external evidence policy.
const time = (value) => {
  const when = typeof value === "string" ? Date.parse(value) : NaN;
  return Number.isFinite(when) && new Date(when).toISOString() === value ? when : NaN;
};
const readbackWindow = 60_000;
const result = (action, reason = null, fields = {}) => ({ schemaVersion: 1, action, reason,
  remoteWrites: false, profileWrites: false, ...fields });
const stop = (reason, fields) => result("pause", reason, fields);

export { bound as finishObservationBound, readbackWindow as finishReadbackWindow, time as finishTimestamp,
  result as protectedFinishResult, stop as protectedFinishStop };

function bound(observation, identity, grant) {
  return observed(observation) && observation.grantReference === grant.reference && same(observation.identity, identity);
}

export function prUrl(repository, url) {
  const prefix = "https://github.com/" + repository + "/pull/";
  return typeof url === "string" && url.startsWith(prefix) && /^[1-9][0-9]*$/.test(url.slice(prefix.length));
}

function checkIds(entries) {
  return Array.isArray(entries) && entries.every(text) && new Set(entries).size === entries.length;
}

// The orchestrator normalizes complete official branch protection and ruleset
// reads. Check IDs include the app/source identity where protection names it.
export function protectedCheckDecision({ pr, head, protection, checks, review, optionalDisposition, deadline, now }) {
  const fields = { pr: pr.url, head, deadline, required: [], optional: [] };
  if (pr.head !== head) return stop("PR_HEAD_CHANGED", { ...fields, observedHead: pr.head });
  if (!Number.isFinite(time(deadline)) || !Number.isFinite(now)) return stop("PROTECTED_WAIT_UNVERIFIED", fields);
  const current = (value) => observed(value) && value.pullRequest === pr.url && value.head === head &&
    time(value.observedAt) >= time(pr.observedAt) && time(value.observedAt) <= now;
  const sources = [protection?.branchProtection, protection?.rulesets];
  if (!current(protection) || protection.target !== pr.target || protection.routeVerified !== true ||
      !sources.every((source) => current(source) && source.complete === true && checkIds(source.required)) ||
      !current(checks) || checks.complete !== true || !Array.isArray(checks.entries) ||
      !checkIds(checks.entries.map((entry) => entry?.id)) ||
      checks.entries.some((entry) => entry.head !== head ||
        !["pending", "passed", "failed", "stalled"].includes(entry.state))) {
    return stop("REQUIRED_PROTECTION_OR_CHECKS_UNVERIFIED", fields);
  }
  const required = [...new Set(sources.flatMap((source) => source.required))].sort();
  const byId = new Map(checks.entries.map((entry) => [entry.id, entry]));
  fields.required = required.map((id) => ({ id, state: byId.get(id)?.state ?? "missing" }));
  fields.optional = checks.entries.filter(({ id }) => !required.includes(id)).map(({ id, state }) => ({ id, state }));
  fields.references = [pr.reference, protection.reference, ...sources.map(({ reference }) => reference), checks.reference];
  if (fields.required.some(({ state }) => state === "failed")) return stop("REQUIRED_CHECK_FAILED", fields);
  if (!current(review) || review.complete !== true || !["passed", "human-required", "failed", "pending"].includes(review.state) ||
      !["ready", "pending", "blocked"].includes(pr.mergeability)) return stop("REVIEW_OR_MERGEABILITY_UNVERIFIED", fields);
  fields.references.push(review.reference);
  if (["human-required", "failed"].includes(review.state) || pr.mergeability === "blocked") return stop("PROTECTED_HUMAN_ACTION_PENDING", fields);
  const stalled = fields.optional.filter(({ state }) => state === "stalled").map(({ id }) => id).sort();
  if (stalled.length && !(current(optionalDisposition) && optionalDisposition.decision === "proceed-without" &&
      same(optionalDisposition.ids, stalled))) return stop("OPTIONAL_CHECK_DISPOSITION_PENDING", fields);
  if (now >= time(deadline)) return stop("PROTECTED_WAIT_EXPIRED", fields);
  if (fields.required.some(({ state }) => state !== "passed") || review.state === "pending" || pr.mergeability === "pending") {
    return result("watch", "PROTECTED_CHECKS_PENDING", { ...fields,
      pollAt: new Date(Math.min(time(deadline), time(pr.observedAt) + 15_000)).toISOString() });
  }
  return result("merge-ready", null, fields);
}

function eventInventory(entry, identity, grant, head, policy, events, notBefore, now, bundledTrigger) {
  return events.map(([event, target]) => standingTriggerDecision({ ...entry.eventInventories?.[event],
    candidate: head, repository: identity.repository, policy, event, target, finishReference: grant.reference,
    notBefore, now, bundledTrigger, strictInventory: !!bundledTrigger || policy.strictInventory === true }));
}

export function publication(identity, grant, remote, chapter, head, retained, now, policy, credits) {
  const entry = remote?.[chapter];
  const state = (action, reason, fields) => ({ decision: result(action, reason, { chapter, head, prState: entry?.state, ...fields }) });
  if (!bound(remote, identity, grant) || !bound(entry, identity, grant) || entry.complete !== true ||
      entry.target !== identity.target || !(time(entry.observedAt) <= now && time(entry.observedAt) >= time(retained.observedAt) &&
        now - time(entry.observedAt) <= readbackWindow)) {
    return state("pause", "REMOTE_INVENTORY_UNVERIFIED");
  }
  const reservations = credits?.journal.reservations.filter((reservation) => reservation.chapter === chapter) ?? [];
  const published = reservations.find((reservation) => reservation.operation === "publish-ready");
  if (published && (entry.head !== published.head || entry.state === "ABSENT" || !(time(entry.observedAt) >= time(published.outcome?.at)))) {
    return state("pause", "FINISH_TRIGGER_PUBLICATION_READBACK_REQUIRED");
  }
  if (entry.state === "ABSENT" && entry.head === head && entry.url === null && !retained.prs[chapter]) {
    if (now >= time(retained.deadline)) return state("pause", "PROTECTED_WAIT_EXPIRED");
    const target = entry.beforePublication;
    if (!bound(target, identity, grant) || target.target !== identity.target || target.head !== head ||
        !sha(target.targetRevision) || target.complete !== true || target.routeVerified !== true ||
        target.specsReconciled !== true || !(time(target.observedAt) >= time(entry.observedAt) && time(target.observedAt) <= now)) {
      return state("pause", "PUBLICATION_TARGET_UNVERIFIED");
    }
    ancestor(identity.repo, identity.policyRevision, target.targetRevision);
    if (policy) {
      need(text(entry.sourceRef) && entry.sourceRef.startsWith("refs/heads/") &&
        target.sourceRef === entry.sourceRef && (chapter !== "implementation" || entry.sourceRef === (identity.branch.startsWith("refs/heads/") ? identity.branch : "refs/heads/" + identity.branch)),
      "Exact protected source ref is unverified");
      const matches = eventInventory(entry, identity, grant, head, policy,
        [["push", entry.sourceRef], ["pull_request", identity.target]], time(target.observedAt), now,
        credits && ((trigger, context) => paidFinishTrigger(trigger, { ...context, grant: credits.grant, chapter, candidate: head })));
      const failure = matches.find(({ action }) => action !== "proceed");
      return failure ? state("pause", failure.reason) : state("publish-ready", null, { triggerInventories: matches });
    }
    const trigger = pushTriggerDecision({ ...entry.triggers, candidate: head });
    return trigger.action === "proceed" && entry.triggers.pushGrant.target === identity.repository &&
      entry.triggers.pushGrant.finishReference === grant.reference ?
      state("publish-ready", null) : state("pause", trigger.reason ?? "PUSH_AUTHORITY_PENDING");
  }
  if (!prUrl(identity.repository, entry.url) || (retained.prs[chapter] && entry.url !== retained.prs[chapter])) {
    return state("pause", "PR_IDENTITY_UNVERIFIED");
  }
  if (entry.head !== head) return state("pause", "PR_HEAD_CHANGED", { pr: entry.url, observedHead: entry.head });
  const checkInput = { ...entry.protectionReadback, pr: entry, head, deadline: retained.deadline, now };
  const retried = reservations.find((reservation) => reservation.operation === "retry-check-ready");
  if (retried) {
    const [{ check, runId, attempt, pullRequest }] = retried.triggers;
    const current = checkInput.checks?.entries?.find(({ id }) => id === check);
    if (entry.url !== pullRequest || entry.head !== retried.head || !(time(checkInput.checks?.observedAt) >= time(retried.outcome?.at) && time(checkInput.checks.observedAt) <= now) ||
        current?.runId !== runId || !Number.isSafeInteger(current.attempt) || current.attempt !== attempt + 1) {
      return state("pause", "FINISH_TRIGGER_RETRY_READBACK_REQUIRED", { pr: entry.url });
    }
  }
  if (entry.state === "MERGED" && sha(entry.mergeCommit)) {
    if (retried) {
      const retriedCheck = checkInput.checks.entries.find(({ id }) => id === retried.triggers[0].check);
      if (!observed(checkInput.checks) || checkInput.checks.complete !== true || checkInput.checks.pullRequest !== entry.url ||
          checkInput.checks.head !== head || retriedCheck.head !== head || retriedCheck.state !== "passed") {
        return state("pause", "FINISH_TRIGGER_RETRY_READBACK_REQUIRED", { pr: entry.url });
      }
    }
    return { merged: entry };
  }
  if (entry.state !== "OPEN") return state("pause", "PR_STATE_UNVERIFIED");
  const checks = protectedCheckDecision(checkInput);
  const protectedDecision = { ...checks, chapter, prState: entry.state };
  if (checks.reason === "REQUIRED_CHECK_FAILED" && credits && !retried && now < time(retained.deadline)) {
    const [failed, ...others] = checks.required.filter(({ state }) => state === "failed");
    const failedCheck = checkInput.checks.entries.find(({ id }) => id === failed.id);
    const entries = checkInput.checks.entries.map((check) => check === failedCheck ? { ...check, state: "pending" } : check);
    if (!others.length && protectedCheckDecision({ ...checkInput, checks: { ...checkInput.checks, entries } }).action === "watch") {
      const matches = eventInventory(entry, identity, grant, head, policy, [["retry", identity.target]],
        time(checkInput.checks.observedAt), now, (trigger, context) => zeroCostRetryTrigger(trigger, {
          ...context, grant: credits.grant, chapter, candidate: head, pr: entry.url, failedCheck,
          checksReference: checkInput.checks.reference, retryEvidence: entry.retryEvidence,
        }));
      if (matches[0].action === "proceed" && matches[0].bundle?.length === 1) {
        return state("retry-check-ready", null, { pr: entry.url, triggerInventories: matches });
      }
    }
  }
  if (checks.action === "pause") return { decision: protectedDecision };
  if (chapter === "implementation" && grant.uiDeclaration !== null) {
    let preview = remote.preview;
    if (grant.uiDeclaration.deployPreview && (!retainedExternalReservation(preview?.reservation) ||
        !preview.reservation.reservation.file.startsWith(retained.records + path.sep) ||
        preview.reservation.card.kind !== "deploy-preview" || preview.reservation.card.candidate !== head ||
        preview.authorityReference !== preview.reservation.reference || preview.authorityReference === grant.reference)) {
      preview = null;
    }
    const ui = uiAcceptanceDecision({ declaration: grant.uiDeclaration, local: remote.localUI, preview,
      candidate: head, requirePreviewUrl: true });
    if (ui.action !== "accepted") return { decision: { ...protectedDecision, action: "pause",
      reason: ui.reason, previewUrl: ui.previewUrl ?? null } };
  }
  if (policy && checks.action === "merge-ready") {
    const matches = eventInventory(entry, identity, grant, head, policy, [["merge", identity.target], ["push", identity.target]],
      time(entry.observedAt), now);
    const failure = matches.find(({ action }) => action !== "proceed");
    if (failure) return state("pause", failure.reason);
    protectedDecision.triggerInventories = matches;
  }
  return { decision: protectedDecision };
}

export const watchSha = (value) => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
export const incompleteCheckRollup = 'Incomplete check-run rollup';

export async function pollPullRequest(input, { observe, now = Date.now,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) }) {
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
  let transientFailures = 0;
  let transientDetail;
  let last;
  let incompleteRollup;
  const report = (state, details) => ({ schemaVersion: 1, state, repository, number, head, observations, ...details });
  const expired = () => transientFailures || incompleteRollup
    ? report("unverified", { detail: transientDetail ?? incompleteCheckRollup }) : report("timeout", last);
  const wait = async () => {
    const delay = Math.min(intervalMs, deadline - now());
    if (delay > 0) await sleep(delay);
  };
  for (;;) {
    const remaining = deadline - now();
    if (remaining <= 0) return expired();
    let result;
    observations++;
    try {
      result = await observe({ repository, number, head, timeoutMs: Math.min(remaining, 30000), ...(settleAll && { settleAll }) });
    } catch (error) {
      const detail = String(error.message);
      if (!isTransientPollError(error) || ++transientFailures > 2) return report("unverified", { detail });
      transientDetail = detail;
      await wait();
      continue;
    }
    transientFailures = 0;
    transientDetail = undefined;
    if (now() >= deadline) return expired();
    if (!result || !watchSha(result.head) || !Array.isArray(result.checks)) return report("unverified");
    if (result.head !== head) return report("changed-head", { observedHead: result.head });
    if (!["OPEN", "CLOSED", "MERGED"].includes(result.prState)) return report("unverified");
    if (result.prState !== "OPEN") return report("closed", { prState: result.prState });
    incompleteRollup = settleAll && result.incompleteRollup === true;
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
    if (requiredChecks && !required) return report("unverified", {
      detail: settleAll ? "Required check inventory missing or ambiguous" : "Check missing or ambiguous",
    });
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

export const watchStates = new Set(["pending", "success", "failure", "skipped"]);

export function isTransientPollError(error) {
  if (error instanceof SyntaxError || error.code === 'ENOENT') return false;
  const stderr = error.stderr?.trim() ?? '';
  const status = /\bHTTP\s+(\d{3})\b/i.exec(stderr || error.message)?.[1];
  if (status) return ['499', '502', '503', '504'].includes(status);
  return /^(?:ETIMEDOUT|ECONNRESET|EAI_AGAIN|EOF)$/.test(error.code) ||
    /\b(?:ETIMEDOUT|ECONNRESET|EAI_AGAIN)\b|TLS handshake timeout|(?:^|:\s*)EOF\s*$/i.test(stderr);
}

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

export function selectChecks(named, head, requiredChecks, all) {
  if (!Array.isArray(named) || !named.length || named.some((check) => !check || !text(check.name))) return null;
  const grouped = Map.groupBy(named, (check) => check.name);
  const mayBePending = all && named.some((check) => check.state === "pending");
  if (requiredChecks.some((name) => {
    const count = grouped.get(name)?.length ?? 0;
    return count === 0 ? !mayBePending : all && count > 1;
  })) return null;
  const selected = requiredChecks.flatMap((name) => grouped.get(name) ?? []);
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

export function closureReviewPass(review, identity, grant, closure, implementationReview) {
  return bound(review, identity, grant) && review.kind === "independent-closure-review" &&
    review.head === closure.head && review.gateSha256 === closure.gate.sha256 &&
    review.verdict === "pass" && review.factual === true && Array.isArray(review.findings) && !review.findings.length &&
    time(review.observedAt) >= time(closure.gateObservedAt) &&
    text(review.session) && review.session !== implementationReview.session && review.reference !== implementationReview.reference;
}

export function approvedParentGates(completion, childCommands, grant) {
  const commands = completion.reviewedGateCommands;
  need(Array.isArray(commands) && commands.length > 0 &&
    commands.every(argv => Array.isArray(argv) && argv.length > 0 && argv.every(text)) &&
    !same(commands, childCommands) && same(commands, grant.integratedGates), "Approved parent gate inventory mismatch");
  return commands;
}
