---
metadata_version: 1
artifact: design
change: test-shard-test-diagnostic-polish-and-extra-headroom-01m9k2zvrfy4xkw1xg9t74g0a7
---

## Context

The shard tests check assignments, platform load limits, historical replay
ceilings, and fixture timing output.

## Decisions

- Share setup and calculation helpers where cases use the same inputs and
  checks. Keep runner-specific ceilings and expected layouts explicit.
- Use a placement message that identifies the expected shard. Compare
  incomplete timing output with a literal that independently lists every
  expected entry and value.

## Verification

Run the targeted shard, metadata, and reference suites, both OpenSpec
validators, the build, and the candidate check against the Driver's pinned
base. Check the exact file size and require fixture duration parity to pass.
