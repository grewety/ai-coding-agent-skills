---
metadata_version: 1
artifact: design
change: wave10-companion-and-export-limit-fixes-01m8vdk76ya8n13y98jvjpmhp9
---

# Design

## Context

The verified parent tracks 50 reviewer package files. Its `review-inputs.mjs` is 54,735 bytes and the promoted review spec is 38,533 bytes. The two candidate postimages implicated in Wave 10 already exceed 64 KiB at the parent, so even a short version-pin edit can make the candidate unreviewable through the normal export path.

## Goals and boundaries

Keep the change within existing package files and the declared byte ceilings. Keep prior review custody, proof policies and sealed evidence compatible. The local outcome includes the paired reviewer skill and marketplace version bump and synchronized companion pins.

## Decisions

Give whole-file input and readback a 128 KiB bound. The existing constant also applies to diff-request sizing and native replies, so preserve the existing 64 KiB bounds at those call sites. Trace the whole-file bound through blob size checks, attachment and detached-workspace reads, sealed export readback and disposable packet copies. Feed the original full bytes to the existing scanners and hash checks. Retain the 8 MiB aggregate export limit, packet sizing and feasibility, native capture limits, and historical receipt and request interpretation. Trimming the two known files would restore only current headroom and would couple unrelated file growth to review feasibility.

Add the worker-runtime guide to both integrated mechanical companion entries. Use the same guide inventory that drives packaging pin assertions to check that each applicable package's mechanical companions cover it. Include the reviewer-specific guide in that comparison for the reviewer package. This allows other documented mechanical companions and gives newly pin-checked guides coverage automatically. Update only the reviewer skill and its marketplace bundle versions, and reconcile every scoped guide and packaging expectation that refers to them.

## Risks and verification

- Larger complete files may consume more packet capacity. Test the public offline preparation entry point against committed fixtures with the affected paths and over-64-KiB postimages. Check the exported bytes against Git and retain aggregate and packet feasibility checks.
- Shared use of the current bound can widen unrelated input surfaces. Exercise the inclusive 128 KiB boundary and the first rejected byte, and verify that diff and native reply bounds still apply.
- A separately curated test inventory can drift. Derive coverage from the packaging pin-check inventory and show a missing worker-runtime entry fails for each affected package.
- Verify the final package count and core-script sizes, project the delta onto the current spec to check its promoted size, and rerun the repository gates after the final edits.

## Rollback

Revert the scope as a unit if the new limit or coordinated pins regress. Preserve exact historical verifier pins and sealed evidence across upgrades and rollback.
