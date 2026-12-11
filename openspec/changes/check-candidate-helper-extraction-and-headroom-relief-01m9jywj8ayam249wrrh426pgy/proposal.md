---
metadata_version: 1
artifact: proposal
change: check-candidate-helper-extraction-and-headroom-relief-01m9jywj8ayam249wrrh426pgy
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/686
---

## Why

The candidate gate combines CLI orchestration with repository contract checks.
Extracting those checks gives the entry point room for future changes.

## What Changes

Move static contracts, documentation test references, byte caps, and archive
projection into a dedicated module. Keep the existing CLI and exported
functions compatible and preserve the tests that exercise them.

## Capabilities

Existing requirements and check behavior are preserved. This change uses
`skip_specs: true`.

## Impact

The entry point must be under 38,000 bytes and the helper under 20,000 bytes.
The Driver owns local verification and one commit. The Supervisor owns
independent review and publication.
