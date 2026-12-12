---
metadata_version: 1
artifact: design
change: spec-semantic-lint-ascii-quotes-and-scenario-blanks-01m9kxnmr6gcrvcfr9kfaanrxf
---

## Approach

Compare each of the four typographic quote characters against the corresponding
base requirement. An existing character remains valid, while a different
typographic character still triggers a diagnostic.

Use the existing normalized scenario names and line endings to compare spacing
after matched headings. A whitespace-only line counts as blank. A comment counts
as body content, so removing the blank line immediately before it is detected.
Scenarios that already start directly with body content remain valid.

Historical delta replays compare archived wording with current specs that may
contain later formatting repairs. Those replays retain the existing semantic
checks. The new formatting checks apply to active deltas.

## Verification

Run the selected test shard, strict OpenSpec validation, issue metadata
validation, the build, and the candidate gate against `origin/main`.
