---
metadata_version: 1
artifact: design
change: retry-recursive-tempdir-cleanup-in-shared-helpers-and-preflight-suites-01m9hypjrzjw308ff8kytxw9vw
---

## Decisions

- Use Node's native recursive removal retries with `maxRetries: 6` and
  `retryDelay: 50`. Delays occur only after a retryable failure.
- Share removal options within each standalone suite. Keep the existing
  synchronous or asynchronous removal API and force setting at each site.
- Preserve native fixture concurrency, shard selection, and test inventory.
  Verify the affected suites, strict OpenSpec validation, issue metadata,
  the distribution build, and the local candidate checks.
