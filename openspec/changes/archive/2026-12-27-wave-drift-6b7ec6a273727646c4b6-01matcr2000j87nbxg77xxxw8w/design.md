---
metadata_version: 1
artifact: design
change: wave-drift-6b7ec6a273727646c4b6-01matcr2000j87nbxg77xxxw8w
---

## Context

The framework-feedback handoff section in `skills/delivery-operations/release-train-supervisor/references/herdr.md` specifies the payload for a successful notification and a wave record for unnotified briefs. `tests/delivery-operations-supervisor.test.mjs` pins the status in the handoff, the optional identifier in both outputs, and the exclusion of machine-local absolute paths and usernames. The guide explicitly requires the custody status in the unnotified record as well.

## Goals and boundaries

Reconcile that payload contract in the existing `Live nonblocking Herdr notification` requirement. Preserve the surrounding intake, separate notification authority, target selection, custody and local continuation rules. The draft stays confined to the change directory, with current-spec promotion reserved for authorized closeout.

## Decisions

- Replace the complete requirement through one `MODIFIED` delta, retaining the existing success and failure scenarios. Describe the payload for each outcome and the condition for including a worktree label or branch in separate scenario steps so reviewers can check each against the guide.
- Keep the optional identifier tied to linked vault worktree intake. The receiving Supervisor can locate the uncommitted briefs through vault-relative paths and a non-private label or branch name. Both outputs exclude machine-local paths and usernames, including when recording the reason for an unnotified batch.
- Use a spec-only reconciliation. The guide and its existing assertions agree with the delta. Check the unnotified status explicitly against the guide during review because the test's status assertion covers the send. The `release-train-supervisor` skill stays at `1.31.5` and the `delivery-operations` bundle at `1.49.8` on this scope.

## Risks and verification

- A partial `MODIFIED` block could lose routing or continuation guarantees on promotion. Review the delta against the full current requirement and run the focused Supervisor test for the guide contract.
- The current spec is already above its 38,250-byte warning threshold. Replacing only the affected requirement projects 39,001 bytes, leaving 5,999 bytes below the 45,000-byte maximum. Recheck the projected size at candidate verification.
- This change needs no runtime migration. The approved promotion path applies the delta at closeout and validates the resulting current spec.
