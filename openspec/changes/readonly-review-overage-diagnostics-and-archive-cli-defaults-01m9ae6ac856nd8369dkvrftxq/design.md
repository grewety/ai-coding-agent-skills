---
metadata_version: 1
artifact: design
change: readonly-review-overage-diagnostics-and-archive-cli-defaults-01m9ae6ac856nd8369dkvrftxq
---

## Context

The review runner already requires a successful terminal event and exact-candidate verdict. The local gate compares each archive projection with the size cap and checks native CI assertions without executing the suites.

## Decisions

- Accept rejected rate-limit events only with both explicit allowed-overage flags. Build diagnostics from allowlisted protocol values and booleans to avoid printing transcript payloads.
- Resolve omitted archive `--repo` from the process working directory and retain checkout root validation.
- Apply active deltas both individually and in sorted change order in memory. Report combined bounds using the same thresholds.
- Check repository test paths in root guides and top-level docs. Match multiline matrix assertions and attribute invalid shard coverage to the CI workflow.
