---
metadata_version: 1
artifact: design
change: test-shard-test-headroom-relief-and-check-candidate-polish-01m9k1226wj210f9y8j38nd46m
---

## Approach

Share local command invocation and group related assertion cases around their inputs and expectations. Retain the 75-file inventory, the named test cases, and the exact fingerprints for the four audited shard layouts.

## Verification

Require the shard test file to measure below 42,000 bytes. Run the four affected suites, the two strict OpenSpec checks, the distribution build, and the candidate check against the pinned base. Require the candidate report to pass fixture-duration parity with zero errors, warnings, and headroom alerts.
