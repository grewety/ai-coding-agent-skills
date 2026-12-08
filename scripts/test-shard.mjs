import path from "node:path";
import { fileURLToPath } from "node:url";
import { discoverTestFiles, estimateTestFileDuration, runTestFiles } from "../tests/test-shards.mjs";

// Windows CI job weights in milliseconds. Wave 15's four jobs took about
// 574, 528, 342 and 173 seconds. Apportion each job total by its previous
// file weights, average with those previous weights, then round to 100 ms.
// Blending limits the influence of a single run's job overhead and contention.
// The fixture scheduler keeps its separate process-level estimates.
const windowsJobFileDurations = new Map([
  ["agent-setup.test.mjs", 47200],
  ["agy-implementer.test.mjs", 4200],
  ["approach-convergence.test.mjs", 800],
  ["bounded-worker.test.mjs", 2800],
  ["change-guard.test.mjs", 1700],
  ["check-candidate.test.mjs", 2600],
  ["ci-supply-chain.test.mjs", 5000],
  ["claude-packaging.test.mjs", 20600],
  ["delivery-operations.test.mjs", 36700],
  ["delivery-preflight.test.mjs", 9400],
  ["delivery-runtime.test.mjs", 96700],
  ["delivery-status.test.mjs", 400],
  ["documentation.test.mjs", 7100],
  ["evidence-retention.test.mjs", 5800],
  ["executable-specs-and-tdd.test.mjs", 900],
  ["external-verification.test.mjs", 7800],
  ["gate-capture.test.mjs", 14400],
  ["generator-safety.test.mjs", 500],
  ["git-environment.test.mjs", 5500],
  ["herdr-lifecycle-watch.test.mjs", 1700],
  ["herdr-pane-state.test.mjs", 1100],
  ["herdr-selection.test.mjs", 3600],
  ["implementer-claims.test.mjs", 900],
  ["implementer-observations.test.mjs", 500],
  ["implementer-runtime.test.mjs", 171100],
  ["implementer-sandbox.test.mjs", 1500],
  ["intent-driven-adr.test.mjs", 3600],
  ["item55-finish-credits.test.mjs", 800],
  ["item55-pr-fix-lineage.test.mjs", 107700],
  ["item55-review-concurrency.test.mjs", 600],
  ["local-profile-installation.test.mjs", 12700],
  ["low-touch-delivery.test.mjs", 44300],
  ["low-touch-review.test.mjs", 398700],
  ["native-installation.test.mjs", 1600],
  ["native-test-scheduling.test.mjs", 1700],
  ["openspec-delivery.test.mjs", 3900],
  ["openspec-integration.test.mjs", 42200],
  ["openspec-metadata.test.mjs", 18400],
  ["openspec-naming.test.mjs", 4100],
  ["openspec-orchestration-core.test.mjs", 500],
  ["openspec-policy.test.mjs", 400],
  ["openspec-references.test.mjs", 600],
  ["openspec-routing.test.mjs", 2400],
  ["openspec-worker-continuation.test.mjs", 600],
  ["openspec-workspace.test.mjs", 7400],
  ["operator-workflow.test.mjs", 87000],
  ["orca-environment-support.test.mjs", 4900],
  ["orchestration-corrections.test.mjs", 800],
  ["pages-parity.test.mjs", 500],
  ["planning-boundary.test.mjs", 1200],
  ["pr-watch-snapshot.test.mjs", 1400],
  ["pr-watch.test.mjs", 1200],
  ["protected-finish.test.mjs", 54400],
  ["publishing.test.mjs", 3700],
  ["release-notes.test.mjs", 900],
  ["review-candidate.test.mjs", 5600],
  ["review-direct.test.mjs", 229000],
  ["review-git-safety.test.mjs", 7700],
  ["review-incremental.test.mjs", 102500],
  ["run-implementer.test.mjs", 1600],
  ["run-readonly-review.test.mjs", 1900],
  ["skills.test.mjs", 800],
  ["terminal-adapters.test.mjs", 6600],
  ["test-shard.test.mjs", 900],
  ["well-known-skills.test.mjs", 1200],
  ["wiki-bootstrap-installers.test.mjs", 4000],
  ["worker-handoff.test.mjs", 2300],
  ["workflow-hardening.test.mjs", 600],
  ["xdg-records.test.mjs", 2500],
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
