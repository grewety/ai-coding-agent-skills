---
metadata_version: 1
artifact: tasks
change: offline-local-skill-doctor-transcript-grader-01maye6m0n2jgck9nqt98j4mer
---

# Tasks

## 1. Offline diagnostic

- [ ] 1.1 Implement and verify deterministic local collection, source overrides, safe traversal, structured degradation, sanitized evidence, four-dimensional metrics and evidence-linked suggestions for Claude, Codex and agy; add isolated synthetic tests for formats, privacy, safety, dry-run and scratch outputs. Pin the per-skill `--json` dimension keys to exactly `efficiency`, `quality`, `procedureCompliance`, and `verbosityBloat`, and assert those exact keys in `tests/wiki-skill-doctor.mjs`. Export an async subtest runner from that file and invoke it via `await t.test(...)` inside an existing `fixtureTest(...)` in `tests/delivery-operations.test.mjs`; add no top-level `fixtureTest` and keep `tests/fixture-durations.json`, `tests/fixture-shards.json`, and `scripts/shard-weights.json` untouched and in full parity.
- [ ] 1.2 Integrate the command and command-specific options with help and managed runtime inventories, retaining prior runtime upgrade compatibility and keeping `wiki.mjs` below 46,000 bytes; cover CLI, installer, ownership and doctor behavior.

## 2. Distribution and verification

- [ ] 2.1 Document flags, limitations, privacy and diagnostic interpretation; synchronize skill, CLI and bundle versions, exact packaged inventory and mechanical companions within declared paths, preserving README and package headroom and the unrelated recovery test. `tests/well-known-skills.test.mjs:130` caps `skills/delivery-operations/wiki-delivery-sync/SKILL.md` at 18,500 B; it is currently 18,475 B (25 B headroom). Phase 2 must tighten or deduplicate minor redundant prose to add the `references/skill-doctor.md` link while staying at or below 18,450 B, without dropping any invariant or raising the cap.
- [ ] 2.2 Run the proposal's directly runnable verification commands, inspect exact candidate scope and headroom, resolve in-scope failures, and retain evidence for independent review under the separately granted execution authority.
