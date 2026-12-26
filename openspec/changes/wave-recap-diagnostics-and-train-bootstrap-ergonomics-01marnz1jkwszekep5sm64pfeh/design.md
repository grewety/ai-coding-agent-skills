---
metadata_version: 1
artifact: design
change: wave-recap-diagnostics-and-train-bootstrap-ergonomics-01marnz1jkwszekep5sm64pfeh
---

# Design

## Context

The verification reader distinguishes file and JSON failures, but auditWave collapses seven checks into one error. auditFriction preserves an unavailable result with null counts. shippedCapabilities skips `none` but groups missing scope with identity failures. extractBriefScope independently expands each spec key into a path. Wave-Train request parsing and actual grant admission are separate.

## Goals / Non-Goals

Make repairs discoverable in one pass while keeping evidence, identity and authority checks intact. No migrations, grant creation, implicit writes or replacement of startup checks.

## Decisions

### Diagnose the evidence that can be trusted

Keep file, confinement, size and JSON checks first. For parsed objects collect all failures in the following fixed order, including absent nested fields when the parent is missing. Return one closed-record error before any write. Use safe labels and expected formats, never input values, raw exceptions or local paths.

| Field | Expectation |
| --- | --- |
| schema_version | Integer 1 |
| project | Matches selected project |
| wave_id | Existing slug syntax, at most 100 characters |
| date | Valid YYYY-MM-DD from 1970-01-01 onward |
| state | completed or halted |
| friction_log.source | Relative JSON path up to 240 characters with alphanumeric, underscore or hyphen components |
| friction_log.sha256 | 64 lowercase hexadecimal digits |

Verify the exact friction bytes before parsing. Keep missing, unreadable and digest mismatch reasons separate. For authenticated JSON, report schema_version, matching project and wave_id, `complete: true`, array shape and each invalid zero-based events index with the supported event kinds. Preserve unavailable reasons and null counts on any failure. Surface additive diagnostics in JSON and human output. A complete empty log still measures zero.

Only suggest `scope_specs: none` after resolving a unique matching shipped brief with missing scope. Tell operators to substitute comma-separated capability keys when specs shipped. Preserve ambiguous identity, invalid key and missing evidence failures.

### Print a pair without writing evidence

Wire `wiki.mjs wave-recap --project <key> --scaffold-record` through option validation and help. Reject combinations with audit inputs or mutation flags. Print a labeled example with exact UTF-8 JSON strings for friction.json and verification.json, including the final LF in the digest. Use a synthetic wave slug and valid date, halted state, matching v1 identities, complete empty events and a relative friction.json reference. Mark the example as synthetic outside the payloads. Require real observations and digest recomputation for real use. Print-only avoids overwrite races and never opens grants or existing records. Document saving only to fresh names under private RECORDS_ROOT with exclusive creation.

### Keep declared and inferred scope separate

Emit the literal default in briefTemplate. Discard trimmed `none` tokens from declared spec lists before expansion, preserving adjacent real keys and invalid empty-element checks. Plain Scope prose declaring `scope_specs: none` contributes nothing. Keep genuine path references, native deltas, explicit scope_paths and dependency checks independent. A global removal from the combined set could hide real edits. Preserve strict checks and historical briefs without the field.

### Aggregate bootstrap checks without starting a train

Route `wave-train.mjs --preflight --project <key> --root <vault> [--records-root <dir>] [--json]` separately from next, revisit, wave-train, decision-gate and refinery. Reject duplicates and dispatch options.

Resolve the canonical installed `release-train-supervisor/scripts/wave-train.mjs` from its module URL. Verify the Supervisor package identity and use its installed parent as the only root for the sibling `wiki-delivery-sync/scripts/`. Before importing helpers, verify the sibling's SKILL.md identity, reject linked or escaping paths and require the expected modules to be regular files confined to that package. Never discover or execute helpers from vault data or the working directory. Preflight requires neither a config root nor `intake-runtime.json`.

Initialize all four ordered entries before helper resolution. If verification or import fails, still return all four in the order below and exit nonzero. Mark dependent checks `blocked` with a remedy to restore the verified sibling package and retry. Continue independent storage and grant checks wherever safe.

