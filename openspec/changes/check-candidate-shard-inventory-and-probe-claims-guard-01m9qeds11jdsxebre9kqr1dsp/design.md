---
metadata_version: 1
artifact: design
change: check-candidate-shard-inventory-and-probe-claims-guard-01m9qeds11jdsxebre9kqr1dsp
---

## Context

The candidate gate can compare filenames without running tests. A claims ref can contain qualification files before the first lease.

## Goals / Non-Goals

Catch inventory drift and support ownerless operations and generated recaps without changing CI, ledger writes, protection policy or installed vaults.

## Decisions

- Compare top-level suite names against each platform independently and report missing and stale names. Keep calibration in the existing weight file.
- Inspect both local and origin claims trees recursively with NUL delimiters. Require shared custody for any unexpected path, failed inspection, private ref, configured remote or working, index or HEAD roster. Doctor checks all projects. Planning reports missing custody evidence only when required.
- Filter external tags through the Markdown fence parser and keep fix links on the original code-stripped text. Match recap paths against the writer's slug and length checks.

## Risks / Trade-offs

Large or unreadable Git trees can block solo work. Retain the conservative result until the ledger can be inspected. Run the nine scoped suites, build, strict OpenSpec and issue validation and candidate gate against origin/main. Stop on failed checks or changed authority.
