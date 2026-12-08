---
metadata_version: 1
artifact: proposal
change: reviewer-script-byte-headroom-and-spec-trim-01m9ahkvaxbpqrrk59arnszfrh
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/336
---

## Why

Several reviewer scripts are within 4,500 bytes of the package's script cap.
The contained review spec also needs room for future changes and explicit
inventory checks for its existing package limits.

GitHub Issue: #336

## What Changes

- Move pure review and adapter helpers into existing scripts to give every
  reviewer script at least 4,500 bytes of headroom under the 46,000-byte cap.
- Trim the contained review spec while restoring explicit package inventory
  checks. Correct the implementer reference outline and use extended-length
  script paths in the Windows Python fixture.
- Bump the reviewer and orchestration patch versions and synchronize their
  documentation and packaging assertions.

## Capabilities

### Modified Capabilities

- `contained-independent-review`: Retain reviewer package and spec headroom while preserving the review contract.

## Impact

The standalone reviewer and its orchestration bundle keep the same inventory,
public entrypoints, exports and shared module bytes. The local candidate gate
checks the projected spec. The Supervisor owns independent review and publication.
