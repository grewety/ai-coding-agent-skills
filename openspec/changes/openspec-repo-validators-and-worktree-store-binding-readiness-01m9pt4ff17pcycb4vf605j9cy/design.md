---
metadata_version: 1
artifact: design
change: openspec-repo-validators-and-worktree-store-binding-readiness-01m9pt4ff17pcycb4vf605j9cy
---

# Design

## Context

The validator walks a link-free tree. The projector already understands fenced headings and requirement operations. The lifecycle script supports synchronous callers and minimal archive checkouts.

## Goals / Non-Goals

Keep validation read-only and preserve existing unbound usage. Never register or mutate a store. Leave packaged code and candidate gate callers unchanged.

## Decisions

Validate active YAML during traversal. Pair removals with current specs by full capability path after traversal so a linked parent cannot redirect the read. Apply removals and additions before testing for retirement.

When a delta removes all requirements from an existing capability, `checkArchiveProjection` calls `projectSpec(current, delta, change, capability)` for sizing. In this four-argument form, `options?.retireCapabilities === undefined`, so the projector returns `""` (0 projected bytes).

`validateMetadata` reads `.openspec.yaml` and passes `{ retireCapabilities: Boolean(retire_capabilities) }` to `projectSpec`. Unless the change declares `retire_capabilities: true`, the projector receives `{ retireCapabilities: false }` and rejects full removal.

Use bounded closed reads and exclusive writes only for bound checkouts. Validate canonical disjoint roots before propagation and guard cleanup with ownership, file inventory and Git checks.

## Risks / Trade-offs

Zero projected bytes do not establish retirement approval. Callers enforcing retirement policy must supply an explicit boolean. If local state changes, leave it for inspection. Use offline malformed inputs and temporary Git checkouts to exercise refusal and recovery.
