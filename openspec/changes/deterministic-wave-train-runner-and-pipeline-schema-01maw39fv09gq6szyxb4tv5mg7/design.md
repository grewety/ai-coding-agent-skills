---
metadata_version: 1
artifact: design
change: deterministic-wave-train-runner-and-pipeline-schema-01maw39fv09gq6szyxb4tv5mg7
---

# Deterministic Wave-Train supervision

## Context

Keep the existing claim ledger, wiki commands, Driver handover and review receipts authoritative. The runner coordinates them from private records. A new process needs zero carried Supervisor context. A pipeline selects qualified tools and scheduling within policy. It cannot grant access or replace required evidence.

## Goals / Non-Goals

Support local dry runs, explicit start, resume and read-only `status --json`. Keep manual operation available without a pipeline. Never install adapters, edit profiles, grant retries, bypass review or assume an external merge. Missing prerequisites produce a specific hold.

## Decisions

### Compile the pipeline before claiming

`pipeline-schema.mjs` reads bounded regular files under verified owner-private roots. Validate a versioned `$RECORDS_ROOT/pipeline.json` against a closed schema. Reject duplicate keys, unknown fields, missing required roles, duplicate IDs, cycles, forward stage dependencies, unbounded sizes and invalid limits. Require these stages exactly once in order:

```text
preflight → implement → verify_and_review → fix → integrate → recap → relay
```

The runner owns claim, settlement and loop transitions. Fix is reachable only after rejection. A stage has ordered steps or parallel groups. Resolve `depends_on` by ID against earlier outputs or peers in the group. For example, start host E2E and primary review together, then give a second reviewer the sealed diff and primary findings once primary completes. Never allow a failed dependency to count as a pass. Enforce positive finite per-step timeouts, `max_concurrent_by_stage` and `max_review_rounds` within remaining grant limits. Require `cancel_gates_on_reject: true`, pinned reviewer independence, read-only flags and known output schemas. Reject omissions or overrides of mandatory policy steps.

At each tick and before effects, reread pipeline, grant.json, expiry, revocation, wave-train.pause, holds, parked state, budgets and lease. Publish validated snapshots atomically. Pin a graph digest for the wave and adopt compatible edits at the next safe wave boundary. On invalid edits retain the last known good snapshots for recovery and diagnostics. A bad pipeline cannot replace a valid graph. An invalid or missing grant cannot authorize work from cache. Apply restrictions immediately and require fresh authority for expansion. Cancel affected runs as `CanceledByReconciliation`, drain children, preserve allowed evidence and block successors until resolved.

### Isolate runtime adapters

`agent-adapters.mjs` implements `invoke({ cwd, promptFile, readOnly, model, effort, schema, timeout, signal }) -> { ok, output, rawLog, exitCode }`. Resolve executables and argument arrays from approved bindings. Check real cwd, prompt files and before/after workspace hooks against the assigned worktree and private roots, rejecting symlink escapes and rechecking after hooks. Use strict named placeholders, bounded data inputs, minimal environment and no shell interpolation. Treat findings and issue text as data. Scrub secrets and local paths before retention or display. Return a private log reference. Keep credentials out of prompts and checkpoints.

| Adapter | Required behavior |
| --- | --- |
| Codex | Launch interactive Drivers via qualified Herdr Core `hc run`, verify startup identity, poll `hc ls --json` and require matching handover evidence. Use `hc kill` only for confirmed owned terminals. Support explicit direct CLI and optional codex-app-server with Herdr token and rate-limit telemetry where qualified. |
| Claude | Use `claude --print` with enforced read-only tool restrictions and zero MCP servers. Fail closed if restrictions cannot be verified. |
| agy | Verify plan/settings isolation, stdin behavior and tool denial. Parse bounded stream-json NDJSON and require a unique successful terminal result. |
| shell | Execute approved build, lint, test or Playwright argv with process-tree cancellation. Deploy commands such as Cloudflare require distinct live authority. |

Never silently switch backends. Validate exit, protocol and typed output separately. Require a known review verdict, blocking and minor arrays, or seven answers, spec drift and classified quirks for recap. Allow one budgeted, authorized read-only schema repair of malformed output per step, persisted across restart. Never rerun a mutating operation for repair. Reject inconsistent verdicts, missing proof or a second invalid response.

### Recover from evidence

`wave-train-runner.mjs` owns the CLI, exclusive project lease and atomic `$WAVE_DIR/state.json` under owner-private `$RECORDS_ROOT` or `$VAULT_STATE`. Never use a source checkout as fallback. Verify ownership and ACLs before access. Reuse unchanged record-io primitives. Persist a version, monotonic generation, wave and claim IDs, grant and graph identities, stage, attempt, candidate SHA, remaining counters, operation keys, receipts and halt reason. Flush private temporary files and atomically publish before advancing. Reject stale writers, corrupt records or ambiguous ownership. Status reads only committed snapshots and reports stage, limits, pending work and redacted holds without acquiring a lease, launching tools or repairing files.

