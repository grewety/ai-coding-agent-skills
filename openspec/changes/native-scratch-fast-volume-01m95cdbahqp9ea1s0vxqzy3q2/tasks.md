---
metadata_version: 1
artifact: tasks
change: native-scratch-fast-volume-01m95cdbahqp9ea1s0vxqzy3q2
---
# Tasks

## 1. Local candidate after charter acceptance and bounded grant

- [x] 1.1 Start from the hosted layout discovery in PR #246 run `47676872642`. Target the distinct Windows `D:\a\_temp` volume subject to runtime qualification and preserve fallback on single-store hosted macOS while supporting qualified distinct local mounts. Deliver selection, fallback and teardown in `tests/test-shards.mjs` with regressions in `tests/native-test-scheduling.test.mjs`, including drive-root AddSubdirectory versus unsafe ancestor rights, immediate-parent checks, and child environment handling. Update `.github/AGENTS.md` and the root cross-reference if needed. Verify focused scheduling, existing serial and portable behavior, strict change and metadata checks, and unchanged inventory and platform guards. Compare local Windows full `npm test` and separate Node V8 coverage runs on baseline and candidate.

## 2. Hosted verification under separate run authority

- [ ] 2.1 Compare the approved parent's existing main CI jobs with authorized candidate PR CI jobs on the same hosted runner classes. Retain full job and test-step wall times, slowest suites, selection and fallback evidence, Windows performance disposition, and macOS full verification. Apply the design's keep/drop criteria and halt before integration if required evidence is missing or scope needs Supervisor reconciliation.
