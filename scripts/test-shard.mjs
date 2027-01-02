import path from "node:path";
import { fileURLToPath } from "node:url";
import { readClosed } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs";
import { discoverTestFiles, estimateTestFileDuration, regularFile, runTestFiles, shardedFixtureJobs, testChildEnvironment } from "../tests/test-shards.mjs";
import { scriptTokens, unquote } from "./matrix-parity.mjs";

import shardWeights from "./shard-weights.json" with { type: "json" };

// The Blacksmith layouts use runner-specific weights. Other native layouts use
// hosted weights, and unmeasured files use the fixture estimator.
const jobFileDurations = new Map(["win32", "darwin"]
  .map(platform => [platform, new Map(Object.entries(shardWeights[platform]))]));
const { blacksmithMacos, blacksmithWindows, windowsSpansMs } = shardWeights.calibration;
// Peak and summed span in milliseconds from the base layout for each hosted replay.
export const hostedWindowsSixShardCeilings = Object.freeze([
  Object.freeze([197_234, 394_402]),
  Object.freeze([197_604, 394_843]),
  Object.freeze([186_163, 371_190]),
]);
// Peak and summed span in milliseconds for each Wave 71 Blacksmith replay.
export const blacksmithWindowsReplayCeilings = Object.freeze([
  Object.freeze([92_000, 182_000]),
  Object.freeze([90_000, 178_000]),
  Object.freeze([102_000, 195_000]),
]);
const blacksmithWindowsFileDurations = new Map(Object.entries(blacksmithWindows.weightsMs));
// The six-shard replay predates the seven-way Supervisor and two-way Briefs split.
// Only the three affected files need their previous spans restored.
const { windowsSixShardSplitSpansMs, supervisorSplit, briefsSplit, blacksmithWindowsRun52506583519 } =
  shardWeights.calibration;
const sixShardHosted = { ...windowsSpansMs, ...windowsSixShardSplitSpansMs.windowsSpansMs };
const sixShardWindows = { ...blacksmithWindows.spansMs, ...windowsSixShardSplitSpansMs.blacksmithWindows };
const sixShardDurations = new Map(Object.entries(sixShardWindows).map(([name, spans]) =>
  [name, Math.ceil(spans.toSorted((a, b) => a - b)[1] / 100) * 100]));
const blacksmithFileDurations = new Map([
  ["win32/6", sixShardDurations],
  ["win32/12", new Map(blacksmithWindowsFileDurations)],
  ["darwin/2", new Map(Object.entries(blacksmithMacos.weightsMs))],
]);

const lineageSuites = [
  "item55-pr-fix-lineage-goal-first.test.mjs",
  "item55-pr-fix-lineage-task-guided.test.mjs",
];
const reviewSuites = ["review-direct-receipts.test.mjs", "review-direct-runtime.test.mjs"];
const readonlySuite = "run-readonly-review.test.mjs";
const supervisorSuites = ["delivery-operations-supervisor.test.mjs", "delivery-operations-supervisor-runner.test.mjs"];
const portfolioSuite = "delivery-operations-portfolio.test.mjs";
const lowTouchSuite = "low-touch-delivery.test.mjs";
// Wave 55 Windows job 4/8 combined Delivery Operations with both review suites.
// Keep the supervisor suite separate as well on each current native layout.
const wave55Hotspots = [
  "delivery-operations.test.mjs", "delivery-operations-supervisor.test.mjs",
  "review-candidate.test.mjs", readonlySuite,
];
const wave48WindowsHotspots = ["operator-workflow.test.mjs", "review-incremental.test.mjs", readonlySuite, lineageSuites[1]];
// Both suites ran on the Wave 74 Blacksmith tail. Seed them on separate shards.
const blacksmithWindowsAnchors = ["protected-finish.test.mjs", "delivery-runtime.test.mjs"];
const windowsReviewGroup = [...blacksmithWindowsAnchors, lowTouchSuite, readonlySuite];
const blacksmithWindowsShardFiveAnchor = "test-shard.test.mjs";
// The unsplit inventory (run 52139924260) has no runner on shard 5.
// Use its spare capacity for companions of the two historical hotspots.
function windowsSeeds(split) {
  const supervisorCompanions = ["delivery-preflight.test.mjs", "git-environment.test.mjs"];
  const briefsCompanions = ["operator-workflow.test.mjs"];
  return [
    [
      "agent-setup.test.mjs", "agy-implementer.test.mjs", "evidence-retention.test.mjs",
      "herdr-lifecycle-watch.test.mjs", "openspec-metadata.test.mjs", "openspec-references.test.mjs",
      "openspec-routing.test.mjs", "openspec-workspace.test.mjs", "pages-parity.test.mjs",
      "protected-finish.test.mjs", "record-io-containment.test.mjs", reviewSuites[0], "skills.test.mjs",
      "terminal-adapters.test.mjs", "wiki-bootstrap-installers.test.mjs", "worktree-lifecycle.test.mjs",
    ],
    [
      "check-candidate.test.mjs", "intent-driven-adr.test.mjs", lineageSuites[1], "openspec-delivery.test.mjs",
      "openspec-integration.test.mjs", "orchestration-corrections.test.mjs", "review-candidate.test.mjs",
      "run-implementer.test.mjs",
    ],
    [
      "ci-supply-chain.test.mjs", supervisorSuites[0], ...(split ? supervisorCompanions : []),
      "gate-capture.test.mjs", "implementer-runtime.test.mjs", "low-touch-review.test.mjs",
      "native-installation.test.mjs", "openspec-worker-continuation.test.mjs", "planning-boundary.test.mjs",
      "review-git-safety.test.mjs", "review-incremental.test.mjs", "worker-handoff.test.mjs",
      "xdg-records.test.mjs",
    ],
    [
      "bounded-worker.test.mjs", "claude-packaging.test.mjs", "delivery-operations-briefs.test.mjs",
      "delivery-operations.test.mjs", "documentation.test.mjs", "executable-specs-and-tdd.test.mjs",
      "herdr-pane-state.test.mjs", "implementer-observations.test.mjs", "implementer-sandbox.test.mjs",
      "item55-review-concurrency.test.mjs", "openspec-naming.test.mjs", "openspec-orchestration-core.test.mjs",
      "openspec-policy.test.mjs", ...(split ? briefsCompanions : []), "well-known-skills.test.mjs",
    ],
    [
      "approach-convergence.test.mjs", "change-guard.test.mjs",
      ...(split ? [supervisorSuites[1]] : [...supervisorCompanions, ...briefsCompanions]),
      "delivery-status.test.mjs", "generator-safety.test.mjs", "implementer-claims.test.mjs",
      "item55-finish-credits.test.mjs", lineageSuites[0], "local-profile-installation.test.mjs", lowTouchSuite,
      "native-test-scheduling.test.mjs", "pr-watch-snapshot.test.mjs", "publishing.test.mjs",
      blacksmithWindowsShardFiveAnchor,
    ],
    [
      "delivery-operations-env-probe.test.mjs", portfolioSuite, "delivery-runtime.test.mjs",
      "external-verification.test.mjs", "herdr-selection.test.mjs", "orca-environment-support.test.mjs",
      "pr-watch.test.mjs", "release-notes.test.mjs", reviewSuites[1], readonlySuite,
      "workflow-hardening.test.mjs",
    ],
  ];
}
const blacksmithWindowsSeedGroups = windowsSeeds(true);
const unsplitWindowsSeedGroups = windowsSeeds(false);
// Place the four mutually exclusive macOS anchors before other placements
// can consume the only eligible shard for the lighter Low-Touch Delivery suite.
const macosFourShardAnchors = new Set(["protected-finish.test.mjs", lowTouchSuite, ...reviewSuites]);
// Place the separated pairs before assigning the remaining files by load.
const blacksmithMacosHotspots = [
  Object.keys(briefsSplit.fixtureTotalsMs),
  ["delivery-operations-supervisor-runner-preclaim.test.mjs", "delivery-operations-supervisor-runner-recovery.test.mjs"],
  ["delivery-operations-supervisor-lifecycle.test.mjs", "delivery-operations-supervisor-evaluation.test.mjs"],
  supervisorSuites,
  lineageSuites, reviewSuites,
  ["protected-finish.test.mjs", lowTouchSuite],
  ["delivery-operations.test.mjs", "delivery-operations-supervisor.test.mjs"],
];
const blacksmithMacosAnchors = new Set(blacksmithMacosHotspots.flat());
const macosReviewPair = ["review-incremental.test.mjs", "review-candidate.test.mjs"];
const colocatedGroups = new Map([
  // Low-Touch Delivery must run apart from these two suites and both direct
  // review suites. Pair Protected Finish with Goal-First to leave an eligible shard.
  ["darwin/4", [["protected-finish.test.mjs", lineageSuites[0]]]],
]);
const macosHotspots = [
  lineageSuites, reviewSuites,
  ["low-touch-delivery.test.mjs", lineageSuites[1]],
  ["review-direct-runtime.test.mjs", "delivery-runtime.test.mjs"],
  ["review-incremental.test.mjs", "protected-finish.test.mjs"],
  ["review-direct-runtime.test.mjs", "low-touch-delivery.test.mjs"],
  ["review-incremental.test.mjs", "low-touch-delivery.test.mjs"],
  ["review-incremental.test.mjs", "delivery-operations-briefs.test.mjs"],
  ["review-incremental.test.mjs", "delivery-runtime.test.mjs"],
];
const splitSuites = new Set([...Object.keys(supervisorSplit.fixtureTotalsMs), ...Object.keys(briefsSplit.fixtureTotalsMs)]);
const splitSixShardSiblings = new Set([...splitSuites].filter(name =>
  !Object.hasOwn(windowsSixShardSplitSpansMs.blacksmithWindows, name)));
