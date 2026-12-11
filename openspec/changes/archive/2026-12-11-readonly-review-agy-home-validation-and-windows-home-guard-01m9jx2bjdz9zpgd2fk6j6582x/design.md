---
metadata_version: 1
artifact: design
change: readonly-review-agy-home-validation-and-windows-home-guard-01m9jx2bjdz9zpgd2fk6j6582x
---

## Directory validation

Keep the existing containment check for both the requested and canonical paths.
Check the canonical entry after containment because path resolution also
supports missing components for other forwarded environment variables.
Treat missing entries and non-directory path components as invalid directories
and propagate unexpected filesystem errors.

Validate Windows HOME separately from the other forwarded paths. Retain the
requested value for a valid external HOME and fall back to the canonical
profile for missing, non-directory, dangling, or excluded paths. Leave Claude
OAuth refresh and the other AgY environment variables on their existing paths.
