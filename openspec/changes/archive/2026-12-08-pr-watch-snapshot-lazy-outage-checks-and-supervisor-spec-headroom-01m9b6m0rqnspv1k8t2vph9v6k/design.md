---
metadata_version: 1
artifact: design
change: pr-watch-snapshot-lazy-outage-checks-and-supervisor-spec-headroom-01m9b6m0rqnspv1k8t2vph9v6k
---

## Context

A failed verification aggregate can represent a runner-acquisition outage in the same run. Annotation evidence is needed only when that possible outage can affect the snapshot.

## Decisions

- Use local run and failed-step evidence to identify definitive failures before resolving threads or active checks. Only the exact case-sensitive Actions job name `verify` qualifies, and only one failed aggregate per run can use the outage exception.
- Evaluate unresolved threads, then active work, before checking outage evidence. Keep the existing annotation provenance, check URL binding and rerun advice. Only the terminal path fetches annotations.
- Shorten supervision prose through the delta spec while retaining all titles, scenario list items and fail-closed clauses. Measure the archive projection without editing the current spec.
- Keep the package layout stable and synchronize patch versions, documentation and tests.

## Verification

Run the five targeted suites, build, strict OpenSpec validation, issue metadata validation and the candidate check. Bind their results and byte counts to the clean local commit in the private Driver handover.
