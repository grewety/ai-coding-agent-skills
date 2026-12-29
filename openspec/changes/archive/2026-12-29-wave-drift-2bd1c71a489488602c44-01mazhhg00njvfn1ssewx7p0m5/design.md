---
metadata_version: 1
artifact: design
change: wave-drift-2bd1c71a489488602c44-01mazhhg00njvfn1ssewx7p0m5
---
# Design

## Context

The fixture runner selects an unsplit native path for serial or portable execution, extra arguments, and fewer than two CPUs; default macOS and Windows execution otherwise selects the sharded native path. The Windows twelve-shard placement map uses two runs for companion means and pipeline policy measurements for adjusted supervisor peaks. Whole-shard historical observations and rounded median weights have distinct roles.

## Goals / Non-Goals

**Goals:** Make the current contract reflect these selection and calibration facts while retaining every other scenario in the affected requirements.

**Non-Goals:** Change scheduling, weights, measurements, fixture isolation, or CI parity.

## Decisions

Modify the three complete requirement blocks in a frontmatter-free delta. This preserves existing scenarios during sync; a partial replacement could silently discard them. Identify the two placement runs and the separate pipeline-policy run by their actual roles rather than treating all three as interchangeable. Treat rounded native medians as fallback, not as the primary twelve-shard placement for files with observations.

Distinguish a CI job covering the full inventory from fixture splitting within that job. Keep existing serial and override bounds and state the normal platform path with its CPU condition. Alternative changes to scheduling code are outside this spec-only scope.

## Risks / Trade-offs

- Stale or overlapping capability changes could make a later sync destructive → compare the current requirement blocks and delta during implementation and perform a fresh preimage check before archive; do not overwrite newer changes.
- Specification size may approach repository limits → current size is 32,083 bytes; verify projected size is below the 38,250-byte warning during implementation and check actual size after archive against repository limits.

## Migration Plan

After separate implementation authority, verify and commit only the change package as the implementation candidate, leaving `openspec/specs/**` untouched, and run the required gates. After integrated verification and a fresh preimage check, `openspec archive` promotes the delta into `openspec/specs/native-test-scheduling/spec.md` in the separately authorized archive PR. Check the actual spec size after archive. If needed, revert the integrated specification change through the normal reviewed workflow.
