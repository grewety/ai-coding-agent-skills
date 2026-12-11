---
metadata_version: 1
artifact: proposal
change: check-candidate-skill-sinks-and-py-fixture-coverage-01m9kk63npag2amgfg66twtx27
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/729
---

## Why

Aikido can flag packaged JavaScript helpers that pass a path parameter straight
to a filesystem call. Catching additions in the local candidate check lets
contributors address them before pushing.

## What Changes

- Warn under `script_sast_sinks` when an added line in a packaged skill script
  forwards a function parameter directly to a supported filesystem call.
- Cover newly introduced wrappers and unchanged legacy calls with local Git
  fixtures. Exercise the reviewer script byte cap with a second Python script.

## Scope and Authority

The scope is the local candidate gate, its existing test suite, and these
OpenSpec artifacts. The Driver is authorized to verify and commit locally.
Publication and integration are outside this phase.
