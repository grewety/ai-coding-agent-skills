---
metadata_version: 1
artifact: proposal
change: check-candidate-shared-read-coverage-and-comment-safe-exemption-01m9jjjq7fy003wzfqefk75rvt
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/652
---

## Why

The candidate gate can misplace the release manifest read exemption when the
helper appears in a comment or template literal. Retry arithmetic also needs
explicit handling of invalid unary exponentiation and BigInt operands. The
shared-read test currently misses redundant synchronous reads.

## What Changes

- Bind the release manifest exemption to the approved read call in the token stream.
- Reject invalid or BigInt retry arithmetic and keep valid Number arithmetic.
- Verify that the four script checks share reads without synchronous duplicates.

## Capabilities

Use `skip_specs: true` for this correction and regression coverage of the
existing candidate gate.

## Impact

Changes are limited to the two candidate gate scripts, their existing test suite,
and these OpenSpec artifacts. The local phase authorizes verification and one
commit. The Supervisor owns independent review and publication.
