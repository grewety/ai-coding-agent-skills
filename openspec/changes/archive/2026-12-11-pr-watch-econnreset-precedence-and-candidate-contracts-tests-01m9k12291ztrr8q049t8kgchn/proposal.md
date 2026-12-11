---
metadata_version: 1
artifact: proposal
change: pr-watch-econnreset-precedence-and-candidate-contracts-tests-01m9k12291ztrr8q049t8kgchn
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/695
---

## Why

The PR watch regression covers stderr precedence for EOF. Review identified
the same interaction for connection resets and TLS handshake timeouts.
The extracted candidate contract helpers also need direct coverage.

## What Changes

Extend the existing PR watch retry test and add direct assertions for
`inside`, `safePath`, and `filesBelow` in the candidate suite.

## Capabilities

This test-only change preserves current requirements and uses `skip_specs: true`.

## Impact

The tests use the existing suites, mock poll responses, and local fixtures.
