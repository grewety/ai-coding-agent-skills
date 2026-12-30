import fs from "node:fs";
import path from "node:path";
import { parseArgs, isDeepStrictEqual as equal } from "node:util";
import { candidate, count, doctor, github, gitObservation, id, inspectRoot, lockObservation,
  oid, ownerObservation, resolveBrief, readCheckpoint, requireEvidence, inSlotScope, scopes, validateSlot, validateWave } from "./runner-custody.mjs";

const failed = ["FAILURE", "ERROR", "CANCELLED", "TIMED_OUT", "ACTION_REQUIRED", "STARTUP_FAILURE", "STALE"];
const pending = ["PENDING", "RUNNING", "EXPECTED"];
const stages = ["brief", "proposing", "implementing", "reviewing", "pr-open", "merged"];
const exists = file => fs.lstatSync(file, { throwIfNoEntry: false });
const decision = (state, reason, evidence = {}) => ({ state, reason, evidence,
  action: state === "hold" ? null : state === "running" ? "observe" : state });
const hold = (reason, evidence) => decision("hold", reason, evidence);

function locked(lock, action, evidence) {
  if (lock === undefined) return hold("Refinery check required", { ...evidence, requires_lock: true });
  if (lock === "clear") return decision(action, "Refinery clear", evidence);
  if (lock === "other") return decision("wait", "another slot owns Refinery", evidence);
  return hold("Refinery unavailable or held", evidence);
}

function pullRequest(pr, m, slot, lock) {
  requireEvidence(pr.head === slot.head && typeof pr.draft === "boolean");
  if (pr.state === "MERGED") {
    return pr.merged === true && oid(pr.commit) && !pr.draft ?
      decision("closeout", "verified merge", { commit: pr.commit }) : hold("unverified merge");
  }
  if (pr.state !== "OPEN" || pr.merged !== false || pr.draft || pr.commit != null) return hold("closed, draft or inconsistent PR");
  if (pr.mergeable !== "MERGEABLE" || !["CLEAN", "BLOCKED", "BEHIND", "UNSTABLE", "HAS_HOOKS"].includes(pr.merge)) {
    return hold("conflicting or uncertain mergeability");
  }
  requireEvidence(count(pr.unresolved) && [null, "APPROVED", "CHANGES_REQUESTED", "REQUEST_CHANGES",
    "REVIEW_REQUIRED"].includes(pr.review) && Array.isArray(pr.checks));
  for (const { name, verdict } of pr.checks) {
    requireEvidence(typeof name === "string" && name.trim() &&
      [...failed, ...pending, "SUCCESS", "SKIPPED", "NEUTRAL"].includes(verdict));
  }
  const evidence = { merge: pr.merge, review: pr.review, unresolved: pr.unresolved,
    checks: pr.checks.map(check => check.verdict) };
  if (pr.checks.some(c => failed.includes(c.verdict)) || ["CHANGES_REQUESTED", "REQUEST_CHANGES"].includes(pr.review)) {
    return decision("review-fix", "failed check or changes requested", evidence);
  }
  if (pr.merge === "BEHIND") return locked(lock, "update-branch", evidence);
  if (pr.checks.some(c => pending.includes(c.verdict))) return decision("wait", "pending checks", evidence);
  if (pr.merge === "CLEAN" && (pr.review === "APPROVED" || pr.review === null) && !pr.unresolved &&
    m.checks.every(name => pr.checks.some(c => c.name === name) &&
      pr.checks.every(c => c.name !== name || c.verdict === "SUCCESS"))) {
    return locked(lock, "merge-ready", evidence);
  }
  return hold("PR prerequisites unsatisfied", evidence);
}

