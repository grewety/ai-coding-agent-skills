---
metadata_version: 1
artifact: design
change: workflow-skipped-ancestor-deploy-guard-01m9hrawbx3ztnsm4n6ncyv096
---

## Workflow graph

Parse each workflow with `yaml` and normalize job `needs` to an array. Visit
dependencies first and memoize each job's summary. Track whether a path contains
a conditional ancestor and a later job with a status function. Carry the bypass
through subsequent hops, since a successful intermediate job does not resolve
GitHub Actions' transitive skip behavior for downstream jobs.

Require an explicit status call and a result reference for each affected direct
dependency. A standalone `always()` explicitly accepts every dependency result.
Recognize dot and quoted index notation, and ignore apparent checks inside string
literals. The guard checks expression structure without evaluating event data or
proving which branches of an expression can run.

## Verification

Scan the checked-in workflows and reproduce the Pages regression in a fixture
whose deploy condition relies on implicit success. Use a second graph to cover
scalar and list dependencies, multi-hop propagation, wrong or missing result
references, and explicit result handling. Run the required local gates before
committing.
