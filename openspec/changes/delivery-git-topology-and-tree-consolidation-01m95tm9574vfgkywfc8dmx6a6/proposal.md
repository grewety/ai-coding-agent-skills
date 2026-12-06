---
metadata_version: 1
artifact: proposal
change: delivery-git-topology-and-tree-consolidation-01m95tm9574vfgkywfc8dmx6a6
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/248
---

## Why

The Task-Guided PR-fix receipt verifier repeatedly launches Git to read exact committed objects and check repository topology. Launch overhead remains substantial on native Windows and macOS after fixture and reviewer optimizations.

## What Changes

- Consolidate repeated committed tree, ancestry, parent and changed-path reads within one verification invocation. Consolidate live topology probes while preserving fresh observations at every trust boundary.
- Keep evidence bytes, cryptographic digests, exact-head and replay checks, caller interfaces, private ACL and path checks, and existing Git-backed compatibility paths intact.
- Compare delivery Git launches, native wall time and V8 coverage against the implementation parent. Require a reduction greater than 50% on the matched delivery baseline and per-host line, branch and function coverage parity.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `native-delivery-portability` covers invocation-scoped delivery Git reads, fresh topology observations and matched native evidence.

## Impact

Production scope is the delivery package, primarily `git-environment.mjs`, `change-guard.mjs`, `delivery-preflight.mjs` and `change-workspace.mjs`, with narrowly related delivery consumers, regression tests and declared mechanical companions. Delivery and the affected marketplace bundle advance to 1.23.5. The reviewer package, shard scheduler and CI workflow are excluded. The package keeps its 49-file ceiling, the guard stays within 50,000 bytes, and other scripts stay within 55,000 bytes each.

The current dispatch authorizes the plan-only local commit. The prescribed work and evidence boundaries use Task-Guided execution, contingent on charter-v1 acceptance, frozen-plan approval and a separate bounded implementation grant. Publication, integration, hosted runs and live external checks require their applicable separate authority.
