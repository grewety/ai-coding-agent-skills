---
metadata_version: 1
artifact: design
change: decouple-recovery-assess-from-packet-cap-01mbadrv05w4m6d7m04bgacqpz
---
# Design

## Context

Both copies of `operator-recovery.mjs` reserve the held projection on assess. Settlement releases that projection and accumulates actual usage except invocation capacity. A settlement copied from a one-packet projection therefore consumes one slot. Zero actual packets already work. The missing distinction is an explicit operator commitment to inspect existing evidence without launching a review packet. Later phases and review preflight consume the resulting assessment charges.

## Goals / Non-Goals

Preserve packet capacity for real reviews while retaining the cost of independent inspection. Keep every ceiling, signed cycle decision and existing journal intact. Exclude retroactive refunds, new reviewer access and expansion of packet authority.

## Decisions

1. Introduce a distinct signed control form of assess, for example a new grant kind `assess-control`, accepted wherever assess is allowed, including finish. Share the existing route and reservation checks. A distinct kind prevents legacy replay from treating an incidental field as authority. Bind the intent through the signed grant, snapshot, phase, policy, predecessor and unique ID. Reject actions, additions and dispositions on this form. Keep independent qualified read-only routes, session exclusion, revocation and expiry checks.
2. Reserve the full projection once. For `assess-control`, the caller sets `entry.verified === true` only after confirming that the report describes inspection of existing evidence and zero execution review packets. The sealed `observation` record in `recovery-custody.mjs` binds this attestation to the settlement event. Journal replay does not inspect the report contents. To verify the zero-packet claim, `settle` checks only that `state.pending` exists, `entry.reservation === state.pending`, `entry.verified === true`, `digest(assessment.evidence)` is valid, `!state.reports.includes(assessment.evidence)` holds and `actual.packets === 0`. Reject any failed check, including a missing, nonzero or non-integer packet count, before releasing the hold. Never substitute the projection or coerce a count to zero. Retain all other usage, signature, journal and ordinary admission checks.
3. Reuse normal settlement for minutes, run and change tokens, invocation release and legacy USD. Preserve review and round counters, phase reconciliation and tighter grants. The resulting packet delta is zero, so review preflight and ledger replay need no compensating subtraction. Keep the existing positive-packet assessment and legacy USD tests. Enforce byte parity for both shared scripts even if low-touch policy needs no edit.
4. Reject signed packet increases as a solution. They would expand execution authority and require every consumer to reconcile a new limit. A blanket exemption would silently rewrite historical costs.

## Risks / Trade-offs

A full packet budget can still block a projected reservation. The change prevents premature exhaustion and cannot recover spent slots. Use isolated synthetic signed journals to distinguish nine control settlements from nine charged assessments, verify cross-phase balances, and reject tampering, duplicate IDs and stale evidence. Deploy matching package versions together. Older readers must stop on unfamiliar grants. Preserve journals and resume with a compatible reader if rollback encounters one.

Keep recovery scripts below 50,000 bytes. Keep README version edits size-neutral, check contributor instruction headroom and retain the reviewer skill limits of 6,499 characters and 500 lines. Sync the scoped distribution pins, runbook, guides and assertions. No dependency on #1329.

## Review boundaries

Include “Read-only sandbox cannot execute shell commands or rehash external files” in `charter.boundaries`. The Driver supplies verification evidence. The Supervisor owns independent charter review. Ceilings are 120 minutes, 12 reviews, 4 rounds and 20 packets. Token limits are 1,000,000 per invocation, 10,000,000 per run and 20,000,000 per change. Implementation and publication require separate authority.
