---
metadata_version: 1
artifact: design
change: openspec-nested-specs-and-external-store-drift-audit-01m9prjc8tr815vvpn0h8f24hb
---

## Context

A scaffold may lack a proposal and the planning checkout may differ from the product.

## Goals / Non-Goals

Support nested capabilities and flag unsafe configuration offline. Leave review, publication and integration to the Supervisor.

## Decisions

Use validated slash-separated keys and committed Git trees for drift. Bind an additional revision only for a distinct store. Check retirement against archived metadata and removal deltas. Reuse bounded YAML parsing and hash normalized declarations without exposing instructions.

## Risks / Trade-offs

Unsupported YAML and ambiguous evidence may require manual inspection. Fail closed on unsafe paths and stale trust pins.
