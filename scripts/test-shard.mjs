import path from "node:path";
import { fileURLToPath } from "node:url";
import { discoverTestFiles, estimateTestFileDuration, runTestFiles } from "../tests/test-shards.mjs";

// Wave 21 PRs #322 and #323 report concurrent fixture timings. Average
// each file's share of its former job across the two runs, then normalize
// the shares to the latest run's elapsed test step. Unattributed files
// receive a 100 ms floor, and measured local split proportions apportion
// the original suites. These weights estimate relative test load.
const windowsJobFileDurations = new Map([
  ["agent-setup.test.mjs", 8300],
  ["agy-implementer.test.mjs", 100],
  ["approach-convergence.test.mjs", 100],
  ["bounded-worker.test.mjs", 100],
  ["change-guard.test.mjs", 100],
  ["check-candidate.test.mjs", 4600],
  ["ci-supply-chain.test.mjs", 2000],
  ["claude-packaging.test.mjs", 13500],
  ["delivery-operations-briefs.test.mjs", 123900],
  ["delivery-operations-supervisor.test.mjs", 77800],
  ["delivery-operations.test.mjs", 42500],
  ["delivery-preflight.test.mjs", 11200],
  ["delivery-runtime.test.mjs", 81500],
  ["delivery-status.test.mjs", 100],
  ["documentation.test.mjs", 17900],
  ["evidence-retention.test.mjs", 1900],
  ["executable-specs-and-tdd.test.mjs", 400],
  ["external-verification.test.mjs", 2200],
  ["gate-capture.test.mjs", 17500],
  ["generator-safety.test.mjs", 100],
  ["git-environment.test.mjs", 2800],
  ["herdr-lifecycle-watch.test.mjs", 100],
  ["herdr-pane-state.test.mjs", 200],
  ["herdr-selection.test.mjs", 600],
  ["implementer-claims.test.mjs", 1300],
  ["implementer-observations.test.mjs", 100],
  ["implementer-runtime.test.mjs", 10300],
  ["implementer-sandbox.test.mjs", 1100],
  ["intent-driven-adr.test.mjs", 18200],
  ["item55-finish-credits.test.mjs", 100],
  ["item55-pr-fix-lineage-goal-first.test.mjs", 100200],
  ["item55-pr-fix-lineage-task-guided.test.mjs", 157200],
  ["item55-review-concurrency.test.mjs", 100],
  ["local-profile-installation.test.mjs", 5500],
  ["low-touch-delivery.test.mjs", 108000],
  ["low-touch-review.test.mjs", 7700],
  ["native-installation.test.mjs", 2700],
  ["native-test-scheduling.test.mjs", 100],
  ["openspec-delivery.test.mjs", 4800],
  ["openspec-integration.test.mjs", 99400],
  ["openspec-metadata.test.mjs", 6300],
  ["openspec-naming.test.mjs", 1500],
  ["openspec-orchestration-core.test.mjs", 100],
  ["openspec-policy.test.mjs", 100],
  ["openspec-references.test.mjs", 100],
  ["openspec-routing.test.mjs", 1000],
  ["openspec-worker-continuation.test.mjs", 100],
  ["openspec-workspace.test.mjs", 11900],
  ["operator-workflow.test.mjs", 84800],
  ["orca-environment-support.test.mjs", 100],
  ["orchestration-corrections.test.mjs", 100],
  ["pages-parity.test.mjs", 100],
  ["planning-boundary.test.mjs", 5600],
  ["pr-watch-snapshot.test.mjs", 100],
  ["pr-watch.test.mjs", 100],
  ["protected-finish.test.mjs", 121100],
  ["publishing.test.mjs", 1800],
  ["record-io-containment.test.mjs", 100],
  ["release-notes.test.mjs", 2000],
  ["review-candidate.test.mjs", 18800],
  ["review-direct-receipts.test.mjs", 49600],
  ["review-direct-runtime.test.mjs", 71700],
  ["review-git-safety.test.mjs", 11600],
  ["review-incremental.test.mjs", 77400],
  ["run-implementer.test.mjs", 900],
  ["run-readonly-review.test.mjs", 30800],
  ["skills.test.mjs", 100],
  ["terminal-adapters.test.mjs", 100],
  ["test-shard.test.mjs", 300],
  ["well-known-skills.test.mjs", 400],
  ["wiki-bootstrap-installers.test.mjs", 12400],
  ["worker-handoff.test.mjs", 900],
  ["workflow-hardening.test.mjs", 100],
  ["worktree-lifecycle.test.mjs", 4800],
  ["xdg-records.test.mjs", 100],
]);

