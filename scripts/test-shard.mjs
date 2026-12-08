import path from "node:path";
import { fileURLToPath } from "node:url";
import { discoverTestFiles, estimateTestFileDuration, runTestFiles } from "../tests/test-shards.mjs";

// Relative job weights use the mean Wave 17 CI timings from PRs #300 and #301.
// Adjust each file proportionally to its previous shard's elapsed time, then
// normalize to the old platform total. These estimates guide assignment only.
// The fixture scheduler uses separate weights.
const windowsJobFileDurations = new Map([
  ["agent-setup.test.mjs", 71900],
  ["agy-implementer.test.mjs", 6400],
  ["approach-convergence.test.mjs", 1200],
  ["bounded-worker.test.mjs", 800],
  ["change-guard.test.mjs", 1000],
  ["check-candidate.test.mjs", 2700],
  ["ci-supply-chain.test.mjs", 1700],
  ["claude-packaging.test.mjs", 15000],
  ["delivery-operations.test.mjs", 74300],
  ["delivery-preflight.test.mjs", 3100],
  ["delivery-runtime.test.mjs", 147200],
  ["delivery-status.test.mjs", 200],
  ["documentation.test.mjs", 9900],
  ["evidence-retention.test.mjs", 2000],
  ["executable-specs-and-tdd.test.mjs", 600],
  ["external-verification.test.mjs", 5200],
  ["gate-capture.test.mjs", 10500],
  ["generator-safety.test.mjs", 200],
  ["git-environment.test.mjs", 5800],
  ["herdr-lifecycle-watch.test.mjs", 1300],
  ["herdr-pane-state.test.mjs", 800],
  ["herdr-selection.test.mjs", 5100],
  ["implementer-claims.test.mjs", 600],
  ["implementer-observations.test.mjs", 300],
  ["implementer-runtime.test.mjs", 180300],
  ["implementer-sandbox.test.mjs", 1500],
  ["intent-driven-adr.test.mjs", 5500],
  ["item55-finish-credits.test.mjs", 1600],
  ["item55-pr-fix-lineage.test.mjs", 35900],
  ["item55-review-concurrency.test.mjs", 700],
  ["local-profile-installation.test.mjs", 25800],
  ["low-touch-delivery.test.mjs", 46600],
  ["low-touch-review.test.mjs", 36400],
  ["native-installation.test.mjs", 1500],
  ["native-test-scheduling.test.mjs", 800],
  ["openspec-delivery.test.mjs", 4100],
  ["openspec-integration.test.mjs", 20400],
  ["openspec-metadata.test.mjs", 11800],
  ["openspec-naming.test.mjs", 2000],
  ["openspec-orchestration-core.test.mjs", 400],
  ["openspec-policy.test.mjs", 600],
  ["openspec-references.test.mjs", 900],
  ["openspec-routing.test.mjs", 1200],
  ["openspec-worker-continuation.test.mjs", 400],
  ["openspec-workspace.test.mjs", 2300],
  ["operator-workflow.test.mjs", 26400],
  ["orca-environment-support.test.mjs", 6900],
  ["orchestration-corrections.test.mjs", 300],
  ["pages-parity.test.mjs", 1000],
  ["planning-boundary.test.mjs", 1900],
  ["pr-watch-snapshot.test.mjs", 500],
  ["pr-watch.test.mjs", 1700],
  ["protected-finish.test.mjs", 57200],
  ["publishing.test.mjs", 2300],
  ["record-io-containment.test.mjs", 700],
  ["release-notes.test.mjs", 300],
  ["review-candidate.test.mjs", 3700],
  ["review-direct.test.mjs", 320400],
  ["review-git-safety.test.mjs", 7400],
  ["review-incremental.test.mjs", 186000],
  ["run-implementer.test.mjs", 1200],
  ["run-readonly-review.test.mjs", 3800],
  ["skills.test.mjs", 600],
  ["terminal-adapters.test.mjs", 10100],
  ["test-shard.test.mjs", 700],
  ["well-known-skills.test.mjs", 900],
  ["wiki-bootstrap-installers.test.mjs", 2600],
  ["worker-handoff.test.mjs", 3200],
  ["workflow-hardening.test.mjs", 600],
  ["worktree-lifecycle.test.mjs", 1200],
  ["xdg-records.test.mjs", 3800],
]);

// Calibrate the macOS suites previously estimated at four seconds or more.
// Smaller suites and later additions use the shared duration estimator.
const macosJobFileDurations = new Map([
  ["claude-packaging.test.mjs", 4400],
  ["delivery-operations.test.mjs", 5400],
  ["delivery-runtime.test.mjs", 33400],
  ["implementer-runtime.test.mjs", 32800],
  ["item55-pr-fix-lineage.test.mjs", 48100],
  ["local-profile-installation.test.mjs", 9200],
  ["low-touch-delivery.test.mjs", 24700],
  ["low-touch-review.test.mjs", 2900],
  ["openspec-integration.test.mjs", 11300],
  ["openspec-metadata.test.mjs", 5900],
  ["operator-workflow.test.mjs", 16700],
  ["protected-finish.test.mjs", 17400],
  ["review-direct.test.mjs", 102200],
  ["review-incremental.test.mjs", 15600],
]);

const jobFileDurations = new Map([
  ["win32", windowsJobFileDurations],
  ["darwin", macosJobFileDurations],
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
  for (const { name, duration } of jobs) {
    const bin = bins.reduce((lightest, candidate) => candidate.duration < lightest.duration ? candidate : lightest);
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
