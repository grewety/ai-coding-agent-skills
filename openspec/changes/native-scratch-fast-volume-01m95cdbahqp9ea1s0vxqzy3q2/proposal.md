---
metadata_version: 1
artifact: proposal
change: native-scratch-fast-volume-01m95cdbahqp9ea1s0vxqzy3q2
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/249
---
# Faster scratch storage for native fixtures

## Why

Native fixture shards create many short-lived files under the default private temp root. A qualified local volume may reduce that cost and, on Windows, keep fixture paths outside the host profile where ancestor-based configuration discovery can encounter ambient files.

## What Changes

- Qualify alternate scratch storage for default sharded Windows and macOS runs, with the existing private temp allocator as fallback.
- Preserve per-fixture home, app-data, temp and Git isolation. Require hosted timing, coverage and cleanup evidence before retaining a platform change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `native-test-scheduling` gains private scratch selection and host-specific performance acceptance.

## Impact

Implementation scope is `tests/test-shards.mjs`, its existing scheduling test file and this change directory. Existing serial, portable, unsharded, and Linux paths, test-file inventory, platform skips, concurrency, skills, and CI workflow are outside implementation scope. Volume provisioning and new dependencies are excluded.

Phase 1 authorizes planning, local validation and a plan-only commit. Charter acceptance and Supervisor approval precede implementation, which requires a separate bounded local grant. Hosted runs and publication require their own applicable authority.
