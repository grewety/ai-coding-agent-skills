---
metadata_version: 1
artifact: design
change: fixture-parity-worker-count-and-minimum-check-01m9hh8716aan019t1wtkrmaf0
---

## Worker count

Keep a table of fixed counts matching the nine worker-sum assertions in
`tests/test-shard.test.mjs`. Compare each listed suite's worker-array length
with its fixed count before importing suites. Synthetic suites outside the
table use their configured worker counts.

## Fixture minimum

Reuse the registration set collected in the existing bounded subprocess.
After checking duplicates and recorded durations, require at least one more
registered fixture than workers for each suite covered by worker-sum parity.
Keep the existing legacy and integration-suite exemptions and test body
suppression. The check uses the existing manifests and Node APIs.

## Verification

Exercise same-sum worker count drift, fixture counts equal to and below the
worker count, valid synthetic suites, and existing registration diagnostics.
Run the scoped tests, strict OpenSpec and metadata validation, the distribution
build, and the candidate gate. Confirm the fixture check completes in less
than two seconds on Windows.
