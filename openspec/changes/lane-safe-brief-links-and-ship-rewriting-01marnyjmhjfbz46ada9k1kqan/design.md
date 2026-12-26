---
metadata_version: 1
artifact: design
change: lane-safe-brief-links-and-ship-rewriting-01marnyjmhjfbz46ada9k1kqan
---

## Context

The four active directories and contributed have depth four below the vault. Shipment replaces the lane with two components, `shipped/YYYY-MM`. The lane name changes too. Adding one parent step works for links that already ascend out of the lane, but a sibling link such as `peer.md` would resolve to `shipped/peer.md`. Even a successful lookup there could silently change the reference.

## Goals / Non-Goals

Warn before closeout, show exactly which relative destinations will change and preserve the referenced files and parsed header values. Keep the existing Markdown vocabulary, strict validation, custody and release evidence. Leave inbound references, contribution policy, historical files and unrelated vault content alone.

## Decisions

### Share a destination plan

Use pure span and path calculations in `wiki-markdown.mjs` with vault resolution supplied by the caller. Work from the parsed body and retain original source offsets and line numbers. Track matching backtick or tilde fences and inline backtick runs across lines. Skip code, escaped syntax, scheme URLs and fragment-only destinations. Preserve labels, image markers, optional titles, encoded spelling and fragments. Avoid replacing repeated strings globally or reconstructing Markdown from stripped lines.

Match the existing hygiene scanner's local destination and heading checks. Decode for lookup only, normalize with forward slashes and reject malformed, absolute, backslash, escaping or symlinked paths before reading a target. Require `safeVaultPath` and a verified existing target at each accepted resolution. Keep the current strict failure for missing source targets and broken headings.

Compare the source target with the unchanged destination at depth five. For lint use a symbolic month and treat month-dependent comparisons conservatively. At ship use the validated date. Leave a proven stable reference alone. Otherwise test exactly one leading `../` against the original spelling. Accept only the same vault-relative target, excluding the disappearing source. Refuse ambiguous or mismatched results and direct the author to use a path through a common ancestor. Never search by basename. Apply verified edits from the end of the document and display them in source order.

### Report the risk at intake

Place the shared portability collector in `wiki-markdown.mjs`. In `wiki-check.mjs` use the scanned Markdown map for later, next, now and parked. Report file and line once per affected link. Keep broken links as failures.

- Auto-rebasable links such as `../../PROJECT.md` get an info note explaining that brief-ship will rebase automatically. Do not enter `../../../PROJECT.md` by hand in the active lane. Offer a repo-relative path in backticks as an alternative.
- Unrebasable links such as `peer.md` get a warning directing authors to a repo-relative path in backticks or an intra-vault link through a common ancestor. Strict checks and committed moves reject these warnings.

Opt the wiki-check CLI into info output so default `checkVault` consumers that reject any finding remain unaffected. If info reaches `prepareTransition`, filter only portability notes in `wiki-transition.mjs`. Keep every warning and failure blocking.

In `wiki-overlap.mjs`, call the collector from `lintNextBriefs(root, project)` with the vault root before repository lookup, the empty-Next return and the missing-repository throw. Return collected messages for an empty queue. On repository failure return the messages alongside the original error diagnostic so the wave catch cannot discard them. Otherwise append existing planning and scope findings.

Keep `wiki-wave.mjs` unchanged. Any nonempty readiness list makes `waveNextHint` suggest inspecting readiness blockers. Accept this generic hint and label automatic rewrites advisory in the messages. Assert the hint, unchanged selection and absence of new blockers for an advisory alone. Compare ordinary wave output and test non-Next findings with empty Next and missing repository diagnostics.

### Verify shipment before success

Use the same depth-four to depth-five rebasing for contributed shipment after enforcing existing submission, receipt, integration and lease requirements. Build one plan from the source snapshot before any custody mutation. Check identity, revision, expected digest, gates, date and destination collision in both modes. Dry run prints the move and ordered old and new destinations without writing or settling custody. Revalidate targets and source at the write boundary. Use the existing `upsertField` path for shipment fields. Its `formatYamlScalar` already quotes hashes and YAML punctuation. Verify inserted and replaced values by parsing the result, avoiding double quoting or an independent serializer.

Preserve the commit transition's scoped `checkVault` and rollback. For plain moves also check the affected paths before reporting success, with equivalent owner and evidence context. On rejection restore the original snapshot create-only and remove only a destination still matching the write identity. Preserve concurrent edits, report reconciliation if rollback is unsafe and retain publication-pending custody where applicable. Do not mask failures or require unrelated notes to be clean.

## Risks / Trade-offs

Cover both severity classes with real `wiki-check --strict` and `brief-move --commit` fixtures, verifying a successful automatic case and rollback for a still-resolving unrebasable link at the destination. Test contributed preview and live shipment, including rejection of invalid evidence. Document the advisory hint and manual repair choices. Use synthetic temporary vaults for all four lanes, a decoy target, escaped paths, symlinks, protected spans, stale revision and digest, and injected validation failures. Check both file contents and absence of unintended writes.

## Migration Plan

No data migration. Update wiki skill, scaffold and CLI from 1.38.0 to 1.39.0 and the delivery-operations bundle from 1.46.0 to 1.47.0 together with release notes, installation and workflow guidance and packaging assertions. Keep script sizes below 900 lines and 50 KB. Reverting the package requires no reverse edits to shipped links.