const unsplitReplay = { hosted: sixShardHosted, windows: sixShardWindows, durations: sixShardDurations };
const splitReplay = {
  hosted: windowsSpansMs,
  windows: blacksmithWindows.spansMs,
  durations: blacksmithWindowsFileDurations,
};
// Preserve shard numbers from run 52264121143 when placement weights change.
const windowsEvaluation = "delivery-operations-supervisor-evaluation.test.mjs";
const windowsAnchors = [
  supervisorSuites[1], "openspec-integration.test.mjs", lineageSuites[0], supervisorSuites[0],
  "delivery-operations-supervisor-runner-recovery.test.mjs",
  "delivery-operations-supervisor-runner-preclaim.test.mjs",
  "delivery-operations-supervisor-runner-boundary.test.mjs",
  windowsEvaluation, "delivery-operations-supervisor-lifecycle.test.mjs",
  lowTouchSuite, ...Object.keys(briefsSplit.fixtureTotalsMs),
];
// Preserve the historical Windows replay scale and Supervisor worker peaks.
const baseline = shardWeights.calibration.blacksmithRun52749950330;
export const measuredRun = shardWeights.calibration.blacksmithRun52834254255;
const settlementSuite = "wave-train-runner-tick-settlement.test.mjs";
const tickSuites = [
  "wave-train-runner-tick.test.mjs",
  "wave-train-runner-tick-custody.test.mjs",
  "wave-train-runner-tick-closeout.test.mjs",
  "wave-train-runner-tick-recovery.test.mjs",
  "wave-train-runner-tick-guards.test.mjs",
  settlementSuite,
];

// Balance the 25 heavy companions from run 52972684484 across shards 7–12.
// Keep extra lane headroom on 8–10 without overloading the other three.
const windowsHeavySeeds = [
  ["delivery-operations-briefs.test.mjs", "protected-finish.test.mjs", supervisorSuites[1]],
  ["delivery-operations.test.mjs", portfolioSuite, "delivery-operations-supervisor-runner-preclaim.test.mjs",
    "check-candidate.test.mjs"],
  ["delivery-operations-supervisor-runner-recovery.test.mjs", lineageSuites[0], readonlySuite, "test-shard.test.mjs"],
  [lineageSuites[1], "delivery-operations-supervisor-runner-boundary.test.mjs", lowTouchSuite,
    "intent-driven-adr.test.mjs", reviewSuites[1]],
  ["review-candidate.test.mjs", "openspec-integration.test.mjs", "delivery-runtime.test.mjs", "operator-workflow.test.mjs"],
  ["delivery-operations-briefs-intake.test.mjs", supervisorSuites[0], "wiki-bootstrap-installers.test.mjs",
    "worktree-lifecycle.test.mjs", "review-incremental.test.mjs"],
];

// A complete PR snapshot replaces the earlier overlay. Do not silently
// fill holes with spans from a different inventory or run.
export function activeCalibration({ blacksmithActive }) {
  if (!/^[1-9]\d*$/.test(blacksmithActive?.run)) throw Error("Missing active Blacksmith run");
  return blacksmithActive;
}

const current = activeCalibration(shardWeights.calibration);
// Keep the older median tables on their original replay scale. Seed the
// live Blacksmith estimates from the split spans, rounded up to 100 ms.
for (const layout of ["win32/12", "darwin/2"]) {
  const { spansMs, provisionalMs = {} } = current[layout];
  for (const name of tickSuites) {
    const ms = provisionalMs[name] ?? spansMs[name];
    if (ms > 0) blacksmithFileDurations.get(layout).set(name, Math.ceil(ms / 100) * 100);
  }
}

