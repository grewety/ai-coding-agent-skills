---
metadata_version: 1
artifact: design
change: delivery-docs-spec-wording-and-edge-case-cleanup-01m8s9psn0h5yskardzp5dkj2g
---

# Design

## Context

The integrated parent already has reviewed-rebase lineage and deterministic closure verification. The current docs and scenarios describe their eligibility and disclosure differently. Issue #132's archived receipt documents the N1 and O1 dispositions using an ad hoc waived record. Use that record as historical input for #183 and preserve it in place. The normal receipt guard currently admits schema versions 1 and 2, and requires direct-edit custody for schema 2.

## Goals / Non-Goals

Align the docs, acceptance rules and ordinary entry points for the deferred items. Keep any waiver explicit, narrow and independently verifiable. Preserve frozen behavior, old receipts, existing launch containment, the review budget model and separate finish authority.

## Decisions

1. **Keep the review routes explicit.** Document the exact reviewed SHA, successor SHA and proof used when finish recognizes a reviewed rebase. Route any non-archive change through ordinary implementation review. Require the exact-head factual checklist for archive-only changes that lack deterministic proof. Use the same custody terms in both capability specs, the operator runbook and reviewer guidance.
2. **Use native reviewer evidence.** For an assigned zero-byte regular file, require the Claude Read to pair with a successful zero-line result and match the sealed bytes. Reuse existing path, metadata and byte checks for every other read. Aggregate verified packet and fallback identities to describe mixed-model runs and preserve per-packet provenance. For `agy` native-home, require native fresh-conversation evidence bound to each accepted attempt and reject resume or identity reuse. Keep existing containment and settlement checks.
3. **Bind mechanical substitutions to exact assertions.** Compare changed lines with the discovered parent assertions and their hashes. Check expected old and new package or owning bundle metadata and reject substitutions in neighboring prose or unrelated numeric tokens. Keep substantive edits governed by the explicit Goal Contract scope.
4. **Give waived receipts a distinct validation path.** Validate the receipt kind and inline deferred-item inventory, then reuse the existing Git, exact gate, integration and archive checks. Independently validate the operator's authority and match the authorized exception to the affected review obligation and exact revision. Retain the source review disposition and the follow-up identity. Keep separately waived obligations visible in readback. A valid waiver still requires all unwaived review and custody, including fresh factual review where applicable.
5. **Keep distribution companions synchronized.** Bump delivery from 1.20.0 to 1.21.0 and reviewer from 0.34.0 to 0.35.0. Advance the `openspec-development` and `autonomous-orchestration` bundle versions and update affected assertions and current guides. Verify all four bundles, including `delivery-operations` in the maintainer example.

## Risks / Trade-offs

- The integration spec starts at 44,973 bytes. Replace existing requirement text in place and verify the full promoted UTF-8 byte count. Preserve unrelated requirements, scenario coverage and current-spec identity.
- Reuse reviewer package files at its 50-file ceiling. Keep both package inventories and core script sizes inside their limits.
- A waiver entered in the receipt cannot authenticate itself. Test mismatched decisions and revision custody, missing or malformed deferred items, false deterministic admission, and legacy replay through the ordinary guard.
- A synthetic adapter fixture can verify stream interpretation and reporting. Any live qualification or GitHub/Aikido verification remains subject to its own authority. During protected finish, check the exact PR head for settled Aikido checks and zero unresolved threads before claiming that result.

## Verification

Run the exact local gates in the Goal Contract against the final candidate. Add focused fixtures to the existing reviewer, closeout and preflight suites for the specific failure modes above and rerun packaging checks after final edits. Retain scanner evidence under the selected release policy and record the eventual independent review at the exact candidate head.
