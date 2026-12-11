---
metadata_version: 1
artifact: design
change: workflow-skipped-ancestor-deploy-guard-01m9hrawbx3ztnsm4n6ncyv096
---

## Workflow graph

Parse `.yml` and `.yaml` workflows with `yaml`, require a `jobs` mapping, and
normalize job `needs` to an array. Visit dependencies first and memoize each job's
summary. Track paths from a conditional ancestor through a later job that calls
any status function. Every explicit status call suppresses GitHub Actions'
implicit `success()` check, so a condition such as `success() || needs.build.result
== 'skipped'` can still allow the job to run. Carry the potential bypass through
subsequent hops.

Downstream jobs follow a stricter rule. Accept positive `always()` or `failure()`,
or negated `cancelled()` or `failure()`, with a result reference for each affected
direct dependency. Standalone `always()` or `failure()` opts into status-only
handling. The guard rejects downstream conditions containing `success()` and
leaves evaluation of compound expressions to GitHub Actions.
Recognize dot and quoted index notation, and ignore apparent checks inside string
literals.

## Verification

Scan the checked-in workflows and reproduce the Pages regression in a fixture
whose deploy condition relies on implicit success. Use a second graph to cover
scalar and list dependencies, multi-hop propagation, wrong or missing result
references, and explicit result handling. Run the required local gates before
committing.