function absence(slot, m, plan) {
  if (!slot.planCommit) {
    const retry = slot.tick?.consumed && slot.tick.operation === "phase1-propose";
    return (slot.state === "new" || retry) && slot.head === m.initial_head && plan?.pristine === true ?
      decision("phase1-propose", "pristine admission") : hold("unverified work history");
  }
  requireEvidence(plan.approved === true && plan.head === slot.head && typeof plan.tasks === "string");
  const tasks = plan.tasks.split(/\r?\n/).filter(line => /^\s*[-*+]\s*\[/.test(line));
  requireEvidence(tasks.length && tasks.every(line => /^\s*[-*+]\s+\[[ xX]\]\s+\S/.test(line)));
  const remaining = tasks.filter(line => /^\s*[-*+]\s+\[ \]/.test(line)).length;
  if (remaining) return decision("phase2-apply", "unchecked tasks at HEAD", { remaining });
  if (slot.gates === "awaiting") return decision("run-gates", "awaiting gates");
  const evidence = { receipt_head: slot.gates[0].head, gates: slot.gates.map(r => r.verdict) };
  if (slot.gates.length !== m.checks.length || !m.checks.every(name =>
    slot.gates.some(r => r.identity === name && r.verdict === "pass"))) return hold("gate evidence incomplete", evidence);
  if (slot.review === "awaiting") return decision("dispatch-review", "awaiting review", evidence);
  if (slot.review.identity !== m.reviewer) return hold("review identity mismatch", evidence);
  evidence.review = slot.review.verdict;
  return slot.review.verdict === "findings" ? decision("review-fix", "actionable findings", evidence) :
    decision("push-and-pr", "approved exact candidate", evidence);
}

// No I/O or effect callbacks. Missing observations cannot default to success.
export function derive(o, clock = Date.now) {
  try {
    const { slot, wave, brief, git, owner, discovery, grant } = o;
    validateWave(wave);
    validateSlot(slot);
    const now = clock();
    const m = wave.members.find(item => item.change_id === slot.change_id);
    const paths = scopes(brief.scope_paths);
    const shipped = brief.lane === "shipped" && (brief.status === "shipped" || brief.stage === "merged") &&
      discovery.pr?.state === "MERGED";
    requireEvidence(stages.includes(slot.stage) && (slot.state === "new" ?
      (m.lane === brief.lane || m.lane === "next" && brief.lane === "now" && o.moved === true) && m.stage === brief.stage && slot.stage === brief.stage :
      stages.indexOf(brief.stage) >= stages.indexOf(slot.stage) &&
        (shipped || brief.lane === "now" && brief.stage !== "merged")));
    requireEvidence(o.custody === true && count(now) && wave.wave_id === slot.wave_id &&
      wave.grant_id === grant.grant_id && wave.wave_ordinal === grant.ordinal &&
      Date.parse(wave.started_at) <= Date.parse(slot.last_tick_at) && Date.parse(slot.last_tick_at) <= now &&
      (slot.launched_at === null || Date.parse(slot.launched_at) >= Date.parse(wave.started_at)) &&
      m.change_id === brief.change_id &&
      git.head === slot.head && git.after === git.head && typeof git.busy === "boolean" &&
      Array.isArray(git.dirty) && discovery.complete === true && (discovery.pr === null ||
        discovery.pr.head === slot.head && ["OPEN", "CLOSED", "MERGED"].includes(discovery.pr.state)));
    if (slot.tick?.hold) return hold("pending custody decision");
    if (shipped && (owner !== "exited" || git.dirty.length)) return hold("inconsistent shipment");
    if (owner === "live" && slot.state === "running") return decision("running", "matching live owner");
    if (!(owner === "exited" && slot.state === "exited" || owner === "none" && slot.state === "new")) {
      return hold("owner or exit unverified");
    }
    if (grant.active !== true || slot.attempts >= m.max_attempts || slot.spend >= m.max_spend) {
      return hold("inactive grant or exhausted limit");
    }
    if (git.busy) return hold("Git operation in progress");
    if (git.dirty.length) {
      const scoped = git.dirty.every(file => inSlotScope(file, slot.change_id, paths));
      return scoped && owner === "exited" ? decision("inspect-and-recover", "scoped changes after exit",
        { paths: git.dirty.length }) : hold("ambiguous or out-of-scope changes");
    }
    return discovery.pr === null ? absence(slot, m, o.plan) : pullRequest(discovery.pr, m, slot, o.lock);
  } catch { return hold("missing or contradictory evidence"); }
}

function describe(key, slot, now, result) {
  return { change_id: key, head: slot?.head ?? null, pid: slot?.pid ?? null,
    age_seconds: slot?.launched_at && Date.parse(slot.launched_at) <= now ?
      Math.floor((now - Date.parse(slot.launched_at)) / 1000) : null,
    deadline_at: slot?.deadline_at ?? null, last_tick_at: slot?.last_tick_at ?? null, ...result };
}

export function inspectMember(root, wave, m, grant, probes = {}) {
  const clock = probes.clock ?? Date.now;
  const read = probes.read ?? readCheckpoint;
  let slot;
  let source = "checkpoint";
  try {
    slot = read(root, "slot", m.change_id);
    requireEvidence(slot.wave_id === wave.wave_id && slot.change_id === m.change_id);
    source = "wiki brief";
    const snapshot = () => probes.brief ? { file: m.brief, brief: probes.brief(m.brief) } : resolveBrief(m);
    const initial = snapshot();
    const brief = initial.brief;
    source = "owner";
    const owner = (probes.owner ?? ownerObservation)(slot);
    source = "Git worktree";
    const observe = probes.git ?? gitObservation;
    const { git, ...before } = observe(m);
    requireEvidence(before.head === slot.head);
    source = "PR discovery";
    const discovery = (probes.github ?? github)(m, slot.head);
    const observations = { slot, wave, brief, owner, grant, discovery, custody: true, moved: initial.file !== m.brief,
      git: { ...before, after: before.head } };
    if (discovery.pr === null && !before.busy && !before.dirty.length && ["none", "exited"].includes(owner)) {
      source = "candidate plan";
      observations.plan = (probes.candidate ?? candidate)(root, slot, git);
    }
    if (derive(observations, clock).evidence.requires_lock) {
      source = "Refinery";
      observations.lock = (probes.lock ?? lockObservation)(root, m, wave);
    }
    source = "snapshot stability";
    const { git: ignored, ...after } = observe(m);
    requireEvidence(equal(before, after) && equal(slot, read(root, "slot", m.change_id)) &&
      equal(wave, read(root, "wave", wave.wave_id)) && equal(initial, snapshot()) &&
      owner === (probes.owner ?? ownerObservation)(slot));
    if (observations.plan) {
      requireEvidence(equal(observations.plan, (probes.candidate ?? candidate)(root, slot, git)));
    }
    if (probes.revalidate) requireEvidence(probes.revalidate());
    const now = clock();
    return describe(m.change_id, slot, now, derive(observations, () => now));
  } catch { return describe(m.change_id, slot, clock(), hold(source + " unavailable or inconsistent")); }
}

export function inspection(root, key, legacy, grant, probes = {}) {
  const folder = path.join(root, "waves");
  if (legacy.unpublished) {
    requireEvidence(!key);
    return legacy;
  }
  if (!key && legacy.stage === "exhausted" && legacy.wave === undefined) return legacy;
  if (!exists(folder)) {
    requireEvidence(!key && !fs.readdirSync(root, { withFileTypes: true }).some(entry =>
      entry.isDirectory() && id(entry.name) && exists(path.join(root, entry.name, "runner-slot.json"))));
    return legacy;
  }
  let wave;
  try {
    wave = readCheckpoint(root, "wave", grant.grant_id + "-wave-" + grant.ordinal);
    requireEvidence(wave.grant_id === grant.grant_id && wave.wave_ordinal === grant.ordinal);
  } catch {
    requireEvidence(!key);
    return { ...legacy, ...hold("wave checkpoint unavailable or inconsistent"), slots: null };
  }
  const members = wave.members.filter(item => !key || item.change_id === key);
  requireEvidence(members.length);
  return { ...legacy, slots: members.map(m => inspectMember(root, wave, m, grant, probes)) };
}

export function render(model, json) {
  if (json) return JSON.stringify(model);
  const lines = [];
  function visit(values, indent) {
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined) continue;
      if (value && typeof value === "object") {
        lines.push(indent + key);
        visit(value, indent + "  ");
      } else {
        lines.push(indent + key + " " + (value ?? (key === "action" ? "none" : "unknown")));
      }
    }
  }
  visit(model, "");
  return lines.join("\n");
}

