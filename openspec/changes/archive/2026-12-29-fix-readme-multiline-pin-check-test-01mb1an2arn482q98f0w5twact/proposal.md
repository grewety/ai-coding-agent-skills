---
metadata_version: 1
artifact: proposal
change: fix-readme-multiline-pin-check-test-01mb1an2arn482q98f0w5twact
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1222
---

# Proposal

## Why

Publish skills run 52557682793 failed because the README headroom fixture copied only the line containing `bundle is`. Wrapping the intent-driven-testing pin onto a later line dropped it from the fixture even though the complete README passed the candidate check.

## What Changes

- Build the four required pins from fixture metadata in `tests/check-candidate.test.mjs`, independent of live README formatting.
- Exercise a multiline README explicitly while retaining every warning, failure and file-type assertion within the existing candidate runs.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The existing README limits and pin requirements remain unchanged.

## Impact

Keep README.md, installation guides, package versions, public interfaces and CI scheduling unchanged. No Windows shard slowdown is acceptable. Leave `scripts/check-candidate.mjs` unchanged unless a focused reproduction establishes a checker defect.

Phase 1 covers uncommitted planning under this change only. Task-Guided implementation requires separate approval and authority. No commit, external run or publication is authorized here.
