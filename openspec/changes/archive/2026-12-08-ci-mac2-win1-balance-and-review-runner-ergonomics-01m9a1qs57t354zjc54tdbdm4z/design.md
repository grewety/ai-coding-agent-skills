---
metadata_version: 1
artifact: design
change: ci-mac2-win1-balance-and-review-runner-ergonomics-01m9a1qs57t354zjc54tdbdm4z
---

## Context

The supplied PR #313 test-step totals were 242 and 544 seconds on macOS and 512, 243, 193 and 257 seconds on Windows. The available TAP excerpts cover only parts of the jobs.

## Decisions

- Rescale macOS estimates per former job using the existing suite weights. For Windows, allocate 65% of each former job's time by prior suite weights and 35% evenly. Keep the existing deterministic least-loaded partitioner and whole-file inventory.
- Reuse the Claude adapter and native process supervisor for Windows host OAuth. Select plan mode, limit tools to read-only inspection, and send the committed patch via stdin so the reviewer can inspect changes without a shell. Keep authentication in the client environment, settings isolated and the existing pre/post checkout checks in the shared path.
- Require the existing verdict schema and exact candidate identity in every format. An approval may contain zero or more low-severity findings.
- Publish the first reservation synchronously in the regression test and open a fresh journal instance only after publication completes.

## Verification

The relative loads are about 393 seconds per macOS shard and 301 seconds per Windows shard under the calibrated weights. The macOS baseline totals sum to more than two six-minute slots. Reaching the hosted target depends on reducing contention or idle time as well as redistributing work. Compare comparable hosted job timings before crediting the six-minute target.
