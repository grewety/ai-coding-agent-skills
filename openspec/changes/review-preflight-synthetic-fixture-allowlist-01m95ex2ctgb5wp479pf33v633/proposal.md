---
metadata_version: 1
artifact: proposal
change: review-preflight-synthetic-fixture-allowlist-01m95ex2ctgb5wp479pf33v633
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/274
---

## Why

Review preparation rejects tracked tests that contain established synthetic paths, blocking review before launch.

## What Changes

- Recognize the repository’s synthetic fixture paths in tracked test preimages and postimages.
- Check actual operator roots and identity before applying the fixture exception.
- Add regression coverage and publish the reviewer package as the next patch version.

## Capabilities

### Modified Capabilities

- `delivery-preflight-automation` requires host-path checks before review export exposure.

## Impact

The autonomous reviewer preflight, tests, and versioned distribution metadata change.
