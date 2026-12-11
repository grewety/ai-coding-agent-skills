---
metadata_version: 1
artifact: proposal
change: macos-timings-ci-spec-parity-and-active-run-fixture-01m9h331q13jcn49cangthx3xq
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/538
---

## Why

The unsharded macOS job lost its per-file timing output, the specs still
describe an eleven-job fallback and label historical macOS replay layouts as
CI layouts, and two PR watch tests pass an option their fixture ignores.

## What Changes

- Restore timing summaries for the single macOS job and assert the ten-job
  matrix and macOS-only timing opt-in in the existing workflow test.
- Align the focused verification fallback and macOS replay scenarios through
  delta specs.
- Give the PR watch fixture an in-progress workflow in the failure and
  review-thread precedence tests.

## Capabilities

### Modified Capabilities

- `ci-supply-chain`
- `native-test-scheduling`

## Impact

Scope is limited to the native CI workflow, its existing hardening tests,
the existing PR watch snapshot tests, and this change's artifacts. The
matrix, scheduled test inventory, action pins, and checkout credential
settings remain intact. The Driver verifies and commits locally. The
Supervisor owns independent review and publication.
