---
metadata_version: 1
artifact: design
change: opt-in-orca-herdr-workspace-setup-01m9e2mrdk1s2hf35apzqr113j
---

## Context

The wiki vault's ignored reciprocal bindings live in its primary checkout.
Product worktrees can be owned by Orca or the OpenSpec Delivery lifecycle.

## Goals / Non-Goals

Report local evidence and preview an optional setup. Runtime qualification,
worktree creation and changes to other repositories or host settings remain
separately authorized operations.

## Decisions

- Preserve schema version 1 and project only known runtime fields. Treat
  absent, offline and unrecognized data separately from confirmed negatives.
- Detect toolchains from confined top-level manifest names. Keep script contents,
  arbitrary runtime output and private note text out of the report.
- Accept exact project ownership entries in the private note body. Treat
  runtime provenance as observation and prefer the existing ADR 005 lifecycle
  for unconfigured projects.
- Use the native Windows Core and POSIX standalone Herdr interfaces separately.
  Bind Core terminal observations to local paths and keep Desktop workspace and
  integration settings subject to manual verification.
- Probe Windows Core with a child-only state root that cannot host a daemon.
  This preserves named-pipe discovery and blocks implicit start if the server
  goes away between positive status and terminal listing.

## Risks / Trade-offs

CLI output and capabilities vary by version. Bounded failure leaves a manual
readback step. Shared and local Orca hooks require separate source and command
approval. Product worktree adoption depends on the adopting project's policy.
