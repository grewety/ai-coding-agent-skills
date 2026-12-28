---
metadata_version: 1
artifact: design
change: bounded-triage-recovery-and-between-wave-update-01maw39n21q3j2zaxmnsf68tbr
---
# Design

## Context

`pipeline-schema.mjs` strictly validates stage shapes and currently accepts model and effort labels; `agent-adapters.mjs` passes them to adapters. `wave-train-runner-stages.mjs` already validates recap quirks and relays framework entries, while `wave-train-lifecycle.mjs` owns claim admission. Preserve these authority and relay boundaries. See proposal for scope and staged authority.

## Goals / Non-Goals

**Goals:** Make recovery and update decisions deterministic, observable, confined and compatible with existing grants and records.

**Non-Goals:** Running arbitrary model-generated commands, changing wiki package ownership or replacing existing review, claim, lock and security checks.

## Decisions

### Bounded triage

Add `triage-recovery.mjs` to build bounded sanitized diagnostic bundles containing stage, step/command, exit code, output tails, git status and prior actions. A fresh scoped Triage LLM returns a strict JSON object with exactly these keys: `diagnosis` (non-empty string), `recovery_action` (non-empty string or typed allowlisted recovery descriptor checked against forbidden actions), `retry_stage` (boolean), `classification` (`project`, `framework` or `environment`), and optional sanitized `quirk` with exactly `friction_key`, `root_cause`, `reproduction` and `prevention_proposal`. Reject missing required keys, invalid types and unknown extra keys at either level. `retry_stage: true` requests retrying the failed stage only after an admitted safe recovery; `false` stops triage immediately and transitions to clean halt and escalation. Treat output as untrusted: admit only typed allowlisted actions checked against scope, tests, gates, destructive operations and sibling paths; reject unknown or repeated actions. Do not execute arbitrary shell strings.

Validate `max_triage_attempts` in `pipeline-schema.mjs` as a positive integer in 1..20, default 5, to bound runaway retries. Validate `stall_timeout_ms` in `pipeline-schema.mjs` and keep its backoff retries separate from hard `TRIAGE_RECOVER` attempts. For eligible unexpected stage failures, enter and persist `TRIAGE_RECOVER` before `TERMINAL`, storing `failedStage`, `triageAttempts`, `maxTriageAttempts`, `priorActions`, `diagnosticDigest` and accumulated `triageQuirks` in `state.json`. Append each sanitized attempt, escalation and outcome atomically to owner-private `$WAVE_DIR/friction-log.json` using a dedicated helper without changing shared `record-io.mjs`. `SecretInPatch`, `CanceledByReconciliation`, unconfirmed process tree cancellation, grant, pause, custody or revocation holds, and exhausted review rounds are ineligible and halt immediately under existing fail-closed handling.

Give retried step and hook `ctx.effect` identities attempt scope incorporating `triageAttempt` alongside `round` and `step.id`, so the retry invokes the failed step instead of replaying its cached `{ failed: true }` receipt. Preserve original receipts and reconcile uncertain effects before any retry; never replay an uncertain effect blindly. Restart during or after `TRIAGE_RECOVER` reads persisted `triageAttempts` and `friction-log.json` without resetting the counter, reconciling interrupted writes and effects before continuing. Fixture tests must prove a failed step is genuinely invoked again and succeeds on attempt 2, and that restart preserves the attempt count.

Exhaustion or a governance boundary halts, retains the full sanitized report and emits one numbered Decision Card via existing hooks. Merge confirmed framework quirks into recap and relay through existing envelope validation on both success and halt; record held when binding or grant is absent. Map root cause, reproduction and prevention into sanitized envelope fields, never machine-local paths, usernames or secrets. Recheck scope and grant at execution, not just at LLM validation.

### Effort profiles

