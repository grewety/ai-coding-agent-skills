import path from "node:path";
import { fileURLToPath } from "node:url";
import { discoverTestFiles, estimateTestFileDuration, runTestFiles } from "../tests/test-shards.mjs";

// PR #313 test steps took 512, 243, 193 and 257 seconds across the
// four Windows jobs. Allocate 65% of each job total by the prior relative
// suite weights and 35% evenly to account for shared work and sparse TAP data.
// The resulting assignment weights do not predict hosted wall time.
const windowsJobFileDurations = new Map([
  ["agent-setup.test.mjs", 7500],
  ["agy-implementer.test.mjs", 3800],
  ["approach-convergence.test.mjs", 10900],
  ["bounded-worker.test.mjs", 5200],
  ["change-guard.test.mjs", 5100],
  ["check-candidate.test.mjs", 6800],
  ["ci-supply-chain.test.mjs", 6300],
  ["claude-packaging.test.mjs", 8200],
  ["delivery-operations.test.mjs", 248400],
  ["delivery-preflight.test.mjs", 9200],
  ["delivery-runtime.test.mjs", 69500],
  ["delivery-status.test.mjs", 3700],
  ["documentation.test.mjs", 8300],
  ["evidence-retention.test.mjs", 11400],
  ["executable-specs-and-tdd.test.mjs", 3700],
  ["external-verification.test.mjs", 5800],
  ["gate-capture.test.mjs", 9500],
  ["generator-safety.test.mjs", 5200],
  ["git-environment.test.mjs", 13100],
  ["herdr-lifecycle-watch.test.mjs", 3700],
  ["herdr-pane-state.test.mjs", 5100],
  ["herdr-selection.test.mjs", 5300],
  ["implementer-claims.test.mjs", 5400],
  ["implementer-observations.test.mjs", 5200],
  ["implementer-runtime.test.mjs", 11600],
  ["implementer-sandbox.test.mjs", 12100],
  ["intent-driven-adr.test.mjs", 20000],
  ["item55-finish-credits.test.mjs", 5200],
  ["item55-pr-fix-lineage.test.mjs", 90900],
  ["item55-review-concurrency.test.mjs", 10900],
  ["local-profile-installation.test.mjs", 14900],
  ["low-touch-delivery.test.mjs", 37500],
  ["low-touch-review.test.mjs", 17700],
  ["native-installation.test.mjs", 4300],
  ["native-test-scheduling.test.mjs", 11000],
  ["openspec-delivery.test.mjs", 5000],
  ["openspec-integration.test.mjs", 60400],
  ["openspec-metadata.test.mjs", 7300],
  ["openspec-naming.test.mjs", 6000],
  ["openspec-orchestration-core.test.mjs", 5200],
  ["openspec-policy.test.mjs", 3700],
  ["openspec-references.test.mjs", 5100],
  ["openspec-routing.test.mjs", 11100],
  ["openspec-worker-continuation.test.mjs", 3700],
  ["openspec-workspace.test.mjs", 9000],
  ["operator-workflow.test.mjs", 74300],
  ["orca-environment-support.test.mjs", 3900],
  ["orchestration-corrections.test.mjs", 10800],
  ["pages-parity.test.mjs", 3700],
  ["planning-boundary.test.mjs", 5400],
  ["pr-watch-snapshot.test.mjs", 5200],
  ["pr-watch.test.mjs", 5100],
  ["protected-finish.test.mjs", 61500],
  ["publishing.test.mjs", 11600],
  ["record-io-containment.test.mjs", 5100],
  ["release-notes.test.mjs", 4100],
  ["review-candidate.test.mjs", 25900],
  ["review-direct.test.mjs", 45100],
  ["review-git-safety.test.mjs", 20200],
  ["review-incremental.test.mjs", 17500],
  ["run-implementer.test.mjs", 5500],
  ["run-readonly-review.test.mjs", 17600],
  ["skills.test.mjs", 10800],
  ["terminal-adapters.test.mjs", 5700],
  ["test-shard.test.mjs", 5200],
  ["well-known-skills.test.mjs", 5200],
  ["wiki-bootstrap-installers.test.mjs", 10100],
  ["worker-handoff.test.mjs", 5500],
  ["workflow-hardening.test.mjs", 3700],
  ["worktree-lifecycle.test.mjs", 6500],
  ["xdg-records.test.mjs", 10900],
]);

