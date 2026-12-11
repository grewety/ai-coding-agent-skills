---
metadata_version: 1
artifact: proposal
change: check-candidate-sync-read-mock-positive-control-01m9jmpphg842bn2bvzaj3pnh9
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/674
---

## Why

The candidate check's shared-read test expects zero synchronous reads of
cached scripts, but that assertion can pass even if the mock misses calls
through the checker's named filesystem imports.

## What Changes

- Prove that the mock observes a real synchronous read from the checker.
- Cover synchronous opens and descriptor reads alongside path-based reads.

## Impact

The existing test gains coverage without changing the candidate CLI, test-file
inventory, dependencies, or current specs. The Driver owns local verification
and the commit. The Supervisor owns independent review and publication.
