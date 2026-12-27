---
metadata_version: 1
artifact: design
change: wave-drift-514ccca1ad47228c4b3b-01maqtbb00wzsqsckqk5a17nep
---

# Design

## Context

`briefShip` reads the project profile and uses `mergeTarget` to distinguish an operator-owned project from an external contribution target. The CLI defaults an absent `--receipt` to `none`. The external path requires a contributed brief, a 40-hex commit and a 64-hex receipt. The shared input check defaults a nullish receipt to `none` and rejects an explicitly empty string before writing. The two authority paths already share destination, preview and custody safeguards.

## Goals / Non-Goals

Make it clear which evidence the closeout writer verifies, which inputs the CLI validates, and what the shipped brief records. Keep receipt verification in the adopting project's existing closeout path and preserve the portable CLI's flags and stored field formats.

## Decisions

1. **Verify before invocation.** Read back the integration commit and archive for both authority modes. For external authority or any supplied receipt, use the project's verifier to reconcile the receipt bytes, digest, integration and archive identity. An adopter that requires a receipt for operator-owned closeout continues to enforce that policy. Retain the same evidence checks at retry and stop on changed or conflicting evidence. The CLI takes the verified identifiers and checks their shape and applicable custody. It receives no receipt bytes to compare.
2. **Preserve the receipt input distinction.** Document omission and the existing `none` sentinel for operator-owned shipments. Preserve a verified digest when supplied. Keep the nullish default in validation so `--receipt ""` fails instead of passing as omitted. The later stamping fallback is reached only after validation. If fixture assertions confirm this behavior, the runtime source needs no edit.
3. **Use existing shipment fixtures.** Extend the operator-owned shipment block to assert the stored `none` value and refusal of empty or malformed receipts before mutation. Extend the contributed shipment block to verify digest persistence and refusal of omitted, `none`, empty or malformed receipts. Exercise malformed or missing integration input and source preservation in the relevant existing blocks. Reuse existing archive conflict coverage. Check changed evidence at the documented preflight or replay verification boundary.
4. **Release synchronized patch versions.** Move `wiki-delivery-sync` and `@grewety/delivery-wiki` from 1.39.8 to 1.39.9 and the `delivery-operations` bundle from 1.49.8 to 1.49.9. Synchronize the canonical skill, scaffold runtime pin, npm manifest, marketplace, changelog, guide pins and affected assertions within the proposal scope. The Supervisor sibling owns its package.

## Risks / Trade-offs

- Treating a well-formed digest as verified evidence could accept a stale receipt. Keep the verifier step explicit and retain its evidence for retries.
- Treating an empty value as omission could hide a failed digest lookup. Assert rejection and compare the active brief and shipped destination before and after the refusal.
- A version pin can drift across release surfaces. Check the packaged inventories, updated installation guidance and release assertions together.

## Migration Plan

Existing shipped records retain their field values. Publish the compatible package update through the separately authorized release path after local verification and review.
