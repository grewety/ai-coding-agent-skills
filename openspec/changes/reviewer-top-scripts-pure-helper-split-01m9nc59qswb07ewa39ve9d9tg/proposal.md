---
metadata_version: 1
artifact: proposal
change: reviewer-top-scripts-pure-helper-split-01m9nc59qswb07ewa39ve9d9tg
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/843
---

## Why

Git inventory checks, usage accounting and diagnostic classification make three reviewer modules harder to maintain near their size limits.

## What Changes

Extract pure helpers into existing reviewer package files and preserve the original imports. Publish the local package metadata for version 0.38.20 and bundle 1.28.20.

## Impact

No capability, proof, invocation or installation contract changes. The package keeps all 44 files and the existing shared module inventory.
