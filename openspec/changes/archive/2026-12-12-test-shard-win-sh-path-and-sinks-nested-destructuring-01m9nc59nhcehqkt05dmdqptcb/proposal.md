---
metadata_version: 1
artifact: proposal
change: test-shard-win-sh-path-and-sinks-nested-destructuring-01m9nc59nhcehqkt05dmdqptcb
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/842
---

## Why

Windows shard runs can fail late when Git is available but its shell is missing from PATH. Selecting a helper also leaves the caller guessing which suite runs it. The candidate check misses nested aliases and mistakes local objects named fs for filesystem imports.

## What Changes

- Append Git's shell directory to Windows test children when needed.
- Suggest importing test suites when a caller selects a helper.
- Check nested filesystem bindings on added lines and ignore aliases from unrelated objects.

## Impact

Only local test tooling and its regression suites change. No published skill, CI matrix or product specification changes.
