---
metadata_version: 1
artifact: proposal
change: native-test-scheduling-spec-precision-and-formatting-01m9kvqm4hfms0mxrhw2yhykhn
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/750
---

## Why

The Wave 97-C candidate and archive reviews identified missing qualifiers and inconsistent Markdown in the native test scheduling spec.

## What Changes

- Restore the reviewed scheduling, timing, fixture discovery, and verification wording.
- Restore blank lines below scenario headings and use ASCII apostrophes.
- Condense existing wording to keep the projected spec below 32,000 bytes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `native-test-scheduling`: Clarify existing obligations and normalize scenario formatting.

## Impact

The change is limited to OpenSpec artifacts. It preserves the scheduling implementation and CI configuration.
