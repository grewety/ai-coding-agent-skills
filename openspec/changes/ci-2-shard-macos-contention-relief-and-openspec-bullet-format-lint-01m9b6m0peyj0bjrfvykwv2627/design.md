---
metadata_version: 1
artifact: design
change: ci-2-shard-macos-contention-relief-and-openspec-bullet-format-lint-01m9b6m0peyj0bjrfvykwv2627
---
## Native scheduling

Use the existing calibrated weights and least-loaded eligible shard assignment. Keep the Windows constraints and preserve compatible macOS hotspot pairs with two shards. Assert coverage, load spread and separation of the top N weighted files for N jobs. Files without a calibrated platform weight use the fixture estimator.

The macOS weights total about 1,351 seconds, so the two-lane estimate for two jobs has a lower bound of about 338 seconds per job. Use a 340-second model bound for macOS and retain the 270-second Windows model bound. Hosted performance targets still require comparable runner evidence.

## Scenario validation

Reuse the metadata walk's artifact classification. Scan current specs and active deltas line by line, tracking backtick and tilde fence delimiters. Report the first unbulleted scenario keyword with its relative path and line number. Keep the existing metadata checks for archived artifacts and skip their scenario syntax.

Keep the current spec and its delta aligned so archive projection preserves the same requirement. The targeted tests and strict validators verify the local behavior. Candidate JSON verifies matrix parity, script sinks, and a projected OpenSpec integration spec of at most 33,800 bytes with no headroom alerts.
