import path from "node:path";
import { fileURLToPath } from "node:url";
import { discoverTestFiles, estimateTestFileDuration, runTestFiles } from "../tests/test-shards.mjs";

// Wave 16 Windows jobs took 40–54, 355–475, 476–703 and 348–505 seconds.
// Use those ranges to adjust the previous job's proportional file costs,
// allowing for common setup and build time. The fast first job bounds
// low-touch review, and incremental review accounts for most of job four.
// These weights estimate CI load. The fixture scheduler has separate weights.
const windowsJobFileDurations = new Map([
  ["agent-setup.test.mjs", 65600],
  ["agy-implementer.test.mjs", 5800],
  ["approach-convergence.test.mjs", 800],
  ["bounded-worker.test.mjs", 1200],
  ["change-guard.test.mjs", 700],
  ["check-candidate.test.mjs", 2500],
  ["ci-supply-chain.test.mjs", 2200],
  ["claude-packaging.test.mjs", 19800],
  ["delivery-operations.test.mjs", 51000],
  ["delivery-preflight.test.mjs", 4100],
  ["delivery-runtime.test.mjs", 134400],
  ["delivery-status.test.mjs", 200],
  ["documentation.test.mjs", 6800],
  ["evidence-retention.test.mjs", 2600],
  ["executable-specs-and-tdd.test.mjs", 400],
  ["external-verification.test.mjs", 7500],
  ["gate-capture.test.mjs", 13800],
  ["generator-safety.test.mjs", 200],
  ["git-environment.test.mjs", 7600],
  ["herdr-lifecycle-watch.test.mjs", 1700],
  ["herdr-pane-state.test.mjs", 1100],
  ["herdr-selection.test.mjs", 3500],
  ["implementer-claims.test.mjs", 900],
  ["implementer-observations.test.mjs", 500],
  ["implementer-runtime.test.mjs", 237800],
  ["implementer-sandbox.test.mjs", 1400],
  ["intent-driven-adr.test.mjs", 5000],
  ["item55-finish-credits.test.mjs", 1100],
  ["item55-pr-fix-lineage.test.mjs", 47400],
  ["item55-review-concurrency.test.mjs", 600],
  ["local-profile-installation.test.mjs", 17700],
  ["low-touch-delivery.test.mjs", 42500],
  ["low-touch-review.test.mjs", 25000],
  ["native-installation.test.mjs", 2200],
  ["native-test-scheduling.test.mjs", 700],
  ["openspec-delivery.test.mjs", 5400],
  ["openspec-integration.test.mjs", 18600],
  ["openspec-metadata.test.mjs", 8100],
  ["openspec-naming.test.mjs", 1800],
  ["openspec-orchestration-core.test.mjs", 500],
  ["openspec-policy.test.mjs", 400],
  ["openspec-references.test.mjs", 800],
  ["openspec-routing.test.mjs", 1100],
  ["openspec-worker-continuation.test.mjs", 600],
  ["openspec-workspace.test.mjs", 3300],
  ["operator-workflow.test.mjs", 38300],
  ["orca-environment-support.test.mjs", 4700],
  ["orchestration-corrections.test.mjs", 400],
  ["pages-parity.test.mjs", 700],
  ["planning-boundary.test.mjs", 1700],
  ["pr-watch-snapshot.test.mjs", 600],
  ["pr-watch.test.mjs", 1200],
  ["protected-finish.test.mjs", 52200],
  ["publishing.test.mjs", 1600],
  ["release-notes.test.mjs", 400],
  ["review-candidate.test.mjs", 5400],
  ["review-direct.test.mjs", 219800],
  ["review-git-safety.test.mjs", 10700],
  ["review-incremental.test.mjs", 270000],
  ["run-implementer.test.mjs", 1600],
  ["run-readonly-review.test.mjs", 2600],
  ["skills.test.mjs", 800],
  ["terminal-adapters.test.mjs", 9200],
  ["test-shard.test.mjs", 900],
  ["well-known-skills.test.mjs", 1200],
  ["wiki-bootstrap-installers.test.mjs", 3800],
  ["worker-handoff.test.mjs", 2200],
  ["workflow-hardening.test.mjs", 800],
  ["worktree-lifecycle.test.mjs", 1700],
  ["xdg-records.test.mjs", 3500],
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
