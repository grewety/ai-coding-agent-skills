---
metadata_version: 1
artifact: design
change: check-candidate-headroom-extraction-and-conflation-parity-01m9fc42gz33sejacptrk3say4
---

## Semantic lint

Move parsing and rules into a dependency-free module. The candidate gate
imports and re-exports the same function so existing callers retain function
identity, results, and diagnostics.

Match `uncertain` with `absent` or `missing` in either order. Both slash and
`or` separators use the same whitespace rules in each direction. Reject a
conflated replacement requirement when its predecessor preserved a distinct
uncertain outcome and the replacement has lost that safeguard. Preserve
acceptance when a separate clause in the replacement still handles uncertain
reads fail-closed.

## Verification measurements

At base `852d367b38d2989aea5ebc0d25ed7a3d354f80b9`,
`scripts/check-candidate.mjs` was 48,789 bytes. After extraction it is
45,724 bytes, which leaves 3,776 bytes before the 49,500-byte warning
threshold. The standalone module is 3,200 bytes.

A focused Windows run on Node 26.13.0 replayed 73 comparable archived modified
deltas in 14.7 ms of pure lint time and reported zero false positives. The
test sums only the lint calls, excluding filesystem reads and replay input
preparation, and requires the aggregate to stay below 500 ms.
