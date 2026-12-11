---
metadata_version: 1
artifact: proposal
change: candidate-safepath-edge-cases-and-pr-watch-diagnostics-01m9k2zvtew2eek7s11ence8hh
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/702
---

## Why

The candidate path test omits several rejected path forms. In the PR watch
transport-precedence test, a poll count or retry delay failure can leave the
failing stderr and HTTP status pair unclear.

## What Changes

- Cover drive-relative and absolute paths, empty path components, dot
  components, and a NUL byte in the existing `safePath` test.
- Include the stderr and HTTP status pair in each assertion in the PR watch
  transport-precedence loop.

## Impact

Both changes extend existing tests. The current specifications cover the
behavior, so this change uses `skip_specs: true`.