export const windowsPlacementMs = Object.freeze({ ...blacksmithWindowsRun52506583519.spansMs });
const hotspotGroups = new Map([
  ["win32/12", [windowsAnchors, wave55Hotspots, wave48WindowsHotspots, lineageSuites, reviewSuites,
    [...tickSuites, "delivery-operations-supervisor-runner-preclaim.test.mjs", supervisorSuites[0]],
    // These four pairs keep refineMeasuredShards from breaking the separations
    // already required by tests/test-shard.test.mjs.
    [supervisorSuites[1], "review-candidate.test.mjs"],
    [windowsEvaluation, "delivery-runtime.test.mjs"],
    ["delivery-operations-briefs-intake.test.mjs", "protected-finish.test.mjs"],
    ["delivery-operations-supervisor-runner-preclaim.test.mjs", reviewSuites[1]],
    [lowTouchSuite, "operator-workflow.test.mjs"],
    windowsReviewGroup]],
  ["win32/6", [
    supervisorSuites,
    ["delivery-operations-briefs.test.mjs", "delivery-operations-supervisor.test.mjs"],
    // Wave 69's slowest Blacksmith job combined these three suites.
    ["protected-finish.test.mjs", lowTouchSuite, readonlySuite],
    // Both suites ran on the recurring Wave 70 Blacksmith tail.
    [lowTouchSuite, "review-candidate.test.mjs"],
    wave55Hotspots,
    // These four suites ran together on the Wave 71 Blacksmith tail.
    [lineageSuites[1], "delivery-operations-briefs.test.mjs", "worktree-lifecycle.test.mjs", "review-git-safety.test.mjs"],
    blacksmithWindowsAnchors,
    // Break up the two recurring Wave 75 Blacksmith tails.
    ["protected-finish.test.mjs", lineageSuites[1]],
    ["protected-finish.test.mjs", "implementer-runtime.test.mjs"],
    ["protected-finish.test.mjs", "gate-capture.test.mjs"],
    [lowTouchSuite, "delivery-operations.test.mjs"],
    [lowTouchSuite, "openspec-orchestration-core.test.mjs"],
    // Break up the recurring Wave 77 tail on Blacksmith shard 4/6.
    [lineageSuites[1], "local-profile-installation.test.mjs"],
    ["delivery-operations-supervisor.test.mjs", "item55-finish-credits.test.mjs"],
    // Break up the Wave 78 Blacksmith tails on shards 4/6 and 6/6.
    ["delivery-operations-supervisor.test.mjs", "check-candidate.test.mjs"],
    [lineageSuites[0], "gate-capture.test.mjs"],
    wave48WindowsHotspots,
    lineageSuites,
    reviewSuites,
  ]],
  ["win32/8", [
    supervisorSuites,
    [portfolioSuite, "delivery-runtime.test.mjs"],
    wave55Hotspots,
    ["delivery-operations.test.mjs", "operator-workflow.test.mjs"],
    ["protected-finish.test.mjs", "delivery-operations-briefs.test.mjs"],
    lineageSuites, reviewSuites, ["delivery-operations-briefs.test.mjs", "openspec-integration.test.mjs"],
    // The two slowest jobs in Wave 41 each combined several long suites.
    ["delivery-operations-briefs.test.mjs", "review-incremental.test.mjs",
      "review-candidate.test.mjs", "documentation.test.mjs"],
    [readonlySuite, "delivery-operations-supervisor.test.mjs", reviewSuites[0]],
    // Keep the high-variance suites from the two Wave 48 Windows tails apart.
    wave48WindowsHotspots,
    [
      "delivery-operations-supervisor.test.mjs", lineageSuites[0],
      lineageSuites[1], "delivery-operations-briefs.test.mjs", "operator-workflow.test.mjs",
    ],
    ["delivery-runtime.test.mjs", ...lineageSuites],
    ["delivery-operations-briefs.test.mjs", "delivery-runtime.test.mjs"],
    ["delivery-operations-briefs.test.mjs", "review-direct-runtime.test.mjs"],
    ["low-touch-delivery.test.mjs", "delivery-operations-supervisor.test.mjs"],
    ["low-touch-delivery.test.mjs", "operator-workflow.test.mjs"],
    ["low-touch-delivery.test.mjs", lineageSuites[0]],
    ["low-touch-delivery.test.mjs", lineageSuites[1]],
    ["low-touch-delivery.test.mjs", readonlySuite],
    ["low-touch-delivery.test.mjs", "delivery-operations-briefs.test.mjs"],
    ["low-touch-delivery.test.mjs", "openspec-integration.test.mjs"],
    ["delivery-operations-briefs.test.mjs", "review-direct-receipts.test.mjs", "delivery-operations.test.mjs"],
    ["delivery-runtime.test.mjs", "delivery-operations-supervisor.test.mjs"],
    ["delivery-operations-briefs.test.mjs", "gate-capture.test.mjs"],
    ["protected-finish.test.mjs", "gate-capture.test.mjs"],
    ["protected-finish.test.mjs", reviewSuites[1]],
    ["protected-finish.test.mjs", "low-touch-delivery.test.mjs", "review-direct-receipts.test.mjs"],
    ["review-incremental.test.mjs", "openspec-integration.test.mjs"],
    ["review-incremental.test.mjs", "review-direct-receipts.test.mjs"],
    ["openspec-integration.test.mjs", reviewSuites[0]],
    // Wave 42 Windows jobs 8/8 and 7/8 paired these long-running suites.
    ["protected-finish.test.mjs", "delivery-operations-supervisor.test.mjs", "review-incremental.test.mjs"],
    ["low-touch-delivery.test.mjs", "delivery-runtime.test.mjs"],
    // Break up the Wave 43 Windows tails and keep delivery operations off the
    // delivery-runtime shard so Briefs still has an eligible placement.
    [readonlySuite, lineageSuites[0]],
    ["openspec-integration.test.mjs", "delivery-operations-supervisor.test.mjs", "delivery-operations.test.mjs"],
    ["delivery-runtime.test.mjs", "delivery-operations.test.mjs"],
    [lineageSuites[1], "documentation.test.mjs"],
  ]],
  ["darwin/2", blacksmithMacosHotspots],
  ["darwin/4", [
    supervisorSuites,
    // Keep Candidate Review apart from the other hotspots while leaving
    // those three suites free to share a shard if future weights require it.
    ["review-candidate.test.mjs", "delivery-operations.test.mjs"],
    ["review-candidate.test.mjs", "delivery-operations-supervisor.test.mjs"],
    ["review-candidate.test.mjs", readonlySuite],
    ...macosHotspots,
    [readonlySuite, "low-touch-delivery.test.mjs"],
    [readonlySuite, "review-incremental.test.mjs"],
    [readonlySuite, reviewSuites[0]],
    // Wave 41's longest macOS job ran this group together.
    ["low-touch-delivery.test.mjs", reviewSuites[0], lineageSuites[0]],
    ["delivery-operations-briefs.test.mjs", "delivery-operations-supervisor.test.mjs"],
    [lineageSuites[0], "review-direct-runtime.test.mjs"],
    [lineageSuites[1], "delivery-runtime.test.mjs"],
    [readonlySuite, lineageSuites[1]],
    ["low-touch-delivery.test.mjs", "operator-workflow.test.mjs"],
    ["protected-finish.test.mjs", ...reviewSuites],
    [lineageSuites[1], reviewSuites[1]],
    // Wave 42 macOS job 4/4 paired these suites.
    ["operator-workflow.test.mjs", reviewSuites[0]],
    // Wave 43 macOS jobs 3/4 and 1/4 paired these suites.
    ["protected-finish.test.mjs", "low-touch-delivery.test.mjs"],
    [readonlySuite, "operator-workflow.test.mjs"],
    // Separate Protected Finish from Task-Guided PR-fix lineage.
    ["protected-finish.test.mjs", lineageSuites[1]],
  ]],
]);

