---
metadata_version: 1
artifact: design
change: external-openspec-store-wiki-and-supervisor-support-01m9ppadax6npdtkmk6y2wtehd
---

## Context

The product checkout establishes Git identity. A store can exist independently of any product worktree or Git index.

## Goals / Non-Goals

Support zero-footprint forks while preserving in-repo evidence checks. Exclude two-repository custody, installed vault upgrades and publication.

## Decisions

- Keep the portable ID public and absolute paths private. Prefer a verified explicit root so offline use needs no registry. For either resolution path, require exactly one valid `id` in `.openspec-store/store.yaml` matching any configured `openspec_store`. Reject links and any overlap between the store and either checkout before consulting evidence.
- Share validation in scaffold-paths to keep the runtime inventory stable. Confirm registration through project-add. Keep env-probe observational so a diagnostic command cannot rewrite private configuration.
- Verify matching worktrees in both modes. A missing external change is normal before scaffolding. Once present it must satisfy the existing proposal and delta checks.
- Measure store specs directly because a standalone store may lack a Git index. Product inventory remains Git-backed.

## Risks and verification

A stale registry could misroute work. Check identity before dispatch and stop on resolution errors. Exercise both modes with synthetic vaults, run scoped packaging and operations tests, strict validators, build and candidate checks. The Supervisor owns independent review and remote operations.
