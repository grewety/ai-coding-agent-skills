---
metadata_version: 1
artifact: design
change: legacy-test-suite-windows-macos-portability-01m90qxq5yq8qrjmskk1g3w1m9
---

## Context

The #195 baseline located failures in trusted Python discovery on macOS and in Windows path checks, hardcoded Git, ACL inheritance, directory fsync, tar, environment aliases and POSIX process fixtures. Issue #217 owns the Herdr execution path in the parallel worktree.

## Decisions

1. Resolve Python and Git through the existing trusted executable discovery or qualified fixture mechanisms. Exercise macOS Python discovery without assuming a fixed system path. Test Windows PATH casing without accepting conflicting aliases.
2. Use native absolute-path handling while retaining canonicalization and symlink or junction refusal. Preserve file flush and atomic publication and use platform-aware directory durability where supported. Exercise real private NTFS custody with deterministic owner-private fixture roots. Apply extended Windows path syntax only at the native ACL boundary, and keep CLI probe temp directories disposable and owner-private.
3. Exercise tar using a native-capable archive path or the verified local-path option. Port shell fixtures where their behavior remains meaningful. Preserve platform-specific coverage where its native prerequisites are available. Explain new or revised skip guards and retain the established guards for fixtures owned by another change.
4. Exclude verified recovery entries from ordinary round accounting while preserving recovery, packet and spend ceilings. Revalidate tracked citations against exact Git blobs. Classify generated attachments from the sealed export inventory and verify their provenance there, without treating them as Git-backed carryover.
5. Update the baseline capture recognizer in the delivery package for a successful count of at least three Python tests, with regression cases for larger successful counts, undersized counts, and failed controls.
6. Enable the complete inventory on each native CI runner and keep aggregate verification dependent on all three jobs. Update package versions, mechanical companion assertions and current guidance together. Preserve package byte identity and count limits.

7. Promote the portability requirements into the focused native-delivery-portability capability. The integrated openspec-integration spec is already 44,975 bytes against its 45,000-byte limit. This separate capability avoids rewriting existing requirements simply to fit the new text.

## Verification

Run the full inventory on each native OS and associate any failure with its fixture and owner. Make failure-driven portability corrections only in the enumerated Goal Contract scope, preserving test assertions and negative controls. If a failure needs a change outside that scope, including a #217-owned path, record the affected test, host and evidence, then stop for a scope decision.

Focused fixture tests cover native paths and ACL rejection, trusted tools, tar, environment aliases, recovery accounting, attachment carryover, and security capture parsing. Run the repository test, build and strict OpenSpec gates locally. Verify full native CI, scan findings and timing using exact-candidate evidence under the applicable separate authority. Use the existing Linux assertions for containment features specific to the Linux kernel. Inspect the promoted spec inventory, assert the existing integration spec remains within 45,000 bytes, and verify changes against the exact downstream CI and scanner gates.

## Risks

Path conversions and scratch setup can obscure unsafe aliases. Keep checks fail-closed and cover both accepted and rejected inputs. Portable test adaptations can silently shrink coverage. Preserve behavioral checks across hosts, reconcile the test inventory and identify kernel-only skips. Keep #217-owned files outside the implementation scope.

