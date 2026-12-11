---
metadata_version: 1
artifact: design
change: retry-recursive-tempdir-cleanup-across-remaining-test-suites-01m9hwye33yceqvmb724mmc73p
---

## Decisions

- Route the delivery operations and Wave-Train recursive removals through
  the existing `removeScratch` fixture helper. Keep direct single-file
  removals as written.
- Use local options in each standalone suite to specify six native retries
  with a 50 ms retry delay. Preserve their existing force settings. Node
  backs off only after retryable failures, including `ENOTEMPTY`, `EBUSY`,
  and `EPERM`. Unrecoverable errors still reach the test runner.
- Verify the affected suites and the OpenSpec, build, and candidate gates.
  Keep the existing test inventory.