Before each effect persist intent keyed by wave, step, candidate and attempt. On success verify the authoritative receipt and checkpoint completion. After interruption reconcile pending intent against the ledger, brief location, worktree, terminal, PR head or inbox receipt. Adopt matching success, resume owned live work, or retry only with proven non-execution and remaining permission. Hold on uncertainty. A checkpoint alone cannot guarantee exactly-once external writes.

### Execute one transition at a time

`wave-train-runner-stages.mjs` maps validated steps onto these transitions.

1. **PREFLIGHT** verifies authority, wiki.mjs doctor, wave-plan recommendation, brief custody and qualified dependencies. Require contribution-admission --preflight for GitHub issue or PR intake before any claim.
2. **CLAIM** invokes wave-train.mjs claim-wave once, verifies the receipt, performs atomic brief-move to Now and creates the dedicated linked worktree. Checkpoint each effect separately.
3. **IMPLEMENT** dispatches and monitors the authorized Driver. Require matching candidate identity and handover before independent verification. Preserve Driver-only Git and task ownership.
4. **VERIFY_AND_REVIEW** binds gate and reviewer evidence to the same candidate and round. A required REQUEST_CHANGES immediately aborts in-flight shell and E2E gates via AbortController. Await termination, ignore late successes and preserve findings. Complete required opinions under policy. Enter **FIX** only within budget, then rerun verification and required reviews on the corrected candidate. Failures, unconfirmed cancellation or exhausted rounds hold integration.
5. **INTEGRATE** routes by merge_authority. For operator projects require authorized Driver commits and separate protected finish. Use pr-watch-snapshot.mjs and Refinery for bounded PR review, CI and Aikido corrections. Reverify changed heads. For external forks record verified submission via Now → Contributed and resume authorized fixes or rebases via Contributed → Now. Never count submission as shipment. Require verified integration before brief-ship. Remove only clean owned worktrees and retire matching terminals after custody checks. Preserve pending contribution evidence.
6. **RECAP** runs on every exit including final, empty-shipment and interrupted waves within remaining authority. Preview wiki.mjs wave-recap without write flags. Supply verified shipped_change_ids, integrated revisions and scoped specs. Run a fresh stateless turn for recap.json, retain all seven answers and Friction Miner evidence, and reconcile the full Spec Drift Audit with --findings and readback. Record gaps explicitly. Prune pitfalls to 15, apply Measured ROI keep-or-revert, route hard governance to Decision Cards and limit auto_promote and next/ overhaul to authorized operational changes. Verify recap proof independently. Missing coverage or blocked retention prevents continuation.
7. **RELAY** classifies quirks and submits only sanitized, deduplicated framework envelopes through Wave A inbox-submit to the verified Target-Hosted Bus hub inbox/incoming/ when binding and grant permit. Record receipt or local disposition. Missing relay permission alone keeps findings local. Ambiguous publication holds for reconciliation.
8. **SETTLE** verifies evidence and calls wave-train.mjs close-wave for the matching claim. **LOOP** rechecks limits, pause, cards, briefs/next/ and a refreshed wave-plan. Continue automatically only on an eligible recommendation with verified prior settlement and recap. Carry counters and deadline across fresh sessions. Report the exact stop reason.

## Risks and verification

Use mock adapters, fake time and private synthetic roots in tests/delivery-operations-wave-train.mjs through tests/delivery-operations-supervisor.test.mjs. Assert ordered receipts for two waves, automatic recap and one hub submission, empty queue and between-wave pause. Reject a running E2E round, observe abort before fix and converge in round two. Inject crashes before and after effects and verify no duplicate launches or writes. Cover invalid reload, stale lease, path escape, secret redaction, malformed output, repair exhaustion, admission denial, external resume, incomplete drift, absent bus authority and byte-stable status. No live services or new top-level suite.

## Migration and rollback

Ship Supervisor 1.31.12 and delivery-operations 1.49.18 with synchronized references, owner indexes, guides, release notes and packaging tests. Target 39 package files from 35, below 46 warning and 50 maximum. Keep each script below 46,000 bytes, within 50,000 bytes and 900 lines, and SKILL.md below 20,400 bytes and within 500 lines. Inspect candidate alerts. Pause before rollback, reconcile outstanding intents and transfer custody explicitly to the manual workflow without resetting claims or budgets.
