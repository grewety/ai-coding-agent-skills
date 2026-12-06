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
- Require a greater than 50% launch reduction in the matched local Windows measurements and V8 line, branch and function coverage parity on each of Windows, macOS and Linux. Require full three-OS hosted CI and Aikido success and materially lower Windows and macOS hosted CI wall time under separate authority.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `native-delivery-portability` covers invocation-scoped delivery Git reads, fresh topology observations and matched native evidence.

## Impact

Production code scope is limited to the four delivery scripts `git-environment.mjs`, `change-guard.mjs`, `delivery-preflight.mjs` and `change-workspace.mjs`. Additional implementation edits are limited to delivery regression tests and mechanical pins for delivery and `openspec-development` 1.23.4 → 1.23.5 in the delivery `SKILL.md`, `.claude-plugin/marketplace.json`, `README.md`, `docs/claude-installation.md`, `docs/openspec-installation.md`, `docs/openspec-workflow.md`, `docs/worker-runtime.md`, `tests/claude-packaging.test.mjs` and `tests/well-known-skills.test.mjs`. Keep `pr-fix-lineage.mjs`, `planning-inventory.mjs`, root `AGENTS.md`, `docs/openspec-operator-runbook.md`, the reviewer package, shard scheduler and CI workflow outside the edit scope. The package keeps its 49-file ceiling, the guard stays within 50,000 bytes, and other scripts stay within 55,000 bytes each.

The current dispatch authorizes the plan-only local commit. The prescribed work and evidence boundaries use Task-Guided execution, contingent on charter-v1 acceptance, frozen-plan approval and a separate bounded implementation grant. Publication, integration, hosted runs and live external checks require their applicable separate authority.
