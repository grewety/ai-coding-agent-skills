---
metadata_version: 1
artifact: design
change: pr-watch-retry-transient-incomplete-check-run-rollup-01m9hypjptffx7e2mkavdhdejb
---

## Decisions

- Validate paginated REST run identities before classifying a count mismatch
  or missing GraphQL match as retryable. Reject stale heads, invalid and
  duplicate run IDs, and ambiguous matches immediately. Keep strict
  first-pass handling for callers outside settle-all mode.
- Use the existing observation interval and deadline. If the latest
  observation is still incomplete when time expires, return `unverified`
  with `Incomplete check-run rollup`.
- Use the existing confirmation reads to compare GraphQL states and REST
  run identities before reporting completion. Skip confirmation for an
  already incomplete observation and check again on the next poll.
- Exercise the observation path with synthetic GraphQL and REST responses
  and a deterministic watch clock.
