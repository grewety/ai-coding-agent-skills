---
metadata_version: 1
artifact: design
change: review-supervisor-result-validation-and-skill-headroom-01m9k5vxyry6maztvm6zgxt5cd
---

## Settlement boundary

After strict JSON and field checks, require an allowlisted outcome, a boolean
quiescence flag, a null or nonnegative safe integer exit code, and a null or
uppercase ASCII signal token of at most 24 characters. Use the existing
supervisor-failed result with empty captures when any check fails. Preserve
native process custody and the runtime's settlement and cleanup rules.

## Verification

Mock both native supervisor transports in the metadata test. Check that the
diagnostic reports bounded fields, that probes stay inside fixture scratch
space, and that settled scratch is removed while unsettled scratch is retained
for fixture teardown. Run the required scoped tests and distribution gates.
