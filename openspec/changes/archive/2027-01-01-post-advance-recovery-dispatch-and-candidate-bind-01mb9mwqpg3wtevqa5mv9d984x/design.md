---
metadata_version: 1
artifact: design
change: post-advance-recovery-dispatch-and-candidate-bind-01mb9mwqpg3wtevqa5mv9d984x
---
# Design

## Context

A planning advance sets the source limit, starting usage and candidate. The ledger currently requires a phase-specific cycles grant for both allowance and charging. Dispatch can pass an absent head into an exact comparison, and subsequent advances require the original candidate even after the initial implementation. These checks conflate starting work, correcting rejected work and extending a limit.

## Goals / Non-Goals

Preserve the original correction budget through the signed handoff and identify the first implementation revision consistently across delivery and review. Keep #1301's fourth charter correction, the worktree cleanliness rules, review authority and all ceilings unchanged. No new CLI fields or changes to existing evidence formats are needed.

## Decisions

### Resolve the missing head only at dispatch

In delivery-control.mjs use `candidate?.head ?? identity.plan` for the non-planning correctionAllowance call on initial dispatch. Keep explicit heads and other phases exact. Requesting a snapshot solely for dispatch would subject a lifecycle worktree's node_modules symlink to ignored-output checks. Leave delivery-cli.mjs and change-guard.mjs intact.

### Separate ordinary capacity from grant funding

In both operator-recovery.mjs copies derive eligibility from verified transition history starting with a planning hold and a signed planning to implementation advance. Only implementation and its subsequent review qualify. Share the decision between allowance and chargeCorrection. Check remaining corrections, cumulative capacity when defined and zero liveRecoveryCard blockers. Preserve pending, integration, spend, revocation and expiry guards. Keep completed result verification capped at usage when no work is available.

For ordinary capacity without a grant, charge once without manufacturing a funding entry. Preserve fundingGrant attribution and writer conflict checks for actual extensions. Never use an unused increment as ordinary capacity to bypass its action or phase restrictions. Keep source lineage, history offsets, obligation reopening and assessment invalidation. An exhausted counter still needs applicable active cycles funding. Leave reviewRecovery and review-spend.mjs review accounting unchanged.

### Admit one initial binding

At record-recovery in recovery-custody.mjs inspect the current verified request before appending a changed implementation advance. Require `ancestor(repo, state.candidate, grant.candidate)` and `same(planning(repo, grant.candidate, change, custom).inputs, state.inputs)`. Keep the existing committed-input, signature, previous-head and spend checks. A signed candidate name alone cannot establish Git ancestry.

In advancePhase require the signed planning handoff, implementation to review or finish, empty sources and usage equal to sourceStart before replacing the candidate. Keep exact equality elsewhere, including review to finish. Bind the supplied implementerFamily and implementerSession pair or implementers list through the existing identity checks. Accumulate all writers for assessor and closer exclusions. Replay the same transition in both packages without resetting counters or creating a source edge. Preserve finish obligations and independent proof requirements.

## Risks / Trade-offs

A broad fallback could conceal a stale head or grant extra corrections. In isolated approach-convergence fixtures exercise deliveryCommand dispatch without input.head at 0/3, then the signed C1 advance, reviewRecovery, exact result, finish, integration and archive-change. Exercise direct finish separately. Fork histories for ordinary corrections in implementation and review, cumulative exhaustion, absent cumulative limits, expired or revoked authority, blockers, unrelated commits, changed inputs, writer conflicts, prior sources and mismatched heads. Keep every existing negative assertion.

## Distribution and verification

Keep the delta active during implementation and promote it to `openspec/specs/openspec-planning-and-freeze/spec.md` only through the separately authorized `archive-change` (keeping the projected capability below 45,000 bytes via `check:candidate`). Update `skills/software-development/openspec-delivery/references/operator-recovery.md` so the shipped protocol covers ordinary post-advance correction capacity without a cycles grant, the one-time C1 binding with its ancestry, planning-input, and zero-correction conditions, and writer identities on that advance. Keep each byte-identical recovery helper below 50,000 bytes. Respect all SKILL.md limits including reviewerDistributionMaxChars of 5,500.

Bump openspec-delivery and openspec-development from 1.34.0 to 1.34.1, autonomous-implementation-review from 0.44.1 to 0.44.2 and autonomous-orchestration from 1.34.1 to 1.34.2. Update both Claude bundle entries and all five single-root mirrors for openspec-development. Synchronize scoped indexes, README, changelog, installation, workflow, runtime, reviewer and operator guides and all four distribution tests. Run the exact Goal Contract gates in the authorized implementation phase.