export function estimateShardFileDuration(name, platform, total) {
  return blacksmithFileDurations.get(`${platform}/${total}`)?.get(name)
    ?? jobFileDurations.get(platform)?.get(name)
    ?? estimateTestFileDuration(name, platform);
}

function canShareShard(name, files, separate) {
  return !separate.some(group => group.includes(name) && group.some(file => files.includes(file)));
}

export function assertBlacksmithWindowsSeedGroups(seedGroups, separate) {
  for (const group of seedGroups) {
    for (const [index, name] of group.entries()) {
      if (!canShareShard(name, group.slice(0, index), separate)) {
        throw new Error(`Blacksmith Windows win32/6 seed group conflicts with hotspot separation: ${group.join(", ")}`);
      }
    }
  }
}

export function assertShippedBlacksmithWindowsSeedGroups() {
  assertBlacksmithWindowsSeedGroups(blacksmithWindowsSeedGroups, hotspotGroups.get("win32/6"));
}

export function assertBlacksmithWindowsReplayConfig(runs, ceilings) {
  if (runs.length !== ceilings.length) {
    throw new Error("Blacksmith Windows replay runs and ceilings must have the same count");
  }
}

function twoLanePeak(weights) {
  const lanes = [0, 0];
  for (const weight of [...weights].sort((a, b) => b - a)) {
    lanes[lanes[0] <= lanes[1] ? 0 : 1] += weight;
  }
  return Math.max(...lanes);
}

// Equal median weights can hide different slow runs. Repeat permitted
// swaps to minimize the worst historical macOS shard without changing load.
export function balanceMacosReplay(bins, separate, together) {
  while (improveMacosReplay(bins, separate, together)) {
    // Each swap strictly decreases the worst historical sum.
  }
}

function improveMacosReplay([left, right], separate, together) {
  const { spansMs, runs, weightsMs } = blacksmithMacos;
  if (![...left.files, ...right.files].every(file => Object.hasOwn(spansMs, file))) return;
  const sums = files => runs.map((_, i) => files.reduce((total, file) => total + spansMs[file][i], 0));
  const a = sums(left.files);
  const b = sums(right.files);
  const canReplace = (files, outgoing, incoming) => {
    const remaining = files.filter(file => file !== outgoing);
    return canShareShard(incoming, remaining, separate) &&
      !together.some(group => group.includes(outgoing) && group.some(file => remaining.includes(file)));
  };
  let peak = Math.max(...a, ...b);
  let swap;
  for (const [i, first] of left.files.entries()) {
    if (blacksmithMacosAnchors.has(first)) continue;
    for (const [j, second] of right.files.entries()) {
      if (blacksmithMacosAnchors.has(second) || weightsMs[first] !== weightsMs[second]) continue;
      if (!canReplace(left.files, first, second) || !canReplace(right.files, second, first)) continue;
      const next = Math.max(...runs.map((_, k) => {
        const delta = spansMs[first][k] - spansMs[second][k];
        return Math.max(a[k] - delta, b[k] + delta);
      }));
      if (next < peak) {
        peak = next;
        swap = [i, j];
      }
    }
  }
  if (swap) {
    const [i, j] = swap;
    [left.files[i], right.files[j]] = [right.files[j], left.files[i]];
    return true;
  }
}

// Review Candidate starts late in the native queue. Pack later jobs alongside
// it so they can overlap its tail, then refill by active span as usual.
function refineMacosPlacement(bins, jobs, groups) {
  const { replay } = blacksmithMacos;
  const spans = Object.assign({}, ...replay.jobs);
  const names = jobs.map(job => job.name);
  if (names.length !== Object.keys(spans).length || !names.every(name => Object.hasOwn(spans, name))) return bins;
  const queue = shardedFixtureJobs(names, "darwin", 6);
  if (queue.some(({ name, count }) => (replay.workerMs[name]?.length ?? 1) !== count)) return bins;
  const [, candidate] = macosReviewPair;
  const tail = new Set(queue.slice(queue.findIndex(job => job.name === candidate) + 1).map(job => job.name));
  const peak = ({ files }) => {
    const lanes = Array(6).fill(0);
    for (const { name, shard } of queue) {
      if (!files.includes(name)) continue;
      lanes[lanes.indexOf(Math.min(...lanes))] += replay.workerMs[name]?.[shard] ?? spans[name];
    }
    return Math.max(...lanes);
  };
  let best = bins;
  let limit = Math.max(...bins.map(peak));
  // Try the existing hotspot assignments and each legal pair reversal.
  for (const flip of [[], ...blacksmithMacosHotspots]) {
    const trial = bins.map(() => ({ files: [], duration: 0 }));
    const rest = [];
    for (const job of jobs) {
      const { name, duration } = job;
      const anchor = blacksmithMacosAnchors.has(name) || macosReviewPair.includes(name);
      if (!anchor && !tail.has(name)) {
        rest.push(job);
        continue;
      }
      const side = Number(bins[1].files.includes(anchor ? name : candidate));
      const bin = trial[flip.includes(name) ? 1 - side : side];
      bin.files.push(name);
      bin.duration += duration;
    }
    if (trial.some(({ files }) => groups.some(group => group.filter(name => files.includes(name)).length > 1))) continue;
    placeJobs(rest, trial, groups, [], "darwin/2");
    const loads = trial.map(bin => bin.duration);
    if (Math.max(...loads) > 1.005 * Math.min(...loads)) continue;
    const [left, right] = trial.map(peak);
    if (Math.max(left, right) < limit && Math.abs(left - right) <= 20_000) {
      best = trial;
      limit = Math.max(left, right);
    }
  }
  return best;
}

