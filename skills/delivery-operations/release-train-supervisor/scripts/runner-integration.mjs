import fs from "node:fs";
import path from "node:path";
import { createPublicKey, verify } from "node:crypto";
import { isDeepStrictEqual as equal } from "node:util";
import { candidate, gitObservation, github, id, inspectRoot, inSlotScope, oid, ownerObservation, remoteTip,
  readCheckpoint, requireEvidence as check, resolveBrief, validateSlot, writeCheckpoint } from "./runner-custody.mjs";
import { boundedTurn } from "./agent-adapters.mjs";
import { grantDigest } from "./wave-train-lifecycle.mjs";
import { hash, validateRecap } from "./wave-recap-proof.mjs";
import { refinery } from "./wave-train.mjs";
import { frictionKey } from "./pipeline-schema.mjs";
import { record, save } from "./runner-wrapper.mjs";

const digest = value => hash(JSON.stringify(value));
const signature = (publicKey, message, value) => verify(null, Buffer.from(message),
  createPublicKey({ key: Buffer.from(publicKey, "base64"), type: "spki", format: "der" }),
  Buffer.from(value, "base64"));
const keyFor = (operation, member) => member ? operation + "-" + hash(member.change_id) : operation;
const fileFor = (root, wave, key) => path.join(root, wave.wave_id + "." + key + ".json");

