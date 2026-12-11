---
metadata_version: 1
artifact: design
change: readonly-review-subtest-mock-scoping-and-base-mismatch-check-01m9jjjq9r0yqz35txzhmxr5pw
---

## Review evidence

After strict JSON parsing, inspect the candidate report’s `checks` array for
repository entries with a full base SHA. Compare each reported SHA with the
resolved `--base` commit before including the report in the review digest.
Report both SHAs on mismatch. The same validation applies to dry runs and
review launches. Reports without a full repository base remain compatible.

## Retirement refusal

Inspect primary dependencies only to decide whether to append recovery guidance.
If inspection fails, retain the original retirement refusal and leave the linked
checkout and its local dependencies intact. When primary dependencies are missing
or empty, advise running `npm ci --offline` in the primary checkout and using
`--copy-node-modules` for sandboxed Drivers such as Windows Codex.

## Verification

Use the existing test files for offline coverage of candidate report bases,
subtest-scoped mocks, and the retirement refusal. Verify the scoped suites,
OpenSpec validation, issue metadata, distribution build, and candidate gate.