// Use the same calibration with the macOS measurements.
const macosJobFileDurations = new Map([
  ["agent-setup.test.mjs", 200],
  ["agy-implementer.test.mjs", 100],
  ["approach-convergence.test.mjs", 100],
  ["bounded-worker.test.mjs", 100],
  ["change-guard.test.mjs", 100],
  ["check-candidate.test.mjs", 1100],
  ["ci-supply-chain.test.mjs", 500],
  ["claude-packaging.test.mjs", 4400],
  ["delivery-operations-briefs.test.mjs", 24200],
  ["delivery-operations-supervisor.test.mjs", 27800],
  ["delivery-operations.test.mjs", 12000],
  ["delivery-preflight.test.mjs", 4000],
  ["delivery-runtime.test.mjs", 40000],
  ["delivery-status.test.mjs", 100],
  ["documentation.test.mjs", 5500],
  ["evidence-retention.test.mjs", 600],
  ["executable-specs-and-tdd.test.mjs", 200],
  ["external-verification.test.mjs", 900],
  ["gate-capture.test.mjs", 5900],
  ["generator-safety.test.mjs", 100],
  ["git-environment.test.mjs", 1200],
  ["herdr-lifecycle-watch.test.mjs", 100],
  ["herdr-pane-state.test.mjs", 100],
  ["herdr-selection.test.mjs", 500],
  ["implementer-claims.test.mjs", 500],
  ["implementer-observations.test.mjs", 100],
  ["implementer-runtime.test.mjs", 700],
  ["implementer-sandbox.test.mjs", 300],
  ["intent-driven-adr.test.mjs", 11600],
  ["item55-finish-credits.test.mjs", 100],
  ["item55-pr-fix-lineage-goal-first.test.mjs", 56400],
  ["item55-pr-fix-lineage-task-guided.test.mjs", 88500],
  ["item55-review-concurrency.test.mjs", 100],
  ["local-profile-installation.test.mjs", 3400],
  ["low-touch-delivery.test.mjs", 53500],
  ["low-touch-review.test.mjs", 2100],
  ["native-installation.test.mjs", 1100],
  ["native-test-scheduling.test.mjs", 100],
  ["openspec-delivery.test.mjs", 2100],
  ["openspec-integration.test.mjs", 15500],
  ["openspec-metadata.test.mjs", 1900],
  ["openspec-naming.test.mjs", 1200],
  ["openspec-orchestration-core.test.mjs", 100],
  ["openspec-policy.test.mjs", 100],
  ["openspec-references.test.mjs", 100],
  ["openspec-routing.test.mjs", 400],
  ["openspec-worker-continuation.test.mjs", 100],
  ["openspec-workspace.test.mjs", 5000],
  ["operator-workflow.test.mjs", 40000],
  ["orca-environment-support.test.mjs", 100],
  ["orchestration-corrections.test.mjs", 100],
  ["pages-parity.test.mjs", 100],
  ["planning-boundary.test.mjs", 1900],
  ["pr-watch-snapshot.test.mjs", 100],
  ["pr-watch.test.mjs", 100],
  ["protected-finish.test.mjs", 61800],
  ["publishing.test.mjs", 300],
  ["record-io-containment.test.mjs", 100],
  ["release-notes.test.mjs", 800],
  ["review-candidate.test.mjs", 13200],
  ["review-direct-receipts.test.mjs", 39600],
  ["review-direct-runtime.test.mjs", 57300],
  ["review-git-safety.test.mjs", 5800],
  ["review-incremental.test.mjs", 45600],
  ["run-implementer.test.mjs", 300],
  ["run-readonly-review.test.mjs", 12200],
  ["skills.test.mjs", 100],
  ["terminal-adapters.test.mjs", 100],
  ["test-shard.test.mjs", 200],
  ["well-known-skills.test.mjs", 200],
  ["wiki-bootstrap-installers.test.mjs", 7800],
  ["worker-handoff.test.mjs", 200],
  ["workflow-hardening.test.mjs", 100],
  ["worktree-lifecycle.test.mjs", 2300],
  ["xdg-records.test.mjs", 6300],
]);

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
