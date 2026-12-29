---
metadata_version: 1
artifact: design
change: reconcile-legacy-spec-contradictions-01mb1amwy0k6kf132f256pnkth
---
# Design

## Context

The audit compares published requirements with the code and contributor contract at `6f806446`. OpenSpec replaces a whole modified requirement during archive, so each delta carries its existing scenarios forward.

## Goals / Non-Goals

Make five acceptance decisions reproducible from the shipped controls. Preserve scanner coverage, containment, spend limits, process isolation and existing review pins. Leave runtime behavior, installation guidance, package versions and archived evidence unchanged.

## Decisions

1. Follow `packetConcurrency` in `review-preflight.mjs` and direct settings in `agent-role-adapters.mjs`. Both reject 4 and 5. At 3, incremental review requires a matching qualification and paired review requires two ordered qualifications. A lower setting needs its own admission.
2. Keep the two checks in `scripts/limits.json` distinct. A 5,501-character reviewer file fails distribution in `tests/well-known-skills.test.mjs` even below the candidate warning. In `scripts/check-candidate.mjs`, 5,800 triggers a warning and 6,500 exceeds the maximum.
3. Follow `review-direct-adapters.mjs` and `independent-review-cross-family-and-agy`. Static AgY uses the settings path and format flags in argv. The prompt travels as stream-json on stdin. A long prompt consumes packet budget without enlarging argv. Keep the platform command bound and prompt approval checks.
4. Use the existing current and projected spec thresholds from `scripts/limits.json`. The 45,000-byte maximum allows a warning range that this change must avoid entirely.
5. Use the nine-package inventory in `CONTRIBUTING.md`. Include both optional intent-driven testing packages in full security acceptance. A passing subset cannot establish acceptance.

## Risks / Trade-offs

Full requirement replacement could discard intervening edits. Compare the five blocks again before archive and reconcile any drift before promotion. Measure UTF-8 bytes after projection and again on archive. Stop at 38,250 bytes for any affected spec and preserve every safety condition when revising wording.
