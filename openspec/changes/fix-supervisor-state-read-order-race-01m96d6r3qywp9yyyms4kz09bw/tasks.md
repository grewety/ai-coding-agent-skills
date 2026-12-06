---
metadata_version: 1
artifact: tasks
change: fix-supervisor-state-read-order-race-01m96d6r3qywp9yyyms4kz09bw
---

# Tasks

## 1. Supervisor observation and package compatibility

- [x] 1.1 Make `supervisorState()` await all seven records sequentially in reverse causal order and preserve existing integrity checks. In `tests/implementer-runtime.test.mjs`, verify the ordering control fails on the original reader, then pass the deterministic publication and missing-predecessor controls on the candidate. Run the existing runtime tests and retain the Linux lifecycle assertions.
- [x] 1.2 Bump the orchestration skill and bundle and synchronize the mechanical pins listed in the design. Verify the 50-file inventory, the 55,000-byte script limit, and the focused packaging and well-known distribution tests.

## 2. Local candidate verification

- [x] 2.1 Verify the combined candidate with `npm test`, `npm run build`, strict validation of this change, `npm run validate:openspec -- --require-issue`, and the OpenSpec metadata and reference tests. Retain the exact candidate and gate results for independent review.

Phase 2 begins after charter-v1 acceptance, frozen Task-Guided approval, and a separate bounded implementation grant. The Driver owns task updates and Git. Independent review of the exact candidate is required before finish readiness. Final acceptance requires the full hosted test and build jobs on Linux, macOS, and Windows plus a passing Aikido check. Hosted checks, publication, and integration require their applicable separate authority.
