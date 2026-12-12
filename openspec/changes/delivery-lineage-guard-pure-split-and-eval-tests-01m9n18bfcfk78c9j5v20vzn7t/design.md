---
metadata_version: 1
artifact: design
change: delivery-lineage-guard-pure-split-and-eval-tests-01m9n18bfcfk78c9j5v20vzn7t
---

## Approach

Keep Git, filesystem access and process execution in the calling modules. Pass decoded records and snapshots to synchronous predicates. Keep shared predicates below their callers in the import graph and preserve public imports through re-exports.

## Verification

Exercise accepted fixtures and mutate individual bindings to prove rejection. Check each of the four scripts against 35,000 bytes. Run the selected delivery and distribution suites, strict validation, issue metadata validation, build and candidate checks against origin/main. Independent review and publication remain with the Supervisor.