function placeJobs(jobs, bins, separate, together, layout) {
  for (const { name, duration } of jobs) {
    const cohort = together.find(group => group.includes(name));
    const assigned = cohort && bins.find(bin => cohort.some(file => bin.files.includes(file)));
    const eligible = assigned ? [assigned] : bins.filter(bin =>
      (bin.limit === undefined || bin.duration + duration < bin.limit) && canShareShard(name, bin.files, separate));
    if (eligible.length === 0) throw new Error(`No eligible shard for ${name} with ${layout} hotspot constraints`);
    const bin = eligible.reduce((lightest, candidate) => candidate.duration < lightest.duration ||
      (candidate.duration === lightest.duration && !candidate.files.length && lightest.files.length) ? candidate : lightest);
    bin.files.push(name);
    bin.duration += duration;
  }
}

function partitionWindowsJobs(jobs, total, separate, blacksmithWeights, replay) {
  const layout = `win32/${total}`;
  const durations = new Map(jobs.map(({ name, duration }) => [name, duration]));
  const seeds = durations.has(supervisorSuites[1]) ? blacksmithWindowsSeedGroups : unsplitWindowsSeedGroups;
  if (total === 6) {
    assertBlacksmithWindowsReplayConfig(blacksmithWindows.runs, blacksmithWindowsReplayCeilings);
    assertBlacksmithWindowsSeedGroups(seeds, separate);
  }
  const seedNames = new Set(seeds.flat());
  const useReplaySeeds = total === 6 && [...seedNames].every(name => durations.has(name));
  if (useReplaySeeds && jobs.length === seedNames.size &&
      jobs.every(({ name }) => blacksmithWeights.get(name) === replay.durations.get(name))) {
    return seeds.map(group => group.toSorted());
  }
  const seededShards = useReplaySeeds
    ? seeds.map(group => {
      const files = jobs.filter(job => group.includes(job.name)).map(job => job.name);
      return { files, duration: files.reduce((total, name) => total + durations.get(name), 0) };
    })
    : jobs.slice(0, total).map(({ name, duration }) => ({ files: [name], duration }));
  const constrained = new Set(separate.flat());
  const remaining = useReplaySeeds ? jobs.filter(job => !seedNames.has(job.name)) : jobs.slice(total);
  const placeEarly = ({ name, duration }) => constrained.has(name) || duration >= 15_000;
  const largeJobs = remaining.filter(placeEarly);
  const smallJobs = remaining.filter(job => !placeEarly(job));
  // Place files with fewer compatible anchors first while keeping duration order for ties.
  const eligibleAnchorCounts = new Map(largeJobs.map(({ name }) => [name,
    seededShards.filter(bin => canShareShard(name, bin.files, separate)).length]));
  largeJobs.sort((a, b) => eligibleAnchorCounts.get(a.name) - eligibleAnchorCounts.get(b.name));
  placeJobs(largeJobs, seededShards, separate, [], layout);

  const hostedWindowsFileDurations = jobFileDurations.get("win32");
  const replayWeights = (files, spans, wave, fallbackWeights) =>
    files.map(name => spans[name]?.[wave] ?? fallbackWeights.get(name) ?? estimateTestFileDuration(name, "win32"));
  const sum = weights => weights.reduce((total, weight) => total + weight, 0);

  const replayExcess = (weights, [peak, total]) => Math.max(0, twoLanePeak(weights) - peak, sum(weights) - total);

  function scoreBlacksmithBin({ files }) {
    const hostedExcess = Math.max(...hostedWindowsSixShardCeilings.map((ceiling, wave) => {
      const weights = replayWeights(files, replay.hosted, wave, hostedWindowsFileDurations);
      return replayExcess(weights, ceiling);
    }));
    const live = blacksmithWindows.runs.map((_, wave) =>
      replayWeights(files, replay.windows, wave, blacksmithWeights));
    const liveExcess = Math.max(...live.map((weights, wave) => replayExcess(weights, blacksmithWindowsReplayCeilings[wave])));
    const medians = files.map(name => blacksmithWeights.get(name) ?? estimateShardFileDuration(name, "win32", 6));
    const medianPeakExcess = Math.max(0, twoLanePeak(medians) - 90_000);
    return {
      medianSum: sum(medians),
      replayPenalty: hostedExcess ** 2 + liveExcess ** 2 + medianPeakExcess ** 2,
      livePeak: Math.max(...live.map(twoLanePeak)),
      liveSum: Math.max(...live.map(sum)),
    };
  }

  // Refinement only replaces the two bins being evaluated. Reuse the scores
  // for the other bins, whose files stay fixed until the layout is returned.
  const refinementScores = new WeakMap();
  function getRefinementScore(bin) {
    let score = refinementScores.get(bin);
    if (!score) {
      score = scoreBlacksmithBin(bin);
      refinementScores.set(bin, score);
    }
    return score;
  }

  function scoreBlacksmith(bins, refine) {
    const scores = bins.map(refine ? getRefinementScore : scoreBlacksmithBin);
    const medians = scores.map(score => score.medianSum);
    const highest = Math.max(...medians);
    const medianExcess = Math.max(0, highest - 176_800, highest - 1.03 * Math.min(...medians));
    // Score each shard's replay excess so improving one shard still counts
    // when a different shard has the highest excess.
    // Retain the tighter tail budgets on Blacksmith shards four and six.
    const tailExcess = Math.max(0, (medians[3] ?? 0) - 175_500, (medians[5] ?? 0) - 171_800);
    const penalty = sum(scores.map(score => score.replayPenalty)) + 5 * (medianExcess ** 2 + tailExcess ** 2);
    const liveScore = Math.max(...scores.map(score => score.livePeak)) + Math.max(...scores.map(score => score.liveSum));
    // Initial placement trades off replay performance against excess.
    // Refinement prioritizes meeting the balance and replay limits.
    return {
      bins,
      constraintExcess: refine ? penalty : 0,
      replayScore: refine ? liveScore : liveScore + 5 * Math.sqrt(penalty),
    };
  }

  function finishLayout(core) {
    const bins = core.map(bin => ({ files: [...bin.files], duration: bin.duration }));
    placeJobs(smallJobs, bins, [], [], layout);
    if (total === 6) return scoreBlacksmith(bins, false);
    const totals = bins.map(bin => bin.duration);
    const spread = Math.max(...totals) / Math.min(...totals);
    const hostedLoads = bins.flatMap(({ files }) => shardWeights.calibration.runs.map((_, wave) =>
      sum(replayWeights(files, windowsSpansMs, wave, hostedWindowsFileDurations))));
    const [peak, second] = hostedLoads.sort((a, b) => b - a);
    // A balanced sum can still strand the operations suite on a long lane.
    const operations = bins.find(bin => bin.files.includes("delivery-operations.test.mjs"));
    const lanePeak = operations ? twoLanePeak(operations.files.map(file => durations.get(file))) : 0;
    const constraintExcess = Math.max(0, spread - 1.002, lanePeak / 140_000 - 1);
    return { bins, constraintExcess, replayScore: peak + second };
  }

  function replaceCompanion(bin, remove, add) {
    const files = bin.files.filter(name => name !== remove);
    if (add !== undefined && !canShareShard(add, files, separate)) return;
    if (add !== undefined) files.push(add);
    const duration = bin.duration - (durations.get(remove) ?? 0) + (durations.get(add) ?? 0);
    return { files, duration };
  }

  // Keep anchors fixed during initial placement. Blacksmith refinement
  // can move them while enforcing hotspot separations and retaining the
  // scheduling suite's required shard 5/6 placement when replay seeds apply.
  function improve(initial, scoreLayout, allowAnchorMoves = false) {
    let core = initial;
    let best = scoreLayout(core);
    const minimumFiles = Math.min(5, ...best.bins.map(bin => bin.files.length));
    const firstMovable = allowAnchorMoves ? 0 : 1;
    for (let pass = 0; pass < 15; pass++) {
      let improved = core;
      for (const [left, leftBin] of core.entries()) {
        for (let right = left + 1; right < core.length; right++) {
          const rightBin = core[right];
          for (const fromLeft of [...leftBin.files.slice(firstMovable), undefined]) {
            for (const fromRight of [...rightBin.files.slice(firstMovable), undefined]) {
              if (fromLeft === fromRight || (useReplaySeeds &&
                (fromLeft === blacksmithWindowsShardFiveAnchor || fromRight === blacksmithWindowsShardFiveAnchor))) continue;
              const nextLeft = replaceCompanion(leftBin, fromLeft, fromRight);
              const nextRight = replaceCompanion(rightBin, fromRight, fromLeft);
              if (!nextLeft || !nextRight) continue;
              const candidate = [...core];
              candidate[left] = nextLeft;
              candidate[right] = nextRight;
              const trial = scoreLayout(candidate);
              if (trial.bins.some(bin => bin.files.length < minimumFiles)) continue;
              if (trial.constraintExcess < best.constraintExcess ||
                (trial.constraintExcess === best.constraintExcess && trial.replayScore < best.replayScore)) {
                improved = candidate;
                best = trial;
              }
            }
          }
        }
      }
      if (improved === core) break;
      core = improved;
    }
    return best.bins;
  }
  const balanced = useReplaySeeds ? finishLayout(seededShards).bins : improve(seededShards, finishLayout);
  const result = total === 6 ? improve(balanced, bins => scoreBlacksmith(bins, true), true) : balanced;
  return result.map(bin => bin.files.sort());
}

