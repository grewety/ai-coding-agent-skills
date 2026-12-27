---
metadata_version: 1
artifact: design
change: rescue-retrospective-across-mid-wave-rotations-01mawt3jh98q80vs8aexwaq9km
---

# Design

## Context

Rotation builds a dry-run wave plan and serializes JSON into `handover.md`. The retiring pane stays responsible until successor verification. Recap validates a wave record under an absolute evidence root and accepts seven explicit answers. Session memory and a replaceable handover alone cannot preserve a wave's history.

## Goals / Non-Goals

Preserve observations recorded before, during and after a rotation at ≥65% utilization or after compaction. Keep existing triggers, attachment checks, pause and deadline handling, evidence requirements and publication authority. Recovery covers durable entries only. Never infer observations from a lost transcript or treat notes as instructions, approval or completed answers.

## Decisions

### Capture at observation time

In an existing module such as `session-rotation-adapters.mjs`, export append, read, validation and grouping helpers without importing CLI entry points. Share a single ordered key list with the existing `RETROSPECTIVE_KEYS` export. Keep dispatch in `wiki.mjs` thin. Reuse private record primitives without changing `record-io.mjs`.

Use `wiki.mjs retro-note` with records root, wave, change ID, phase, session ID, category, summary and optional JSON metrics. Resolve `$WAVE_DIR` to `$RECORDS_ROOT/waves/<wave>`. Bind every record to the selected wave. Require safe bounded identifiers, an actual UTC timestamp and exactly these fields.

```json
{"schema_version":1,"ts":"2026-01-01T10:00:00Z","wave_id":"wave-a","change_id":"example-change","phase":"review","session_id":"session-a","category":"preventable_roundtrips","summary":"A missing fixture caused another review.","metrics":{"rounds":2}}
```

Generate ts on append. Normalize Q1–Q7 or their canonical keys in order to speed_critical_path, preventable_roundtrips, token_efficiency, unexpected_footguns, headroom_pressure, unnecessary_interruptions and plan_overhaul_actions. Limit metrics to a small flat map of safe names and finite numbers. Reject unknown fields, blank or multiline summaries, controls, credential patterns and local paths including Windows and UNC forms. Apply the same checks to every field on read. Escape output for its destination and report only line numbers and safe reasons on failure.

Verify private directories and regular single-link files without following links or accepting traversal. Serialize all appends through `withPrivateRecordUpdate(ledger, update)` from unchanged `record-io.mjs`. It exclusively creates the directory `$WAVE_DIR/retrospective-notes.jsonl.update` with mode 0700. Under that guard check identity after opening, validate the entire batch and existing ledger, then append each bounded UTF-8 JSON line with one append write including LF. Check byte counts and sync before success. Reject contention, torn tails, invalid UTF-8, malformed lines and oversized input. Never skip, truncate or rewrite history. Start with 4 KiB per line and 1 MiB per ledger, checked before append. Readers require a stable snapshot and fail on concurrent mutation. An uncertain write requires inspection before retry.

After a crash, never expire a guard by age. The operator must confirm the writer has settled, verify the private parent and guard identities, and inspect the ledger tail for complete records and already flushed entries. If custody or integrity is uncertain, halt for reconciliation. Otherwise remove only the verified stale empty guard directory and retry only missing entries. Test that a leftover guard rejects both CLI and rotation appends, leaving the guard and ledger bytes unchanged.

### Carry forward the same wave

Only explicit `rotate --mid-wave` permits active linked product worktrees for ongoing Driver work. Still require a clean primary wiki checkout, verified bindings and attachment, absent pause file, valid bounds and unexpired deadline. Allow empty `briefs/next/` only with verified active work in `briefs/now/`. Carry that work forward without selecting or dispatching a new brief. Without the flag, reject active linked worktrees and empty next lanes even when notes exist. Test each condition independently in both modes, plus both lanes empty, dirty primary, pause and expired deadline. Rejected preflight must leave files and panes unchanged.

