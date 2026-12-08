---
metadata_version: 1
artifact: design
change: ci-tail-shard-rebalance-and-review-worktree-longpath-headroom-01m9ae6aemefkxqvgvygrggndz
---

## Context

Wave 22 runs `48017184500` and `48020854526` provide elapsed job times and excerpts of the slowest cases. The excerpts confirm the file attribution without providing complete per-file totals. The Wave 22 planner maps the slow jobs to these leading suites.

| Former job | Elapsed in run order | Highest estimated contributors in the previous planner |
| --- | --- | --- |
| Windows 2/6 | 6m21s, 5m49s | Delivery operations briefs and Direct-CLI review runtime |
| Windows 4/6 | 6m22s, 6m16s | Low-touch delivery and delivery operations supervisor |
| macOS 1/3 | 4m02s, 5m56s | Task-Guided PR-fix lineage, incremental review and Direct-CLI review receipts |

The Windows 2/6 excerpt includes the briefs claim-race case (105.5 seconds) and the Grok runtime case (56.2 seconds) in run `48017184500`. Windows 4/6 includes the low-touch harness admission case (88.7 seconds) and the supervisor linked-wiki case (51.3 seconds). In the 5m56s macOS run, the Task-Guided forged-gate case took 67.3 seconds, the incremental citation-timeout case took 29.9 seconds, and a multi-packet receipts case took 12.6 seconds.

## Decisions

- Average each former shard's two elapsed times and divide by the platform mean. Move each prior file weight halfway toward the resulting scaled weight. Damping preserves the Wave 21 per-file and local split information under concurrent execution and run-to-run variance. Round to 100 ms and keep the 100 ms floor. Retain the inner fixture scheduling estimates.
- Separate the leading suites from each former tail in tests using the observed cohorts, independently of the scheduler's pair constraints. Retain deterministic complete coverage and the 255-second estimate ceiling. The resulting estimated test loads are 240.5–240.6 seconds on Windows and 223.7–223.8 seconds on macOS. A 4m30s hosted job includes runner overhead and can only be assessed on comparable hosted runs.
- Share Windows path conversion for the worktree client payload and native supervisor. A directory remains plain through 258 characters. At 259 characters the helpers use the drive or UNC extended-length form. Batch names, including mixed-case extensions and trailing periods or whitespace, stay plain. Keep process supervision and sandbox checks in place.
- Combine candidate review and the portable core with the worker handoff reference. Fold the packaged implementer guide into the terminal adapters reference. Update references and version pins in the reviewer and delivery packages and their bundles. Runtime inventories, shared helpers and public CLI paths are preserved.

## Verification

Run the specified Windows tests, distribution build, strict OpenSpec validation, metadata validation with issue readiness, and candidate projection and package checks. The Supervisor owns independent review.
