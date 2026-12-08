---
metadata_version: 1
artifact: design
change: ci-per-file-timing-telemetry-and-shard-tail-closure-01m9ahkv8sc80g2765mjyrr448
---

## Decisions

Explicit shard runs collect wall time from their isolated fixture processes. For a split file, measure the span from the first process start to the last process exit. This includes any wait between its fragments and avoids double-counting concurrent execution. On Linux, timing mode gives each file its own wrapper while keeping fixture isolation and the existing per-file splits. The summary uses a stable filename order and milliseconds. An interrupted process with no complete measurement yields a null value for its file.

Keep platform job estimates in `scripts/shard-weights.json` and internal fixture splits in `tests/fixture-shards.json`. Begin with a half adjustment toward the ratio of each Wave 23 job's observed duration to its platform mean. Round to 100 milliseconds and keep the 100-millisecond floor. Separate leading suites in the slow jobs and tune the macOS heavy-suite estimates to retain those separations and balanced estimated loads. Treat the results as estimates because the job totals include setup, overlap and runner variance. Compare hosted timings before crediting the 4m30s target.

Use successful individual projections for cumulative checks. Resolve explicit relative guide references from the guide and retain root-relative repository test references. Reuse the JavaScript lexer for matrix assertions so strings and comments preserve token boundaries. Keep expired host OAuth fail-closed and report the same fixed refresh command regardless of credential contents.

## Verification

Run the three focused test files, strict OpenSpec validation, metadata validation with an issue requirement, and the candidate gate against `origin/main`. Check the three affected specs before and after projection against the 37,000-byte budget and verify the clean local commit before handing it to the Supervisor.
