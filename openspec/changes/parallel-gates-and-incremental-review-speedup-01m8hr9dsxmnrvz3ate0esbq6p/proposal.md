---
metadata_version: 1
artifact: proposal
change: parallel-gates-and-incremental-review-speedup-01m8hr9dsxmnrvz3ate0esbq6p
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/98
---
# Proposal

## Why

Repeated sequential verification and full review retries increase delivery latency. Improve the workflow while preserving exact evidence and fail-closed acceptance.

## What Changes

- Run independent gates concurrently in isolated snapshots and seal a single exact-revision bundle; admit a verified checkbox-only child using narrowly defined child gates and parent provenance.
- Profile and accelerate the test inventory while retaining all baseline assertions and measuring comparable baseline and candidate runs; target at least 40% lower full-suite wall time.
- Permit narrowly bound packet receipt retries and local fix-cycle delta review, with fresh sessions, complete zero-waiver coverage and fallback to full review when proof is incomplete. Permit a preamble verdict before the unique terminal receipt frame.
- Provide deterministic gate capture, PR watch and finish preflight commands within existing authorization boundaries; assess concurrency defaults against qualified host limits.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-integration`: isolated concurrent gate capture, proven task-only child fast path and deterministic driver operations.
- `contained-independent-review`: exact packet retries, bounded local delta review, framing and qualified concurrency.

## Impact

Delivery and independent-review packages, their tests, current documentation and affected plugin versions are in scope. CI and external review protections, native task authority, exact SHA binding, zero-waiver coverage and whole-file proof where required remain intact. Existing frozen plans retain their original policy and evidence interpretation. This proposal authorizes planning only; implementation, publication and paid runs remain subject to their applicable separate authority.
