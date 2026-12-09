---
metadata_version: 1
artifact: design
change: ci-w39-shard-recalibration-fixture-sharding-and-test-hardening-01m9cqkc0325sg5k0zv24c2rve
---

## Decisions

- Preserve the claim assertions and separate independently seeded claim scenarios so the weighted runner can distribute them across Briefs workers.
- The standalone Windows timings give a 73.628-second Briefs peak worker load for the old three-worker split and 52.657 seconds for the new four-worker split. Apply their ratio to the Wave 39 Briefs spans and round to the nearest 100 milliseconds. The projected file weights are 101.8 seconds on Windows and 13.6 seconds on macOS. This projection assumes the local fixture split improves the hosted worker loads by the same proportion.
- Preserve the existing Windows 185-second model limit on every shard whose individual files fit it. Low-Touch Delivery already weighs 209.9 seconds on its own. Its shard may never exceed that file span in the model.
- Preserve existing hotspot separations, the historical two-shard replay, the macOS model limit and current load-spread guards. Under the Wave 39 model, the worst macOS shard drops from 165.0 to 119.1 seconds and the non-Low-Touch Windows shards peak at 163.5 seconds. Hosted latency requires a comparable CI run.
- Discover fixture names in a separate process with the inherited Node test context cleared. Check each recorded duration before comparing worker totals.

## Verification

Run the three scoped test files, the distribution build, strict OpenSpec and issue metadata checks, and the direct candidate gate against the pinned base.
