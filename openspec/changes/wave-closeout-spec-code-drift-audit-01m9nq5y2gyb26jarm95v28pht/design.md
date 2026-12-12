---
metadata_version: 1
artifact: design
change: wave-closeout-spec-code-drift-audit-01m9nq5y2gyb26jarm95v28pht
---

## Context

The closed record identifies the wave. Dates alone cannot distinguish concurrent shipments.

## Decisions

Use explicit shipped_change_ids and the Supervisor-verified product root. Preserve legacy friction-only records. Use relative spec and code references with content digests so the recap can stay small and avoid copying product content into the vault. The Supervisor supplies those files in a fresh read-only Direct-CLI session for each request and verifies the returned evidence. The offline CLI launches no reviewer.

Bind results to the record and packet. Keep reviewer prose as recap data. Use a stable divergence key within the capability for cross-wave deduplication under the existing writer lock. Preserve independent write flags and exclude drift from automatic hints.

The authorized companion edits cover wiki.mjs and wiki-help.mjs for dispatch and parsing, both skill versions, scaffold and npm pins, marketplace, catalog and guide versions, changelog and matching tests. The standing grant includes the workflow and Claude guides, documentation assertions and both wiki fixture version checks. Keep the existing package inventory.

Resolve the private wiki binding and read regular blobs from the committed Git tree offline. Each request carries the commit digest and repo-relative paths. Only the Supervisor assesses semantic relevance and confirms findings. The CLI checks response coverage, types and actual citation line bounds before accepting results.

## Risks

A missed path or a missing grant can leave a review incomplete. Report the gap and withhold completion. The Supervisor checks current checkout identity and coverage before accepting results.
