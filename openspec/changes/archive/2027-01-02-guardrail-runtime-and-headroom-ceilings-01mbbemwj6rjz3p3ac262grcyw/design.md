---
metadata_version: 1
artifact: design
change: guardrail-runtime-and-headroom-ceilings-01mbbemwj6rjz3p3ac262grcyw
---
# Design

## Context

Candidate discovery currently chooses different limits by package name. Standalone byte checks visit only expanded packages. Review reuses the inventory helper, installed feasibility has local constants, and heartbeat interprets both live and pinned policy. Archive already reads the shared maximum but metadata repair can grow a spec.

## Goals / Non-Goals

Make every gate explain the same measurement and allow ordinary domain splits. Preserve distinct security, review transport and resource checks. Leave unrelated scripts and capabilities intact. Do not edit installed copies or rewrite historical evidence.

## Decisions

### One repository policy

Keep limits in `scripts/limits.json`. Remove expanded package lists, default variants and reviewer character fields from current policy. Retain the package maximum helper for callers with existing signatures. Cover root scripts and every skill scripts directory in both inventory and standalone checks. Preserve path safety and inspect non-MJS package scripts too. Reuse the repository policy for review inventory and archive.

| Measurement | Advisory threshold | Inclusive maximum |
| --- | --- | --- |
| Package files | 46 | 150 |
| Script bytes | 50,000 | 120,000 |
| Script physical lines | above 900 | none |
| Current or projected spec UTF-8 bytes | 45,000 | 100,000 |
| Cumulative AGENTS.md bytes | 24,576 | 32,768 |
| Compatibility sibling bytes | — | 512 |
| SKILL.md bytes including frontmatter | 20,400 | 24,000 |
| SKILL.md physical lines | 500 | 500 |
| README bytes | 15,200 | 16,000 |
| README lines | — | 300 |
| Claude description characters | — | 200 |

Keep the existing root instruction target. Retain Herdr anchor validation and skill character observations for compatibility. Remove character-based rejection ONLY for the reviewer-entry character cap (`reviewerSkillMaxChars`, `reviewerSkillWarnChars`, `reviewerDistributionMaxChars`) in `check-candidate.mjs`, while strictly preserving the 200-character Claude description rejection in `tests/claude-packaging.test.mjs` and the `24,000`-byte / `500`-line `SKILL.md` limits. Keep `scriptInspectionMaxBytes` aligned with the script ceiling by an equality test because the sink scanner reads that key. Test a prohibited sink beyond byte 55,000 and verify complete static scope checks. No truncation or wider exemptions.

### Diagnostics and archive

Keep warning objects in `warnings` and include package, byte-size and script physical-line warnings in `headroomAlerts`. Report scripts above 900 physical lines under `byte_caps`. In `tests/check-candidate.test.mjs`, exercise both root and packaged scripts with 901 physical lines and fewer than 50,000 bytes. Assert that the gate passes and both arrays contain the line-count advisory with `check: "byte_caps"`. At 900 lines below the same byte threshold, assert that neither array contains a line-count or byte-size warning for the script.

Identify path, value, threshold, unit and suggested domain or capability split. Exercise equality and one unit on either side, including multibyte and CRLF fixtures. Measure individual projections and aggregate only successful deltas, preserving identities. Measure raw bytes before UTF-8 decoding and remeasure the repaired output. Preserve scope refusals and validation failures. In `tests/worktree-lifecycle.test.mjs`, exercise a touched spec in the 45,000–100,000 byte warning range followed by both successful and failed validation.

- After successful validation, emit one warning per affected spec on text-mode stderr. In JSON mode, include `warnings` in the success object on stdout.
- On failure in JSON mode, keep stderr parseable as a single `{ ok: false, error }` object without preceding warnings.

### Standalone tools and replay

