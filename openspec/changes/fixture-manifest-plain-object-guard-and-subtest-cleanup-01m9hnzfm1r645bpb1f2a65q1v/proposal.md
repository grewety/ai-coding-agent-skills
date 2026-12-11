---
metadata_version: 1
artifact: proposal
change: fixture-manifest-plain-object-guard-and-subtest-cleanup-01m9hnzfm1r645bpb1f2a65q1v
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/562
---

## Why

The fixture duration parity check can report a generic exception for a null
manifest and misleading suite or fixture errors for an array. Two worker-count
subtests also rely on cleanup after the loop, so a modified manifest can carry
over to the next case.

## What Changes

- Require JSON objects in the fixture shard and duration manifests and identify
  the malformed file in the diagnostic.
- Cover null and array inputs for both manifests and restore fixture data with
  subtest teardown hooks.

## Capabilities

`scope_specs: none`. This tooling fix requires no capability spec deltas.

## Impact

The Driver owns the local implementation, verification, and commit. The
Supervisor owns independent review and publication.
