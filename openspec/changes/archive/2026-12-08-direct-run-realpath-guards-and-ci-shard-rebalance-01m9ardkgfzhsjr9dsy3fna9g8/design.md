---
metadata_version: 1
artifact: design
change: direct-run-realpath-guards-and-ci-shard-rebalance-01m9ardkgfzhsjr9dsy3fna9g8
---

## Decisions

Use native realpath comparison in the five entrypoints on all supported Node versions. The same check handles a symlink or junction and normalizes Windows path spelling. Unresolvable argv paths leave imports inert. Preserve existing CLI exit codes and shared script bytes.

Resolve the archive helper's YAML dependency through normal Node resolution before the first mutation. If resolution fails, direct the caller to install dependencies locally or create a worktree with linked dependencies. Help remains available in either case.

Use the midpoints of the Wave 25 per-file duration ranges from runs `48051278185` and `48053480759`. Retain Wave 24 estimates where Wave 25 timings are unavailable in the phase brief. Keep the existing longest-processing-time scheduler, native matrix and coverage. The observed Windows briefs estimate raises the individual cap to 282 seconds. On macOS, separating incremental review from low-touch delivery and briefs conflicts with the previous three-shard constraints. Allow delivery runtime and Task-Guided PR-fix lineage to share a macOS job and retain the other separations. The weights estimate concurrent fixture load. The wall-clock target still requires comparable hosted measurements.

Restore the three fail-closed qualifiers and scenario spacing in the integration delta. Compress repeated prose while retaining the requirements and acceptance cases. Verify projected UTF-8 bytes before committing.

## Verification

Run the brief's package identity, isolated import and byte checks, focused Node tests, distribution build, strict OpenSpec validators and candidate gate against `origin/main`.
