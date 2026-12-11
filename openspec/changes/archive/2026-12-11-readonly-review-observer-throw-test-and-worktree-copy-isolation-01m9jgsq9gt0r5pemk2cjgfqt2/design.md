---
metadata_version: 1
artifact: design
change: readonly-review-observer-throw-test-and-worktree-copy-isolation-01m9jgsq9gt0r5pemk2cjgfqt2
---

## Decisions

- Pass a throwing callback through the review runner's ancestry observer option and
  assert rejection with the same error object and zero reviewer launches.
- Inspect the primary dependency directory only when retirement already refuses a real
  worktree dependency directory. Keep the existing refusal if the inspection fails.
  When the primary directory is missing or empty, recommend `npm ci --offline` in the
  primary checkout and `--copy-node-modules` for sandboxed Windows Drivers.
- Use isolated Git fixtures to test healthy, empty, and missing primary dependencies.
  Exercise copy creation and retirement with an emptied local copy and check that
  the primary package manifest retains its identity, modification time, and contents.

## Verification

Run the worktree lifecycle, read-only review, OpenSpec metadata, and OpenSpec reference
tests, both OpenSpec validators, the distribution build, and the candidate gate against
`origin/main`. Check the gate report for warnings and headroom alerts and measure
`scripts/worktree-lifecycle.mjs` against the 49,500-byte ceiling.
