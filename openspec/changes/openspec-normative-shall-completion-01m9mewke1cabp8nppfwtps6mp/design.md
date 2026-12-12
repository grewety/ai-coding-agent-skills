---
metadata_version: 1
artifact: design
change: openspec-normative-shall-completion-01m9mewke1cabp8nppfwtps6mp
---

## Context

The integration spec has 50 standalone uses of MUST. The other two specs each have one remaining prohibition written with MUST NOT.

## Goals / Non-Goals

Use SHALL consistently while preserving the exact text around each replacement. Leave current specs untouched until archive.

## Decisions

Copy each affected requirement in full under MODIFIED Requirements. Match whole words so that identifiers and surrounding text remain intact.

Place the 46 integration switch approvals before the delta section. The linter can read them there and archive excludes them from requirement bodies. The other two requirements already use SHALL and need no switch approval.

## Risks / Trade-offs

Copying full requirements can introduce formatting drift. Compare each projected spec byte for byte against its original with only the whole-word substitution applied. Check that no approval comments survive and that each projection stays below 32,000 bytes. Integration has the least room at 31,321 bytes.
