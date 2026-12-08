import path from "node:path";
import { fileURLToPath } from "node:url";
import { discoverTestFiles, estimateTestFileDuration, runTestFiles } from "../tests/test-shards.mjs";

// Wave 20 PRs #317/#318 Windows test steps (seconds): 487/288/180/267
// and 637/494/153/402. For each former job, allocate 65% of the slower
// observed step by prior relative weights and 35% evenly for shared work.
// Split the former delivery-operations weight by local Windows test time:
// 199.2s for briefs, 229.2s for Supervisor and 123.7s for wiki runtime.
// These assignment weights are not hosted wall-clock predictions.
const windowsJobFileDurations = new Map([
  ["agent-setup.test.mjs", 30600],
  ["agy-implementer.test.mjs", 25500],
  ["approach-convergence.test.mjs", 7400],
  ["bounded-worker.test.mjs", 11500],
  ["change-guard.test.mjs", 11400],
  ["check-candidate.test.mjs", 5800],
  ["ci-supply-chain.test.mjs", 15400],
  ["claude-packaging.test.mjs", 6300],
  ["delivery-operations-briefs.test.mjs", 130700],
  ["delivery-operations-supervisor.test.mjs", 150500],
  ["delivery-operations.test.mjs", 81200],
  ["delivery-preflight.test.mjs", 18400],
  ["delivery-runtime.test.mjs", 67100],
  ["delivery-status.test.mjs", 4600],
  ["documentation.test.mjs", 17500],
  ["evidence-retention.test.mjs", 20800],
  ["executable-specs-and-tdd.test.mjs", 12600],
  ["external-verification.test.mjs", 14800],
  ["gate-capture.test.mjs", 6800],
  ["generator-safety.test.mjs", 14200],
  ["git-environment.test.mjs", 18400],
  ["herdr-lifecycle-watch.test.mjs", 10200],
  ["herdr-pane-state.test.mjs", 14100],
  ["herdr-selection.test.mjs", 5200],
  ["implementer-claims.test.mjs", 14400],
  ["implementer-observations.test.mjs", 5200],
  ["implementer-runtime.test.mjs", 21000],
  ["implementer-sandbox.test.mjs", 7900],
  ["intent-driven-adr.test.mjs", 30000],
  ["item55-finish-credits.test.mjs", 27400],
  ["item55-pr-fix-lineage.test.mjs", 105500],
  ["item55-review-concurrency.test.mjs", 20300],
  ["local-profile-installation.test.mjs", 8900],
  ["low-touch-delivery.test.mjs", 39400],
  ["low-touch-review.test.mjs", 10000],
  ["native-installation.test.mjs", 4800],
  ["native-test-scheduling.test.mjs", 16500],
  ["openspec-delivery.test.mjs", 14000],
  ["openspec-integration.test.mjs", 26700],
  ["openspec-metadata.test.mjs", 13300],
  ["openspec-naming.test.mjs", 12200],
  ["openspec-orchestration-core.test.mjs", 11500],
  ["openspec-policy.test.mjs", 25400],
  ["openspec-references.test.mjs", 5100],
  ["openspec-routing.test.mjs", 7500],
  ["openspec-worker-continuation.test.mjs", 4600],
  ["openspec-workspace.test.mjs", 14800],
  ["operator-workflow.test.mjs", 32100],
  ["orca-environment-support.test.mjs", 10400],
  ["orchestration-corrections.test.mjs", 7400],
  ["pages-parity.test.mjs", 12600],
  ["planning-boundary.test.mjs", 27700],
  ["pr-watch-snapshot.test.mjs", 14200],
  ["pr-watch.test.mjs", 27300],
  ["protected-finish.test.mjs", 60200],
  ["publishing.test.mjs", 17100],
  ["record-io-containment.test.mjs", 11400],
  ["release-notes.test.mjs", 25900],
  ["review-candidate.test.mjs", 13200],
  ["review-direct.test.mjs", 56700],
  ["review-git-safety.test.mjs", 30200],
  ["review-incremental.test.mjs", 27300],
  ["run-implementer.test.mjs", 5300],
  ["run-readonly-review.test.mjs", 22200],
  ["skills.test.mjs", 20200],
  ["terminal-adapters.test.mjs", 28100],
  ["test-shard.test.mjs", 5200],
  ["well-known-skills.test.mjs", 27400],
  ["wiki-bootstrap-installers.test.mjs", 15800],
  ["worker-handoff.test.mjs", 11800],
  ["workflow-hardening.test.mjs", 10200],
  ["worktree-lifecycle.test.mjs", 29200],
  ["xdg-records.test.mjs", 16500],
]);