function withinWindowsReplay(shards) {
  const ordinary = [];
  for (const [index, files] of shards.entries()) {
    const anchor = windowsPlacementMs[windowsAnchors[index]];
    // Historical documentation timings already include the promoted suites.
    const sum = files.reduce((total, file) => total + (windowsPlacementMs[file] ?? 0), 0);
    if (sum > 511_239) return false;
    if (anchor >= 488_000) {
      if (sum - anchor > 2_500) return false;
    } else {
      ordinary.push(sum);
    }
  }
  return Math.max(...ordinary) < 485_000 && Math.max(...ordinary) <= 1.35 * Math.min(...ordinary);
}

function withinMacosReplay(shards) {
  const { weightsMs, spansMs, runs } = blacksmithMacos;
  const totals = shards.map(files => files.reduce((sum, file) => sum + weightsMs[file], 0));
  if (Math.max(...totals) > 1.005 * Math.min(...totals)) return false;
  return shards.every((files, index) => {
    if (totals[index] > 255_000 || twoLanePeak(files.map(file => weightsMs[file])) > 125_000) return false;
    return runs.every((run, i) => {
      // The original documentation entry already includes the five promoted files.
      const weights = files.map(file => spansMs[file]?.[i] ?? 0);
      const last = run === "48723594760";
      return weights.reduce((sum, ms) => sum + ms, 0) <= (last ? 277_300 : 270_000) &&
        twoLanePeak(weights) <= (last ? 139_000 : 135_000);
    });
  });
}

// Start from the observed jobs. Only a transfer from a busiest shard can
// lower the peak. Try every eligible move and swap, retaining replay limits.
function refineMeasuredShards(original, jobs, separate, windows) {
  // The 488,000 ms replay rule looks up each anchor by shard index.
  if (windows && (original.length !== windowsAnchors.length ||
    windowsAnchors.some((anchor, index) => !original[index].includes(anchor)))) {
    throw new Error("Recorded win32/12 shards must contain their Windows anchors at matching indices");
  }
  const anchors = windows ? new Set(windowsAnchors) : blacksmithMacosAnchors;
  const valid = windows ? withinWindowsReplay : withinMacosReplay;
  return balanceShardLoads(original, jobs, separate, { anchors, valid });
}

function balanceShardLoads(original, jobs, separate, { anchors = new Set(), valid = () => true, twoLanes = false }) {
  const costs = new Map(jobs.map(job => [job.name, job.duration]));
  const descendingCost = (a, b) => costs.get(b) - costs.get(a);
  const load = files => twoLanes ? twoLanePeak(files.map(file => costs.get(file))) :
    files.reduce((sum, file) => sum + costs.get(file), 0);
  let shards = original;
  while (true) {
    const loads = shards.map(load);
    const peak = Math.max(...loads);
    const from = loads.indexOf(peak);
    let bestPeak = peak;
    let bestSpread = peak - Math.min(...loads);
    let best;
    for (const file of shards[from].toSorted(descendingCost)) {
      if (anchors.has(file)) continue;
      const left = shards[from].filter(name => name !== file);
      for (const [to, files] of shards.entries()) {
        if (from === to) continue;
        for (const other of [null, ...files]) {
          if (anchors.has(other) || (twoLanes && !other && !left.length)) continue;
          const delta = costs.get(file) - (other === null ? 0 : costs.get(other));
          if (!twoLanes && (delta <= 0 || loads[to] + delta > bestPeak)) continue;
          const right = files.filter(name => name !== other);
          const outgoing = other ? [...left, other] : left;
          const incoming = [...right, file];
          const next = loads.slice();
          next[from] = twoLanes ? load(outgoing) : loads[from] - delta;
          next[to] = twoLanes ? load(incoming) : loads[to] + delta;
          const nextPeak = Math.max(...next);
          const spread = nextPeak - Math.min(...next);
          if (nextPeak > bestPeak || (nextPeak === bestPeak && spread >= bestSpread)) continue;
          if (!canShareShard(file, right, separate) || (other && !canShareShard(other, left, separate))) continue;
          const candidate = shards.slice();
          candidate[from] = outgoing.toSorted();
          candidate[to] = incoming.sort();
          if (!valid(candidate)) continue;
          best = candidate;
          bestPeak = nextPeak;
          bestSpread = spread;
        }
      }
    }
    if (!best) return shards.map(files => files.toSorted());
    shards = best;
  }
}

