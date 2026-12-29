---
metadata_version: 1
artifact: proposal
change: wave-drift-2bd1c71a489488602c44-01mazhhg00njvfn1ssewx7p0m5
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1201
---
# Proposal

## Why

Three native scheduling requirement blocks address stale calibration inputs and the distinction between an unsharded CI job and an unsplit fixture run. Align the specification with the existing implementation while preserving its isolation, concurrency and parity guarantees.

## What Changes

- Describe the Windows twelve-shard placement inputs and distinguish historical shard observations from current file estimates and fallback weights.
- Define the unsplit native path and clarify the default full `npm test` fixture scheduling on macOS and Windows.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `native-test-scheduling`: Correct calibration provenance and clarify fixture concurrency paths.

## Impact

`scope_paths: openspec/specs/native-test-scheduling/spec.md`  
`scope_specs: native-test-scheduling`

The `scope_paths` entry names the target spec promoted at archive; the implementation PR touches only `openspec/changes/wave-drift-2bd1c71a489488602c44-01mazhhg00njvfn1ssewx7p0m5/**`.

This is spec alignment only: no code, tests, documentation, APIs or dependencies change, and existing behavior remains compatible. Do not weaken existing concurrency, isolation, parity or measurement requirements. Planning grants no implementation, commit, publication, integration or closure authority; later phases require the repository's applicable approval and grants.
