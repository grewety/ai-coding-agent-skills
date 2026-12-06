---
metadata_version: 1
artifact: tasks
change: native-test-runner-concurrency-01m94yp3g6kc3q2mdc2ytbz775
---

# Tasks

## 1. Bounded native fixture scheduling

- [x] 1.1 Replace the CPU-count clamp in `tests/test-shards.mjs` with the bounded oversubscription policy and expose it as a pure exported function. Keep `--serial` at one process, keep unsharded native runs at `min(4, parallelism)`, bound the bound at twenty processes, four times the parallelism and 512 MiB of host memory per process, keep it independent of the runner provider, and accept `AI_SKILLS_TEST_CONCURRENCY` clamped to 1 through 32 without overriding the serial path. Cover the four-core, eight-core, memory-bounded, single-core, serial, unsharded and override cases with focused unit tests in the new `tests/native-test-scheduling.test.mjs`, and state the bound and the override in the `.github/AGENTS.md` runner contract. Keep the complete test inventory, fixture isolation, shard counts, job ordering, platform skip guards and `.github/workflows/ci.yml` unchanged, and do not depend on or modify the manual runner benchmark workflow. Run targeted tests during iteration, then full `npm test`, `npm run build`, `openspec validate --all --strict` and `npm run validate:openspec -- --require-issue`.

## 2. Per-runner-class performance evidence and candidate readiness

- [ ] 2.1 Retain baseline and candidate macOS and Windows wall timings for each measured runner class, together with the five slowest suites, and record the comparison with the exact candidate revision. Use the required native job and, when the manual runner benchmark workflow exists, its alternative-provider rows as additional evidence. Treat material slowdown, a new timeout, an out-of-memory failure or a new fixture flake on any measured runner class as an abort condition that reverts the candidate or lowers the override instead of crediting it. Retain gate evidence and obtain independent exact-candidate review within the held local grant.

Publishing, integration, protected closeout, issue closure and any wiki updates
require separate grants. This change ends at local candidate readiness and the
independent review verdict.