Return ordered checks with stable identifiers, pass/fail/blocked status, reason and safe remedy. Render text from the same model. Exit zero only for four passes. Continue independent checks after errors, marking unsafe dependent reads blocked. Use literal command templates with symbolic variables, never interpolated values. For example, suggest `chmod 700 "$RECORDS_ROOT"` only for a verified owner directory with a mode error. Suggest editing the selected PROJECT.md, requesting a valid private grant or repairing the ignored binding as applicable. Never execute repairs.

1. Resolve the project and apply mergeTarget semantics. Report omitted authority as the operator default. Reject unsupported authority and invalid external upstream combinations.
2. Use `--records-root` when supplied, otherwise `RECORDS_ROOT`, as the claim directory passed to startup. If neither exists, fail storage and block grant inspection. Require an absolute path outside Git, unlinked custody, owner and POSIX 0700 or existing Windows ACL checks.
3. Read only `<claimDir>/grant.json` using bounded private reads after storage passes. Never search another directory. Reuse validatedGrant, project matching, clock, expiry, wall deadline and claim-directory pause checks. Preserve live revocation, signature, receipt and claim checks at execution.
4. Check private _meta/local.md with the existing binding parser and checkout selection rules. Require a unique project binding to the expected repository and valid local checkout. Report missing or mismatched bindings without exposing paths.

Follow `claimWave` without creating a claim. Use `grant.decisionRecordsRoot` when pinned, otherwise the claim directory. Reject a missing mandatory pin. Without a pin, any ambient `RECORDS_ROOT` must match the claim directory. With a pin, verify the selected private decision root separately and keep the grant in the claim directory. An explicit `--records-root` also supplies the caller's `recordsRoot` and must match the selected decision root in either case. Use `matchesRecordsRoot` for absolute, platform-equivalent paths. For separate directories, supply the claim directory through the environment and pin the decision root in the grant.

Every blocked grant or binding entry still gives a remedy. Explain how to obtain an authorized grant for the verified claim directory or restore the ignored project binding after its prerequisites pass. Distinguish unchecked inputs from known missing files.

Document the preflight convention in `skills/delivery-operations/release-train-supervisor/references/wave-train.md`. The only grant file checked is `<claimDir>/grant.json`, even with a separate decision root. A valid file alone grants no authority. Startup still requires the live safety and admission checks.

## Risks / Trade-offs

A passing preview can become stale. It grants no authority, creates no directories or claims and never dispatches. Recheck all admission conditions at startup. Test simultaneous errors, malformed inputs, symlinks, permission failures and redaction with isolated fixtures and unchanged file snapshots.

Keep detailed usage in references. Synchronize wiki-delivery-sync and @grewety/delivery-wiki to 1.39.2, release-train-supervisor to 1.31.1 and delivery-operations to 1.49.1. Check the scaffold pin, marketplace, changelog, owning indexes, README, installation and workflow guides, packaging and documentation assertions. Preserve bundle isolation and shared helper parity. Verify both projected specs against 45,000 bytes and wiki skill against 24,000 bytes without sacrificing invariants.

## Verification and authority

Test a fresh project with verified sibling packages, no config root, no `intake-runtime.json`, no `--records-root`, unset `RECORDS_ROOT` and no local binding. Require a real project check, all four results in order in text and JSON, a nonzero exit, actionable storage, grant and binding remedies, and no grant read or write.

Repeat with a missing or linked sibling and valid private storage. Assert four ordered results, blocked project and binding checks with repair guidance, independent storage and grant results, nonzero exit and no vault code execution. Also cover equivalent paths, conflicting unpinned roots, mandatory pins, separate private roots and explicit pin mismatches.

Run the Supervisor suite to exercise the Wave-Train helper and drift audit. Preserve the ambiguous shipped identity assertion and separately test a unique brief missing scope. Cover scope digests, overlap and recap writes in the briefs suite and check environment probe compatibility. Keep calibrated additions inside existing fixtures where practical. Update both fixture manifests together for new calibrated fixtures using verified measurements.

Exercise round-trip scaffolding, tampered bytes, all field failures, strict new and legacy briefs, false and real overlaps and both preflight renderers in the scoped suites. Run the proposal gates including the candidate projection against origin/main. Respect 120 minutes, four rounds, 20 packets and token ceilings of 1,000,000 per invocation, 10,000,000 per run and 20,000,000 per change. Stop for renewed authority on scope drift or exhausted budgets. Rollback restores prior package versions and behavior without rewriting any records.
