---
metadata_version: 1
artifact: design
change: openspec-delivery-script-headroom-relief-01m9kneqq969etz8rsp7yzmwme
---

## Context

Three OpenSpec Delivery scripts need byte headroom within the existing
package inventory. The release includes the matching Claude bundle and
its documented version pins.

## Decisions

- Share repeated lineage evidence pins, path checks, and gate bindings
  within the existing script. Preserve the checks for each evidence version.
- Reuse local receipt and candidate fields in the change guard. Preserve
  custody, validation order, and fail-closed handling.
- Share the retained gate selection used for direct-edit receipt sealing
  and replay. Preserve JSON fields, diagnostics, and exit codes.
- Keep existing filesystem calls and their path validation in place.

## Verification

Run the 12 scoped suites, strict OpenSpec validation, issue metadata
validation, the distribution build, and the candidate gate against
`origin/main`. Check the byte size of each script separately and inspect
the diff for changes to filesystem call sites and protected paths.