function placementDuration(name, platform, total, measured, replay, blacksmithWeights) {
  if (measured) {
    return measured.provisionalMs?.[name] ?? measured.spansMs[name] ??
      blacksmithFileDurations.get(`${platform}/${total}`).get(name) ?? estimateTestFileDuration(name, platform);
  }
  if (platform !== "win32" || total !== 6) return estimateShardFileDuration(name, platform, total);
  const nativeWeight = blacksmithWeights.get(name) ?? estimateShardFileDuration(name, platform, total);
  // Hosted spans are roughly twice as long. Blend comparable weights for the
  // initial placement, then evaluate the original spans during replay.
  const weightedSum = replay.hosted[name]?.reduce((sum, span, i) => sum + (i + 1) * span, 0);
  if (weightedSum === undefined) return nativeWeight;
  const hostedWeight = Math.ceil(weightedSum / 600) * 100;
  return Math.round(0.56 * hostedWeight + 0.9 * nativeWeight);
}

function mergeBlacksmithWindowsWeights(defaults, overrides) {
  const entryError = "blacksmithWindowsWeights must be a Map or iterable of [non-empty string, number] entries";
  if (typeof overrides === "string" || typeof overrides?.[Symbol.iterator] !== "function") {
    throw new TypeError(entryError);
  }
  const weights = new Map(defaults);
  for (const entry of overrides) {
    if (!Array.isArray(entry) || entry.length !== 2) {
      throw new TypeError(entryError);
    }
    const [file, weight] = entry;
    if (typeof file !== "string" || file.length === 0 || typeof weight !== "number") {
      throw new TypeError(entryError);
    }
    if (!Number.isFinite(weight) || weight < 0) {
      throw new RangeError("blacksmithWindowsWeights weights must be finite and non-negative");
    }
    weights.set(file, weight);
  }
  return weights;
}

// Caller-provided hotspot groups and duration overrides apply only to win32/6.
// The CLI uses the built-in rules and calibration.
export function partitionTestFiles(filenames, total, platform = process.platform, {
  blacksmithWindowsHotspots = [], blacksmithWindowsWeights,
} = {}) {
  if (!Number.isSafeInteger(total) || total < 1 || total > filenames.length) {
    throw new Error(`Shard count must be between 1 and ${filenames.length}`);
  }
  if (!Array.isArray(blacksmithWindowsHotspots) || Array.from(blacksmithWindowsHotspots).some(group =>
    !Array.isArray(group) || Array.from(group).some(file => typeof file !== "string"))) {
    throw new TypeError("blacksmithWindowsHotspots must be an array of arrays of strings");
  }
  const layout = `${platform}/${total}`;
  const usesUnsplitSixShard = layout === "win32/6" && !filenames.some(file => splitSixShardSiblings.has(file));
  const replay = usesUnsplitSixShard ? unsplitReplay : splitReplay;
  const blacksmithWeights = blacksmithWindowsWeights === undefined
    ? replay.durations
    : mergeBlacksmithWindowsWeights(replay.durations, blacksmithWindowsWeights);
  const selected = [...filenames].sort();
  // Only exact historical inventories replay their recorded jobs.
  const recorded = [baseline[layout], measuredRun[layout]].find(run =>
    run && selected.length === Object.keys(run.spansMs).length &&
    selected.every(name => Object.hasOwn(run.spansMs, name)));
  const measured = recorded ?? current[layout];
  const liveMacos = layout === "darwin/2" && !recorded;
  const jobs = selected.map(name => ({
    name,
    duration: placementDuration(name, platform, total, measured, replay, blacksmithWeights),
  }));
  // Stable sorting breaks equal-duration ties by filename. The least-loaded
  // search prefers an empty shard on equal loads, then breaks ties by index.
  const priority = name => {
    if (layout === "win32/12") return Number(windowsAnchors.includes(name));
    if (layout === "win32/6") return Number(blacksmithWindowsAnchors.includes(name));
    // Place the common anchor before its two neighbors on the two-shard layout.
    if (layout === "darwin/2") return name === supervisorSuites[0] ? 2 :
      Number(blacksmithMacosAnchors.has(name) || (liveMacos && macosReviewPair.includes(name)));
    if (layout !== "darwin/4") return 0;
    if (macosFourShardAnchors.has(name)) return 2;
    // Reserve room for Read-Only Review before its other exclusions fill the eligible shards.
    return Number(name === "delivery-operations-supervisor.test.mjs" || name === readonlySuite);
  };
  jobs.sort((a, b) => priority(b.name) - priority(a.name) || b.duration - a.duration);
  const builtInHotspots = hotspotGroups.get(layout) ?? [];
  const separate = layout === "win32/6" ? [...builtInHotspots, ...blacksmithWindowsHotspots] : builtInHotspots;
  if (recorded) {
    const original = new Set(measured.shards.flat());
    const additions = jobs.filter(job => !original.has(job.name));
    if (original.size + additions.length === selected.length &&
        additions.every(job => Object.hasOwn(measured.refreshJobIds ?? {}, job.name))) {
      let initial = measured.shards.map(files => files.slice());
      const costs = new Map(jobs.map(job => [job.name, job.duration]));
      const windows = platform === "win32";
      const groups = windows && additions.length ? [...separate, Object.keys(measured.refreshJobIds)] : separate;
      // Refine the other jobs before the long tick suite sets an unreachable peak.
      if (windows && additions.length) initial = refineMeasuredShards(initial, jobs, groups, windows);
      for (const { name } of additions) {
        const eligible = initial.filter((files, index) =>
          (!windows || windowsPlacementMs[windowsAnchors[index]] < 488_000) && canShareShard(name, files, groups));
        const load = files => files.reduce((sum, file) => sum + costs.get(file), 0);
        eligible.reduce((a, b) => load(a) <= load(b) ? a : b).push(name);
      }
      return refineMeasuredShards(initial, jobs, groups, windows);
    }
  }
  if (layout === "win32/6" || layout === "win32/8") {
    return partitionWindowsJobs(jobs, total, separate, blacksmithWeights, replay);
  }
  const bins = Array.from({ length: total }, () => ({ files: [], duration: 0 }));
  const together = colocatedGroups.get(layout) ?? [];
  if (layout === "win32/12" && !recorded && tickSuites.some(name => filenames.includes(name))) {
    // Historical anchors can exceed the companion limits. Reserve the
    // tick bins first, then balance other suites in descending span order.
    const ticks = jobs.filter(job => tickSuites.includes(job.name));
    ticks.sort((a, b) => Number(b.name === settlementSuite) - Number(a.name === settlementSuite));
    const companions = jobs.filter(job => !tickSuites.includes(job.name));
    const heavy = companions.filter(job => job.duration >= 45_000);
    const finishGroup = ["protected-finish.test.mjs", "review-candidate.test.mjs", lineageSuites[0]];
    const groups = [
      ...separate.filter(group => group !== windowsAnchors),
      Object.keys(supervisorSplit.fixtureTotalsMs),
      [...Object.keys(briefsSplit.fixtureTotalsMs), lowTouchSuite, lineageSuites[0], "openspec-integration.test.mjs"],
      ["delivery-operations.test.mjs", "protected-finish.test.mjs"],
      [lineageSuites[1], "protected-finish.test.mjs", portfolioSuite],
      finishGroup,
      ...heavy.map(job => [...tickSuites, job.name]),
    ];
    placeJobs(ticks, bins, groups, [], layout);
    // Bound the combined work too, so small suites cannot accumulate beside merge restart.
    const settlement = bins.find(bin => bin.files.includes(settlementSuite));
    if (settlement) settlement.limit = settlement.duration + 15_000;
    companions.sort((a, b) => b.duration - a.duration);
    // Use the calibrated layout only for its exact inventory. Recheck
    // every separation with the ordinary placement function.
    const byName = new Map(heavy.map(job => [job.name, job]));
    const seeds = windowsHeavySeeds.flat();
    if (current.run === "52972684484" && ticks.length === tickSuites.length &&
        seeds.length === heavy.length && new Set(seeds).size === heavy.length &&
        seeds.every(name => byName.has(name)) && selected.length === Object.keys(measured.spansMs).length &&
        selected.every(name => Object.hasOwn(measured.spansMs, name))) {
      for (const [index, names] of windowsHeavySeeds.entries()) {
        placeJobs(names.map(name => byName.get(name)), [bins[ticks.length + index]], groups, [], layout);
      }
      placeJobs(companions.slice(heavy.length), bins, groups, [], layout);
      return bins.map(bin => bin.files.sort());
    }
    // Seed each free bin, then place the review group while it still has
    // enough eligible shards for all four members.
    const first = companions.splice(0, bins.length - ticks.length);
    placeJobs(first, bins, groups, [], layout);
    const constrained = job => 2 * Number(windowsReviewGroup.includes(job.name)) + Number(finishGroup.includes(job.name));
    companions.sort((a, b) => constrained(b) - constrained(a));
    placeJobs(companions, bins, groups, [], layout);
    // Minimize the two-lane peak within the bins eligible for heavy work.
    const other = bins.slice(ticks.length).map(bin => bin.files);
    const balanced = balanceShardLoads(other, jobs, groups, { twoLanes: true });
    return [...bins.slice(0, ticks.length).map(bin => bin.files.sort()), ...balanced];
  }
  const groups = liveMacos ? [...separate, macosReviewPair] : separate;
  placeJobs(jobs, bins, groups, together, layout);
  if (layout === "darwin/2") balanceMacosReplay(bins, groups, together);
  const result = liveMacos ? refineMacosPlacement(bins, jobs, groups) : bins;
  return result.map(bin => bin.files.sort());
}

