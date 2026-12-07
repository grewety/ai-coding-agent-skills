---
metadata_version: 1
artifact: spec
capability: worktree-readonly-review
---
# worktree-readonly-review Specification

## Purpose

Provide a cross-family independent review of a clean worktree revision with a
verifiable write boundary and structured review results.

## Requirements

### Requirement: Independent read-only worktree review

The reviewer SHALL run a fresh, cross-family Direct-CLI review against an exact clean worktree revision, with a bound client and model, a verified read-only boundary, and stdin or file prompt transport. It SHALL handle native POSIX and Windows Git paths, including WSL-linked Git metadata on Windows.

#### Scenario: Review succeeds on a clean exact candidate

- **WHEN** a supported reviewer returns a valid result and the exact worktree revision remains clean
- **THEN** the runner emits a receipt with client, model, session identifier, turns, cost, error status, verdict, findings and coverage limitations

#### Scenario: The worktree changes during review

- **WHEN** revision or workspace integrity differs from the pre-review check
- **THEN** the runner fails the review and withholds an accepted receipt
