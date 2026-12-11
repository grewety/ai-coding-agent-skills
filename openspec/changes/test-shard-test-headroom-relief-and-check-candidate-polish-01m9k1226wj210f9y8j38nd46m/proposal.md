---
metadata_version: 1
artifact: proposal
change: test-shard-test-headroom-relief-and-check-candidate-polish-01m9k1226wj210f9y8j38nd46m
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/694
---

## Why

The shard test suite is eight bytes below its 44,500-byte ceiling. Recover at least 2,500 bytes of headroom and resolve the remaining Wave 89-A formatting advisory.

## What Changes

Consolidate repeated shard-test setup and assertions. Keep each test case, stderr diagnostic regex, layout fingerprint, and fixture-duration invariant. Remove the extra blank line before the candidate gate entry point.

## Capabilities

Existing requirements apply. The test refactor and formatting cleanup use `skip_specs: true`.

## Impact

The Driver owns local implementation, verification, and one commit. The Supervisor owns independent review and publication. The scope covers the shard test suite, the formatting edit, and this change record.
