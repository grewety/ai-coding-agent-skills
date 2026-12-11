---
metadata_version: 1
artifact: design
change: test-shard-weights-single-read-and-test-file-headroom-01m9jsy2nghvfgsgtkrejzy0cp
---

## Weight validation

Check the entry's array shape and length before destructuring its key and
weight. Validate the local bindings and insert them into the copied Map.
Keep the existing error types for invalid shape, types, and numeric bounds.

## Test evidence

Use index getters that count reads and return different values on subsequent
access. Compare the resulting layout with a plain override that moves files
relative to the default layout. Consolidate common registration setup and
assertions while preserving every case, threshold, and ordered layout hash.
Require the scheduling suite to stay below 46,500 bytes and retain all five
local verification gates from the phase brief.
