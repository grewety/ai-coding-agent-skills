---
metadata_version: 1
artifact: design
change: openspec-delivery-remaining-34kb-pure-helper-split-01m9ndq1qea8kjfjhz7t96h2m4
---

# Design

## Context

The delivery entrypoints combine Git and evidence access with validation of the returned data.

## Goals / Non-Goals

Keep each edited script below 33,500 bytes without changing evidence formats, gate policy or the package inventory. Leave all filesystem and process operations in their original modules.

## Decisions

Pass already-read values to pure validators. Keep validation order and messages, and re-export the same functions from the original modules. Group tree and gate checks with existing guards, revision checks with workspace inspection, contract checks with delivery control and receipt formatting with receipt validation.

## Risks / Trade-offs

New imports could create cycles or break consumers. Compare the import graph and test binding identity, accepted inputs and rejection paths. Inspect the script diff for added sinks and run the targeted shard, strict OpenSpec and metadata checks, build and candidate gate.
