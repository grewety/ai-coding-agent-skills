import { lstatSync, readdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { disjoint, inspectPinnedFile, parseStrictJson, privatePath, recordsPath } from "./agent-configuration.mjs";
import { draftPolicyContext, goalSnapshot, planning, policyContext, repository } from "./change-guard.mjs";
import { readBounded, sha256, stableJson } from "./evidence-retention.mjs";
import { git, offlineGit } from "./git-environment.mjs";
import { verifyFailoverEntry, verifyRetainedExtension, chargedTokens, reviewAuthority, reviewLedgerAnchor, reviewLedgerIdentity, reviewPacketCount,
  reviewPacketLimit, reviewPhases, reviewTokenReservation, sha256Value, usdMicros } from "./low-touch-policy.mjs";
import { planningLayout } from "./planning-inventory.mjs";

const need = (condition, message) => { if (!condition) throw new Error(message); };
const fields = (value, names) => need(value && Object.getPrototypeOf(value) === Object.prototype &&
  Object.keys(value).every(key => names.includes(key)), "Unexpected policy observation fields");
const count = value => Number.isSafeInteger(value) && value >= 0;
const tokenFields = ["maxInvocationTokens", "maxRunTokens", "maxChangeTokens"];
const present = file => lstatSync(file, { throwIfNoEntry: false });

function revisions(repo, directory) {
  const resolve = ref => git(repo, "rev-parse", "--verify", ref + "^{commit}").trim();
  const head = resolve("HEAD");
  // Only the local tracking ref is a target. Supplied SHAs are assertions.
  const target = resolve("refs/remotes/origin/main");
  const history = git(repo, "log", "--first-parent", "--no-renames", "--diff-filter=A",
    "--format=%H", "-2", head, "--", directory + "/proposal.md").trim();
  need(!history.includes("\n"), "Ambiguous planning history");
  return { head, target, plan: history || null };
}

function resolveContext(repo, change, phase, directory, refs) {
  const { head, target, plan } = refs;
  need(plan || phase === "planning", "Execution and finish require a frozen plan");
  const context = plan ? policyContext({ repo, change, plan, target }) :
    draftPolicyContext({ repo, change, parent: head, target });
  need(context.ok && context.lowTouch, "Missing integrated openspec-low-touch policy");
  need(context.changedPaths.every(file => file.startsWith(directory + "/") && Object.hasOwn(context.inputs, file)),
    "Unexpected changes outside the plan inventory");
  if (plan && head !== plan) {
    // The guard normalizes native task completion and binds all other bytes and modes.
    need(planning(repo, head, change, true).digest === context.planDigest, "Frozen planning inputs changed");
  }
  return context;
}

function readPrivate(file, limit = 64 * 1024) {
  const info = lstatSync(file);
  need(info.isFile() && info.nlink === 1 && privatePath(file, info), "Expected private policy evidence");
  return readBounded(file, limit);
}

function ledgerRecord(file, limit) {
  const bytes = readPrivate(file, limit);
  const record = parseStrictJson(bytes);
  need(record && Object.getPrototypeOf(record) === Object.prototype && bytes.equals(Buffer.from(stableJson(record) + "\n")), "Noncanonical review ledger record");
  return record;
}

function settlementCharge(record, settlement) {
  const { budget, upperUsdMicros, upperTokens } = record;
  if (!settlement) return budget ? upperTokens : upperUsdMicros;
  need(settlement.schemaVersion === record.schemaVersion && settlement.attempt === record.attempt &&
    settlement.requestSha256 === record.requestSha256 && sha256Value(settlement.statusSha256) &&
    Number.isFinite(Date.parse(settlement.settledAt)), "Invalid review settlement binding");
  if (!budget) {
    const { reservedUsdMicros, settledUsdMicros, telemetry } = settlement;
    need(reservedUsdMicros === upperUsdMicros && count(settledUsdMicros) && settledUsdMicros <= reservedUsdMicros &&
      ["absent", "partial", "reported"].includes(telemetry) &&
      (telemetry !== "absent" || settledUsdMicros === reservedUsdMicros), "Invalid USD settlement");
    return settledUsdMicros;
  }
  need(typeof settlement.openCitations === "boolean" && typeof settlement.citationResolved === "boolean" &&
    (!settlement.citationResolved || !settlement.openCitations && sha256Value(record.citationPriorStatus)),
  "Invalid review settlement citation state");
  if (budget.mode === "unlimited") return;
  if (!record.tokenInvocations) return upperTokens;
  const charge = chargedTokens(record, settlement.telemetry, settlement.launches);
  need(charge === settlement.chargedTokens, "Review token settlement differs from telemetry");
  return charge;
}

// A token-mode review can also settle a paid fallback. Its settlement
// witnesses are cumulative, so replay the journal once rather than adding
// snapshots from successive reviews.
function paidBalances(root, change, witnesses) {
  const id = sha256(stableJson(change) + "\n");
  const directory = path.join(root, ".failover-" + id);
  const anchor = path.join(root, ".failover-anchor-" + id + ".json");
  const invalid = "Unverified USD failover history";
  if (!witnesses.length) {
    need(!present(directory) && !present(anchor), invalid);
    return;
  }
  witnesses.sort((a, b) => a.sequence - b.sequence);
  const last = witnesses.at(-1);
  const identity = file => reviewLedgerIdentity(file, lstatSync(file, { bigint: true }));
  need(recordsPath(directory, { privateDirectory: true }) && identity(directory) === last.identity &&
    identity(anchor) === last.anchorIdentity, invalid);
  const names = readdirSync(directory).sort();
  need(names.length === last.sequence && names.length <= 1024 * 65, invalid);
  const pending = new Map(), runs = new Map();
  let previous = null, committed = 0, index = 0;
  for (const [offset, name] of names.entries()) {
    const sequence = offset + 1;
    need(name === String(sequence).padStart(9, "0") + ".json", invalid);
    const file = path.join(directory, name);
    const entry = ledgerRecord(file, 4096);
    need(entry.change === change && entry.previous === previous, invalid);
    verifyFailoverEntry(entry, sequence, pending);
    const amount = (runs.get(entry.runId) ?? 0) + entry.deltaMicros;
    committed += entry.deltaMicros;
    need(count(amount) && amount <= usdMicros(entry.maxRunUsd) &&
      count(committed) && committed <= usdMicros(entry.maxChangeUsd), invalid);
    runs.set(entry.runId, amount);
    previous = sha256(stableJson([sha256(stableJson(entry) + "\n"), identity(file)]) + "\n");
    while (witnesses[index]?.sequence === sequence) {
      const witness = witnesses[index++];
      const payload = { change, sequence, identity: last.identity, failoverLedgerDigest: previous,
        committedSpendMicros: committed };
      need(witness.identity === last.identity && witness.failoverLedgerDigest === previous &&
        witness.committedSpendMicros === committed && stableJson(witness.payload) === stableJson(payload), invalid);
    }
  }
  need(index === witnesses.length && stableJson(ledgerRecord(anchor, 4096)) === stableJson(last.payload) &&
    identity(anchor) === last.anchorIdentity && identity(directory) === last.identity, invalid);
  const held = [...pending.values()].reduce((total, entry) => total + (entry?.deltaMicros ?? 0), 0);
  need(count(committed - held), invalid);
  return { settled: committed - held, held };
}

function historicalBudget(record, policy, extensions) {
  const { phase, budget, mode, reservedAt } = record;
  const validated = reviewAuthority(policy, { phase, budget }).budget;
  need(stableJson(validated) === stableJson(budget), "Invalid review reservation");
  if (phase !== "execution" || mode !== "auto-approved" || budget.maxPackets === undefined) return validated;
  let maxPackets = budget.maxPackets;
  for (const { acceptedAt, envelope: { grant } } of extensions) {
    if (!grant.caps.maxPackets || grant.baseCaps.maxPackets !== budget.maxPackets ||
      grant.baseCaps.maxChangeTokens !== budget.maxChangeTokens ||
      Date.parse(acceptedAt) > Date.parse(reservedAt) || Date.parse(reservedAt) >= Date.parse(grant.expiresAt)) continue;
    need(grant.schemaVersion === 2 && grant.caps.maxPackets <= policy.budget.maxPackets,
      "Packet extension exceeds integrated policy");
    maxPackets = Math.max(maxPackets, grant.caps.maxPackets);
  }
  return { ...validated, maxPackets };
}

function verifyLedger(spend, policy, excluded, recovery) {
  const { ledgerRoot, ledgerIdentity, change, phase, hostSha256 } = spend;
  const privateDirectory = { privateDirectory: true };
  need(typeof ledgerRoot === "string" && recordsPath(ledgerRoot, privateDirectory) &&
    excluded.every(root => disjoint(root, ledgerRoot)), "Expected a separate private review ledger");
  const directory = path.join(ledgerRoot, change);
  const anchor = reviewLedgerAnchor(ledgerRoot, change);
  const active = path.join(ledgerRoot, ".direct-review-" + sha256(stableJson(change) + "\n"));
  const inventory = () => {
    need(!present(active) && recordsPath(directory, privateDirectory), "Review ledger busy or missing");
    const identity = reviewLedgerIdentity(directory, lstatSync(directory, { bigint: true }));
    need(identity === ledgerIdentity, "Review ledger identity mismatch");
    // Legacy USD writers do not provision anchors.
    if (policy.budget || present(anchor)) {
      need(stableJson(ledgerRecord(anchor, 1024)) === stableJson({ change, identity }), "Review ledger anchor mismatch");
    }
    const names = readdirSync(directory).sort();
    if (recovery?.locked) {
      need(names.includes("lock") && lstatSync(path.join(directory, "lock")).isDirectory(),
        "Expected exclusive review ledger custody");
      names.splice(names.indexOf("lock"), 1);
    }
    need(names.length < 1024 && names.every(name => /^(?:(?:extension|settlement)-)?[a-f0-9]{64}\.json$/.test(name)),
      "Review ledger busy or unsupported");
    return names;
  };
  const names = inventory();
  const settlements = new Set(names.filter(name => name.startsWith("settlement-")));
  const totals = new Map();
  const fingerprints = [];
  const attempts = new Map();
  const witnesses = [];
  const extensions = names.filter(file => file.startsWith("extension-")).map(name => {
    const entry = ledgerRecord(path.join(directory, name), 65536);
    const file = sha256(stableJson([change, entry.attempt]) + "\n") + ".json";
    need(names.includes(file), "Missing extension reservation");
    verifyRetainedExtension(entry, name, change, ledgerIdentity,
      ledgerRecord(path.join(directory, file), 4096), recovery?.keyPin);
    fingerprints.push(sha256(stableJson(entry)));
    return entry;
  });
  need(new Set(extensions.map(entry => entry.attempt)).size === extensions.length,
    "Competing extensions for one reservation");
  for (const name of names) {
    if (name.startsWith("settlement-") || name.startsWith("extension-")) continue;
    const record = ledgerRecord(path.join(directory, name), 4096);
    const { attempt, budget, invocations, upperUsdMicros } = record;
    need(record.change === change && typeof attempt === "string" && attempt.length > 0 &&
      name === sha256(stableJson([change, attempt]) + "\n") + ".json" &&
      reviewPhases.includes(record.phase) && record.purpose === (record.phase === "planning" ? "approach" : "candidate") &&
      typeof record.target === "string" && record.target.length > 0 && Number.isFinite(Date.parse(record.reservedAt)) &&
      sha256Value(record.scopeSha256) && sha256Value(record.exportSha256) &&
      ["auto-approved", "explicit"].includes(record.mode) && count(invocations) && invocations > 0 &&
      sha256Value(record.configurationSha256) && sha256Value(record.requestSha256) &&
      record.schemaVersion === (policy.budget ? 2 : 1) && budget?.mode === policy.budget?.mode,
    "Invalid review reservation binding");
    const packets = reviewPacketCount(record);
    if (policy.budget) {
      const validated = historicalBudget(record, policy, extensions);
      need(reviewTokenReservation(validated, invocations, packets) === record.upperTokens, "Invalid review reservation");
    } else {
      need(!Object.hasOwn(record, "budget") && !Object.hasOwn(record, "tokenInvocations") &&
        count(upperUsdMicros) && upperUsdMicros > 0, "Invalid USD reservation");
    }
    const filename = "settlement-" + name;
    const settlement = settlements.delete(filename) ? ledgerRecord(path.join(directory, filename), 4096 + 65 * 512) : null;
    const charge = settlementCharge(record, settlement);
    if (settlement && Object.hasOwn(settlement, "failoverCommitment")) {
      need(budget && settlement.failoverCommitment, "Invalid USD failover settlement");
      witnesses.push(settlement.failoverCommitment);
    }
    // Settled charges retain their original host pin across reviewer configuration changes.
    need(settlement || record.configurationSha256 === hostSha256, "Mismatched pending review host");
    need(!attempts.has(attempt), "Repeated review attempt");
    attempts.set(attempt, { record, status: settlement?.statusSha256 });
    fingerprints.push(sha256(stableJson([record, settlement])));
    const add = (dimension, amount) => {
      const total = totals.get(dimension) ?? { settled: 0, held: 0 };
      if (settlement) total.settled += amount;
      else total.held += amount;
      need(count(total.settled + total.held), "Review ledger overflow");
      totals.set(dimension, total);
    };
    add("packets", packets);
    if (record.recovery === undefined) {
      add("reviews", 1);
      if (record.phase === phase) add("rounds", 1);
    }
    if (!budget) add("usdMicros", charge);
    else if (budget.mode === "tokens") {
      add("changeTokens", charge);
      if (record.phase === phase && (phase === "planning" || record.target === spend.head)) add("runTokens", charge);
    }
  }
  // Only a recovery with a settled predecessor can be excluded from primary review counts.
  for (const { record } of attempts.values()) {
    const { recovery } = record;
    if (recovery === undefined) continue;
    const prior = attempts.get(recovery?.priorAttempt);
    need(recovery?.verified === true && record.mode === "auto-approved" && prior && prior.record !== record &&
      prior.record.phase === record.phase && sha256Value(prior.status) && prior.status === recovery.statusSha256 &&
      Date.parse(prior.record.reservedAt) <= Date.parse(record.reservedAt) &&
      (["framing-retry", "transport-retry"].includes(recovery.kind) &&
        ["invalid-receipt", "invalid-native-output", "timeout", "upstream-rate-limited", "upstream-overloaded",
          "client-failed"].includes(recovery.diagnostic) ||
        recovery.kind === "cycle1-baseline-reset" && record.phase === "planning" && prior.record.target === record.target),
    "Invalid review recovery");
  }
  if (recovery && policy.budget) {
    const paid = paidBalances(ledgerRoot, change, witnesses);
    if (paid) totals.set("usdMicros", paid);
  }
  need(!settlements.size && stableJson(inventory()) === stableJson(names), "Incomplete or changing review ledger");
  for (const [dimension, value] of Object.entries(spend.usage ?? {})) {
    if (dimension === "minutes") continue;
    const expected = totals.get(dimension) ?? { settled: 0, held: 0 };
    need(stableJson(value) === stableJson(expected), "Review spend totals differ from ledger");
  }
  if (recovery) recovery.totals = totals;
  return sha256(stableJson(fingerprints));
}

export function recoverySpend(policy, held, original, excluded, locked = false, keyPin) {
  const { ledgerRoot, changeIdentity, hostSha256 } = policy;
  const phase = ["planning", "finish"].includes(held.phase) ? held.phase : "execution";
  const observation = { locked, keyPin };
  const fingerprint = verifyLedger({ ledgerRoot, ledgerIdentity: changeIdentity, change: held.change,
    hostSha256, phase, head: held.candidate }, original, excluded, observation);
  const keys = ["reviews", "rounds", "packets"];
  if (original.budget?.mode === "tokens") keys.push("runTokens", "changeTokens");
  if (!original.budget || observation.totals.has("usdMicros")) keys.push("usdMicros");
  const usage = Object.fromEntries(keys.map(key =>
    [key, observation.totals.get(key) ?? { settled: 0, held: 0 }]));
  return { fingerprint, usage };
}

function observations(layout, input, identity, policy, worktrees) {
  const { records, hostConfig } = layout;
  const hostSha256 = present(hostConfig) ? inspectPinnedFile({ path: hostConfig }, { discover: true }).sha256 : null;
  const marker = path.join(records, "policy-context.json");
  const snapshotFile = path.join(records, "review-spend.json");
  const directory = recordsPath(records, { privateDirectory: true });
  const retained = directory && present(marker) ? parseStrictJson(readPrivate(marker)) : {};
  fields(retained, [...Object.keys(identity), "hostSha256", "spendSha256"]);
  for (const source of [input, retained]) {
    for (const [key, value] of Object.entries({ ...identity, hostSha256 })) {
      need(!Object.hasOwn(source, key) || source[key] === value, "Conflicting policy binding: " + key);
    }
  }
  const pin = retained.spendSha256 ?? input.spendSha256;
  need([input, retained].every(source => !Object.hasOwn(source, "spendSha256") ||
    typeof source.spendSha256 === "string" && source.spendSha256 === pin), "Conflicting spend pins");
  if (!present(snapshotFile) && pin === undefined) return { hostSha256 };
  need(directory && hostSha256 && pin, "Missing pinned review spend evidence");
  const bytes = readPrivate(snapshotFile);
  need(sha256(bytes) === pin, "Review spend digest mismatch");
  const spend = parseStrictJson(bytes);
  const binding = { ...identity, hostSha256, schemaVersion: 1 };
  fields(spend, [...Object.keys(binding), "ledgerRoot", "ledgerIdentity", "caps", "budget", "maxMinutes", "usage"]);
  need(Object.entries(binding).every(([key, value]) => spend[key] === value), "Stale or conflicting review spend");
  const ledgerDigest = verifyLedger(spend, policy, [...worktrees, records, hostConfig]);
  return { hostSha256, spend, spendSha256: pin, ledgerDigest };
}

function limitsFor(policy, phase, spend, minutes) {
  const { caps = {}, budget } = spend ?? {};
  fields(caps, policy.budget ? ["maxReviews"] : ["maxReviews", "maxPackets", "maxTotalUsd"]);
  const effective = reviewAuthority(policy, { phase, caps, budget });
  // Admission may omit explicit USD ceilings or select lower automatic defaults.
  // Report the parent ceilings unless a retained cap explicitly narrows them.
  const mode = policy.budget?.mode ?? "usd";
  const limits = { maxReviews: policy.maxReviews, maxRounds: effective.budget?.maxRounds ?? null,
    maxPackets: reviewPacketLimit(effective) ?? reviewPacketLimit(policy) ?? null,
    maxMinutes: minutes, maxTotalUsd: policy.maxTotalUsd ?? null };
  for (const key of tokenFields) limits[key] = effective.budget?.[key] ?? null;
  for (const key of ["maxReviews", "maxTotalUsd"]) {
    if (!Object.hasOwn(caps, key)) continue;
    const value = caps[key];
    const valid = key === "maxReviews" ? count(value) && value > 0 && value <= limits[key] :
      usdMicros(value) <= usdMicros(limits[key]);
    need(valid, "Review cap exceeds integrated policy");
    limits[key] = value;
  }
  if (spend?.maxMinutes !== undefined) {
    need(count(spend.maxMinutes) && spend.maxMinutes > 0, "Invalid duration ceiling");
    limits.maxMinutes = Math.min(minutes ?? Infinity, spend.maxMinutes);
  }
  return { mode, limits };
}

function balances(limits, usage = {}) {
  const dimensions = { reviews: "maxReviews", rounds: "maxRounds", packets: "maxPackets",
    minutes: "maxMinutes", runTokens: "maxRunTokens", changeTokens: "maxChangeTokens", usdMicros: "maxTotalUsd" };
  fields(usage, Object.keys(dimensions));
  const remaining = {};
  const used = {};
  for (const [key, ceiling] of Object.entries(dimensions)) {
    remaining[key] = null;
    if (!Object.hasOwn(usage, key)) continue;
    const entry = Object.getOwnPropertyDescriptor(usage, key).value;
    fields(entry, ["settled", "held"]);
    const { settled, held } = entry;
    need(limits[ceiling] !== null && count(settled) && count(held) && count(settled + held),
      "Invalid or inapplicable settled usage or hold");
    used[key] = settled + held;
    const limit = key === "usdMicros" ? usdMicros(limits[ceiling]) : limits[ceiling];
    remaining[key] = Math.max(0, limit - used[key]);
  }
  if (used.runTokens !== undefined) {
    need(used.changeTokens >= used.runTokens && usage.changeTokens.held >= usage.runTokens.held &&
      usage.changeTokens.settled >= usage.runTokens.settled, "Run consumption lacks matching cumulative spend");
    remaining.runTokens = Math.min(remaining.runTokens, remaining.changeTokens);
  }
  return remaining;
}

export function inspectReviewPolicy(input, repositoryRecords) {
  return offlineGit(() => {
    fields(input, ["repo", "change", "phase", "head", "plan", "parent", "target", "hostSha256", "spendSha256"]);
    const { change, phase } = input;
    const { directory } = planningLayout(change);
    need(reviewPhases.includes(phase), "Expected planning, execution or finish");
    const repo = realpathSync(process.cwd());
    need(input.repo === undefined || input.repo === repo, "Conflicting policy repository");
    repository(repo);
    const refs = revisions(repo, directory);
    const context = resolveContext(repo, change, phase, directory, refs);
    const { parent, contractInputs, lowTouch } = context;
    const source = Object.hasOwn(contractInputs, "AGENTS.md") ? "AGENTS.md" : "CLAUDE.md";
    const worktrees = git(repo, "worktree", "list", "--porcelain", "-z").split("\0")
      .filter(line => line.startsWith("worktree ")).map(line => line.slice("worktree ".length));
    const [primary] = worktrees;
    const layout = repositoryRecords({ repo: primary, change });
    const read = () => observations(layout, input, { change, phase, parent, ...refs }, lowTouch, worktrees);
    const snapshot = read();
    const goal = context.goalFirstOptIn && refs.plan &&
      /^```openspec-goal-contract\r?\n([\s\S]*?)^```[ \t]*\r?$/m.test(git(repo, "show", refs.plan + ":" + directory + "/proposal.md"));
    const minutes = goal ?
      goalSnapshot(repo, refs.plan, change, parent).contract.budgets.minutes : null;
    const { mode, limits } = limitsFor(lowTouch, phase, snapshot.spend, minutes);
    const remaining = balances(limits, snapshot.spend?.usage);
    need(stableJson(read()) === stableJson(snapshot) && stableJson(refs) === stableJson(revisions(repo, directory)),
      "Policy evidence changed during inspection");
    return { schemaVersion: 1, change, phase, mode, limits, remaining,
      provenance: { parent, ...refs, source, marker: "openspec-low-touch", sourceSha256: contractInputs[source],
        hostSha256: snapshot.hostSha256, spendSha256: snapshot.spendSha256 ?? null } };
  });
}

export function policyReport(result) {
  const lines = ["Review policy (read-only)"];
  const display = (name, value) => name + ": " + (value ?? "unavailable");
  for (const [name, value] of Object.entries(result)) {
    if (value && typeof value === "object") {
      lines.push(name);
      for (const [key, field] of Object.entries(value)) lines.push("  " + display(key, field));
    } else lines.push(display(name, value));
  }
  return lines.join("\n");
}
