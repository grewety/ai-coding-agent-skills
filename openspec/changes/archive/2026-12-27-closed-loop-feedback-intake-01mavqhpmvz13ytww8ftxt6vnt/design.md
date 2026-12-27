---
metadata_version: 1
artifact: design
change: closed-loop-feedback-intake-01mavqhpmvz13ytww8ftxt6vnt
---

## Context

The wiki runtime already validates project ownership and mints IDs in `brief-new`. The Supervisor already binds claims and signed settlements to the original grant digest and checks live authority around publication. Editing the grant to add waves would invalidate those records. A separate ledger lets a successor reproduce the same limits while preserving custody.

## Goals / Non-Goals

Provide exported functions and CLI operations in Supervisor's `scripts/feedback-loop.mjs`. Keep discovery and intake read-only. Only an explicit, authorized extension can write private records. Keep the existing retrospective, Friction Miner, decision gates, private upstream binding and separate permissions for external actions. No note or release can trigger promotion, extension, upgrade, dispatch or message delivery.

## Decisions

### Intake before wave selection

Read bounded regular files directly under `$RECORDS_ROOT/feedback/` in stable filename order. Accept a JSON object or a Markdown note with a restricted frontmatter block containing `status: pending`, `slug` and `title`. Allow optional `friction_id` (1–128 ASCII letters, digits, dots, underscores or hyphens, starting alphanumeric) or `friction_hash` (64 hex digits). Normalize both to lowercase for comparison only. Reject malformed keys. Ignore the body and skip resolved notes. Reject duplicate keys, unknown routing or authority fields, control characters, option-like values and invalid slugs. Keep diagnostics independent of raw note text.

Use the trusted project and hub arguments. Check Git status including untracked files, then index Now, Next, Later and every nested brief under `shipped/` without following links. Strip exactly one leading `Change Brief — ` from the decoded brief title before Unicode, whitespace and case normalization. Leave note titles intact. Compare short slug, normalized title and supplied friction keys against the current batch, brief frontmatter and retained intake records. Any match suppresses the candidate and notification, including a renamed shipment. Check Parked and Contributed with the same keys and refer matches for human review without changing lanes. Strip only a valid minted suffix from existing IDs. Reserve every available key for each emitted candidate. If the inventory is incomplete or changes during inspection, withhold the batch. Emit structured values for `brief-new` with lane `later` and a trusted roster owner when required. Never assemble shell commands. Recheck duplicates and cleanliness before any separately authorized write.

The current `brief-new` template does not store `friction_id` or `friction_hash`. After separately authorized creation, the custodian can retain a private JSON record at `$RECORDS_ROOT/intake/<project>/<change_id>.json` with `project`, the minted `change_id` and the validated friction key. Intake only reads these bounded records. Verify containment and exact project and ID against the indexed brief before joining keys. Reject conflicting or malformed evidence. With neither source of keys, only slug and title can match. Do not infer identity from prose.

Test with a `briefNew` fixture and a note sharing only its unprefixed title. Retain the key separately, ship into a nested directory, change the slug and title while keeping the minted ID and verify that re-intake with the key is suppressed. Test the fallback without a key and the frontmatter-only case.

### Extend a verified grant once

Bind the private records root for extensions to the canonical claim `directory` across rotations. Resolve `wave-train-extensions.json`, `wave-train.pause` and the grant's configured pause file directly there. Refuse any mismatched extension root or unsafe path. Keep `decisionRecordsRoot` separate for decision checks only. Require the exact full `change_id`, live grant binding and separate extension authorization. Parse `--extend-waves` and `--extend-hours` as positive safe integers, each defaulting to three. A grant must reserve expiry headroom for all requested hours above its current effective wall deadline. Wave-only requests with `--extend-hours 0` are invalid. Read independent daily limits from trusted configuration. Reject invalid policy, arithmetic overflow and attempts to change the day's limits through request data.

