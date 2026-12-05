---
metadata_version: 1
artifact: design
change: delivery-speed-ci-and-review-reliability-01m92f85zz6rpfzeq1rfh8yb6g
---

# Design

## Context

The existing review ledger charges every packet across planning and execution. A planning packet plus candidate rounds of five and six packets consumes 12 entries before any retries. Signed extensions currently work on a subset of spend caps. The integrated planning context already knows the low-touch token policy, but the resolved delivery policy loses it before continuation.

Reviewer admission pins the launch environment and currently incorporates shell-dependent PATH ordering. Agent discovery delegates executable lookup and version checks to shared discovery code. The Windows lookup currently assumes native executables. PR watch already has an exact-head read-only implementation behind the delivery command.

## Decisions

### Cumulative packet authority

Distinguish per-export packet limits from the cumulative ledger ceiling. Set prospective defaults and integrated limits sufficient for the observed 12-packet sequence while keeping reviews, rounds, ledger storage and spend independently bounded. Exercise the normal integrated planning and review entry points on one fresh ledger using the shipped packet settings with no overrides or extensions. The one-, five-, and six-packet reservations must all succeed.

Add packet limits to the signed extension contract with an explicit compatibility path for older signed payloads. Require the signed grant's policy revision to match the verified integrated parent that governs the frozen plan and ledger. Reject a policy mismatch even when both policies have identical numeric caps. Validate exact base caps, signature, operator key, change, plan and ledger identity, validity window, replay and integrated maximum. Run the capacity checks under the existing reservation lock. Preserve historical limits, settlements and missing-telemetry holds.

### Brief policy propagation

Carry the verified integrated low-touch policy into the resolved delivery policy. Verify the frozen brief and token spend evidence against the same ledger under that policy. Preserve the inherited USD boundary. Approval and execution authority remain separate from finish.

### Runtime and discovery identity

Derive versioned admission identity from actual resolved trusted executables and applicable config and runtime roots. Normalize only proven irrelevant PATH ordering. Preserve order anywhere it can change an executable or subprocess that the route can select. Keep preparation, admission, live run and offline replay consistent, including compatibility for previously retained evidence. Add deterministic Windows shim discovery for .cmd, .ps1 and .bat with explicit safe invocation or validation. Use fixed interpreters where needed, preserve executable trust and never hand a mutable command string to a generic shell. Include a negative fixture for changed resolution or an unsafe shim.

### Reviewer command denial and PR polling

Enforce an explicit command-denial setting such as `command(*)` for the scoped static-only AgY delta route. Verify the installed client's contract and effective setting before allowing use. Fail closed if enforcement is absent or unverified, and preserve the original containment and settlement boundaries on existing routes. Reuse PR watch's current repository identity checks and polling implementation when accepting `--repo`. Explain invocation scope and deadlines in help and exercise read-only behavior in the fixture.

### Package custody and evidence

Edit existing package files in place. Compare shared file bytes, count canonical and published package members, and bump both selecting marketplace bundles and the affected skills in the same change. Reconcile root and child contracts, affected distribution and operator guidance, and the package assertions enumerated by the integrated mechanical-companion map. Keep machine-specific evidence in private records. Use focused synthetic tests for positive and fail-closed paths, followed by the frozen full repository gates and approved Hermes and Opengrep comparison.

## Alternatives

A fresh ledger per round would split cumulative custody and lose retained charges. Hashing a sorted PATH alone would allow order-dependent tool substitution. A prompt asking AgY to avoid commands cannot enforce static-only access.
