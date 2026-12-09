import path from "node:path";
import { fileURLToPath } from "node:url";
import { discoverTestFiles, estimateTestFileDuration, runTestFiles } from "../tests/test-shards.mjs";

import shardWeights from "./shard-weights.json" with { type: "json" };

// Schedule files on the least-loaded eligible shard. The calibration metadata
// records the hosted inputs and rounding rule for both native weight tables.
// Other platforms and files without a job weight use the fixture estimator.
const jobFileDurations = new Map(["win32", "darwin"]
  .map(platform => [platform, new Map(Object.entries(shardWeights[platform]))]));

const lineageSuites = [
  "item55-pr-fix-lineage-goal-first.test.mjs",
  "item55-pr-fix-lineage-task-guided.test.mjs",
];
const reviewSuites = ["review-direct-receipts.test.mjs", "review-direct-runtime.test.mjs"];
const readonlySuite = "run-readonly-review.test.mjs";
const lowTouchSuite = "low-touch-delivery.test.mjs";
// Reserve eligible shards for these suites before other hotspot placements.
const windowsEightShardAnchors = new Set([lowTouchSuite, "delivery-runtime.test.mjs"]);
// Place the four mutually exclusive macOS anchors before other placements
// can consume the only eligible shard for the lighter Low-Touch Delivery suite.
const macosFourShardAnchors = new Set(["protected-finish.test.mjs", lowTouchSuite, ...reviewSuites]);
// The historical two-shard replay's pair constraints imply two opposite
// cohorts. Keep either cohort together before greedy placement can split it.
const macosReplayCohorts = [
  ["review-incremental.test.mjs", reviewSuites[1], lineageSuites[1]],
  ["protected-finish.test.mjs", "low-touch-delivery.test.mjs", "delivery-operations-briefs.test.mjs",
    "delivery-runtime.test.mjs", reviewSuites[0], lineageSuites[0]],
];
const colocatedGroups = new Map([
  ["darwin/2", macosReplayCohorts],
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
const hotspotGroups = new Map([
  ["win32/8", [
    lineageSuites, reviewSuites, ["delivery-operations-briefs.test.mjs", "openspec-integration.test.mjs"],
    // The two slowest jobs in Wave 41 each combined several long suites.
    ["delivery-operations-briefs.test.mjs", "review-incremental.test.mjs",
      "review-candidate.test.mjs", "documentation.test.mjs"],
    [readonlySuite, "delivery-operations-supervisor.test.mjs", reviewSuites[0]],
    // Keep the high-variance suites from the two Wave 48 Windows tails apart.
    ["operator-workflow.test.mjs", "review-incremental.test.mjs", readonlySuite, lineageSuites[1]],
    [
      "delivery-operations-supervisor.test.mjs", lineageSuites[0],
      lineageSuites[1], "delivery-operations-briefs.test.mjs", "operator-workflow.test.mjs",
    ],
    ["delivery-runtime.test.mjs", ...lineageSuites],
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
  ["darwin/2", macosReplayCohorts[0].flatMap(left => macosReplayCohorts[1].map(right => [left, right]))],
  ["darwin/4", [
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

export function estimateShardFileDuration(name, platform) {
  return jobFileDurations.get(platform)?.get(name) ?? estimateTestFileDuration(name, platform);
}

export function partitionTestFiles(filenames, total, platform = process.platform) {
  if (!Number.isSafeInteger(total) || total < 1 || total > filenames.length) {
    throw new Error(`Shard count must be between 1 and ${filenames.length}`);
  }
  const layout = `${platform}/${total}`;
  const jobs = [...filenames].sort().map(name => ({
    name,
    duration: estimateShardFileDuration(name, platform),
  }));
  // Stable sorting breaks equal-duration ties by filename. The least-loaded
  // search prefers an empty shard on equal loads, then breaks ties by index.
  const isAnchor = name => (layout === "darwin/4" && macosFourShardAnchors.has(name)) ||
    (layout === "win32/8" && windowsEightShardAnchors.has(name));
  jobs.sort((a, b) => Number(isAnchor(b.name)) - Number(isAnchor(a.name)) || b.duration - a.duration);
  const bins = Array.from({ length: total }, () => ({ files: [], duration: 0 }));
  const separate = hotspotGroups.get(layout) ?? [];
  const together = colocatedGroups.get(layout) ?? [];
  for (const { name, duration } of jobs) {
    const groups = separate.filter(group => group.includes(name));
    const cohort = together.find(group => group.includes(name));
    const assigned = cohort && bins.find(bin => cohort.some(file => bin.files.includes(file)));
    const eligible = assigned ? [assigned] :
      bins.filter(bin => !groups.some(group => group.some(file => bin.files.includes(file))));
    if (eligible.length === 0) throw new Error(`No eligible shard for ${name} with ${platform}/${total} hotspot constraints`);
    const bin = eligible.reduce((lightest, candidate) => candidate.duration < lightest.duration ||
      (candidate.duration === lightest.duration && !candidate.files.length && lightest.files.length) ? candidate : lightest);
    bin.files.push(name);
    bin.duration += duration;
  }
  return bins.map(bin => bin.files.sort());
}

async function main(args) {
  const flags = new Set(args.slice(2));
  const match = /^([1-9][0-9]*)\/([1-9][0-9]*)$/.exec(args[1] ?? "");
  if (args[0] !== "--shard" || !match || flags.size !== args.length - 2 ||
    [...flags].some(flag => flag !== "--list" && flag !== "--json")) {
    throw new Error("Usage: npm run test:shard -- --shard <index>/<total> [--list] [--json]");
  }
  const index = Number(match[1]);
  const total = Number(match[2]);
  if (index > total) {
    throw new Error("Shard index must be between 1 and the shard count");
  }
  const filenames = partitionTestFiles(discoverTestFiles(), total)[index - 1];
  if (flags.has("--json") || flags.has("--list")) {
    console.log(flags.has("--json") ? JSON.stringify(filenames) : filenames.join("\n"));
    return 0;
  }
  return runTestFiles(filenames, [], { timings: true });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
