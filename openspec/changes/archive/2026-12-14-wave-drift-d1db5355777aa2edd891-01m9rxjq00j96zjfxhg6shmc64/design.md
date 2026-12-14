---
metadata_version: 1
artifact: design
change: wave-drift-d1db5355777aa2edd891-01m9rxjq00j96zjfxhg6shmc64
---

## Context

`manualEvidence` preserves an optional title pin through `validateManual`. The manual branch in `citations` returns immediately after validation, leaving only the body in the map. Both consumers therefore miss the title even after source verification.

## Goals / Non-Goals

Restore title evidence for manual snapshots while retaining the existing schema, privacy boundary and body-only behavior. Leave provider capture, analyst transport and admission policy unchanged.

## Decisions

After validating the manual snapshot, register its own `title_sha256` when present through the existing `add("title", value.title_sha256)` before returning. Deriving availability from caller input would allow unbound data. Separate checks in each consumer would risk inconsistent rules.

Reuse the exact source count, per-ID byte digest, aggregate size, UTF-8 and attachment processing in `analysisEnvelope`. Keep `validateAnalysis` checking each cited ID and pin, rejecting repeats and cleaning HTML and bidi controls. Analysts can cite a subset of the supplied sources.

Both Supervisor scripts can stay unchanged. `contribution-analyst.mjs` passes the caller's `sources` Map directly to `wiki.analysisEnvelope`, so it already carries title bytes. In `contribution-admission.mjs`, `--manual-source-file` sets the manual confirmation's source file for `verifyManualSource`. That path verifies provenance and never constructs the analysis envelope.

## Risks / Trade-offs

Callers supplying only the body for a titled snapshot must supply matching title bytes. Never synthesize a title or silently drop the pin. Use distinct synthetic title and body bytes through manual ingestion and analysis to detect swapped hashes. Check both success and rejection paths in the existing briefs suite.

Limit packaging edits to the listed companions. Keep wiki SKILL.md at 20,358 bytes and root AGENTS.md at 30,342 bytes or their smaller verified baseline sizes, with pin changes only. Rollback before publication can revert the scoped patch and companion pins together without migrating records.
