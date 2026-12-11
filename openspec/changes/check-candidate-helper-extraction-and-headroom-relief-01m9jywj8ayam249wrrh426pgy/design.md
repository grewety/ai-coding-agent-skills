---
metadata_version: 1
artifact: design
change: check-candidate-helper-extraction-and-headroom-relief-01m9jywj8ayam249wrrh426pgy
---

## Module boundary

The contracts module owns the four repository checks and shares their existing
repository path and inventory helpers with the entry point. Keep the original
sorting, path validation, byte accounting, thresholds, and diagnostics in the
moved code.

The entry point imports the checks and re-exports them for existing callers.
It retains CLI parsing, check sequencing, subprocess management, and reporting.

## Verification

Run the existing candidate, metadata, and reference suites, strict OpenSpec
validation, issue metadata validation, the distribution build, and the full
local candidate gate. Confirm both file sizes and review the candidate JSON
for warnings and headroom alerts.
