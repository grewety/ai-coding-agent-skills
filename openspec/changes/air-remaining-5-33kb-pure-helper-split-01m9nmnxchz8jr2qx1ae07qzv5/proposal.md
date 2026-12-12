---
metadata_version: 1
artifact: proposal
change: air-remaining-5-33kb-pure-helper-split-01m9nmnxchz8jr2qx1ae07qzv5
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/868
---

## Why

Five reviewer scripts exceed 33,000 bytes. Reduce their size while preserving the 44-file package, public bindings and review behavior.

## What Changes

Move pure checks into existing AIR modules and synchronize the skill and plugin patch versions. No capability or specification changes are required.

## Impact

Only AIR source, its tests, package metadata and companion documentation change. Shared helpers and other bundles stay unchanged.
