---
metadata_version: 1
artifact: proposal
change: ci-win4-balance-and-item55-flake-fix-01m99z1p6kfmzw2b0jbz2rg6zz
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/310
---

## Why

Wave 18 Windows CI concentrated several slow suites on shard 4. The finish-credit contention fixture intermittently failed on that runner, and candidate preflight labeled unrelated read failures with the script size limit.

## What Changes

- Recalibrate four Windows CI shard assignments toward six minutes each while preserving complete, deterministic coverage and the existing macOS schedule.
- Synchronize two finish-credit contenders on the same empty journal snapshot and verify one valid reservation and one clean conflict.
- Report the byte limit only for oversized scripts and retain path-specific diagnostics for other inspection failures.

## Impact

Local CI scheduling, finish-credit regression coverage, and candidate preflight diagnostics. Independent review, hosted measurements, and publication are Supervisor work.