Use `privateRecordsRoot`, `withPrivateRecordUpdate`, bounded reads and `publishBytes` in `record-io.mjs`. Under the update lock, verify the versioned ledger and uniqueness across its entire history. Record change ID, project, grant ID and digest, UTC timestamp, both increments, effective caps and authority reference. Match replays on grant and terms before charging. Refuse collisions. Sum all grants for the current UTC date under the lock. Refuse the entire request without charging either cap if either total would exceed its cap or the proposed effective wall deadline exceeds `expires_at_ms`, even by one millisecond. Recheck the day, live authority and both pause paths immediately before atomic publication. Stop on uncertainty and reconcile by ID before retrying.

Retain the SHA-256 of exact ledger bytes and entry count in an independently protected receipt bound to the canonical directory after every publication, before acknowledging success or releasing the lock. Carry the latest receipt reference in the verified rotation handover. Under the lock, compare the ledger against the latest retained receipt before extending or continuing. Require any earlier handover to match the corresponding append-only history prefix. Missing expected state, interrupted publication, digest or count mismatch requires reconciliation. Never reset usage on a mismatch. A first unanchored run cannot distinguish a fresh train from loss of all ledger and receipt evidence. With no evidence of prior extensions, preserve legacy bounds until explicit extension authority is verified.

Keep ledger operations in `wave-train-extensions.mjs`. Pass the verified grant digest as an argument from the caller. The helper never imports `wave-train.mjs`, so the CLI and claim path can share it without a cycle. `wave-train.mjs` already occupies 899 of 900 advisory lines. Delegate the limit calculations and keep the integration focused on enforcement. Derive effective bounds separately from the immutable grant for time checks, inventory, claim exhaustion and settlement validation. Add only fully admitted hours to the original wall deadline. Evaluate spent bounds at short entry and rotation against verified effective limits, always enforcing absolute expiry. Never revive expired authority. Use the same grant digest for all claims. Reconcile retained ledger evidence at rotation and before dispatch. Missing expected history, rollback, conflicting grants or corrupt state block continuation. A legacy train with no extension evidence keeps its current limits and claim sequence. Pause and revocation always take precedence.

### Preview propagation after release

Inspect only supplied roots and their immediate wiki children. Reject traversal, symlinks, junction escapes, Windows device names, alternate streams and drive-relative paths throughout discovery and intake. Deduplicate canonical checkout roots and verify each Git top level. Skip on any porcelain output, status failure or unverified runtime ownership. Use the trusted wiki installation's managed `upgrade --replace-runtime` dry run with argument arrays. Never execute scripts from a discovered checkout. Recheck cleanliness before reporting eligibility.

Match the private wiki binding to a unique fresh live session using the qualified adapter. Require explicit idle state and absence of sensitive prompts. Omit uncertain targets. Generate a fixed one-line release notice from validated identifiers, reject line separators and controls, and enforce 500 characters on the final payload. Return data only. Any later delivery needs fresh evidence and separate permission.

### Package and test coverage

List `feedback-loop.mjs`, `wave-train-extensions.mjs` and any other new package files in the package inventory tests. Import and run `tests/feedback-loop.mjs` from the calibrated `tests/delivery-operations-supervisor.test.mjs` suite. Leave shard weights unchanged. Keep guidance in the skill and reference documents because the inherited chain through `skills/delivery-operations/AGENTS.md` totals 24,568 bytes, eight bytes below the 24,576-byte warning.

## Risks / Trade-offs

Read-only previews can go stale. Rechecking at each action boundary costs additional Git and session reads. Retaining all IDs prevents replay across midnight. A ledger exceeding the safe read bound requires operator reconciliation and must never be silently truncated. Test with temporary repositories, controlled clocks, competing writers and synthetic session observations, including failed publication, custom caps, path aliases and unchanged legacy rotation. Synchronize both skill guides, the Wave-Train reference, distribution versions and operator documentation without adding a cross-package import.
