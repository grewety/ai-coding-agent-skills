---
metadata_version: 1
artifact: proposal
change: native-test-scheduling-spec-headroom-relief-01m9k5vy2xfppjchtweam3tgaf
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/709
---
# Proposal

## Why

The native test scheduling spec is 37,707 bytes, just 543 bytes below the
archive-projection warning threshold. Shorter wording gives future scheduling
changes room to grow within the existing limits.

## What Changes

- Condense existing requirements and scenarios through a `MODIFIED` delta
  that projects to fewer than 35,000 bytes after archive.
- Preserve all requirement and scenario headings, identifiers, numeric bounds,
  cadences, and normative conditions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `native-test-scheduling` has shorter requirement and scenario text with
  equivalent behavior.

## Impact

The change is limited to this artifact directory and is compatible with current
runners, fixtures, CI routes, and tooling. The local scope covers authoring,
verification, and one commit. The Supervisor owns independent review and
publication.
