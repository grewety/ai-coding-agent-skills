---
metadata_version: 1
artifact: design
change: delivery-preflight-fake-clock-and-three-site-tempdir-cleanup-retries-01m9j0yqm32apqsx4a3ebsqgw3
---

## Decisions

- Use the existing PR watch clock and sleep overrides. Advance the clock by the
  requested delay and assert that the watch queried the inventory twice before
  reporting an incomplete rollup at the deadline.
- Use Node's native recursive removal options, `maxRetries: 6` and
  `retryDelay: 50`, at the scoped directory cleanup sites. Each suite stays
  standalone and delays occur only after a retryable failure.

## Verification

Run the affected suites and the OpenSpec reference suite, and confirm the
legacy-only rollup test takes less than 50 ms. Run strict OpenSpec validation,
issue metadata validation, the distribution build, and the local candidate gate.
