---
metadata_version: 1
artifact: design
change: ci-macos-four-shards-and-delivery-ops-fixture-sharding-01m9c031kt7sm6w1t7g87ftn9x
---

## Decisions

- Keep whole-file, deterministic least-loaded allocation at the CI matrix level. Apply the existing macOS hotspot rules to four shards and place Briefs and Supervisor in different jobs. Retain the two-shard rules for replay.
- The calibrated four-shard summed loads are 453,500, 453,400, 453,400 and 453,400 ms. The two-lane whole-file model peaks at 226,800 ms. Guard the ratio at 1.01 and each modeled job below 240 seconds. Measure the hosted change separately using comparable runners.
- Use the fixture runner's existing registration pass after each suite import. It registers one deterministic subset in each native sharded process and passes registrations directly to Node in standalone execution. Supervisor's shared Wave-Train registrations use the same path.

## Verification

Run the targeted scheduler, candidate, supply-chain and workflow-hardening suites. Compare the standalone test identities and dispositions with a runner invocation limited to the two split suites. Run strict OpenSpec validation, issue-required metadata validation and the candidate gate against the brief's base SHA.
