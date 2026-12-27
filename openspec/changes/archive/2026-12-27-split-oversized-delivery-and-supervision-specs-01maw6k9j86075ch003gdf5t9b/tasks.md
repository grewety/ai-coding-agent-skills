---
metadata_version: 1
artifact: tasks
change: split-oversized-delivery-and-supervision-specs-01maw6k9j86075ch003gdf5t9b
---

# Tasks

## 1. Restore wiki and supervision spec headroom

- [x] 1.1 After charter review, matching approval and a bounded grant, verify the unpromoted PR #1 candidate against the approved base. Preserve all 109 requirement blocks and 289 scenarios, both fixture references and all four projected identities and purposes. Confirm each projection is below 38,250 bytes, pass every Goal Contract gate and obtain independent candidate review. Stop at `review-ready` or earlier on drift or missing authority.

For each PR set `OPENSPEC_WAVE_TEST_CLI` in the environment to the resolved absolute path of the pinned OpenSpec 2.4.2 JavaScript entrypoint. Run `node --test tests/delivery-operations-supervisor.test.mjs`. Record the non-skipped pass count and confirm that “native wave archive preserves two members and promotes current specs in scratch” passed. A skip fails acceptance.

Publication and integration require separate authority. Under separate Archive PR #2 authority, verify actual identities, full block and scenario parity, sizes below 38,250 bytes and zero `byte_caps` warnings for all four promoted specs. Rerun every declared gate on the archived tree.