At 46 files, report a package warning and recommend a domain split. Delivery feasibility must work without repository files, so keep the locally carried embedded constants in `delivery-status.mjs` as its sole runtime source and verify exact parity against `scripts/limits.json` via `tests/delivery-preflight.test.mjs`. Keep existing measurement fields and non-regular file refusals. Test policy drift with a modified fixture. Avoid importing from outside the installed package. Apply the 120,000-byte ceiling to changed and packaged scripts and the 150-file ceiling to each affected skill. Preserve packet count, cost and Hermes failures. Wiki discovery still reads only regular files of at most 65,536 bytes inside verified homes. In a verified home, test that discovery permits a 65,536-byte regular file and refuses to read a 65,537-byte one. A packaged script of 65,537 bytes passes the separate feasibility size check with a warning. Test unsafe and unverified homes independently with a small regular file.

Heartbeat reads validated tracked policy. For repository policy and `candidate_headroom` measurements, heartbeat classifies the five bounded metrics (`skill-files`, `script-bytes`, `spec-bytes`, `skill-md-bytes`, and `skill-md-lines`) while live heartbeat also retains `pitfalls-count` with its separate advisory threshold. With or without `scripts/limits.json`, a 901-line script below the standard 50,000-byte threshold warns only in the candidate gate and local preflight for exceeding 900 physical lines. A live bound checkout whose `scripts/limits.json` carries legacy-only keys (`expandedPackages`, `defaultPackageFileMax`, `defaultScriptWarnBytes`, `defaultScriptMaxBytes`, `reviewerSkillMaxChars`, `reviewerSkillWarnChars`, `reviewerDistributionMaxChars`) is rejected by live heartbeat as schema-invalid (`unavailable`), reserving legacy-schema parsing strictly for pinned historical replay. Use parity-tested defaults only for absence. Unsafe or malformed policy remains unavailable. Preserve overrides, external stores and pitfall thresholds. Validate legacy policies separately for pinned historical replay, including reviewer characters and former package classes. Never infer a historical verdict from today's checkout. Preserve exact candidate and hash verification. Test tampered evidence and an old capture alongside a new capture.

### Implementation source and scope

Use the runtime and test changes from `ea91d656c4677aff66b857f18d3ffab180f2aadf` as the implementation baseline after approval. Reconcile them with the integrated parent within the approved paths. Leave `scaffold.mjs` and all skill/plugin version updates to #1335. In `tests/well-known-skills.test.mjs`, limit edits strictly to replacing retired `limits.expandedPackages` and `limits.reviewerDistributionMaxChars` assertions with common `limits.scriptMaxBytes` and `SKILL.md` byte/line checks while preserving all existing version strings until #1335.

In `tests/run-readonly-review.test.mjs`, verify that `buildPreDigest` records over-limit skills and changed scripts without throwing. The candidate gate still enforces the ceilings. In `tests/delivery-operations-portfolio.test.mjs`, cover all five default metrics without a policy, valid empty and partial version 1 captures, and rejection of invalid historical values, units, identities and digests. Preserve measured zero for a verified empty capture.

## Risks / Trade-offs

- `tests/well-known-skills.test.mjs` is included in scope strictly to update its retired `limits.expandedPackages` and `limits.reviewerDistributionMaxChars` assertions alongside `scripts/limits.json`, preserving all existing package version assertions until `#1335`. Keep the full Linux suite and distribution checks mandatory without restoring obsolete keys or skipping assertions.
- A portable constant can drift. Compare installed behavior against the canonical limits at both boundaries on Linux, macOS and Windows. Preserve full scan coverage and byte-identical shared scripts. Keep the existing `check:candidate` fixture duration checks, the Blacksmith wall-time warning above 200 seconds (`ciBlacksmithWallWarnMs = 200000` ms), the advisory over-target warning above 240 seconds (`ciBlacksmithWallMaxMs = 240000` ms in `check-candidate.mjs`) and the separate 300-second hard limit per eligible Blacksmith PR job (`ciBlacksmithJobMaxSeconds = 300`) enforced by `ci-supply-chain`.
- If rollout fails, revert policy and consumers together after checking that no new package or spec exceeds the restored limits. Preserve historical evidence and receipts.
