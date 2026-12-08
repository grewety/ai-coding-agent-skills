---
metadata_version: 1
artifact: design
change: ci-windows-shard-rebalance-and-review-cli-hardening-01m9bxsa3f00ce9pqfx0xjyepp
---

## Decisions

- Round all 75 Windows per-file durations from Wave 32 run 48178527373 to the nearest 100 ms. Keep the existing hotspot rules and deterministic least-loaded placement. Projected summed weights range from 350,600 to 351,100 ms. The two-lane estimates range from 175,300 to 249,300 ms. Hosted results require comparable runner measurements.
- Retain the macOS 1% load spread guard and increase the two-lane cap to 475 seconds. This gives the 453.5-second maximum estimate about 4.7% headroom.
- Use the resolved base commit for the review range, predecessor validation and integrity checks. Require the pinned base to remain an ancestor and continue verifying HEAD, branch, status and content before and after the review.
- Print the shared lifecycle usage for top-level or action help before resolving any checkout.

## Verification

Run the three targeted Node suites, strict OpenSpec validation, issue-required metadata validation and the candidate gate against the brief's base SHA. Require zero headroom alerts and passing matrix parity and script sink checks.
