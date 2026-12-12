---
metadata_version: 1
artifact: design
change: script-cap-recalibration-and-tab-cleanup-01m9mkp42mx634cgz6c4725xbc
---

## Decisions

Measure file bytes inclusively at the warning threshold and allow exactly 50,000 bytes. This leaves 5,000 bytes below the 55,000-byte script checks. Keep the 65,536-byte read and diff limits, 131,072-byte whole-file limit and Hermes file and size limits intact. Leave repository script and current spec checks unchanged.

Use two spaces per indentation level. Keep the public parser export in review-inputs and use the agent configuration parser internally. Both decode UTF-8 strictly, compare decoded keys and reject nesting beyond depth 64. The worktree snapshot helper consumes only a path and budget.

## Verification

Exercise multibyte fixtures at 45,999, 46,000, 50,000 and 50,001 bytes. Compare parser results and errors, verify packaged inventories and run the review suites. Project all three modified requirements in memory before archive and keep each spec below 32,000 bytes.