export function reviewed(root, m, slot, target) {
  validateSlot(slot);
  const { head, git, busy, dirty } = gitObservation(m);
  check(!busy && !dirty.length && head === slot.head && slot.change_id === m.change_id &&
    ownerObservation(slot) === "exited" && slot.tick?.consumed && !slot.tick.hold && slot.planCommit);
  const plan = candidate(root, slot, git);
  const tasks = plan.tasks.split(/\r?\n/).filter(line => /^\s*[-*+]\s*\[/.test(line));
  check(tasks.length && tasks.every(line => /^\s*[-*+]\s+\[[xX]\]\s+\S/.test(line)));
  check(Array.isArray(slot.gates) && slot.gates.length === m.checks.length &&
    m.checks.every(name => slot.gates.some(g => g.identity === name && g.verdict === "pass")) &&
    slot.review?.identity === m.reviewer && slot.review.verdict === "approved");
  const { brief } = resolveBrief(m);
  check(equal(brief.scope_paths, m.scope_paths) && ["now", "shipped", "contributed"].includes(brief.lane));
  if (target === undefined) target = plan.base ?? m.initial_head;
  check(oid(target));
  const base = git("merge-base", target, head).trim();
  check(oid(base));
  const files = git("diff", "--no-ext-diff", "--no-textconv", "--no-renames", "--name-only", "-z", base, head, "--");
  check(files.endsWith("\0") && files.split("\0").slice(0, -1).every(name => inSlotScope(name, m.change_id, m.scope_paths)));
  check(git("rev-parse", "HEAD").trim() === head && equal(slot, readCheckpoint(root, "slot", m.change_id)));
  return brief;
}

export function cleanPull(pr, m, head) {
  check(pr?.state === "OPEN" && pr.head === head && pr.draft === false && pr.merged === false &&
    pr.mergeable === "MERGEABLE" && pr.merge === "CLEAN" && pr.unresolved === 0 &&
    [null, "APPROVED"].includes(pr.review) && oid(pr.base) &&
    pr.checks.every(c => ["SUCCESS", "SKIPPED", "NEUTRAL"].includes(c.verdict)) &&
    m.checks.every(name => pr.checks.some(c => c.name === name) &&
      pr.checks.every(c => c.name !== name || c.verdict === "SUCCESS")));
}

export function untrusted(value) {
  const data = JSON.stringify(value ?? null);
  check(Buffer.byteLength(data) <= 65536);
  return "<untrusted-github-data>\n" + data.replaceAll("<", "\\u003c").replaceAll(">", "\\u003e") +
    "\n</untrusted-github-data>";
}

function persist(root, wave, key, value) {
  check(!wave.closeout[key] || wave.closeout[key] === value);
  const next = { ...wave, closeout: { ...wave.closeout, [key]: value } };
  check(writeCheckpoint(root, next) !== "hold");
  wave.closeout = next.closeout;
}

// Lost acknowledgements cannot establish success. Look up a durable output
// before invoking its writer. An unanswered intent is never a retry permit.
export async function reconcileEffect(ctx, wave, operation, m, payload, validate, before = () => {}) {
  const key = keyFor(operation, m);
  const request = { wave_id: wave.wave_id, change_id: m?.change_id ?? null, operation, payload };
  const id = digest(request);
  const file = fileFor(ctx.root, wave, key);
  const lookup = () => boundedTurn(ctx.signal, () => ctx.host.effect({ ...request, id, mode: "lookup" }, ctx.signal));
  const prior = wave.closeout[key];
  check(!wave.closeout["intent-" + key] || wave.closeout["intent-" + key] === id);
  const local = record(file);
  check(!prior || local && digest(local) === prior);
  let live = await lookup();
  if (live?.status === "absent") {
    check(!local && !prior && live.id === id && live.retry_safe === true);
    const intent = "intent-" + key;
    await ctx.authorize(operation, m, id);
    if (!wave.closeout[intent]) persist(ctx.root, wave, intent, id);
    check(wave.closeout[intent] === id);
    await ctx.authorize(operation, m, id);
    before();
    await boundedTurn(ctx.signal, () => ctx.host.effect({ ...request, id, mode: "apply" }, ctx.signal));
    live = await lookup();
  }
  check(live?.id === id && live.status === "verified" && (!local || equal(local, live)));
  validate(live.artifact);
  if (!prior) {
    await ctx.authorize("tick-receipt", m, id);
    if (!local) save(file, live);
    check(equal(record(file), live));
    persist(ctx.root, wave, key, digest(live));
  }
  return live.artifact;
}

function readArtifact(root, wave, operation, m) {
  const key = keyFor(operation, m);
  const receipt = record(fileFor(root, wave, key));
  check(receipt && receipt.status === "verified" && wave.closeout[key] === digest(receipt));
  return receipt.artifact;
}

function checkedMerge(pr, head) {
  check(pr?.state === "MERGED" && pr.merged === true && !pr.draft && pr.head === head && oid(pr.commit));
}

export function settlement(root, wave, m, live = true) {
  if (!wave.closeout[keyFor("settlement", m)]) return null;
  const proof = readArtifact(root, wave, "settlement", m);
  check(proof.wave_id === wave.wave_id && proof.change_id === m.change_id &&
    ["shipped", "contributed-external", "parked"].includes(proof.outcome));
  check(oid(proof.head) && /^[a-f0-9]{64}$/.test(proof.brief));
  if (proof.outcome === "shipped") check(oid(proof.commit) && /^[a-f0-9]{64}$/.test(proof.receipt));
  if (!live) return proof;
  const { brief, digest: current } = resolveBrief(m);
  if (proof.outcome === "shipped") check(brief.status === "shipped" && brief.shipped_commit === proof.commit &&
    brief.receipt_sha256 === proof.receipt && /^[a-f0-9]{64}$/.test(proof.receipt));
  check(current === proof.brief && brief.lane === (proof.outcome === "contributed-external" ? "contributed" : proof.outcome));
  return proof;
}

function verifyPark(grant, wave, m, head, approval) {
  const message = JSON.stringify(["park", grantDigest(grant), wave.wave_id, m.change_id, head]);
  check(signature(grant.recovery_public_key, message, approval));
}

function verifyRecap(recap, members, grant, wave) {
  const shipped = members.filter(m => m.outcome === "shipped");
  const claim = { grant_sha256: grantDigest(grant), wave: wave.wave_ordinal, claim_id: wave.wave_id,
    handover_sha256: digest(wave.members) };
  validateRecap(recap, grant, claim, { outcome: "launched", evidence_sha256: digest(members) });
  check(equal(recap.shipped_ids, shipped.map(m => m.change_id)) &&
    equal(recap.shipment_receipts, shipped.map(m => m.receipt)) && /\bCI\b/i.test(recap.answers["1"]) &&
    /\d+\s*(?:ms|seconds?|s|min|minutes?)\b|no (?:hosted )?(?:runs|CI)/i.test(recap.answers["1"]));
}

function verifiedMembers(root, wave, grant, live = true) {
  return wave.members.map(m => {
    const proof = settlement(root, wave, m, live);
    check(proof);
    if (proof.outcome === "shipped") {
      for (const op of ["archive", "brief-ship"]) {
        const receipt = readArtifact(root, wave, op, m);
        check(receipt.head === proof.head && receipt.commit === proof.commit);
      }
    } else if (proof.outcome === "contributed-external") {
      check(readArtifact(root, wave, "contribute", m).head === proof.head);
      check(readArtifact(root, wave, "retire-timers", m).head === proof.head);
    } else verifyPark(grant, wave, m, proof.head, proof.approval);
    return proof;
  });
}

function validateChecklist(root, wave, grant) {
  const members = verifiedMembers(root, wave, grant, !wave.closeout.terminal);
  const recap = readArtifact(root, wave, "wave-recap");
  verifyRecap(recap, members, grant, wave);
  const audit = readArtifact(root, wave, "pitfalls");
  check(equal(audit.pitfalls, recap.pitfalls) && audit.audited === true);
  const relay = readArtifact(root, wave, "relay");
  check(Array.isArray(audit.keys) && equal(relay.keys, [...new Set(audit.keys)]) && new Set(relay.keys).size === relay.keys.length &&
    relay.keys.every(frictionKey) && recap.framework_relay_status !== "held" &&
    (relay.keys.length ? recap.framework_relay_status === "relayed" && recap.relay_evidence === digest(relay.keys) :
      recap.framework_relay_status === "none"));
}

export function verifyCloseout(root, wave, grant) {
  const { terminal, ...closeout } = wave.closeout;
  const message = JSON.stringify(["tick-closeout-v1", grantDigest(grant), { ...wave, closeout }]);
  const proof = record(fileFor(root, wave, "terminal"));
  check(terminal === hash(message) && signature(grant.closeout_public_key, message, proof.signature));
  validateChecklist(root, wave, grant);
}

export async function closeWave(ctx, wave) {
  if (wave.members.some(m => !wave.closeout[keyFor("settlement", m)])) return false;
  check(ctx.grant.closeout_public_key);
  const members = verifiedMembers(ctx.root, wave, ctx.grant);
  const payload = { members, handover_sha256: digest(wave.members), evidence_sha256: digest(members) };
  const recap = await reconcileEffect(ctx, wave, "wave-recap", null, payload, value => {
    verifyRecap(value, members, ctx.grant, wave);
  });
  const audit = await reconcileEffect(ctx, wave, "pitfalls", null, { recap }, value => {
    check(value.audited === true && equal(value.pitfalls, recap.pitfalls) &&
      Array.isArray(value.keys) && value.keys.every(frictionKey));
  });
  const keys = [...new Set(audit.keys)];
  check(keys.length ? recap.framework_relay_status === "relayed" && recap.relay_evidence === digest(keys) :
    recap.framework_relay_status === "none");
  await reconcileEffect(ctx, wave, "relay", null, { keys }, result => check(equal(result.keys, keys)));
  validateChecklist(ctx.root, wave, ctx.grant);
  const message = JSON.stringify(["tick-closeout-v1", grantDigest(ctx.grant), wave]);
  const file = fileFor(ctx.root, wave, "terminal");
  let proof = record(file);
  if (!proof) {
    await ctx.authorize("tick-sign", null, hash(message));
    proof = await boundedTurn(ctx.signal, () => ctx.host.effect({ mode: "sign", message }, ctx.signal));
    check(signature(ctx.grant.closeout_public_key, message, proof.signature));
    save(file, proof);
  }
  validateChecklist(ctx.root, wave, ctx.grant);
  const terminal = hash(message);
  verifyCloseout(ctx.root, { ...wave, closeout: { ...wave.closeout, terminal } }, ctx.grant);
  await ctx.authorize("tick-close", null, terminal);
  persist(ctx.root, wave, "terminal", terminal);
  return true;
}

function pull(m, slot) {
  const result = github(m, slot.head);
  check(result.complete === true);
  return result.pr;
}

function requestFor(m, slot) {
  return { repository: m.repository, target: m.upstream_repository ?? m.repository,
    branch: "change/" + m.change_id, base: m.base, head: slot.head, planCommit: slot.planCommit, planDigest: slot.planDigest };
}

// Fetch only the approved base into the object database. Do not update
// tracking refs or FETCH_HEAD outside Refinery custody.
async function ensureBase(ctx, m, slot, base) {
  check(oid(base));
  const { git, head, busy, dirty } = gitObservation(m);
  check(head === slot.head && !busy && !dirty.length);
  const available = () => git("cat-file", "-t", base).trim() === "commit";
  try { if (available()) return; } catch { /* Missing objects require a fresh authorized read. */ }
  const request = requestFor(m, slot);
  const payload = { ...request, target_sha: base, argv: ["git", "fetch", "--no-tags", "--no-write-fetch-head",
    "--no-recurse-submodules", "https://github.com/" + request.target + ".git", "refs/heads/" + m.base] };
  await ctx.authorize("fetch-base", m, digest(payload));
  await boundedTurn(ctx.signal, () => ctx.host.effect({ mode: "refresh", operation: "fetch-base", payload }, ctx.signal));
  check(available());
}

export async function publish(ctx, wave, m, slot) {
  const payload = requestFor(m, slot);
  const { repository, branch, target, head } = payload;
  if (pull(m, slot)) return "observed";
  const base = remoteTip(target, m.base);
  await ensureBase(ctx, m, slot, base);
  const lookup = expected => {
    check(remoteTip(target, m.base) === base && reviewed(ctx.root, m, slot, base).lane === "now" && remoteTip(repository, branch) === expected &&
      pull(m, slot) === null);
  };
  if (pull(m, slot)) return "observed";
  if (remoteTip(repository, branch) === null) {
    await reconcileEffect(ctx, wave, "push", m, { ...payload,
      argv: ["git", "push", "https://github.com/" + repository + ".git", head + ":refs/heads/" + branch] },
    value => check(value.head === head && remoteTip(repository, branch) === head), () => lookup(null));
  }
  if (pull(m, slot)) return "observed";
  const source = repository === target ? branch : repository.split("/")[0] + ":" + branch;
  await reconcileEffect(ctx, wave, "create-pr", m, { ...payload,
    argv: ["gh", "pr", "create", "--repo", target, "--base", m.base, "--head", source, "--fill"] },
  value => {
    const pr = pull(m, slot);
    check(pr?.state === "OPEN" && pr.number === value.number && pr.head === head);
  }, () => lookup(head));
  return "published";
}

function lock(ctx, m, action, args = {}) {
  return refinery({ repo: m.worktree, recordsRoot: ctx.root, action, ...args }).record;
}

export function ownedLock(ctx, wave, m) {
  const current = lock(ctx, m, "inspect");
  if (!current || current.released_at !== null) return null;
  check(current.candidate === m.change_id && current.worktree === hash(m.worktree) &&
    wave.closeout[keyFor("claim", m)] === hash(current.claim));
  return current;
}

async function claim(ctx, wave, m, slot) {
  const key = keyFor("claim", m);
  if (wave.closeout[key]) return ownedLock(ctx, wave, m);
  const gates = m.checks.map((_, i) => "gate-" + i);
  const id = digest([wave.wave_id, m.change_id, slot.head, gates]);
  await ctx.authorize("refinery-acquire", m, id);
  check(reviewed(ctx.root, m, slot).lane === "now" && m.base === "main");
  const pending = keyFor("acquiring", m);
  let current = lock(ctx, m, "inspect");
  if (!wave.closeout[pending]) {
    check(!current || current.released_at !== null);
    persist(ctx.root, wave, pending, id);
  }
  check(wave.closeout[pending] === id);
  if (!current || current.released_at !== null) current = lock(ctx, m, "acquire", { candidate: m.change_id, gates });
  check(current.candidate === m.change_id && current.initial_head === slot.head &&
    current.worktree === hash(m.worktree) && equal(current.gates, gates) && !current.checklist.length);
  persist(ctx.root, wave, key, hash(current.claim));
  return current;
}

async function refreshMain(ctx, wave, m, slot, state) {
  const payload = { ...requestFor(m, slot), claim: state.claim, argv: ["git", "fetch", "origin", "main"] };
  await ctx.authorize("fetch-main", m, digest(payload));
  check(ownedLock(ctx, wave, m).claim === state.claim);
  await boundedTurn(ctx.signal, () => ctx.host.effect({ mode: "refresh", payload }, ctx.signal));
}

async function advance(ctx, wave, m, slot, state, stage, evidence) {
  await ctx.authorize("refinery-" + stage, m, digest(evidence));
  check(ownedLock(ctx, wave, m).claim === state.claim);
  reviewed(ctx.root, m, slot);
  return lock(ctx, m, "advance", { claim: state.claim, stage, evidence });
}

async function rebase(ctx, wave, m, slot, pr, state) {
  const key = keyFor("rebase", m);
  check(!wave.closeout[keyFor("rebased", m)]);
  check(pr.state === "OPEN" && !pr.draft && !pr.merged && pr.head === slot.head &&
    state.checklist.length < 3 && oid(pr.base) && pr.mergeable === "MERGEABLE" && pr.merge === "BEHIND");
  const payload = { ...requestFor(m, slot), number: pr.number, target_sha: pr.base, claim: state.claim };
  const id = digest(payload);
  const prior = wave.closeout[key];
  if (!prior) {
    await ctx.authorize("rebase", m, id);
    check(ownedLock(ctx, wave, m).claim === state.claim && equal(pr, pull(m, slot)));
    reviewed(ctx.root, m, slot);
    persist(ctx.root, wave, key, id);
    await boundedTurn(ctx.signal, () => ctx.host.effect({ operation: "rebase", mode: "apply", id, payload }, ctx.signal));
  }
  check(wave.closeout[key] === id);
  return finishRebase(ctx, wave, m, slot);
}

export async function finishRebase(ctx, wave, m, slot) {
  const key = keyFor("rebase", m);
  const id = wave.closeout[key];
  if (!id || wave.closeout[keyFor("rebased", m)]) return null;
  const reply = await boundedTurn(ctx.signal, () => ctx.host.effect({ operation: "rebase", mode: "lookup", id }, ctx.signal));
  check(reply.id === id && reply.status === "verified");
  const { head, previous } = reply.artifact;
  const state = ownedLock(ctx, wave, m);
  check(previous === state.initial_head && head !== previous && oid(head) && [previous, head].includes(slot.head));
  const live = gitObservation(m);
  const next = { ...slot, head, gates: "awaiting", review: null };
  const pr = pull(m, next);
  check(live.head === head && !live.busy && !live.dirty.length && pr?.state === "OPEN" &&
    pr.merge !== "BEHIND" && pr.head === head);
  await ensureBase(ctx, m, next, pr.base);
  const plan = candidate(ctx.root, next, live.git);
  check(plan.approved && (!plan.base || plan.base === pr.base));
  const request = { ...requestFor(m, { ...slot, head: previous }), number: pr.number,
    target_sha: pr.base, claim: state.claim };
  check(digest(request) === id);
  live.git("merge-base", "--is-ancestor", pr.base, head);
  await ctx.authorize("adopt-rebase", m, id);
  check(writeCheckpoint(ctx.root, next) !== "hold");
  persist(ctx.root, wave, keyFor("rebased", m), head.length === 64 ? head : hash(head));
  return "rebased";
}

async function integrate(ctx, wave, m, slot) {
  let state = await claim(ctx, wave, m, slot);
  const { head } = slot;
  const fresh = () => {
    check(ownedLock(ctx, wave, m).claim === state.claim);
    const pr = pull(m, slot);
    check(reviewed(ctx.root, m, slot, pr.base).lane === "now");
    cleanPull(pr, m, head);
    check(!state.checklist.length || state.checklist[0].proof.head !== head || pr.base === state.checklist[0].proof.base);
    return pr;
  };
  const current = pull(m, slot);
  await ensureBase(ctx, m, slot, current.base);
  if (current.merge === "BEHIND") return rebase(ctx, wave, m, slot, current, state);
  if (!state.checklist.length || (state.checklist.length < 3 && state.checklist[0].proof.head !== head &&
    wave.closeout[keyFor("rebased", m)] === (head.length === 64 ? head : hash(head)))) {
    await refreshMain(ctx, wave, m, slot, state);
    const pr = fresh();
    state = await advance(ctx, wave, m, slot, state, "rebased",
      { head, base: pr.base, reference: slot.planDigest, companions: [] });
  }
  if (state.checklist.length === 1) {
    const gates = Object.fromEntries(m.checks.map((name, i) => ["gate-" + i,
      { status: "passed", reference: slot.gates.find(g => g.identity === name).evidence }]));
    state = await advance(ctx, wave, m, slot, state, "verified", { head, gates });
  }
  check(state.checklist.length === 2);
  await refreshMain(ctx, wave, m, slot, state);
  const pr = fresh();
  await ctx.authorize("refinery-check", m, digest(pr));
  lock(ctx, m, "check-merge", { claim: state.claim });
  await reconcileEffect(ctx, wave, "merge", m, { ...requestFor(m, slot), claim: state.claim,
    argv: ["gh", "pr", "merge", String(pr.number), "--repo", m.repository, "--squash", "--match-head-commit", head] },
  value => {
    const result = pull(m, slot);
    checkedMerge(result, head);
    check(result.commit === value.commit);
  }, () => check(equal(pr, fresh())));
  return "merged";
}

async function integrated(ctx, wave, m, slot, pr) {
  checkedMerge(pr, slot.head);
  const key = keyFor("integrated", m);
  const expected = digest([wave.wave_id, m.change_id, slot.head, pr.number, pr.commit, wave.closeout[keyFor("claim", m)]]);
  const latest = lock(ctx, m, "inspect");
  if (wave.closeout[key]) {
    check(wave.closeout[key] === expected);
    if (latest?.candidate !== m.change_id) return;
    if (latest.released_at) {
      check(!latest.outcome && wave.closeout[keyFor("claim", m)] === hash(latest.claim));
      return;
    }
  }
  let state = ownedLock(ctx, wave, m);
  if (!state) {
    state = lock(ctx, m, "inspect");
    check(state?.released_at && !state.outcome && wave.closeout[keyFor("claim", m)] === hash(state.claim));
  }
  check(state.merge_admitted_at && state.checklist[0].proof.head === slot.head);
  if (state.checklist.length === 2) {
    await refreshMain(ctx, wave, m, slot, state);
    state = await advance(ctx, wave, m, slot, state, "merged",
      { head: pr.commit, candidate: slot.head, reference: "pr-" + pr.number });
  }
  check(state.checklist[2].proof.head === pr.commit);
  if (state.checklist.length === 3) {
    const ci = await ctx.authorize("main-ci", m, pr.commit);
    check(ci.head === pr.commit && ci.status === "green" && ci.evidence_verified === true);
    state = await advance(ctx, wave, m, slot, state, "green",
      { head: pr.commit, status: "green", reference: ci.reference });
  }
  check(state.checklist.length === 4 && state.checklist[3].proof.head === pr.commit);
  if (!wave.closeout[key]) persist(ctx.root, wave, key, expected);
  if (!state.released_at) {
    await ctx.authorize("refinery-release", m, pr.commit);
    lock(ctx, m, "release", { claim: state.claim });
  }
}

async function finishMember(ctx, wave, m, slot, pr) {
  const payload = { ...requestFor(m, slot), number: pr.number, commit: pr.commit ?? null };
  const external = m.merge_authority === "external";
  const guard = () => {
    reviewed(ctx.root, m, slot, pr.base);
    const live = pull(m, slot);
    check(live.number === pr.number);
    if (external) cleanPull(live, m, slot.head);
    else {
      checkedMerge(live, slot.head);
      check(live.commit === pr.commit);
    }
  };
  guard();
  if (!external) {
    await integrated(ctx, wave, m, slot, pr);
    if (wave.members.some(peer => !wave.closeout[keyFor("integrated", peer)] &&
      !settlement(ctx.root, wave, peer))) return "waiting";
  }
  for (const operation of external ? ["contribute", "retire-timers"] : ["archive", "brief-ship"]) {
    await reconcileEffect(ctx, wave, operation, m, payload, value => {
      check(value.head === slot.head && value.commit === payload.commit && value.number === pr.number);
      if (operation === "brief-ship") {
        const { brief } = resolveBrief(m);
        check(brief.lane === "shipped" && brief.status === "shipped" && brief.shipped_commit === pr.commit &&
          /^[a-f0-9]{64}$/.test(brief.receipt_sha256));
      }
      if (operation === "contribute") {
        const { brief } = resolveBrief(m);
        check(brief.lane === "contributed" && brief.status === "contributed" && brief.contributed_commit === slot.head &&
          brief.upstream_pr === "https://github.com/" + m.upstream_repository + "/pull/" + pr.number);
      }
    }, guard);
  }
  return settle(ctx, wave, m, slot, external ? "contributed-external" : "shipped", payload.commit);
}

async function settle(ctx, wave, m, slot, outcome, commit, approval) {
  const { brief, digest: bytes } = resolveBrief(m);
  check(brief.lane === (outcome === "contributed-external" ? "contributed" : outcome));
  const proof = { wave_id: wave.wave_id, change_id: m.change_id, head: slot.head, outcome, commit, brief: bytes,
    ...(approval && { approval }), ...(outcome === "shipped" && { receipt: brief.receipt_sha256 }) };
  await reconcileEffect(ctx, wave, "settlement", m, proof, value => check(equal(value, proof)));
  return outcome;
}

export async function reconcileMember(ctx, wave, m, slot, action) {
  const { brief } = resolveBrief(m);
  if (brief.lane === "parked") {
    const { signature: approval } = record(path.join(ctx.root, m.change_id, "park.json"));
    verifyPark(ctx.grant, wave, m, slot.head, approval);
    return settle(ctx, wave, m, slot, "parked", null, approval);
  }
  if (action === "push-and-pr") return publish(ctx, wave, m, slot);
  const pr = pull(m, slot);
  await ensureBase(ctx, m, slot, pr.base);
  reviewed(ctx.root, m, slot, pr.base);
  if (m.merge_authority === "external" || action === "closeout") {
    return finishMember(ctx, wave, m, slot, pr);
  }
  return integrate(ctx, wave, m, slot);
}

const exists = file => fs.lstatSync(file, { throwIfNoEntry: false });

function history(root, grant) {
  const folder = path.join(root, "waves");
  if (!exists(folder)) return [];
  inspectRoot(folder);
  return fs.readdirSync(folder).filter(name => name.endsWith(".json")).map(name => {
    const wave = readCheckpoint(root, "wave", name.slice(0, -5));
    check(wave.wave_id === wave.grant_id + "-wave-" + wave.wave_ordinal);
    check(wave.grant_id === grant.grant_id || wave.closeout.terminal);
    return wave;
  }).filter(w => w.grant_id === grant.grant_id).sort((a, b) => a.wave_ordinal - b.wave_ordinal);
}

export function tickOwned(root, grant) {
  return Boolean(exists(path.join(root, "tick.lock")) || history(root, grant).length);
}

export function assertLegacy(root, grant) {
  check(!tickOwned(root, grant));
}

export function legacyEvidence(root, grant) {
  if (exists(path.join(root, "state.json"))) return true;
  return fs.readdirSync(root).some(name => {
    if (/-wave-\d+\.(?:claim|settled)\.json$/.test(name)) return true;
    const entry = exists(path.join(root, name));
    return id(name) && (entry?.isSymbolicLink() || entry?.isDirectory() && exists(path.join(root, name, "state.json")));
  });
}

export function tickPosition(root, grant, max) {
  const waves = history(root, grant);
  if (!waves.length) return null;
  check(waves.length <= max);
  for (const [index, wave] of waves.entries()) {
    check(wave.wave_ordinal === index + 1);
    if (!wave.closeout.terminal) {
      check(index === waves.length - 1);
      return { wave: index + 1, current: wave };
    }
    verifyCloseout(root, wave, grant);
  }
  return waves.length === max ? { exhausted: true } : { wave: waves.length + 1, unpublished: true };
}

export function statusPosition(root, grant, max) {
  return legacyEvidence(root, grant) ? null : tickPosition(root, grant, max);
}
