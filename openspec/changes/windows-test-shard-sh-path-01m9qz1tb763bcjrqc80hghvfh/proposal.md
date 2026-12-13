---
metadata_version: 1
artifact: proposal
change: windows-test-shard-sh-path-01m9qz1tb763bcjrqc80hghvfh
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/931
---

# Resolve Git for Windows shells in direct fixture runs

## Why

A Windows developer can run Git from its cmd directory while `sh.exe` remains outside PATH. The shard launcher adjusts its child environment, but direct `node --test` runs bypass that adjustment. Delivery operations fixtures then fail with `spawnSync sh ENOENT` before their assertions run.

## What Changes

Share one child environment helper across the shard launcher and synchronous fixture spawns. Preserve existing shell precedence, explicit missing-tool tests and the parent's environment. Add regression coverage for both launch paths.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `native-test-scheduling` gains consistent Windows shell discovery for direct and sharded fixtures.

## Impact

Implementation scope is limited to `scripts/test-shard.mjs`, `tests/test-shards.mjs`, `tests/delivery-operations-fixture.mjs` and `tests/test-shard.test.mjs`. Planning and task records stay within this change. Preserve non-Windows execution, shard hints, weights and ordering. Exclude machine configuration, dependencies, workflows, documentation and skill packages.

The Driver may freeze this plan locally. Implementation requires Supervisor charter-v1 review and a separate approve-and-run grant. The Supervisor retains independent candidate review, publication, integration and archive.
