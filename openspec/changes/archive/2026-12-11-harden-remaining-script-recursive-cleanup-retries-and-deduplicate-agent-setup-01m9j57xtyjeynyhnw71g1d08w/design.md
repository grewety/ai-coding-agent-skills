---
metadata_version: 1
artifact: design
change: harden-remaining-script-recursive-cleanup-retries-and-deduplicate-agent-setup-01m9j57xtyjeynyhnw71g1d08w
---

## Decisions

- Use Node's filesystem retry options at the six script sites. Allow six
  retries with a 50 ms base delay. Successful removals incur no retry delay.
  Keep the existing `force` settings so worktree link removal still surfaces a
  missing link.
- On Windows, await each fixture removal and leave retries to the existing
  loop. It retries only `EBUSY`, `EPERM`, and `ENOTEMPTY`, with ten waits of
  100 to 1,000 ms totaling 5.5 seconds before the final attempt.

## Verification

Scan script and test removal calls for retry coverage, run the seven affected
suites, validate the OpenSpec artifacts, build the distribution, and run the
local candidate gate. Confirm the test inventory and candidate-script size
remain within the phase limits.
