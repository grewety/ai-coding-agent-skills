---
metadata_version: 1
artifact: design
change: token-oriented-review-budget-and-unlimited-mode-01m8s36wafh7342yy72h6hbhd1
---

# Design

## Context

The current ledger reserves integer USD micros, binds those reservations to exact requests and host pins, and retains uncertainty. Direct receipts validate citations against assigned packets. Integrated policy selects USD ceilings prospectively and older plans retain their parent policy. See the proposal and delta specifications for the desired behavior.

## Goals / Non-Goals

Support provider-neutral token accounting and subscription-backed unlimited review without weakening identity, isolation, replay, or finite convergence. Pricing, billing integration and modifying installed profiles are excluded.

## Decisions

- Version admission, ledger and replay: an OpenSpec plan selects new semantics from its adopting integrated parent. A standalone review selects them only through an explicit authorized versioned budget bound to its exact request, host, mode, limits and durable ledger; it needs no OpenSpec parent. Preserve the existing USD reader and original authority for already frozen plans and standalone USD grants. Silently converting USD into tokens is not meaningful and could widen authority.
- Token mode requires finite per-run and per-change limits and a pre-launch conservative reservation. Normalize verified native usage to non-overlapping input, output and reasoning tokens; do not double count reasoning when a provider reports it as a subset. Missing telemetry retains the predeclared bound across invocations even if a finite packet guard stops the run; malformed or unverifiable data stops and retains the bound. Count all outstanding reservations against the change cap until verified settlement or an explicitly authorized evidenced disposition; serialize concurrent claims. Preserve exact request, host, packet and settlement bindings.
- Unlimited mode is explicit and has no token or cost ceiling. A finite packet or round guard is mandatory; the default is two rounds, after which a cross-family second opinion or operator Decision Card is recommended. Review, recovery and grant counts still apply when tighter. This prevents a subscription from implying unlimited looping.
- Prompts cite only assigned packet paths. Classify out-of-packet notes as warnings and continue other eligible packets, while keeping potential findings open and aggregate review non-accepting. Acknowledgement alone is not disposition. Closure requires either a verified fix and independent review bound to the relevant supported evidence, or an independently supported unfounded disposition with evidence and reasoning. Identity, framing, containment, coverage and safety failures remain fatal. Treating every note as receipt-invalid loses remaining packet evidence; treating it as proof would weaken coverage.
- Update the two shared policy copies together and exercise byte equality, package file counts, core-script byte limits, marketplace bundle versions, literal inventory assertions and affected operator-facing documentation. Existing zero-cost external trigger policy is distinct from review accounting and remains intact.

## Risks / Trade-offs

- Provider usage fields may overlap or be absent → validate adapter-specific semantics; never silently double count or claim measured usage for a fallback.
- An unlimited budget can increase resource consumption → deterministic guard and retained authority bound launches.
- Relaxed citation handling could hide a finding → preserve warning and block acceptance until valid disposition; retain all proof and coverage checks.
- New schema can strand old evidence → retain original pinned replay, approval and ledger behavior, with regression fixtures and no automatic conversion.

## Migration Plan

Implement and verify both modes and compatibility in the local candidate, synchronize all affected policy, spec, documentation and bundle metadata, then obtain independent exact-candidate review. Adoption by a future integrated parent is prospective. Roll back via the normal reviewed project workflow; do not rewrite old ledgers or installed packages. Publication and integration require separate authority.
