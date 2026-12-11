---
metadata_version: 1
artifact: tasks
change: harden-remaining-script-recursive-cleanup-retries-and-deduplicate-agent-setup-01m9j57xtyjeynyhnw71g1d08w
---

## 1. Local cleanup reliability

- [x] Harden the six script cleanup calls and remove nested retries from
  Windows agent setup fixtures. Verify the scoped suites, retry coverage,
  OpenSpec artifacts, build and candidate gate.
