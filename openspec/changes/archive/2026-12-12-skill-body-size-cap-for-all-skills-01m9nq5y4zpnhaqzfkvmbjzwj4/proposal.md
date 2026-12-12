---
metadata_version: 1
artifact: proposal
change: skill-body-size-cap-for-all-skills-01m9nq5y4zpnhaqzfkvmbjzwj4
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/873
---

## Why

Most skill entry files can grow beyond EGM's tested 24,000-byte limit without a preflight diagnostic.

## What Changes

Check every packaged SKILL.md, warn at 85% and freeze the one oversized file at its current size. Preserve reviewer character checks and all script and spec limits.

## Capabilities

### Modified Capabilities

- `delivery-preflight-automation` gains package entry file size checks.

## Impact

Only local candidate checks, tests and contributor guidance change. Package contents and versions stay intact. Wave 121-B authorizes local commits only. The Supervisor owns independent review and publication.
