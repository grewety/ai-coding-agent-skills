---
metadata_version: 1
artifact: design
change: openspec-pointer-bindings-references-and-relationship-health-01m9prjc66b1h94nyd3f205e5q
---
# Design

## Context

Doctor, overlap and wave planning already share store resolution. The environment reporter has a bounded injectable command runner.

## Goals / Non-Goals

Share one resolution policy and retain separate product and planning identities. No remote access, binding writes or worktree propagation.

## Decisions

Inspect bounded local configuration before registry lookup. Validate dedicated paths against the canonical project and verify store metadata independently. Check references from the governing config against a per-resolution registry snapshot. Report health separately from checkout selection so local planning remains authoritative. Probe executable versions with the existing isolated runner and bypass Windows npm shell wrappers.

## Risks / Trade-offs

The standalone starter cannot assume npm dependencies. Reject ambiguous YAML rather than guessing a checkout. An unavailable registry leaves references unverified. Cover these boundaries with synthetic fixtures and verify the unchanged package inventory.
