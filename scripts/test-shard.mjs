import path from "node:path";
import { fileURLToPath } from "node:url";
import { discoverTestFiles, estimateTestFileDuration, runTestFiles } from "../tests/test-shards.mjs";

import shardWeights from "./shard-weights.json" with { type: "json" };

// Schedule the heaviest file on the least-loaded eligible shard. Windows and
// macOS use Wave 27 file wall times (runs 48071126217 and 48073800005),
// rounded to 100 ms: equal weight on Windows and 1:3 on macOS to favor the
// newer run while retaining the existing macOS hotspot separations.
// Other platforms and files without a job weight use the fixture estimator.
const jobFileDurations = new Map(Object.entries(shardWeights)
  .map(([platform, weights]) => [platform, new Map(Object.entries(weights))]));

const lineageSuites = [
  "item55-pr-fix-lineage-goal-first.test.mjs",
  "item55-pr-fix-lineage-task-guided.test.mjs",
];
const reviewSuites = ["review-direct-receipts.test.mjs", "review-direct-runtime.test.mjs"];
const hotspotGroups = new Map([
  ["win32/8", [
    lineageSuites, reviewSuites, ["delivery-operations-briefs.test.mjs", "openspec-integration.test.mjs"],
    [
      "delivery-operations-supervisor.test.mjs", "protected-finish.test.mjs", lineageSuites[0],
      lineageSuites[1], "delivery-operations-briefs.test.mjs", "operator-workflow.test.mjs",
    ],
    ["delivery-runtime.test.mjs", lineageSuites[1]],
    ["delivery-operations-briefs.test.mjs", "review-direct-runtime.test.mjs"],
    ["low-touch-delivery.test.mjs", "delivery-operations-supervisor.test.mjs"],
    ["delivery-operations-briefs.test.mjs", "review-direct-receipts.test.mjs", "delivery-operations.test.mjs"],
    ["delivery-runtime.test.mjs", "delivery-operations-supervisor.test.mjs"],
    ["delivery-operations-briefs.test.mjs", "gate-capture.test.mjs"],
    ["protected-finish.test.mjs", "low-touch-delivery.test.mjs", "review-direct-receipts.test.mjs"],
  ]],
  ["darwin/3", [
    lineageSuites, reviewSuites,
    [lineageSuites[0], "delivery-runtime.test.mjs"],
    ["review-direct-runtime.test.mjs", "delivery-runtime.test.mjs"],
    ["review-incremental.test.mjs", lineageSuites[1]],
    ["review-direct-runtime.test.mjs", lineageSuites[1], "low-touch-delivery.test.mjs"],
    ["review-incremental.test.mjs", "protected-finish.test.mjs", "item55-pr-fix-lineage-goal-first.test.mjs"],
    ["review-incremental.test.mjs", "low-touch-delivery.test.mjs"],
    ["review-incremental.test.mjs", "delivery-operations-briefs.test.mjs"],
  ]],
]);

export function estimateShardFileDuration(name, platform) {
  return jobFileDurations.get(platform)?.get(name) ?? estimateTestFileDuration(name, platform);
}

export function partitionTestFiles(filenames, total, platform = process.platform) {
  if (!Number.isSafeInteger(total) || total < 1 || total > filenames.length) {
    throw new Error(`Shard count must be between 1 and ${filenames.length}`);
  }
  const jobs = [...filenames].sort().map(name => ({
    name,
    duration: estimateShardFileDuration(name, platform),
  }));
  // Stable sorting breaks equal-duration ties by filename. The least-loaded
  // search breaks equal-load ties by shard index.
  jobs.sort((a, b) => b.duration - a.duration);
  const bins = Array.from({ length: total }, () => ({ files: [], duration: 0 }));
  const separate = hotspotGroups.get(`${platform}/${total}`) ?? [];
  for (const { name, duration } of jobs) {
    const groups = separate.filter(group => group.includes(name));
    const eligible = bins.filter(bin => !groups.some(group => group.some(file => bin.files.includes(file))));
    if (eligible.length === 0) throw new Error(`No eligible shard for ${name} with ${platform}/${total} hotspot constraints`);
    const bin = eligible.reduce((lightest, candidate) => candidate.duration < lightest.duration ? candidate : lightest);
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
