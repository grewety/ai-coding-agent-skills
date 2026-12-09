---
metadata_version: 1
artifact: proposal
change: readonly-review-non-object-diagnostics-and-fenced-spec-clarity-01m9c7czeg4g2srpkd80vcmv41
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/406
---

## Why

Empty candidate reports and valid JSON values that cannot serve as reports currently receive the same npm-banner hint. The report specification also leaves the fence handling order implicit, and the Pages parity specification needs a scenario for an ambiguous concurrency argument.

## What Changes

- Give empty reports, non-object JSON, and leading output distinct diagnostics with regression coverage.
- Specify BOM removal and fence extraction before the object check.
- Specify the existing failure when a literal `--` follows `--concurrency` and precedes `--help`.

## Capabilities

- `worktree-readonly-review`

## Impact

The review runner continues to reject invalid reports before preparing a review. The Pages parity CLI already implements the specified behavior. The Driver prepares one verified local candidate for independent Supervisor review.
