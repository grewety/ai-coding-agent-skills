---
metadata_version: 1
artifact: design
change: root-scripts-top2-33kb-pure-helper-split-01m9nmnxag2jgnekqsg6rwtjh3
---

## Context

Both entry points combine parsing and validation with filesystem and process operations.

## Goals / Non-Goals

Keep each entry point below 32,000 bytes and each helper module below 16,000 bytes. Leave installation policy, Git operations and hook execution unchanged.

## Decisions

Move installer argument parsing, target construction and inventory summaries together. Move lifecycle option parsing, path and branch checks, hook schema validation and JSON formatting together. Keep imports one-way and re-export the original containment function by reference.

## Risks / Trade-offs

A caller copying an entry point needs its sibling module. Check the command fixtures and use direct rejection tests to guard the existing validation rules. Inspect added script lines for new filesystem or process calls.
