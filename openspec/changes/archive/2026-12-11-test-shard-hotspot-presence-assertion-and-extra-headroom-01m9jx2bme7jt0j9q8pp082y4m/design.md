---
metadata_version: 1
artifact: design
change: test-shard-hotspot-presence-assertion-and-extra-headroom-01m9jx2bme7jt0j9q8pp082y4m
---

## Approach

Use the existing separation assertion for each anchor and neighbor pair. It
checks membership before comparing placements, so each pair independently
detects a missing suite. Neighbors may still share a shard with one another.

Factor repeated setup and assertions into local helpers while retaining the
test names, inputs, expected values, and all four ordered layout fingerprints.
Keep the scheduling test file below 44,500 bytes and reclaim at least 2,000
bytes from its 46,424-byte baseline.
