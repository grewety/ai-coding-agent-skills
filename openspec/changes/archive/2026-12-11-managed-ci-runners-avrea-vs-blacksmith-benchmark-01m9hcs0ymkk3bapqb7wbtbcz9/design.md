---
metadata_version: 1
artifact: design
change: managed-ci-runners-avrea-vs-blacksmith-benchmark-01m9hcs0ymkk3bapqb7wbtbcz9
---

## Context

Native verification uses a single Linux job, a single macOS job, and eight
Windows jobs. Comparing providers requires the same test and build commands
with selectable Windows shard counts and diagnostics for the candidate images.

## Decisions

- A short GitHub-hosted planning job validates the three dispatch choices
  before emitting a matrix from a fixed runner-label table. The OS filter
  schedules only the selected systems. One shard runs `npm test`. Four
  and eight Windows shards use the existing disjoint shard runner.
- Use the verification workflow's action pins, Node major, checkout input,
  cache opt-out, and Git settings. Each workflow run has its own concurrency
  group. Each matrix job keeps its result if a peer fails.
- On Windows, expose Git fixture tools and probe x64 Python 3 in the runner
  tool cache, on PATH, and in standard installation directories. Apply the
  native ACL setup to the versioned tool-cache installation and scope the
  fallback ACL setup to the interpreter. Log the selected Python and the
  presence of the compiler used by the fixtures.
- Record UTC start and elapsed seconds for the three benchmark phases.
  Report a failed phase's elapsed time and exit status before stopping.
  Use the same per-file timing flag for all benchmark jobs.
- Keep Windows tool-parity probes warn-only (resetting `$global:LASTEXITCODE = 0`
  and avoiding embedded double quotes in native Python probes) so a managed
  image parity gap logs diagnostics without aborting checkout or test timings.
  Queue wait (`run.created_at` vs. job `started_at` via the GitHub Actions API),
  flake rate across repeated dispatches, and Go/No-Go recommendations are
  derived after merging and dispatching the workflow.

## Verification

Run the four scoped offline test suites, OpenSpec strict validation, the
metadata checker with issue links required, the distribution build, and the
candidate gate against `origin/main`. Provider labels come from the phase
brief. Local checks do not dispatch or qualify provider images.
