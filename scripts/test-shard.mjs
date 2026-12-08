import path from "node:path";
import { fileURLToPath } from "node:url";
import { discoverTestFiles, estimateTestFileDuration, runTestFiles } from "../tests/test-shards.mjs";

import fixtureEstimates from "../tests/fixture-shards.json" with { type: "json" };

// Wave 22 runs 48017184500 and 48020854526 report job totals and slow
// cases, without complete per-file totals.
// Adjust each Wave 21 file weight halfway toward its former shard's
// mean elapsed time relative to the platform mean. Keeping half of the
// prior weight limits attribution of runner and concurrency effects to
// individual files. Round to 100 ms and preserve the 100 ms floor.
const windowsJobFileDurations = new Map(Object.entries(fixtureEstimates.win32));
const macosJobFileDurations = new Map(Object.entries(fixtureEstimates.darwin));

const jobFileDurations = new Map([
  ["win32", windowsJobFileDurations],
  ["darwin", macosJobFileDurations],
]);

const lineageSuites = [
  "item55-pr-fix-lineage-goal-first.test.mjs",
  "item55-pr-fix-lineage-task-guided.test.mjs",
];
const reviewSuites = ["review-direct-receipts.test.mjs", "review-direct-runtime.test.mjs"];
const hotspotPairs = new Map([
  ["win32/6", [lineageSuites, reviewSuites, ["delivery-operations-briefs.test.mjs", "openspec-integration.test.mjs"]]],
  ["darwin/3", [lineageSuites, reviewSuites, ...lineageSuites.map(name => [name, "delivery-runtime.test.mjs"])]],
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
  const separate = hotspotPairs.get(`${platform}/${total}`) ?? [];
  for (const { name, duration } of jobs) {
    // At most two pair constraints apply to a file, so a native shard
    // remains eligible even if the other member of each pair was placed.
    const pairs = separate.filter(pair => pair.includes(name));
    const eligible = bins.filter(bin => !pairs.some(pair => pair.some(file => bin.files.includes(file))));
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
  return runTestFiles(filenames);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
