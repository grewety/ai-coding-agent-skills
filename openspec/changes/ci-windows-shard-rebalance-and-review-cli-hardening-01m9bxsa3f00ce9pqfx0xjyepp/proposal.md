---
metadata_version: 1
artifact: proposal
change: ci-windows-shard-rebalance-and-review-cli-hardening-01m9bxsa3f00ce9pqfx0xjyepp
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/385
---

## Why

Wave 32 Windows jobs reported uneven durations across eight shards. The macOS two-lane estimate has narrow calibration headroom. A mutable review base ref can advance while a review is running and invalidate an otherwise unchanged candidate. The worktree lifecycle CLI lacks an option reference.

## What Changes

- Calibrate Windows shard weights from Wave 32 and give the macOS two-lane model modest headroom while retaining its balance guard.
- Resolve the review base once and verify candidate integrity against that pinned commit.
- Document lifecycle options and make help available before inspecting a checkout.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` records the Windows calibration and macOS estimate cap.
- `worktree-readonly-review` defines how review handles a moving base ref.

## Impact

Repository scripts, targeted tests and active OpenSpec deltas change. The Supervisor owns independent review and publication.
