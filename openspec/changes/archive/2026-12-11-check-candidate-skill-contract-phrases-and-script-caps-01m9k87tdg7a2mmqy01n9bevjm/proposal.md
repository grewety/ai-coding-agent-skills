---
metadata_version: 1
artifact: proposal
change: check-candidate-skill-contract-phrases-and-script-caps-01m9k87tdg7a2mmqy01n9bevjm
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/715
---

## Why

The local candidate gate misses three reviewer skill phrases covered by the
test suite and the stricter script byte ceilings in the repository contract.
Checking both locally gives contributors actionable failures before publication.

## What Changes

- Require the reviewer skill's planning-only stop, portable core, and qualified
  terminal adapter phrases in the static contract check.
- Enforce the repository's byte ceilings for delivery, reviewer, and wiki sync
  scripts in the byte cap check.
- Cover each missing phrase and each size boundary in the existing candidate
  test suite.

## Capabilities

This change enforces existing repository contracts and uses `skip_specs: true`.

## Impact

The local candidate gate reports the affected file and violated contract or
byte ceiling using its existing report structure.
