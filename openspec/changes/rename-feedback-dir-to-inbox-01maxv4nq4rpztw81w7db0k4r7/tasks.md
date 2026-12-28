---
metadata_version: 1
artifact: tasks
change: rename-feedback-dir-to-inbox-01maxv4nq4rpztw81w7db0k4r7
---

# Tasks

## 1. Deliver the approved outcome

- [x] 1.1 After charter review, exact plan approval and a separate bounded execution grant, implement and verify secure inbox-first intake with legacy fallback, deterministic shared identity deduplication and unchanged custody and report contracts; update the delta, tests, package versions and applicable mechanical companions within the Goal Contract. Extend existing top-level `fixtureTest` cases in `tests/feedback-loop.mjs` or nest the inbox-only, legacy-only, both-directory precedence and deduplication, fail-closed missing/file/symlink and custody non-collision cases using `await t.test(...)`; preserve top-level titles verbatim and leave `tests/fixture-durations.json` and `tests/fixture-shards.json` unchanged, with `scripts/fixture-duration-parity.mjs` passing. Run the affected suites and all declared gates, inspect README headroom and candidate alerts, and obtain exact-candidate independent review. Record local evidence without claiming publication or integration.
