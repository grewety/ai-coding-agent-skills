---
metadata_version: 1
artifact: tasks
change: split-supervisor-suite-across-windows-shards-01max9hsfk06yktj204q5dwqxr
---

# Tasks

After accepted charter review, matching plan approval and a separate bounded execution grant, perform these tasks in order:

- [x] 1.1 Capture the baseline exact multiset of titles, runner-generated titles, subtests and inline checks, and comparable aggregate coverage.
- [x] 1.2 Split the Supervisor suite into `tests/delivery-operations-supervisor.test.mjs` and `tests/delivery-operations-supervisor-runner.test.mjs`, including the partition of `tests/delivery-operations-wave-train.mjs`; prove one-to-one union preservation and fixture isolation.
- [x] 1.3 Update test sharding, duration parity, calibration apportionment and the additive PR #1126 run 52211127674 record, hotspot and seed separation, `tests/test-shard.test.mjs`, and `tests/workflow-hardening.test.mjs`.
- [x] 1.4 Run all Goal Contract verification gates, verify zero new `headroomAlerts` and local commit cleanliness, and stop at `review-ready` for independent review. Hosted performance verification and publication require separate authority.
