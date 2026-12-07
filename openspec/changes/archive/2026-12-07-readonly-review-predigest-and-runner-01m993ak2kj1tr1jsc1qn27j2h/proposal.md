---
metadata_version: 1
artifact: proposal
change: readonly-review-predigest-and-runner-01m993ak2kj1tr1jsc1qn27j2h
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/279
---

## Why

Independent reviewers repeat mechanical inventory checks on the first pass and revisit unchanged files after corrections. Give reviewers revision-bound facts and a focused follow-up so they can spend their time on defects, security and spec compliance. A roughly 30% reduction in review turns and tokens is a goal for later measurement.

## What Changes

- Add a repository CLI that prepares a deterministic worktree review pre-digest and a follow-up prompt for an earlier verdict.
- Reuse the packaged read-only launcher and validate a strict JSON verdict against the exact candidate.
- Document and test the offline workflow and reviewer adapter controls.

## Scope

This change covers local execution on the assigned branch. Existing packaged entry points, distribution metadata and hosted workflows remain outside scope. A paid reviewer run, publication and integration require their own authority.

## Capabilities

### Modified Capabilities

- `worktree-readonly-review` gains a repository entry point for deterministic prompt preparation and exact-candidate verdict validation.
