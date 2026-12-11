---
metadata_version: 1
artifact: proposal
change: test-shard-test-diagnostic-polish-and-extra-headroom-01m9k2zvrfy4xkw1xg9t74g0a7
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/701
---

## Why

The shard test file needs more room for future coverage. Wave 90-B review
also identified an unclear placement diagnostic and a timing expectation
that reused the fixture inputs.

## What Changes

- Consolidate repeated shard and replay setup to bring the test file below
  40,500 bytes.
- Restore the shard placement diagnostic and pin the incomplete timing
  output to an independent JSON literal.

## Capabilities

This test-only change uses `skip_specs: true`.

## Impact

The production shard runner, test inventory, and calibrated layouts retain
their current behavior. Existing test cases, assertions, fingerprints, and
fixture duration parity provide verification.
