---
metadata_version: 1
artifact: design
change: w108-r1-r2-contract-units-and-reviewer-docs-polish-01m9mz985d769344tcnyp0kqr5
---
# Contract validation

## Decisions

Read the unit after the numeric threshold. Scale KB and kilobytes by 1,000 and KiB by 1,024. Preserve the existing rules for shared units and unrelated prose. Require the reviewer guide to state the 5,500-character ceiling.

Use the existing YAML parser to inspect root keys in each active change configuration, including changes without an ADR. Keep proposal issue checks separate and leave archived configuration alone.

## Verification

Exercise valid and invalid limits and active and archived metadata in isolated fixtures. Run strict OpenSpec validation, issue checks, the distribution build and the candidate gate.
