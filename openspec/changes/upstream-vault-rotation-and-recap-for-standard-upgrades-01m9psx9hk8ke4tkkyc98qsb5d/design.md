---
metadata_version: 1
artifact: design
change: upstream-vault-rotation-and-recap-for-standard-upgrades-01m9psx9hk8ke4tkkyc98qsb5d
---

## Context

The starter separates runtime ownership from baseline provenance. Forks can lack both.

## Goals / Non-Goals

Preserve unmanaged vault bytes, historical inventories and shared custody. Exclude live dispatch, vault changes and publication from local verification.

## Decisions

Bind previews to operation, vault and source hashes. Stage runtime siblings under the scaffold lock and publish baseline last. Require explicit acknowledgement of unmanaged differences during adoption. Keep default upgrade refusal. Delegate rotation and online observations to split modules. Validate supplied retrospectives while accepting legacy recaps.

## Risks / Trade-offs

Per-file rename cannot guarantee crash atomicity across files. Retain the lock on incomplete publication and reconcile from backup. Exercise transcript and workflow logic with synthetic inputs.