const knownHolds = new Set([
  "Unconfirmed Driver custody", "Unconfirmed process tree cancellation", "Unconfirmed app-server custody",
  "CanceledByReconciliation", "Evidence or authority required", "Sealed patch contains a suspected secret",
  "Required second opinion unavailable", "Required second opinion blocked", "Review rounds exhausted", "Triage exhausted",
]);

export function inspectCommand(command, args, summary) {
  const { values, tokens, positionals } = parseArgs({ args, tokens: true, allowPositionals: true, options: {
    "records-root": { type: "string" }, json: { type: "boolean" }, "timer-context": { type: "boolean" },
  } });
  const timer = command === "doctor";
  const key = positionals[0];
  const directory = values["records-root"];
  requireEvidence(directory && tokens.length === Object.keys(values).length + positionals.length &&
    Boolean(values["timer-context"]) === timer &&
    (command === "explain-slot" ? positionals.length === 1 && id(key) : !positionals.length));
  if (timer) {
    const result = doctor(directory);
    if (!result.ready) process.exitCode = 1;
    return render(result, values.json);
  }
  const root = inspectRoot(directory);
  const { legacy, grant } = summary(root);
  requireEvidence(typeof legacy.stage === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(legacy.stage) &&
    (legacy.round === undefined || count(legacy.round)));
  if (legacy.hold && !knownHolds.has(legacy.hold)) legacy.hold = "held";
  const revalidate = () => equal(summary(root).grant, grant);
  return render(inspection(root, key, legacy, grant, { revalidate }), values.json);
}
