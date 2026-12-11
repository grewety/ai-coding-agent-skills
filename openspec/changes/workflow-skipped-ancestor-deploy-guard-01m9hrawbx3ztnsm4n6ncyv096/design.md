---
metadata_version: 1
artifact: design
change: workflow-skipped-ancestor-deploy-guard-01m9hrawbx3ztnsm4n6ncyv096
---

## Workflow graph

Parse `.yml` and `.yaml` workflows with `yaml`, require a `jobs` mapping, and
normalize job `needs` to an array. Visit dependencies first and memoize each job's
summary. Track whether a path contains a conditional ancestor and a later job
with a status condition that can proceed despite a skip. Carry the bypass
through subsequent hops, since a successful intermediate job does not resolve
GitHub Actions' transitive skip behavior for downstream jobs.

Accept positive `always()` or `failure()`, or negated `cancelled()` or `failure()`,
with a result reference for each affected direct dependency. Standalone
`always()` explicitly accepts every dependency result. The guard rejects
conditions containing `success()` because it propagates skipped ancestors and
the guard does not evaluate how the expression combines its status calls.
Recognize dot and quoted index notation, and ignore apparent checks inside string
literals.

## Verification

Scan the checked-in workflows and reproduce the Pages regression in a fixture
whose deploy condition relies on implicit success. Use a second graph to cover
scalar and list dependencies, multi-hop propagation, wrong or missing result
references, and explicit result handling. Run the required local gates before
committing.
