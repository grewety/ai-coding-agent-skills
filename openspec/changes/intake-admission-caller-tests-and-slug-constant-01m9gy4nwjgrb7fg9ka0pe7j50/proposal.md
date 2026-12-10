---
metadata_version: 1
artifact: proposal
change: intake-admission-caller-tests-and-slug-constant-01m9gy4nwjgrb7fg9ka0pe7j50
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/533
---
# Share issue intake slug validation and cover its callers

## Why

Vault validation and issue admission recognize the same intake slugs with
separate regular expressions. The admission expression can also coerce a
non-string value into a reserved slug. Regression coverage should exercise
promotion, wave planning, and the initial GitHub label snapshot.

## What Changes

- Share a string-only intake slug predicate between admission and vault validation.
- Cover unpinned intake briefs at both caller boundaries, with manually authored
  briefs as compatibility controls. Exercise malformed GraphQL label snapshots
  and missing REST labels with write mode enabled.
- Bump wiki delivery sync to 1.16.4 and the delivery-operations bundle to 1.23.5
  with their version companions.

The existing approval, pin, and dispatch rules remain in effect. The approved
phase covers implementation, local verification, one local commit, and the
private Driver handover.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The change shares an existing check and expands regression coverage.

## Impact

The wiki runtime, existing tests, and version companions are affected. Package
and script size limits and the existing CI test-file inventory apply.
