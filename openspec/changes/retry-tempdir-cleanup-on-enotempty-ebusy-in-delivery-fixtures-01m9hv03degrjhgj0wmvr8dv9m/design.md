---
metadata_version: 1
artifact: design
change: retry-tempdir-cleanup-on-enotempty-ebusy-in-delivery-fixtures-01m9hv03degrjhgj0wmvr8dv9m
---

## Decisions

- Use recursive, forced `fs/promises.rm` with six retries and a 50 ms retry
  delay. Node applies linear backoff when a retryable error occurs, including
  `ENOTEMPTY`, `EBUSY`, and `EPERM`. Successful cleanup uses one call and
  incurs no retry delay. Errors still surface when Node exhausts its retries.
- Verify both real deletion and the exact options passed to `rm`. Inject a
  substitute for the option check so coverage does not depend on provoking a
  filesystem race or waiting through a retry.
- Keep the change within the shared fixture and existing Supervisor suite.
