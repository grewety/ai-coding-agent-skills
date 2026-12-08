---
metadata_version: 1
artifact: design
change: ci-measured-shard-calibration-and-windows-flake-closure-01m9ana0whryh8aax38wwz3gaa
---

## Decisions

Use the arithmetic mean of both Wave 24 `TEST_SHARD_TIMINGS_MS` samples for each test file, rounded to the nearest 100 milliseconds. The source runs are PR #337 run `48039067160` and PR #338 run `48043005806`. Each platform has two samples for each of the 75 files. Keep the existing deterministic greedy assignment and enforce the measured hotspot separations.

Compare aggregate estimated work across shards and keep the six heaviest Windows suites on distinct shards, with delivery runtime and Task-Guided lineage on different shards. Keep the three heaviest macOS suites on distinct shards. On macOS, separating the full Wave 22 three-file cohort would conflict with the current hotspot constraints, so retain separation of Task-Guided lineage and incremental review. Retain the distinct Wave 23 cohorts. Aggregate file estimates include concurrent time. Windows shard load sums are 484.8–484.9 seconds and macOS sums are 490.6–490.7 seconds. The Windows supervisor suite alone averages 279.8 seconds and took 309.829 seconds in run `48043005806`. The 270-second hosted job target still requires comparable hosted measurement.

A timing sidecar must contain an ordered pair of finite timestamps. Keep one summary in filename order, report null for an affected file, and preserve the fixture runner's exit status. Resolve Windows shell fixtures via Git's executable directory. Use a precompiled descendant that writes its PID before waiting and retry one probe if startup misses the witness. Keep the ESRCH assertion after the observed launch. Retry recursive temporary directory cleanup for transient Windows file locks.

Allowlist Claude protocol values and render missing or unrecognized values as fixed labels. Preserve existing verdict acceptance checks. [Claude Agent SDK result fields](https://code.claude.com/docs/en/agent-sdk/typescript#sdkresultmessage)

## Verification

Run the four focused suites, strict OpenSpec validation, issue-bound metadata validation, and the candidate gate against `origin/main`. Check the specs and their archive projections against the 37,000-byte budget. Verify the clean local commit before handover.
