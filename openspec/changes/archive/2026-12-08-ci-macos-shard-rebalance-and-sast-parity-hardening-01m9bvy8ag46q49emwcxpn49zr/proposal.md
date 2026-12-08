---
metadata_version: 1
artifact: proposal
change: ci-macos-shard-rebalance-and-sast-parity-hardening-01m9bvy8ag46q49emwcxpn49zr
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/380
---

## Why

Wave 31 macOS verification finished in 6m00s and 9m21s across its two jobs. The slower shard contained several suites whose measured durations exceeded their weights. Pages parity uses the guarded reader's 64 MiB default and still carries a local sink-check exemption. Review input reports duplicate or misplaced BOMs as generic JSON failures.

## What Changes

- Calibrate the macOS shards from Wave 31 per-file timings and update the separation rules for the measured hotspots.
- Read Pages artifacts with a 100 MiB bound and subject the parity script to the candidate gate's dynamic filesystem sink check.
- Report unexpected BOMs explicitly in candidate JSON while preserving one leading BOM and JSON-escaped values.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` defines the new macOS calibration, modeled load limits and hotspot placements.
- `ci-supply-chain` covers the default Pages reader and its local sink guard.
- `worktree-readonly-review` defines BOM handling for candidate report input.

## Impact

Repository scripts, targeted tests and active OpenSpec deltas change. The Supervisor owns independent review and publication.
