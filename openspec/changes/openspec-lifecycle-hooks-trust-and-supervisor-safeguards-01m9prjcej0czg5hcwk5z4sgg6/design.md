---
metadata_version: 1
artifact: design
change: openspec-lifecycle-hooks-trust-and-supervisor-safeguards-01m9prjcej0czg5hcwk5z4sgg6
---

## Context

OpenSpec surfaces instructions to an agent. The repository and linked presets can influence their contents. An agent must check the source and its own authority separately.

## Goals / Non-Goals

Protect supervised and unattended decisions and preserve verifiable closeout evidence. Keep the existing runtime, review grants and installation routes.

## Decisions

- Treat titles, descriptions, instructions and diagnostics as untrusted data. Hold invalid configurations. Require a reviewed digest or an explicit Decision Card for the exact valid automatic action. Recheck the brief, frozen contract and live grant even after approval.
- Resolve nested and flat specs against the bound store commit. Resolve product citations against integrated code. For deletion, compare the archived delta to the previous requirement inventory and check the resulting tree.
- Ship `release-train-supervisor` 1.18.0 in `delivery-operations` 1.27.0. Ship the bundled policy update as `openspec-delivery` 1.26.0 in `openspec-development` 1.26.0. Only the version changes in Delivery SKILL.md, preserving its 30,154 bytes. The CLI and runtime stay unchanged.
- `wiki-delivery-sync` 1.20.0 is already on integrated `main` (#899). This playbook covers flat and nested specs and separate `store_head` and `head` evidence. The integrated change `openspec-nested-specs-and-external-store-drift-audit-01m9prjc8tr815vvpn0h8f24hb` owns wiki runtime support.

## Risks / Trade-offs

Text checks detect missing guidance but cannot prove agent compliance. Missing trust or revision evidence blocks the affected action or audit. Revert the guidance and matching pins together if necessary.
