---
metadata_version: 1
artifact: proposal
change: test-shard-hotspot-presence-assertion-and-extra-headroom-01m9jx2bme7jt0j9q8pp082y4m
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/680
---

## Why

A shard separation comparison can pass when one hotspot suite is missing.
The scheduling test file also needs at least 2,000 bytes of additional headroom.

## What Changes

- Require both suites in every hotspot neighbor pair to be present and on different shards.
- Consolidate repeated test setup and assertions while preserving cases, layout fingerprints, and ceilings.

## Impact

The test inventory, partitioner, native shard assignments, and current specs stay intact.
This phase authorizes one verified local commit. The Supervisor owns independent
review and GitHub publication.
