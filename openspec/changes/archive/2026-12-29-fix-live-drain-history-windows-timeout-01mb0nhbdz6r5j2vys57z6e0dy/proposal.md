---
metadata_version: 1
artifact: proposal
change: fix-live-drain-history-windows-timeout-01mb0nhbdz6r5j2vys57z6e0dy
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1206
---

# Reduce Windows I/O in the live drain history test

## Why

During Wave 50, the live drain history test exceeded the runner’s 300-second deadline three times on Windows shard 5/12. Each event requires three durable writes. The fixture generates 261 events to test a boundary measured in batches.

## What Changes

Reduce each of the five synthetic progress batches from 52 events to five in `testDrainHistory`. Keep two empty publication polls before the terminal event. Check every requested cursor, the final persisted acknowledgement and the continuation result.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Use `skip_specs: true` because only the test input volume and corresponding expectations change.

## Impact

The fixture will require 78 event-related writes instead of 783. Runner behavior, deadlines, persistence, public interfaces, shard assignments and duration records stay unchanged. No package or documentation updates are needed.

## Scope paths

```yaml
scope_paths:
  - tests/delivery-operations-wave-train.mjs
```

Phase 1 ends at a local plan commit and private handover. Implementation requires separate approval and a bounded grant. No push, pull request or external run is authorized.
