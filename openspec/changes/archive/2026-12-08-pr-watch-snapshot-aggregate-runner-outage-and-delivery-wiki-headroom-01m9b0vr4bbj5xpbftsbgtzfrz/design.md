---
metadata_version: 1
artifact: design
change: pr-watch-snapshot-aggregate-runner-outage-and-delivery-wiki-headroom-01m9b0vr4bbj5xpbftsbgtzfrz
---
## Context

A hosted runner can fail before executing any matrix steps. The downstream `verify` job can then execute and fail while evaluating its dependencies.

## Goals / Non-Goals

- Keep rerun advice read-only, scoped to affected runs, and supported by exact-head GitHub Actions evidence.
- Keep the existing failure classification when verification lacks runner-acquisition evidence or another job has a real failed step.
- Recover wiki specification headroom while preserving normative behavior. CI, wiki runtime behavior and publication are outside scope.

## Decisions

- Recognize the exact `verify` job name as the aggregate. Require verified empty-step runner failures in the same run and keep competing failure and check binding rules.
- Reuse the existing check-run annotation validation. Emit runner jobs as rerun evidence and preserve existing checks for active work and unresolved threads.
- Replace selected wiki requirements through the active delta, retaining the requirement and scenario titles.

## Risks / Trade-offs

- A workflow can use `verify` as a job name. Limit the exception to one failed `verify` per affected run and require all failed checks to be accounted for before giving advice.
- Condensing the wiki contract can drop a condition. Compare each modified requirement with the current specification and verify the archive projection.