// Wave 20 PRs #317/#318 macOS test steps (seconds): 345/398 and 386/408.
// Apply the same former-job calibration and local split proportions.
const macosJobFileDurations = new Map([
  ["agent-setup.test.mjs", 4600],
  ["agy-implementer.test.mjs", 5100],
  ["approach-convergence.test.mjs", 4200],
  ["bounded-worker.test.mjs", 5100],
  ["change-guard.test.mjs", 4800],
  ["check-candidate.test.mjs", 4800],
  ["ci-supply-chain.test.mjs", 7900],
  ["claude-packaging.test.mjs", 7400],
  ["delivery-operations-briefs.test.mjs", 5100],
  ["delivery-operations-supervisor.test.mjs", 5900],
  ["delivery-operations.test.mjs", 3200],
  ["delivery-preflight.test.mjs", 5800],
  ["delivery-runtime.test.mjs", 67600],
  ["delivery-status.test.mjs", 4200],
  ["documentation.test.mjs", 5200],
  ["evidence-retention.test.mjs", 4900],
  ["executable-specs-and-tdd.test.mjs", 4300],
  ["external-verification.test.mjs", 5500],
  ["gate-capture.test.mjs", 9700],
  ["generator-safety.test.mjs", 4200],
  ["git-environment.test.mjs", 7100],
  ["herdr-lifecycle-watch.test.mjs", 4200],
  ["herdr-pane-state.test.mjs", 5100],
  ["herdr-selection.test.mjs", 6100],
  ["implementer-claims.test.mjs", 4600],
  ["implementer-observations.test.mjs", 4400],
  ["implementer-runtime.test.mjs", 63000],
  ["implementer-sandbox.test.mjs", 5000],
  ["intent-driven-adr.test.mjs", 7600],
  ["item55-finish-credits.test.mjs", 4200],
  ["item55-pr-fix-lineage.test.mjs", 90600],
  ["item55-review-concurrency.test.mjs", 4200],
  ["local-profile-installation.test.mjs", 20500],
  ["low-touch-delivery.test.mjs", 24900],
  ["low-touch-review.test.mjs", 6400],
  ["native-installation.test.mjs", 4300],
  ["native-test-scheduling.test.mjs", 5100],
  ["openspec-delivery.test.mjs", 5500],
  ["openspec-integration.test.mjs", 13500],
  ["openspec-metadata.test.mjs", 8600],
  ["openspec-naming.test.mjs", 6700],
  ["openspec-orchestration-core.test.mjs", 4100],
  ["openspec-policy.test.mjs", 4400],
  ["openspec-references.test.mjs", 4200],
  ["openspec-routing.test.mjs", 4600],
  ["openspec-worker-continuation.test.mjs", 4200],
  ["openspec-workspace.test.mjs", 9400],
  ["operator-workflow.test.mjs", 17300],
  ["orca-environment-support.test.mjs", 6700],
  ["orchestration-corrections.test.mjs", 4100],
  ["pages-parity.test.mjs", 4400],
  ["planning-boundary.test.mjs", 4600],
  ["pr-watch-snapshot.test.mjs", 7100],
  ["pr-watch.test.mjs", 4200],
  ["protected-finish.test.mjs", 37100],
  ["publishing.test.mjs", 4700],
  ["record-io-containment.test.mjs", 4500],
  ["release-notes.test.mjs", 4500],
  ["review-candidate.test.mjs", 9200],
  ["review-direct.test.mjs", 90600],
  ["review-git-safety.test.mjs", 5800],
  ["review-incremental.test.mjs", 32000],
  ["run-implementer.test.mjs", 4400],
  ["run-readonly-review.test.mjs", 6200],
  ["skills.test.mjs", 4200],
  ["terminal-adapters.test.mjs", 5700],
  ["test-shard.test.mjs", 5400],
  ["well-known-skills.test.mjs", 4100],
  ["wiki-bootstrap-installers.test.mjs", 5400],
  ["worker-handoff.test.mjs", 5300],
  ["workflow-hardening.test.mjs", 4200],
  ["worktree-lifecycle.test.mjs", 6000],
  ["xdg-records.test.mjs", 4600],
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
