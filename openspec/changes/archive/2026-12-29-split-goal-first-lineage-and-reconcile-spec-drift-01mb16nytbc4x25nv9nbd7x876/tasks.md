---
metadata_version: 1
artifact: tasks
change: split-goal-first-lineage-and-reconcile-spec-drift-01mb16nytbc4x25nv9nbd7x876
---

# Tasks

## 1. Reconcile native scheduling

- [x] 1.1 Separate Goal-First stale controls and archive replay, retain the waiver and all four stale rejections and committed replay assertions, calibrate fixture timings and update inventory counts and sorted-name digests, and recompute the four Goal-First worker estimates in `tests/fixture-shards.json` via the greedy longest-first schedule to match the new durations exactly. Reduce the largest Goal-First fixture duration below 95,298 ms. Record the four-worker estimated peak (currently 96,287 ms), including any increase from duplicated setup, and keep it below the existing 135,000 ms assertion in `tests/test-shard.test.mjs:1000`; a reduction of that peak is not required. Keep CI file-to-shard placement and layout digests in `scripts/test-shard.mjs` and `scripts/shard-weights.json` unchanged; `tests/test-shards.mjs` owns only intra-file worker counts and fixture lanes; synchronize the native scheduling spec from the delta and verify direct Goal-First and Task-Guided runs, exact-once sharding, durations and platform guards with the affected suites.
- [x] 1.2 Export a shared `FIXTURE_NAMES_JSON ` framing/parsing helper from `tests/test-shards.mjs` next to `fixtureNames()` for `tests/test-shard.test.mjs` and `tests/delivery-operations-supervisor.test.mjs` to frame and validate inventories across all four evaluation-child discovery sites: the three unframed paths (historical replay, inventory checks and supervisor registrations in `tests/delivery-operations-supervisor.test.mjs`) and the already framed worker estimates; verify the shard suite handles reporter noise and rejects missing, duplicate and malformed frames.
- [x] 1.3 Run the affected suites, `npm test`, `node --test tests/documentation.test.mjs`, `npm run build`, `openspec validate --all --strict`, `npm run validate:openspec -- --require-issue`, and `npm run check:candidate -- --base origin/main --json`; retain parity and behavioral evidence. Observe equivalent Windows CI peak wall time for regression against the 596-second Wave-51 baseline in run `52547993217` only under a separately authorized run; record a blocked or inconclusive result if unavailable.
