---
metadata_version: 1
artifact: design
change: review-runtime-probe-settlement-diagnostics-and-tests-01m9k2zvpd9jmjekxwqkbnqhcn
---

## Diagnostic

At the native metadata settlement check, retain the existing client and probe
label. Append the supervisor outcome, boolean quiescence, exit code and signal
when present. Use `unknown` for a missing outcome and `null` for a missing exit
code. Keep stdout and stderr out of the error.

## Verification

Exercise `observeDirectRuntime` with synthetic supervisor results for an
unexpected exit code and failed quiescence. Check the exact error text,
including the optional signal and the absence of child output. Run the
affected suites, strict validation, build and candidate gate in the Driver
worktree.
