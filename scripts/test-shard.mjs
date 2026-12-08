import path from "node:path";
import { fileURLToPath } from "node:url";
import { discoverTestFiles, estimateTestFileDuration, runTestFiles } from "../tests/test-shards.mjs";

// Wave 18 Windows test steps from PRs #306 and #308. Allocate each old shard's
// elapsed time by its suites' TAP durations, with a floor from the prior weights
// for fixtures lacking a matched title, then normalize to the prior Windows total.
// These are relative assignment weights. The fixture scheduler uses its own weights.
const windowsJobFileDurations = new Map([
  ["agent-setup.test.mjs", 5600],
  ["agy-implementer.test.mjs", 700],
  ["approach-convergence.test.mjs", 400],
  ["bounded-worker.test.mjs", 500],
  ["change-guard.test.mjs", 300],
  ["check-candidate.test.mjs", 3900],
  ["ci-supply-chain.test.mjs", 2800],
  ["claude-packaging.test.mjs", 6600],
  ["delivery-operations.test.mjs", 248900],
  ["delivery-preflight.test.mjs", 8800],
  ["delivery-runtime.test.mjs", 134500],
  ["delivery-status.test.mjs", 500],
  ["documentation.test.mjs", 13300],
  ["evidence-retention.test.mjs", 900],
  ["executable-specs-and-tdd.test.mjs", 400],
  ["external-verification.test.mjs", 1700],
  ["gate-capture.test.mjs", 16400],
  ["generator-safety.test.mjs", 400],
  ["git-environment.test.mjs", 2700],
  ["herdr-lifecycle-watch.test.mjs", 300],
  ["herdr-pane-state.test.mjs", 300],
  ["herdr-selection.test.mjs", 700],
  ["implementer-claims.test.mjs", 900],
  ["implementer-observations.test.mjs", 500],
  ["implementer-runtime.test.mjs", 13700],
  ["implementer-sandbox.test.mjs", 1600],
  ["intent-driven-adr.test.mjs", 33000],
  ["item55-finish-credits.test.mjs", 500],
  ["item55-pr-fix-lineage.test.mjs", 189600],
  ["item55-review-concurrency.test.mjs", 400],
  ["local-profile-installation.test.mjs", 4600],
  ["low-touch-delivery.test.mjs", 94200],
  ["low-touch-review.test.mjs", 7500],
  ["native-installation.test.mjs", 2000],
  ["native-test-scheduling.test.mjs", 500],
  ["openspec-delivery.test.mjs", 3900],
  ["openspec-integration.test.mjs", 52200],
  ["openspec-metadata.test.mjs", 4900],
  ["openspec-naming.test.mjs", 2300],
  ["openspec-orchestration-core.test.mjs", 400],
  ["openspec-policy.test.mjs", 500],
  ["openspec-references.test.mjs", 300],
  ["openspec-routing.test.mjs", 600],
  ["openspec-worker-continuation.test.mjs", 400],
  ["openspec-workspace.test.mjs", 8800],
  ["operator-workflow.test.mjs", 144500],
  ["orca-environment-support.test.mjs", 1000],
  ["orchestration-corrections.test.mjs", 300],
  ["pages-parity.test.mjs", 300],
  ["planning-boundary.test.mjs", 5100],
  ["pr-watch-snapshot.test.mjs", 500],
  ["pr-watch.test.mjs", 300],
  ["protected-finish.test.mjs", 160800],
  ["publishing.test.mjs", 1100],
  ["record-io-containment.test.mjs", 300],
  ["release-notes.test.mjs", 1600],
  ["review-candidate.test.mjs", 16100],
  ["review-direct.test.mjs", 88400],
  ["review-git-safety.test.mjs", 10100],
  ["review-incremental.test.mjs", 38800],
  ["run-implementer.test.mjs", 1100],
  ["run-readonly-review.test.mjs", 26200],
  ["skills.test.mjs", 300],
  ["terminal-adapters.test.mjs", 1500],
  ["test-shard.test.mjs", 400],
  ["well-known-skills.test.mjs", 500],
  ["wiki-bootstrap-installers.test.mjs", 11200],
  ["worker-handoff.test.mjs", 1100],
  ["workflow-hardening.test.mjs", 300],
  ["worktree-lifecycle.test.mjs", 8200],
  ["xdg-records.test.mjs", 400],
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
