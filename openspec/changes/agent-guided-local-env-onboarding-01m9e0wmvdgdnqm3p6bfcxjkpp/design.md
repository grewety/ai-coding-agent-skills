---
metadata_version: 1
artifact: design
change: agent-guided-local-env-onboarding-01m9e0wmvdgdnqm3p6bfcxjkpp
---

## Context

Scaffolding owns tracked starter files and validates private bindings. Doctor owns local preflight. Host discovery adds a bounded inspection route and a concise configuration report.

## Goals / Non-Goals

- Report repeatable cross-platform observations with explicit unavailable values.
- Preserve private bindings and route body changes through operator approval.
- Reserve workspace and worktree policy fields for future decisions.

## Decisions

- Share one observation model across JSON and the human-readable report. Use a vault-only summary after confirmed initialization to avoid launching version probes as a side effect of init.
- Reuse existing binding, baseline and strict wiki checks. Report only a small allowlisted host configuration projection and derive its digest from that projection.
- Search local executable paths and bound direct version queries. Treat shell wrappers as found with an unknown version when they cannot be queried directly.
- Add the probe to the starter and runtime manifest, retaining the preceding inventory for upgrades.

## Risks / Trade-offs

- Unknown reachability and version fields are expected for tools lacking a safe direct probe.
- A configuration report includes local paths and belongs in the private operator conversation.
