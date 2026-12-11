---
metadata_version: 1
artifact: proposal
change: check-candidate-sast-exemption-cleanup-and-diagnostic-precision-01m9jgsq4b6vpkfayy83t60jc0
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/644
---

## Why

The candidate gate can miss a dynamic file read in a second release manifest
helper declaration. Cleanup diagnostics can expose host details or overlook
failed reads, and cleanup retry checks accept some invalid expressions.

## What Changes

Scope the release manifest exception to its approved read. Restore file names
in repository validation errors and scrub cleanup diagnostics. Reject unary
keywords and invalid numeric arithmetic in retry values. Verify that candidate
checks reuse each shared script read and that cleanup timing excludes I/O.

## Capabilities

This repository tooling change uses `skip_specs: true`.

## Impact

The existing candidate tests cover the changed guard behavior. The native test
file inventory and current OpenSpec specs stay intact.
