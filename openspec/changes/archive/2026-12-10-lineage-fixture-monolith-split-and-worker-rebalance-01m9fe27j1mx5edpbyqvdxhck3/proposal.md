---
metadata_version: 1
artifact: proposal
change: lineage-fixture-monolith-split-and-worker-rebalance-01m9fe27j1mx5edpbyqvdxhck3
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/505
---

## Why

The Windows lineage suites serialize multiple expensive fixture phases inside
single tests. The resulting four-worker loads leave workers idle before the
last worker finishes.

## Scope

Regroup the existing Goal-First and Task-Guided PR-fix lineage fixtures and
refresh their per-test and four-worker timing estimates from local Windows
measurements. Preserve every assertion, tamper control, evidence guard and
fixture isolation boundary. Keep seven registrations per suite so the existing
shard verification remains executable.

`scope_specs: none`. The change is limited to test scheduling and evidence.

## Verification and authority

Compare the pinned baseline and candidate using the same four-worker runner.
Run both standalone suites, the shard gate, the strict OpenSpec and metadata
validators, the package build and the pinned-base candidate gate. The Driver
owns the single local commit. The Supervisor owns independent review and
publication.
