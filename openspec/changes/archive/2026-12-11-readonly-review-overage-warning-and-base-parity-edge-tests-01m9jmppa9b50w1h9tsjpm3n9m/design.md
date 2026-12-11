---
metadata_version: 1
artifact: design
change: readonly-review-overage-warning-and-base-parity-edge-tests-01m9jmppa9b50w1h9tsjpm3n9m
---

## Claude overage

Recognize `allowed` and `allowed_warning` on a rejected Claude rate-limit event
only when `isUsingOverage` is the boolean `true`. Keep the existing event,
session, terminal result and exact-candidate verdict validation.

## Output collisions

Preflight both output destinations before creating either file. Identify a
pre-existing prompt as `--prompt-out` and a pre-existing verdict as `--out`.
Keep exclusive file creation and retain the saved prompt if the reviewer fails
or returns an invalid verdict. The fixture checks that a retry preserves both
existing outputs and stops before launching a reviewer.

## Candidate-report base parity

Compare full 40-character hexadecimal bases case-insensitively with the resolved
review base. Short or overlength report strings remain operator-supplied report
data. The review range continues to come from the resolved Git revisions.
