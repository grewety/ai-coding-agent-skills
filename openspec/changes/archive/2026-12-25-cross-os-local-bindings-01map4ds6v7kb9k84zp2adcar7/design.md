---
metadata_version: 1
artifact: design
change: cross-os-local-bindings-01map4ds6v7kb9k84zp2adcar7
---

# Design

## Context

All wiki commands consume project rows from the same private frontmatter reader. Registration can serialize those rows back to disk.

## Goals / Non-Goals

Support shared notes without mount inference, migration or new dependencies. Preserve checkout identity, ignore checks and external store isolation.

## Decisions

Select each root independently before validation. Check the key set and string types across platforms, then validate only effective paths using the selected path grammar. Use native filesystem checks on the host. Keep declared values separate from effective fields for explicit registration writes.

## Risks / Trade-offs

A missing repository mapping stops the read. Supply a default or a mapping for each runtime. An absent optional store path retains normal store discovery. Older runtimes reject new keys, so upgrade all readers before adding overrides.