const usage = [
  "Usage: npm run test:shard -- (--shard <index>/<total> | --files <file1,file2,...> | --file <name> ...) [--list] [--json]",
  "Targeted selections accept discovered basenames or tests/<name> paths with optional ./ and Windows separators.",
  "Repeat --file or combine it with --files. Selections preserve caller order.",
  "--list prints filenames and --json prints an array without running tests.",
].join("\n");

function selectShard(inventory, shard) {
  const match = /^([1-9][0-9]*)\/([1-9][0-9]*)$/.exec(shard);
  if (!match) throw new Error("Expected --shard <index>/<total>");
  const index = Number(match[1]);
  const total = Number(match[2]);
  if (index > total) {
    throw new Error("Shard index must be between 1 and the shard count");
  }
  return partitionTestFiles(inventory, total)[index - 1];
}

export { testChildEnvironment };

function referencesHelper(source, name) {
  const tokens = scriptTokens(source);
  const at = index => tokens[index]?.value;
  return tokens.some(({ value }, index) => {
    const specifier = "./" + name;
    const quoted = unquote(value) === specifier;
    if (at(index - 1) === "from" || at(index - 1) === "import") return quoted;
    if (!quoted && value !== "`" + specifier + "`") return false;
    return at(index - 2) === "import" && at(index - 1) === "(" && [")", ","].includes(at(index + 1));
  });
}

export async function suiteHint(inventory, name, read = readClosed) {
  if (!/^[\w.-]+\.mjs$/.test(name)) return "";
  if (!regularFile(fileURLToPath(new URL("../tests/" + name, import.meta.url)))) return "";
  const suites = [];
  for (const suite of inventory) {
    const file = fileURLToPath(new URL("../tests/" + suite, import.meta.url));
    try {
      const source = (await read(file)).toString("utf8");
      if (referencesHelper(source, name)) suites.push("tests/" + suite);
    } catch {
      // An unreadable suite must not mask the selection error.
    }
  }
  return suites.length ? ". Try --files " + suites.join(",") : "";
}

async function selectTestFiles(inventory, requested) {
  const discovered = new Set(inventory);
  const selected = new Set();
  for (const file of requested) {
    const name = file.trim().replaceAll("\\", "/").replace(/^(?:\.\/)?tests\//, "");
    if (!name) throw new Error("Empty test filename in targeted selection");
    if (!discovered.has(name)) throw new Error("Unknown test filename: " + file + await suiteHint(inventory, name));
    if (selected.has(name)) throw new Error(`Duplicate test filename: ${name}`);
    selected.add(name);
  }
  return [...selected];
}

async function main(args) {
  if (args.length === 1 && args[0] === "--help") {
    console.log(usage);
    return 0;
  }
  const flags = new Set();
  const requested = [];
  let shard;
  for (let index = 0; index < args.length; index += 1) {
    const flag = args[index];
    if (flag === "--list" || flag === "--json") {
      if (flags.has(flag)) throw new Error(`Duplicate option: ${flag}`);
      flags.add(flag);
      continue;
    }
    if (flag !== "--shard" && flag !== "--files" && flag !== "--file") {
      throw new Error(`Unknown option: ${flag}\n${usage}`);
    }
    const value = args[++index];
    if (value === undefined || value.startsWith("--")) throw new Error(`Missing value for ${flag}`);
    if (flag === "--shard") {
      if (shard !== undefined) throw new Error("Duplicate option: --shard");
      shard = value;
    } else {
      requested.push(...(flag === "--files" ? value.split(",") : [value]));
    }
  }
  if (shard !== undefined && requested.length) throw new Error("Cannot mix --shard with --files or --file");
  if (shard === undefined && !requested.length) throw new Error(usage);
  const inventory = discoverTestFiles();
  const filenames = shard === undefined ? await selectTestFiles(inventory, requested) : selectShard(inventory, shard);
  if (flags.has("--json") || flags.has("--list")) {
    console.log(flags.has("--json") ? JSON.stringify(filenames) : filenames.join("\n"));
    return 0;
  }
  return runTestFiles(filenames, [], { timings: true, childEnvironment: testChildEnvironment });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