Add `effort-profiles.mjs` with explicitly qualified `(client, model)` `supportedEfforts`, `defaultEffort`, `maxAutoEffort` and `timeoutMsByEffort` for codex, claude, agy, grok and mcode. Validate profile and adapter support separately: adding a profile does not silently authorize or implement a transport. Preserve model-specific lattices, Grok timeout cliffs and Mcode thinking headroom. Select the configured capable default for Phase 1/2 and triage at medium when supported; low is for mechanical, docs or closure work. On failure or review rejection advance one supported rung and its timeout, clamp at high; never auto-select xhigh or max. At high, request a model-family second opinion or a Decision Card when budget is exhausted. Record client, model, effort, escalated_from and reason in wave and friction evidence. Unknown or unsupported combinations hold with an actionable diagnostic. A table avoids unvalidated universal effort assumptions.

### Between-wave updates

Add `between-wave-update.mjs` and call only before a new claim, after prior wave settlement and before any mutation. Validate `update_policy` in `pipeline-schema.mjs` / runner configuration as `auto`, `relevant-only` or `manual`, defaulting to `manual` so existing projects do not auto-update without opt-in. Read `$HUB_BUS/broadcast/release.json` as data, never shell; missing or unreachable bus records a sanitized warning and allows the planned wave. `shouldUpdateBetweenWaves` requires an authorized `auto` or `relevant-only` policy, verified newer version/SHA or previously hit resolved friction key, a completely clean vault, and no active sibling vault lock or wave mutation; manual never applies. Revalidate under a shared exclusive update/claim coordination mechanism immediately before mutation to avoid a check/use race. Malformed, incomparable or untrusted metadata holds the update rather than guessing. Qualified host callbacks snapshot a recoverable baseline, perform the update, run `wiki.mjs doctor` and `wiki-check.mjs --strict`, and verify their results. Success writes an authorized bound ack and then starts the wave; missing relay authority holds the receipt. Failure restores and verifies the known-good baseline, records a sanitized framework quirk for relay or hold, and proceeds with the planned wave. If restoration cannot be proven, hold safely and emit a Decision Card instead of running against an unknown baseline. No broadcast controls executable commands or grants authority. This explicit exceptional hold preserves custody where uninterrupted operation cannot be verified.

### Packaging and limits

Add fixture scenarios in `tests/delivery-operations-wave-train.mjs` and `tests/delivery-operations-supervisor.test.mjs` as awaited nested `t.test(...)` subtests inside existing registered fixtures. Keep `tests/fixture-shards.json` and `tests/fixture-durations.json` untouched and preserve exact `runner:` title and inventory assertions.

Separate the three domains into small helpers, preserving existing public interfaces and complete canonical distribution. The current package has 39 files; three proposed helpers leave margin below 46 warning and 50 maximum. Keep each script below 46,000 byte warning, 50,000 maximum and 900 lines without packing or dropping invariants. `skills/delivery-operations/AGENTS.md` is near its cumulative 24,576-byte warning: refactor existing prose without losing responsibilities to stay strictly below it and avoid new candidate alerts. Update exact sorted package inventory, versions and all listed mechanical companions together. Do not modify excluded shared records or wiki code.

## Risks / Trade-offs

- Untrusted output or partial sanitization → strict typed action admission, path containment and sanitized fixtures including secrets and local paths.
- Races or failed rollback → revalidate exclusive custody at mutation and prove restored baseline; hold on uncertainty.
- Stale or unsupported profile data → explicit qualification, bounded timeouts and fail closed for unknown models; preserve existing pins.
- A recovered quirk could disappear at halt → persist before transition and test both recap and relay/held dispositions, including retries and deduplication.
- Explicit no-spec scope despite behavior change → surface to charter review; do not modify shared specs in this phase.

## Migration Plan

After separate approval, add backward-compatible defaults, fixture tests and package companions. Verify affected suites and full prescribed gates in the linked worktree. Deploy only under separately authorized publication and qualified host operations. Roll back a failed update to its captured verified baseline; preserve evidence and hold if restoration is uncertain.
