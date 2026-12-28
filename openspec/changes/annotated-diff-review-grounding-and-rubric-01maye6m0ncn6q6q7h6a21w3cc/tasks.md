---
metadata_version: 1
artifact: tasks
change: annotated-diff-review-grounding-and-rubric-01maye6m0ncn6q6q7h6a21w3cc
---

# Tasks

## 1. Grounded packets

- [ ] 1.1 Implement rendering and the packet-bound exact-anchor index in existing inventoried modules; add the separate optional validated request field `diffProtocol: "annotated-diff-v1"` bound by `requestSha256` and the export manifest (leaving `reviewProtocol: "incremental-v1"` unchanged and composable, without touching `review-runtime.mjs`). Preserve byte-identical legacy packets and prompt when `diffProtocol` is omitted (both unmarked and `reviewProtocol: "incremental-v1"`), raw diff identity, packet limits, rename/empty handling and replay; retain fail-closed binary rejection.
- [ ] 1.2 For `diffProtocol: "annotated-diff-v1"` requests require exactly one leading anchor token (`[OLD:n]`, `[NEW:n]`, or `[OLD:n,NEW:m]`) at the start of `finding.trigger`, validate its file index membership and NEW line (OLD for deletion-only) against `finding.line`, and emit structured `ungrounded-line` diagnostics and `coverageLimitations` entries on failure. Require actionable defects outside hunks to cite the causal changed line's exact anchor or record a structured `coverageLimitations` entry naming path and defect so `candidateResult` cannot report `no_findings` (limiting prose-only remarks to non-actionable observations); preserve legacy and non-diff receipt behavior.

## 2. Rubric and specialization

- [ ] 2.1 Add V0, comment and test quality rubric to the handoff reference and prompts; link it from the tightened skill without exceeding character or documentation headroom.
- [ ] 2.2 Add opt-in repo-local specialization from the verified base/integrated parent Git blob using `ls-tree` and `cat-file`, requiring mode `100644` and rejecting traversal and symlinks. Bind canonical path and blob SHA-256 in sealed evidence; enforce strict schema, locked-invariant checks and fail-closed diagnostics.

## 3. Tests and distribution

- [ ] 3.1 Add offline deterministic modular tests in `tests/review-annotated-diff.mjs`, import them from `tests/review-candidate.test.mjs`, and test end-to-end admission, replay, rubric and containment without changing shard inventory. Prove retained unmarked AND `reviewProtocol: "incremental-v1"` legacy exports/receipts pass `checkExport` and `verifyDirectPacket` with byte-identical packets and prompt, test `diffProtocol: "annotated-diff-v1"` composed with `reviewProtocol: "incremental-v1"`, test that an unanchored actionable defect (via `coverageLimitations` or invalid `trigger` anchor) cannot yield `no_findings`, and test binary fail-closed rejection and exact-anchor side mismatches.
- [ ] 3.2 Bump reviewer 0.39.0 to 0.40.0 and autonomous-orchestration 1.29.0 to 1.30.0; synchronize every scoped documentation, catalog, changelog and packaging companion. Update `tests/release-notes.test.mjs` lines 52–53 to `autonomous-implementation-review | 0\.40\.0 | 44` and `autonomous-orchestration | 1\.30\.0`; keep the reviewer package at 44 files, with no well-known-skills inventory churn or `packageFileWarn` alerts, preserving script and AGENTS chain headroom and shared helper identity.

## 4. Verification

- [ ] 4.1 Run `node --test tests/review-candidate.test.mjs tests/release-notes.test.mjs tests/delivery-runtime.test.mjs tests/implementer-runtime.test.mjs tests/review-direct-receipts.test.mjs tests/review-direct-runtime.test.mjs tests/review-incremental.test.mjs tests/run-readonly-review.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/documentation.test.mjs tests/check-candidate.test.mjs` and `node scripts/build-distribution.mjs`.
- [ ] 4.2 Run the approved OpenSpec CLI exception `openspec validate --all --strict` alongside the direct node commands: `node scripts/validate-openspec-metadata.mjs --require-issue`, and `node scripts/check-candidate.mjs --base origin/main --json`; resolve failures within authority and retain evidence for exact-candidate review.
