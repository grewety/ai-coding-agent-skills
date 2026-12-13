---
metadata_version: 1
artifact: design
change: openspec-delivery-external-store-custody-01m9ppadczt3qcyqteembbwysb
---

## Context

The original guard compares a plan and candidate in one repository. A fork has no such ancestry edge.

## Goals / Non-Goals

Bind both histories without granting remote writes. Keep legacy plans unchanged.

## Decisions

Check roots before reading policy. Hash canonical identities and the store inventory together. Walk product history for scope and store history for task-only progress. Verify promoted deltas separately from byte-preserving relocation. Append the receipt after archive so its SHA reference is acyclic.

## Risks / Trade-offs

Moving either checkout requires renewed approval. Unsupported proof formats stop admission. The Supervisor retains live review and integration responsibility.
