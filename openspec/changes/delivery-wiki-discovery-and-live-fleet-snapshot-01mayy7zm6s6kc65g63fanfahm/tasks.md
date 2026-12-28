---
metadata_version: 1
artifact: tasks
change: delivery-wiki-discovery-and-live-fleet-snapshot-01mayy7zm6s6kc65g63fanfahm
---

# Tasks

## 1. Local outcome

- [x] 1.1 Deliver the complete fleet discovery, advisory snapshot, private binding, derived rotation and compatible runtime upgrade described in the proposal, design and delta; synchronize affected versions, documentation and isolated deterministic fixtures, then pass the proposal verification commands and demonstrate all specified scenarios. Record local verification separately from any unperformed publication or integration.

## Local verification

On Linux, the 14 requested suites reported 587 passes, four Windows or PowerShell skips and zero failures. The distribution build, strict OpenSpec validation (33 items), issue-required metadata validation and candidate check against `origin/main` passed. The candidate check reported five headroom warnings and skipped optional Hermes parity because `HERMES_SOURCE` was unset.

This record covers local verification only. Independent candidate review, publication and integration remain pending.
