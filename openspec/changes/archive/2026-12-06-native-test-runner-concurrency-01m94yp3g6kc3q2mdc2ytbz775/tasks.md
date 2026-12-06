---
metadata_version: 1
artifact: tasks
change: native-test-runner-concurrency-01m94yp3g6kc3q2mdc2ytbz775
---

# Tasks

## 1. Explicit native fixture scheduling policy

- [x] 1.1 Replace the inline native concurrency clamp in `tests/test-shards.mjs` with the exported pure `nativeFixtureConcurrency()` function. Keep the default bound at the smaller of the platform process limit — four processes on macOS and other platforms, eight on Windows — and the available parallelism, keep `--serial` at one process, keep unsharded native runs at `min(4, parallelism)`, and accept `AI_SKILLS_TEST_CONCURRENCY` clamped to 1 through 32 without overriding the serial path. Cover the macOS, Windows, single-CPU, serial, unsharded and override cases with focused unit tests in the new `tests/native-test-scheduling.test.mjs`, and state the bound and the override in the `.github/AGENTS.md` runner contract. Keep the complete test inventory, fixture isolation, shard counts, job ordering, platform skip guards and `.github/workflows/ci.yml` unchanged, and do not depend on or modify the manual runner benchmark workflow. Run targeted tests during iteration, then full `npm test`, `npm run build`, `openspec validate --all --strict` and `npm run validate:openspec -- --require-issue`.

## 2. Retained performance evidence and candidate readiness

- [x] 2.1 Retain the measured baseline and candidate wall timings for the macOS and Windows jobs on the required runner class, together with the five slowest suites, and record the comparison with the exact candidate revision. Treat material slowdown, a new timeout, an out-of-memory failure or a new fixture flake as an abort condition that retains the default bound or lowers the override instead of crediting the candidate. Retain gate evidence and obtain independent exact-candidate review within the held local grant.

Publishing, integration, protected closeout, issue closure and any wiki updates
require separate grants. This change ends at local candidate readiness and the
independent review verdict.