// PR #313 test steps took 242 and 544 seconds across the two macOS jobs.
// Rescale the old suites and fallback estimates by their share of each
// former job's measured time, then rebalance across the two jobs.
const macosJobFileDurations = new Map([
  ["agent-setup.test.mjs", 1200],
  ["agy-implementer.test.mjs", 1700],
  ["approach-convergence.test.mjs", 600],
  ["bounded-worker.test.mjs", 1900],
  ["change-guard.test.mjs", 1400],
  ["check-candidate.test.mjs", 1200],
  ["ci-supply-chain.test.mjs", 5800],
  ["claude-packaging.test.mjs", 5500],
  ["delivery-operations.test.mjs", 15200],
  ["delivery-preflight.test.mjs", 2700],
  ["delivery-runtime.test.mjs", 94300],
  ["delivery-status.test.mjs", 600],
  ["documentation.test.mjs", 2100],
  ["evidence-retention.test.mjs", 1600],
  ["executable-specs-and-tdd.test.mjs", 500],
  ["external-verification.test.mjs", 2300],
  ["gate-capture.test.mjs", 9200],
  ["generator-safety.test.mjs", 300],
  ["git-environment.test.mjs", 5100],
  ["herdr-lifecycle-watch.test.mjs", 500],
  ["herdr-pane-state.test.mjs", 1700],
  ["herdr-selection.test.mjs", 3200],
  ["implementer-claims.test.mjs", 1100],
  ["implementer-observations.test.mjs", 600],
  ["implementer-runtime.test.mjs", 92600],
  ["implementer-sandbox.test.mjs", 1600],
  ["intent-driven-adr.test.mjs", 5400],
  ["item55-finish-credits.test.mjs", 300],
  ["item55-pr-fix-lineage.test.mjs", 135800],
  ["item55-review-concurrency.test.mjs", 600],
  ["local-profile-installation.test.mjs", 26000],
  ["low-touch-delivery.test.mjs", 31000],
  ["low-touch-review.test.mjs", 3600],
  ["native-installation.test.mjs", 500],
  ["native-test-scheduling.test.mjs", 2000],
  ["openspec-delivery.test.mjs", 2600],
  ["openspec-integration.test.mjs", 14200],
  ["openspec-metadata.test.mjs", 7400],
  ["openspec-naming.test.mjs", 4500],
  ["openspec-orchestration-core.test.mjs", 300],
  ["openspec-policy.test.mjs", 600],
  ["openspec-references.test.mjs", 300],
  ["openspec-routing.test.mjs", 900],
  ["openspec-worker-continuation.test.mjs", 600],
  ["openspec-workspace.test.mjs", 8000],
  ["operator-workflow.test.mjs", 21000],
  ["orca-environment-support.test.mjs", 4100],
  ["orchestration-corrections.test.mjs", 300],
  ["pages-parity.test.mjs", 600],
  ["planning-boundary.test.mjs", 1000],
  ["pr-watch-snapshot.test.mjs", 4700],
  ["pr-watch.test.mjs", 600],
  ["protected-finish.test.mjs", 49100],
  ["publishing.test.mjs", 1100],
  ["record-io-containment.test.mjs", 800],
  ["release-notes.test.mjs", 1000],
  ["review-candidate.test.mjs", 8300],
  ["review-direct.test.mjs", 128400],
  ["review-git-safety.test.mjs", 3000],
  ["review-incremental.test.mjs", 44000],
  ["run-implementer.test.mjs", 600],
  ["run-readonly-review.test.mjs", 3700],
  ["skills.test.mjs", 300],
  ["terminal-adapters.test.mjs", 2500],
  ["test-shard.test.mjs", 2400],
  ["well-known-skills.test.mjs", 400],
  ["wiki-bootstrap-installers.test.mjs", 2100],
  ["worker-handoff.test.mjs", 2000],
  ["workflow-hardening.test.mjs", 600],
  ["worktree-lifecycle.test.mjs", 3400],
  ["xdg-records.test.mjs", 1100],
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
