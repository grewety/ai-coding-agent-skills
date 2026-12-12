---
metadata_version: 1
artifact: design
change: drift-audit-review-followups-01m9nxr6p9ac5ywnz8js14s7tt
---

## Context

A reviewer supplies free text for a public vault. The recap keeps unconfirmed findings too.

## Goals / Non-Goals

Keep explanations useful without copying private data. Preserve existing audit scope, explicit writer grants and deduplication. Never change product files or archived plans.

## Decisions

Reject unsafe summaries at ingestion with a fixed error so the reviewer can correct the evidence. Export the existing scanner from `wiki-check.mjs` as a mechanical dependency to reuse the vault rules without copying them. Supplement it for absolute paths, home references and account identifiers. Render the checked text as quoted evidence in Later.

A tracked line in the expected module already satisfies the implementation citation check. Keep both citations and line bounds mandatory.

## Risks / Trade-offs

Conservative screening may reject legitimate text. Rephrase it with repository-relative references and omit personal identifiers. Verify the scoped suites, strict OpenSpec and metadata checks, build and candidate report before the local commit. The Supervisor owns review and publication.
