---
metadata_version: 1
artifact: proposal
change: aikido-terminal-adapter-and-guard-hardening-01m8sqme8egky8vdbc0dpb5y7h
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/142
---
# Harden terminal adapter custody

## Why

Worker descendants can outlive their leader, captures can exhaust resources, and worker-controlled transport paths can redirect writes. These undermine the evidence boundary for terminal attempts (issues #142, #143 and #144).

## What Changes

- Require identity-bound ownership, termination and positive quiescence of the complete worker tree before publication or handoff readback, including completion, timeout and violation paths.
- Bound stdout and stderr in bytes throughout capture and handle excess deterministically without admitting an unsafe result.
- Confine every transport capture write to the canonical approved root with no-follow and realpath checks, failing closed on uncertainty.
- Add deterministic regression tests using static inspection and mocks, without active exploit or race demonstrations.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `exclusive-worker-runtime`: strengthen terminal attempt lifecycle, capture bounds and transport write custody.

## Impact

Implementation scope is limited to `skills/autonomous-ai-agents/autonomous-implementation-review/scripts/terminal-adapters.mjs` and `tests/terminal-adapters.test.mjs`, plus this change's planning artifacts and delta. The `terminal-adapters.mjs` portion of #143 is in scope; `change-guard.mjs` and `.github/workflows/publish-skills.yml` are excluded. Preserve Linux, Darwin and Windows behavior, fail closed when safety cannot be established, keep the package at most 50 files and the adapter at most 55,000 bytes, and introduce zero opengrep findings relative to main. Planning and review do not authorize execution or publication.
