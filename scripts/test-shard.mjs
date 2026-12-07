import path from "node:path";
import { fileURLToPath } from "node:url";
import { discoverTestFiles, estimateTestFileDuration, runTestFiles } from "../tests/test-shards.mjs";

// Milliseconds for CI job partitioning. The retained Windows run 47929504126
// gives elapsed job totals of 144, 868 and 622 seconds. Within each original
// shard, apportion that total by its prior file weights and round to 100 ms.
// The fixture scheduler keeps its separate process-level estimates.
const windowsJobFileDurations = new Map([
  ["agent-setup.test.mjs", 66300],
  ["agy-implementer.test.mjs", 3500],
  ["approach-convergence.test.mjs", 700],
  ["bounded-worker.test.mjs", 4000],
  ["change-guard.test.mjs", 1800],
  ["check-candidate.test.mjs", 2200],
  ["ci-supply-chain.test.mjs", 5400],
  ["claude-packaging.test.mjs", 18000],
  ["delivery-operations.test.mjs", 30500],
  ["delivery-preflight.test.mjs", 7800],
  ["delivery-runtime.test.mjs", 135800],
  ["delivery-status.test.mjs", 500],
  ["documentation.test.mjs", 6200],
  ["evidence-retention.test.mjs", 4800],
  ["executable-specs-and-tdd.test.mjs", 1300],
  ["external-verification.test.mjs", 6800],
  ["gate-capture.test.mjs", 12000],
  ["generator-safety.test.mjs", 700],
  ["git-environment.test.mjs", 4800],
  ["herdr-lifecycle-watch.test.mjs", 1500],
  ["herdr-pane-state.test.mjs", 1600],
  ["herdr-selection.test.mjs", 3000],
  ["implementer-claims.test.mjs", 1000],
  ["implementer-observations.test.mjs", 500],
  ["implementer-runtime.test.mjs", 186300],
  ["implementer-sandbox.test.mjs", 2100],
  ["intent-driven-adr.test.mjs", 5100],
  ["item55-finish-credits.test.mjs", 700],
  ["item55-pr-fix-lineage.test.mjs", 94000],
  ["item55-review-concurrency.test.mjs", 500],
  ["local-profile-installation.test.mjs", 17900],
  ["low-touch-delivery.test.mjs", 48200],
  ["low-touch-review.test.mjs", 331700],
  ["native-installation.test.mjs", 1400],
  ["native-test-scheduling.test.mjs", 1900],
  ["openspec-delivery.test.mjs", 3400],
  ["openspec-integration.test.mjs", 45900],
  ["openspec-metadata.test.mjs", 16100],
  ["openspec-naming.test.mjs", 5800],
  ["openspec-orchestration-core.test.mjs", 700],
  ["openspec-policy.test.mjs", 500],
  ["openspec-references.test.mjs", 700],
  ["openspec-routing.test.mjs", 2600],
  ["openspec-worker-continuation.test.mjs", 500],
  ["openspec-workspace.test.mjs", 10400],
  ["operator-workflow.test.mjs", 94700],
  ["orca-environment-support.test.mjs", 5300],
  ["orchestration-corrections.test.mjs", 700],
  ["pages-parity.test.mjs", 500],
  ["planning-boundary.test.mjs", 1000],
  ["pr-watch.test.mjs", 1300],
  ["protected-finish.test.mjs", 47500],
  ["publishing.test.mjs", 3200],
  ["release-notes.test.mjs", 1000],
  ["review-candidate.test.mjs", 7800],
  ["review-direct.test.mjs", 199800],
  ["review-git-safety.test.mjs", 6400],
  ["review-incremental.test.mjs", 144000],
  ["run-implementer.test.mjs", 1300],
  ["run-readonly-review.test.mjs", 2700],
  ["skills.test.mjs", 700],
  ["terminal-adapters.test.mjs", 7200],
  ["test-shard.test.mjs", 1300],
  ["well-known-skills.test.mjs", 1000],
  ["wiki-bootstrap-installers.test.mjs", 4400],
  ["worker-handoff.test.mjs", 1900],
  ["workflow-hardening.test.mjs", 500],
  ["xdg-records.test.mjs", 2200],
]);

export function estimateShardFileDuration(name, platform) {
  const calibrated = platform === "win32" ? windowsJobFileDurations.get(name) : undefined;
  return calibrated ?? estimateTestFileDuration(name, platform);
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
