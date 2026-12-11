---
metadata_version: 1
artifact: proposal
change: harden-subdir-recursive-cleanup-retries-and-add-check-candidate-guard-01m9j727fnck1erxgcene8e0fx
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/618
---

## Why

Transient filesystem errors can interrupt recursive removal of installer
staging directories and private test fixtures. The candidate gate should
catch new cleanup calls that omit retries before they reach CI.

## What Changes

- Apply Node's native retry options to the three remaining subdirectory
  cleanup calls while preserving their existing force settings.
- Scan repository scripts and test modules for recursive removal calls
  that omit retry options. Retain the existing Windows retry loop in the
  agent setup test.
- Verify the guard in the existing candidate test suite. This internal
  maintenance change uses `skip_specs: true` and preserves the test file count.

The Driver owns the local commit and verification. The Supervisor owns
independent review and publication.
