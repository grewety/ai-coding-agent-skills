---
metadata_version: 1
artifact: design
change: openspec-2-4-1-project-skills-scope-and-config-guidance-01m9q9jc4d912yrh766qd355n2
---

## Context

The checkout owns installation preferences even with a separate planning store. Doctor and environment inspection share the lifecycle summary.

## Goals / Non-Goals

Support OpenSpec 2.4.1 project config without changing CLI minimums, granting updates or migrating user files.

## Decisions

Read placement from the bound checkout and operation names from the resolved planning root. Keep diagnostics outside the lifecycle trust digest and omit guidance text. Select only relevant YAML fields in the standalone wiki and use the repository YAML reader for metadata. Keep change metadata distinct from project settings.

Require dry-run inspection and operator review of overwrite risk. Offline inventory never launches an update.

## Risks / Trade-offs

The portable YAML reader supports a subset of YAML. Skip unrelated prose and surface invalid settings without executing instructions. Verify pointer precedence, malformed values, package parity and projected spec sizes locally.
