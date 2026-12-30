import { lstatSync, realpathSync } from "node:fs";
import path from "node:path";
import { inspectPinnedFile, parseStrictJson, privatePath, recordsPath } from "./agent-configuration.mjs";
import { draftPolicyContext, goalSnapshot, planning, policyContext, repository } from "./change-guard.mjs";
import { readBounded, sha256, stableJson } from "./evidence-retention.mjs";
import { git, offlineGit } from "./git-environment.mjs";
import { reviewAuthority, reviewLedgerIdentity, reviewPacketLimit, reviewPhases, usdMicros } from "./low-touch-policy.mjs";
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

function readPrivate(file) {
  const info = lstatSync(file);
  need(info.isFile() && info.nlink === 1 && privatePath(file, info), "Expected private policy evidence");
  return readBounded(file, 64 * 1024);
}

function observations(layout, input, identity) {
  const { records, hostConfig } = layout;
  const hostSha256 = present(hostConfig) ? inspectPinnedFile({ path: hostConfig }, { discover: true }).sha256 : null;
  const marker = path.join(records, "policy-context.json");
  const ledger = path.join(records, "review-spend.json");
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
  if (!present(ledger) && pin === undefined) return { hostSha256 };
  need(directory && hostSha256 && pin, "Missing pinned review spend evidence");
  const bytes = readPrivate(ledger);
  need(sha256(bytes) === pin, "Review spend digest mismatch");
  const spend = parseStrictJson(bytes);
  const binding = { ...identity, hostSha256, schemaVersion: 1,
    ledgerIdentity: reviewLedgerIdentity(records, lstatSync(records, { bigint: true })) };
  fields(spend, [...Object.keys(binding), "caps", "budget", "maxMinutes", "usage"]);
  need(Object.entries(binding).every(([key, value]) => spend[key] === value), "Stale or conflicting review spend");
  return { hostSha256, spend, spendSha256: pin };
}

function limitsFor(policy, phase, spend, minutes) {
  const { caps = {}, budget } = spend ?? {};
  fields(caps, policy.budget ? ["maxReviews"] : ["maxReviews", "maxPackets", "maxTotalUsd"]);
  const effective = reviewAuthority(policy, { phase, caps, budget });
  // Explicit legacy admission can omit ceilings. Always start with the parent.
  const mode = policy.budget?.mode ?? "usd";
  const limits = { maxReviews: policy.maxReviews, maxRounds: effective.budget?.maxRounds ?? null,
    maxPackets: reviewPacketLimit(effective) ?? reviewPacketLimit(policy) ?? null,
    maxMinutes: minutes, maxTotalUsd: policy.maxTotalUsd ?? null };
  for (const key of tokenFields) limits[key] = effective.budget?.[key] ?? null;
  for (const key of ["maxReviews", "maxTotalUsd"]) {
    const value = Object.hasOwn(caps, key) ? caps[key] : effective[key];
    if (value === undefined) continue;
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
    fields(usage[key], ["settled", "held"]);
    const { settled, held } = usage[key];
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
    const primary = git(repo, "worktree", "list", "--porcelain", "-z").split("\0")[0].slice("worktree ".length);
    const layout = repositoryRecords({ repo: primary, change });
    const read = () => observations(layout, input, { change, phase, parent, ...refs });
    const snapshot = read();
    const goal = context.goalFirstOptIn && refs.plan &&
      git(repo, "show", refs.plan + ":" + directory + "/proposal.md").includes("```openspec-goal-contract");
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
