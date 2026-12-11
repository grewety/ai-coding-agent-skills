---
metadata_version: 1
artifact: design
change: complete-remaining-recursive-tempdir-cleanup-retries-across-all-test-suites-01m9j38x9eqdz4pm031wek89dy
---

## Decisions

Set Node's native `maxRetries: 6` and `retryDelay: 50` directly on each
remaining recursive `rm` or `rmSync` call. Node applies the delay after
retryable failures. Each suite remains standalone, and successful removals
incur no retry delay. Preserve whether each call sets or omits `force`.

## Verification

Scan all 75 test suites for recursive removals that lack the retry settings.
Run the affected suites through the private fixture runner, then run strict
OpenSpec validation, issue metadata validation, the build and the candidate
gate.
