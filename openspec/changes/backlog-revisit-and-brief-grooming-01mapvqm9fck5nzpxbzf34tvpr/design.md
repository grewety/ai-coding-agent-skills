---
metadata_version: 1
artifact: design
change: backlog-revisit-and-brief-grooming-01mapvqm9fck5nzpxbzf34tvpr
---

## Context

Wiki planning already ranks briefs and verifies shipment identities. The installed vault owns a complete, versioned script inventory. The Supervisor validates literal commands before any train action.

## Goals / Non-Goals

Support reversible local backlog maintenance with one operator decision per proposed action. Keep active execution, shipment, shared ownership and remote admission outside the grooming commands.

## Decisions

- Place the commands in wiki-brief-grooming.mjs. Share ranking, prerequisite extraction and shipment rules with wave planning to keep the preview consistent. Compare declared paths to the local Git tree of the verified default branch so ignored files cannot hide deletions.
- Treat identical paths shipped within 30 UTC days as advisory. Include unresolved dependencies and unavailable checkout evidence alongside the ranking. Never infer permission to delete or promote.
- Validate a single target and its references under the wiki writer controls. Preserve original bytes for guarded recovery. Use path-scoped Git operations so unrelated staged changes stay outside the commit.
- Add the module to runtime ownership and recognize the exact preceding inventory. Keep partial inventories blocked. Roll back via a verified vault backup or the previous complete package.

## Risks / Trade-offs

- A new file can look stale. Require human verification before changes.
- A digest or index can drift during review. Recheck at write time and stop for reconciliation on conflicting recovery evidence.
- Ranking alone cannot prove dispatch eligibility. Require the separate readiness-linted wave preview and leave dispatch to a later request.
