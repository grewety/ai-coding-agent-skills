---
metadata_version: 1
artifact: proposal
change: spec-semantic-lint-and-asi-r1-hardening-01m9m5pt01r11qez8m04sqm3t8
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/777
---

## Why

Wave 101-A review identified four cases where semantic linting or callback range detection needs more precise handling.

## What Changes

- Allow an exact `switch-normative` annotation for intentional `SHALL` and `MUST` normalization.
- Keep semantic keyword checks active when a backtick delimiter is left open at a line break.
- Require a separate `drop-only` annotation for each affected block when a requirement and scenario share a name.
- Recognize the line break after `async` when it ends a class field, and preserve the following method's parameter bindings.

## Impact

The change covers the two local analyzers and their existing test suites. Unique `drop-only` targets retain their existing annotation placement. The local phase brief authorizes verification and one commit. Published specifications and release work are outside this phase.