Activate observation carryover via `--mid-wave`, an existing ledger or repeatable `--retro-note <category>=<summary>`. Split on the first equals sign. Bind final entries to the retiring session, change and phase using verified context or explicit identifiers. Reject ambiguity before effects. Dry runs simulate the combined result in memory. For live rotation flush `--retro-note` entries after preflight and before publishing `handover.md` or `rotation-prompt.md`, launching or retiring. Retain flushed entries if launch fails. Never retire on a failed transfer.

Keep the handover parseable by adding a structured **Carried Wave Observations** section with per-question counts and short excerpts in stable order. Show omitted counts and use a wave-relative `retrospective-notes.jsonl` reference in `rotation-prompt.md` resolved beside the handover. Never interpolate summaries into launch commands. With explicit mid-wave and no notes, report zero and indicate where to append. Preserve ordinary rotation when inactive.

Preserve the 500-character pointer limit in `session-rotation.mjs` and `wiki-wave.mjs` and the separate 4096-byte collision-hint cap in `wiki-wave.mjs`. After adapter edits, measure serialized UTF-8 bytes including escaping, formatting and final newlines. Allow at most 4096 bytes for the **Carried Wave Observations** digest, 16384 bytes for all of `handover.md` including the digest and 8192 bytes for `rotation-prompt.md`. Shorten excerpts at Unicode code point boundaries and remeasure, then fall back to counts only. If any limit still fails, stop before publication, launch or retirement. Preserve required references, holds and the full ledger. Test multibyte input at and above each ceiling, including reduction, counts only and refusal.

### Merge once at recap

Keep `--evidence-root` mandatory for wave verification. Prefer explicit `--retro-notes <file>`, otherwise discover the ledger at the evidence root, its wave subdirectory or the selected `$WAVE_DIR`. Require verified private containment and matching wave identity. Reject missing explicit files, unsafe candidates or distinct ambiguous automatic matches. Only genuine absence during discovery preserves legacy output.

Read all sessions in append order. Deduplicate by wave, change, phase, canonical category, normalized summary and key-sorted metrics, ignoring timestamp and session on replay. Keep the first occurrence and retain original provenance privately. Different changes, phases or metrics remain distinct. Emit `retrospective_notes_count` and grouped supporting context in JSON and rendered recap. Include all distinct sanitized summaries and metrics. Fail before writing if output exceeds applicable bounds.

Validate record answers and explicit `--retrospective` as today, with the explicit file taking precedence. Keep supporting context separate even when answers are absent. A partial set of notes cannot satisfy any completion check. Preserve preview, write flags, existing audit checks and halted-wave handling.

## Risks / Trade-offs

- Repeated identical observations can represent separate events. Include a distinguishing metric or summary when that matters. Deduplication affects the view only.
- In `tests/delivery-operations-briefs.test.mjs` and `tests/delivery-operations.test.mjs`, nest every new case with `await t.test(...)` under existing `fixtureTest` blocks. Add zero top-level registrations and verify `fixture_duration_parity` without recalibration.
- Exercise two isolated sessions with mocked rotation, repeated flags, automatic detection, replay, explicit answers, absent notes and invalid inputs. Assert no dry-run writes, no retirement on failure, no secret or path leakage, and bounded multibyte output. Include wrong-wave, linked-file, concurrent append and torn-line cases in the two authorized delivery suites.
- Keep the wiki package at ≤50 files with zero additions. Use two spaces, keep changed scripts below 46,000 bytes (hard maximum 50,000) and ≤900 lines, and keep SKILL.md below 20,400 bytes and ≤500 lines. Move cohesive logic within existing modules if needed. Require zero new alerts.
- Synchronize wiki skill and CLI 1.39.14 → 1.39.15 and delivery-operations bundle 1.49.18 → 1.49.19 with affected guides, indexes, release notes and packaging tests. Preserve bundle isolation. Limit `tests/delivery-operations-wave-train.mjs:539` to the `recorded?.skill_version` assertion update from `"1.39.14"` to `"1.39.15"`. Leave `deterministicRunner` and all other lines to #1118. Run `tests/delivery-operations-supervisor.test.mjs` for verification only. Exclude edits to that suite, Supervisor sources, tests/test-shards.mjs, tests/fixture-durations.json, tests/fixture-shards.json and scripts/shard-weights.json.
