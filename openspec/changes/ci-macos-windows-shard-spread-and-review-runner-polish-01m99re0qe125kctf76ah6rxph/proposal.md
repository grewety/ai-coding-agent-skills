---
metadata_version: 1
artifact: proposal
change: ci-macos-windows-shard-spread-and-review-runner-polish-01m99re0qe125kctf76ah6rxph
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/303
---

## Why

Wave 17 native CI had uneven completion times on macOS and Windows. The read-only review runner needs to accept a single fenced verdict surrounded by prose and reject unusable host OAuth credentials before launch. The local candidate gate needs to recognize common JavaScript lexical constructs and catch wiki CLI version drift before CI.

## What Changes

- Calibrate native CI job weights from the Wave 17 observations while preserving the test inventory, fixture scheduler, and matrix.
- Accept one unambiguous fenced verdict, trim host OAuth credentials, and validate optional epoch-millisecond expiry.
- Improve static script tokenization and size diagnostics, and validate the wiki CLI package version against its canonical skill.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` updates native shard calibration.
- `worktree-readonly-review` handles fenced results and host credential validity.
- `delivery-preflight-automation` improves lexical coverage, diagnostics, and version parity.

## Scope and authority

The Driver owns the six source and test files and this change's artifacts, targeted local verification, local commits, and the private handover. The Supervisor owns independent review and publication. Existing review isolation and worktree integrity controls remain part of the review path.
