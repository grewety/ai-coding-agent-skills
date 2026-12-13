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

Validate active YAML during traversal. Pair removals with current specs by full capability path after traversal so a linked parent cannot redirect the read. Apply removals and additions before testing for retirement. An empty string measures zero bytes. Four-argument callers have no retirement authority.

Use bounded closed reads and exclusive writes only for bound checkouts. Validate canonical disjoint roots before propagation and guard cleanup with ownership, file inventory and Git checks.

## Risks / Trade-offs

A caller that lacks metadata must reject full removal. If local state changes, leave it for inspection. Use offline malformed inputs and temporary Git checkouts to exercise refusal and recovery.
